/**
 * Admin modal to scan and migrate legacy Base64 images stored inside `settings`
 * (`tast_portada_config_2026`, `tast_config_2026`, `personalizacion`, `tast_email_logo`)
 * into the public Supabase Storage 'portada' bucket, deduplicating identical images.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileCheck,
  HardDrive,
  ShieldCheck,
  Play,
  Square,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import { supabase, saveSupabaseSetting } from '../supabaseClient';
import { computeContentHash, uploadImageToPortadaBucket } from '../utils/storageMedia';
import { useLanguage } from '../LanguageContext';

const TARGET_SETTING_KEYS = [
  'tast_portada_config_2026',
  'tast_config_2026',
  'personalizacion',
  'tast_email_logo'
] as const;

type TargetSettingKey = (typeof TARGET_SETTING_KEYS)[number];

interface DetectedBase64Item {
  id: string;
  settingKey: TargetSettingKey;
  path: string[]; // JSON path segments, empty [] if the setting value itself is the data URL string
  pathLabel: string;
  originalDataUrl: string;
  contentHash: string;
  isLogo: boolean;
  originalSizeBytes: number;
  status: 'pending' | 'compressing' | 'uploading' | 'success' | 'error';
  compressedSizeBytes?: number;
  publicUrl?: string;
  errorMessage?: string;
  deduplicatedFrom?: string;
}

interface AdminMediaMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMigrationComplete?: () => void;
}

function setAtPath(root: any, path: string[], newVal: any): any {
  if (path.length === 0) return newVal;
  if (Array.isArray(root)) {
    const copy = [...root];
    const idx = Number(path[0]);
    copy[idx] = setAtPath(copy[idx], path.slice(1), newVal);
    return copy;
  }
  if (root && typeof root === 'object') {
    return {
      ...root,
      [path[0]]: setAtPath(root[path[0]], path.slice(1), newVal)
    };
  }
  return root;
}

export function AdminMediaMigrationModal({
  isOpen,
  onClose,
  onMigrationComplete
}: AdminMediaMigrationModalProps) {
  const { language } = useLanguage();
  const [isScanning, setIsScanning] = useState(false);
  const [itemsToMigrate, setItemsToMigrate] = useState<DetectedBase64Item[]>([]);
  const [rawSettingsMap, setRawSettingsMap] = useState<Record<string, any>>({});
  const [isMigrating, setIsMigrating] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const isCancelledRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      scanCandidates();
    } else {
      isCancelledRef.current = true;
      setIsMigrating(false);
    }
  }, [isOpen]);

  const scanCandidates = async () => {
    if (!supabase) {
      setScanError(language === 'ca' ? "Client de Supabase no inicialitzat." : "Cliente de Supabase no inicializado.");
      return;
    }

    setIsScanning(true);
    setScanError(null);
    setHasScanned(false);

    try {
      const { data, error } = await supabase
        .from('settings')
        .select('key, value')
        .in('key', [...TARGET_SETTING_KEYS]);

      if (error) {
        throw new Error(error.message);
      }

      const settingsMap: Record<string, any> = {};
      const candidates: DetectedBase64Item[] = [];

      const walkAndCollect = async (
        settingKey: TargetSettingKey,
        node: any,
        path: string[]
      ) => {
        if (typeof node === 'string') {
          const trimmed = node.trim();
          if (trimmed.startsWith('data:image/')) {
            const hash = await computeContentHash(trimmed);
            const pathLabel = path.length > 0 ? path.join('.') : '(valor arrel)';
            const isLogo =
              settingKey === 'tast_email_logo' ||
              path.some((p) => p.toLowerCase().includes('logo'));

            candidates.push({
              id: `${settingKey}::${path.join('.')}::${candidates.length}`,
              settingKey,
              path,
              pathLabel,
              originalDataUrl: trimmed,
              contentHash: hash,
              isLogo,
              originalSizeBytes: Math.round(trimmed.length * 0.75),
              status: 'pending'
            });
          }
          return;
        }

        if (Array.isArray(node)) {
          for (let i = 0; i < node.length; i++) {
            await walkAndCollect(settingKey, node[i], [...path, String(i)]);
          }
          return;
        }

        if (node && typeof node === 'object') {
          for (const [k, v] of Object.entries(node)) {
            await walkAndCollect(settingKey, v, [...path, k]);
          }
        }
      };

      for (const row of data || []) {
        const k = row.key as TargetSettingKey;
        if (!k) continue;
        let val = row.value;
        if (typeof val === 'string' && (val.trim().startsWith('{') || val.trim().startsWith('['))) {
          try {
            val = JSON.parse(val);
          } catch {
            // keep string
          }
        }
        settingsMap[k] = val;
        await walkAndCollect(k, val, []);
      }

      setRawSettingsMap(settingsMap);
      setItemsToMigrate(candidates);
      setHasScanned(true);
    } catch (err: any) {
      console.error("Error scanning settings for base64 images:", err);
      setScanError(err?.message || (language === 'ca' ? "Error escanejant settings." : "Error escaneando settings."));
    } finally {
      setIsScanning(false);
    }
  };

  const updateItemStatus = (
    id: string,
    patch: Partial<DetectedBase64Item>
  ) => {
    setItemsToMigrate((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  const startMigration = async () => {
    if (!supabase || itemsToMigrate.length === 0 || isMigrating) return;

    setIsMigrating(true);
    isCancelledRef.current = false;

    // Deduplicate uploads across identical base64 content hashes + logo/full variant
    const uploadedUrlCache = new Map<string, { publicUrl: string; sizeBytes: number }>();
    const updatedSettings: Record<string, any> = { ...rawSettingsMap };
    const modifiedKeys = new Set<TargetSettingKey>();

    for (const item of itemsToMigrate) {
      if (isCancelledRef.current) break;
      if (item.status === 'success') continue;

      const cacheKey = `${item.contentHash}_${item.isLogo ? 400 : 1600}`;

      try {
        let resolved = uploadedUrlCache.get(cacheKey);
        if (!resolved) {
          updateItemStatus(item.id, { status: 'compressing' });
          const folder = item.isLogo ? 'logos' : 'portada';
          const maxWidth = item.isLogo ? 400 : 1600;

          updateItemStatus(item.id, { status: 'uploading' });
          const uploadRes = await uploadImageToPortadaBucket(item.originalDataUrl, {
            folder,
            maxWidth,
            quality: 0.8,
            fileHash: item.contentHash
          });
          resolved = { publicUrl: uploadRes.publicUrl, sizeBytes: uploadRes.sizeBytes };
          uploadedUrlCache.set(cacheKey, resolved);
        }

        updatedSettings[item.settingKey] = setAtPath(
          updatedSettings[item.settingKey],
          item.path,
          resolved.publicUrl
        );
        modifiedKeys.add(item.settingKey);

        updateItemStatus(item.id, {
          status: 'success',
          publicUrl: resolved.publicUrl,
          compressedSizeBytes: resolved.sizeBytes
        });
      } catch (err: any) {
        updateItemStatus(item.id, {
          status: 'error',
          errorMessage: err?.message || "Error optimitzant o pujant imatge a Storage"
        });
      }
    }

    // Persist modified settings rows back to Supabase and localStorage
    for (const key of modifiedKeys) {
      try {
        const payload = updatedSettings[key];
        await saveSupabaseSetting(key, payload);
        try {
          localStorage.setItem(
            key,
            typeof payload === 'string' ? payload : JSON.stringify(payload)
          );
        } catch {}
      } catch (saveErr) {
        console.error(`Error saving migrated setting ${key}:`, saveErr);
      }
    }

    if (modifiedKeys.size > 0) {
      window.dispatchEvent(new Event('portadaConfigChanged'));
      window.dispatchEvent(new Event('hoursConfigChanged'));
    }

    setIsMigrating(false);
    onMigrationComplete?.();
  };

  const stopMigration = () => {
    isCancelledRef.current = true;
    setIsMigrating(false);
  };

  if (!isOpen) return null;

  const totalCount = itemsToMigrate.length;
  const successCount = itemsToMigrate.filter((it) => it.status === 'success').length;
  const errorCount = itemsToMigrate.filter((it) => it.status === 'error').length;
  const progressPercent = totalCount > 0 ? Math.round((successCount / totalCount) * 100) : 0;
  const totalBytesSaved = itemsToMigrate.reduce((acc, it) => acc + (it.originalSizeBytes || 0), 0);
  const uniqueCount = new Set(itemsToMigrate.map((it) => `${it.contentHash}_${it.isLogo ? 400 : 1600}`)).size;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-zinc-950 text-white flex items-center justify-between border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-fuchsia-500/20 text-fuchsia-300 rounded-2xl border border-fuchsia-500/30">
              <ImageIcon size={22} />
            </div>
            <div>
              <h3 className="font-sans font-black text-base tracking-tight">
                {language === 'ca' ? "Migrar Imatges a Supabase Storage" : "Migrar Imágenes a Supabase Storage"}
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">
                settings (Base64) &rarr; Storage Bucket <span className="text-fuchsia-300">portada</span> (WebP)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isMigrating}
            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition cursor-pointer disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-zinc-50">
          <div className="bg-fuchsia-50 border border-fuchsia-200 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck size={20} className="text-fuchsia-600 shrink-0 mt-0.5" />
            <div className="text-xs text-fuchsia-950 space-y-1">
              <p className="font-bold">
                {language === 'ca' ? "Optimització d'Egress i deduplicació:" : "Optimización de Egress y deduplicación:"}
              </p>
              <p className="text-fuchsia-900/90 leading-relaxed">
                {language === 'ca'
                  ? "Aquesta eina escaneja les files pesades de settings (tast_portada_config_2026, tast_config_2026, personalizacion i tast_email_logo), deduplica imatges repetides, les comprimeix a WebP (400px logos, 1600px portades, qualitat 0.8), les puja al bucket públic 'portada' i substitueix el Base64 per la URL pública."
                  : "Esta herramienta escanea las filas pesadas de settings, deduplica imágenes repetidas, las comprime a WebP (400px logos, 1600px portadas, calidad 0.8), las sube al bucket público 'portada' y sustituye el Base64 por la URL pública."}
              </p>
            </div>
          </div>

          {scanError && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl flex items-center gap-3 text-xs font-bold">
              <AlertTriangle size={18} className="shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 text-center">
              <div className="text-[10px] font-mono text-zinc-500 uppercase font-bold">
                {language === 'ca' ? "Detectades" : "Detectadas"}
              </div>
              <div className="text-xl font-black text-zinc-900 mt-0.5">
                {isScanning ? '...' : `${totalCount} (${uniqueCount} úniques)`}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 text-center">
              <div className="text-[10px] font-mono text-zinc-500 uppercase font-bold">
                {language === 'ca' ? "Pes Base64 actual" : "Peso Base64 actual"}
              </div>
              <div className="text-xl font-black text-amber-600 mt-0.5">
                {isScanning ? '...' : `${Math.round(totalBytesSaved / 1024)} kB`}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 text-center">
              <div className="text-[10px] font-mono text-emerald-600 uppercase font-bold">
                {language === 'ca' ? "Migrades" : "Migradas"}
              </div>
              <div className="text-xl font-black text-emerald-600 mt-0.5">
                {successCount}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-zinc-200 text-center">
              <div className="text-[10px] font-mono text-red-500 uppercase font-bold">
                {language === 'ca' ? "Errors" : "Errores"}
              </div>
              <div className="text-xl font-black text-red-600 mt-0.5">
                {errorCount}
              </div>
            </div>
          </div>

          {totalCount > 0 && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-zinc-700">
                <span>{language === 'ca' ? "Progrés de la migració" : "Progreso de la migración"}</span>
                <span className="font-mono">{progressPercent}% ({successCount}/{totalCount})</span>
              </div>
              <div className="w-full bg-zinc-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-fuchsia-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {isScanning ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-10 flex flex-col items-center justify-center text-zinc-500 space-y-3">
              <Loader2 size={32} className="animate-spin text-fuchsia-600" />
              <p className="text-xs font-bold">
                {language === 'ca' ? "Escanejant imatges Base64 a settings..." : "Escaneando imágenes Base64 en settings..."}
              </p>
            </div>
          ) : hasScanned && totalCount === 0 ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 flex flex-col items-center justify-center text-emerald-800 space-y-2 text-center">
              <FileCheck size={36} className="text-emerald-600" />
              <p className="font-bold text-sm">
                {language === 'ca' ? "Totes les imatges ja estan optimitzades!" : "¡Todas las imágenes ya están optimizadas!"}
              </p>
              <p className="text-xs text-emerald-700">
                {language === 'ca'
                  ? "No s'han trobat imatges en Base64 dins de settings."
                  : "No se han encontrado imágenes en Base64 dentro de settings."}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
              <div className="max-h-[300px] overflow-y-auto divide-y divide-zinc-100">
                {itemsToMigrate.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold uppercase shrink-0 ${
                        item.isLogo ? 'bg-pink-50 text-pink-700 border border-pink-200' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}>
                        {item.isLogo ? 'LOGO 400px' : 'IMG 1600px'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-zinc-900 truncate">
                          {item.settingKey} &bull; <span className="font-mono text-zinc-600">{item.pathLabel}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 font-mono truncate">
                          Original: {Math.round(item.originalSizeBytes / 1024)} kB
                          {item.compressedSizeBytes ? ` → WebP: ${Math.round(item.compressedSizeBytes / 1024)} kB` : ''}
                        </div>
                        {item.status === 'error' && item.errorMessage && (
                          <div className="text-[10px] text-red-600 font-bold mt-0.5 truncate">
                            {item.errorMessage}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {item.status === 'pending' && (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-600">
                          {language === 'ca' ? 'Pendent' : 'Pendiente'}
                        </span>
                      )}
                      {item.status === 'compressing' && (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                          <Loader2 size={10} className="animate-spin" /> WebP...
                        </span>
                      )}
                      {item.status === 'uploading' && (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 flex items-center gap-1">
                          <Loader2 size={10} className="animate-spin" /> Storage...
                        </span>
                      )}
                      {item.status === 'success' && (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 size={11} /> Migrada
                        </span>
                      )}
                      {item.status === 'error' && (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-700 flex items-center gap-1">
                          <AlertTriangle size={11} /> Error
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-white border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={scanCandidates}
              disabled={isScanning || isMigrating}
              className="px-3.5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={isScanning ? 'animate-spin' : ''} />
              {language === 'ca' ? "Tornar a escanejar" : "Volver a escanear"}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {isMigrating ? (
              <button
                type="button"
                onClick={stopMigration}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Square size={13} fill="currentColor" />
                {language === 'ca' ? "Aturar migració" : "Detener migración"}
              </button>
            ) : (
              totalCount > 0 && successCount < totalCount && (
                <button
                  type="button"
                  onClick={startMigration}
                  disabled={isScanning}
                  className="px-5 py-2.5 bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Play size={14} fill="currentColor" />
                  {language === 'ca' ? `Migrar ${totalCount - successCount} imatges a Storage` : `Migrar ${totalCount - successCount} imágenes a Storage`}
                </button>
              )
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isMigrating}
              className="px-4 py-2.5 bg-zinc-900 hover:bg-black text-white font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              {language === 'ca' ? "Tancar" : "Cerrar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
