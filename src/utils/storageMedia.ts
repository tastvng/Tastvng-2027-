/**
 * Client-side media compression, hashing, and Supabase Storage upload helpers
 * for the public 'portada' bucket (images for landing page, banners, logos, email).
 */
import { supabase } from '../supabaseClient';

export const PORTADA_BUCKET = 'portada';

export interface CompressedMediaResult {
  blob: Blob;
  width: number;
  height: number;
  sizeBytes: number;
  contentType: string;
  extension: string;
}

/**
 * Computes a short SHA-256 hex digest of a string or Blob to deduplicate
 * identical images across settings rows (e.g., repeated corporate logos).
 */
export async function computeContentHash(input: string | Blob): Promise<string> {
  try {
    let buffer: ArrayBuffer;
    if (typeof input === 'string') {
      buffer = new TextEncoder().encode(input).buffer;
    } else {
      buffer = await input.arrayBuffer();
    }
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const bytes = new Uint8Array(digest);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24);
  } catch {
    // Fallback non-crypto hash if WebCrypto subtle is unavailable
    const str = typeof input === 'string' ? input : `${input.size}_${input.type}`;
    let h1 = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
    }
    return `fallback_${(h1 >>> 0).toString(16)}_${str.length}`;
  }
}

function loadImageFromSource(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No s'ha pogut carregar la imatge per comprimir-la."));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error("Error llegint el fitxer d'imatge."));
    };
    reader.onerror = () => reject(new Error("Error llegint el fitxer d'imatge."));
    reader.readAsDataURL(file);
  });
}

/**
 * Resizes an image (File or data URL) proportionally so width <= maxWidth
 * and exports it as WebP with the specified quality (default 0.8).
 */
export async function compressImageToWebp(
  input: File | string,
  maxWidth: number = 1600,
  quality: number = 0.8
): Promise<CompressedMediaResult> {
  const objectUrl = input instanceof File ? URL.createObjectURL(input) : null;
  const src = objectUrl || (input as string);

  try {
    let img: HTMLImageElement;
    try {
      img = await loadImageFromSource(src);
    } catch (e) {
      if (input instanceof File) {
        const fallbackDataUrl = await readFileAsDataUrl(input);
        img = await loadImageFromSource(fallbackDataUrl);
      } else {
        throw e;
      }
    }

    const origWidth = img.naturalWidth || img.width || 800;
    const origHeight = img.naturalHeight || img.height || 600;

    let targetWidth = origWidth;
    let targetHeight = origHeight;

    if (origWidth > maxWidth) {
      const ratio = maxWidth / origWidth;
      targetWidth = maxWidth;
      targetHeight = Math.max(1, Math.round(origHeight * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error("El navegador no suporta Canvas 2D.");
    }

    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            // Fallback to JPEG if WebP encoding failed
            canvas.toBlob(
              (jpegResult) => {
                if (jpegResult) resolve(jpegResult);
                else reject(new Error("No s'ha pogut exportar la imatge comprimida."));
              },
              'image/jpeg',
              quality
            );
          }
        },
        'image/webp',
        quality
      );
    });

    const contentType = blob.type || 'image/webp';
    const extension = contentType === 'image/jpeg' ? 'jpg' : 'webp';

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      sizeBytes: blob.size,
      contentType,
      extension
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Compresses an image File (max 1600px, WebP 0.8; 400px for logos),
 * uploads it to the public 'portada' Storage bucket, and returns its public URL.
 */
export async function uploadImageToPortadaBucket(
  input: File | string,
  options?: {
    folder?: string;
    maxWidth?: number;
    quality?: number;
    fileHash?: string;
  }
): Promise<{ publicUrl: string; storagePath: string; sizeBytes: number }> {
  if (!supabase) {
    throw new Error("Supabase no està configurat.");
  }

  const folder = (options?.folder || 'general').replace(/^\/+|\/+$/g, '');
  const maxWidth = options?.maxWidth ?? 1600;
  const quality = options?.quality ?? 0.8;

  const compressed = await compressImageToWebp(input, maxWidth, quality);
  const hash = options?.fileHash || (await computeContentHash(compressed.blob));
  const storagePath = `${folder}/${hash}_${maxWidth}.${compressed.extension}`;

  const { error: uploadError } = await supabase.storage
    .from(PORTADA_BUCKET)
    .upload(storagePath, compressed.blob, {
      contentType: compressed.contentType,
      upsert: true,
      cacheControl: '31536000'
    });

  if (uploadError) {
    throw new Error(`Error pujant a Storage (${PORTADA_BUCKET}): ${uploadError.message}`);
  }

  const { data: pubData } = supabase.storage
    .from(PORTADA_BUCKET)
    .getPublicUrl(storagePath);

  if (!pubData?.publicUrl) {
    throw new Error("No s'ha pogut obtenir la URL pública de la imatge.");
  }

  return {
    publicUrl: pubData.publicUrl,
    storagePath,
    sizeBytes: compressed.sizeBytes
  };
}
