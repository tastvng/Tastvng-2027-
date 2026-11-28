import { createClient } from '@supabase/supabase-js';
import { Inscripcio, CategoriaParella, PagamentRegistrat, EstatPagament, MetodePagament } from './types';
import { isValidPagament, getPaymentSummary, derivedEstatPagament, derivedMetodePagament } from './utils/paymentCalculations';

const metaEnv = (import.meta as any).env || {};
const envUrl = metaEnv.VITE_SUPABASE_URL || '';
const envAnon = metaEnv.VITE_SUPABASE_ANON_KEY || '';

// Fallback to localStorage keys if env is not defined (e.g. in development/preview)
const localUrl = typeof localStorage !== 'undefined' ? localStorage.getItem('VITE_SUPABASE_URL') || '' : '';
const localAnon = typeof localStorage !== 'undefined' ? localStorage.getItem('VITE_SUPABASE_ANON_KEY') || '' : '';

const supabaseUrl = envUrl || localUrl;
const supabaseAnonKey = envAnon || localAnon;

export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('http'));

// Unique session storage key to prevent conflicting auth sessions
export const SUPABASE_AUTH_STORAGE_KEY = 'tast_carnaval_supabase_auth_token';

declare global {
  interface Window {
    __TAST_SUPABASE_SINGLETON__?: any;
  }
}

/**
 * Singleton factory: returns a single shared SupabaseClient instance
 * across all frontend components and hooks, preventing duplicate GoTrueClient instances.
 */
function getOrCreateSupabaseSingleton(): any {
  if (!isSupabaseConfigured) return null;

  if (typeof window !== 'undefined' && window.__TAST_SUPABASE_SINGLETON__) {
    return window.__TAST_SUPABASE_SINGLETON__;
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: SUPABASE_AUTH_STORAGE_KEY,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });

  if (typeof window !== 'undefined') {
    window.__TAST_SUPABASE_SINGLETON__ = client;
  }

  return client;
}

export const supabase = getOrCreateSupabaseSingleton();

/**
 * Shared singleton reference for anonymous operations.
 * Reuses the single SupabaseClient instance, eliminating duplicate GoTrueClient warnings.
 */
export const publicAnonSupabase = supabase;

// Clean logging
if (isSupabaseConfigured) {
  console.log("Supabase client initialized successfully using config: " + (envUrl ? "ENV" : "LocalStorage"));
} else {
  console.log("Supabase is not yet fully configured in your environment. Falling back gracefully to LocalStorage for interface settings.");
}

export interface SupabaseWriteDiagnosticResult {
  sessionExists: boolean;
  uid: string | null;
  email: string | null;
  sessionError: any;
}

/**
 * Diagnòstic temporal abans de cada escriptura:
 * - auth.uid() o ID de l'usuari autenticat.
 * - existència de session.
 * - email de l'usuari autenticat.
 * - resultat de supabase.auth.getSession().
 * - taula i operació que s'intenta executar.
 * - error complet retornat per Supabase (si n'hi ha).
 */
export async function logSupabaseWriteDiagnostic(table: string, operation: string): Promise<SupabaseWriteDiagnosticResult> {
  if (!supabase) {
    console.warn(`[Supabase Write Diagnostic] Taula: '${table}', Operació: '${operation}' -> Client Supabase no configurat.`);
    return { sessionExists: false, uid: null, email: null, sessionError: 'No Supabase client' };
  }
  try {
    const { data, error } = await supabase.auth.getSession();
    const session = data?.session;
    const uid = session?.user?.id || null;
    const email = session?.user?.email || null;
    const sessionExists = !!session;

    console.log(`[logSupabaseWriteDiagnostic]
--------------------------------------------------
Taula: '${table}'
Operació: '${operation}'
Existència de session: ${sessionExists}
auth.uid() / ID: ${uid || '(cap / anònim)'}
Email: ${email || '(cap / anònim)'}
Resultat supabase.auth.getSession(): ${error ? `ERROR: ${error.message}` : (session ? 'Sessió activa trobada' : 'Sense sessió (Anònim)')}
Access Token: ${session?.access_token ? 'Present' : 'Absent'}
--------------------------------------------------`, {
      table,
      operation,
      sessionExists,
      uid,
      email,
      sessionError: error || null
    });

    return { sessionExists, uid, email, sessionError: error };
  } catch (err) {
    console.error(`[Supabase Write Diagnostic] Error obtenint sessió abans d'escriure a '${table}':`, err);
    return { sessionExists: false, uid: null, email: null, sessionError: err };
  }
}

// In-memory & sessionStorage TTL cache (5 minutes) to minimize settings & sistema_config egress
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;
const SETTINGS_SESSION_STORAGE_KEY = 'tast_settings_ttl_cache_v1';
const SISTEMA_CONFIG_SESSION_KEY = 'tast_sistema_config_ttl_cache_v1';

interface CachedSettingEntry {
  value: any;
  expiresAt: number;
}

const settingCache = new Map<string, CachedSettingEntry>();
const NOT_FOUND_MARKER = '__TAST_SETTING_NOT_FOUND__';

let hasKeyColumn: boolean | null = null;
let sistemaConfigCache: { items: SistemaConfigItem[]; expiresAt: number } | null = null;

function hydrateSettingCacheFromSessionStorage(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(SETTINGS_SESSION_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    const now = Date.now();
    for (const [k, entry] of Object.entries<any>(parsed)) {
      if (entry && typeof entry.expiresAt === 'number' && entry.expiresAt > now) {
        settingCache.set(k, { value: entry.value, expiresAt: entry.expiresAt });
      }
    }
  } catch {
    // ignore corrupted sessionStorage
  }
}

function persistSettingCacheToSessionStorage(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const now = Date.now();
    const obj: Record<string, CachedSettingEntry> = {};
    for (const [k, entry] of settingCache.entries()) {
      if (entry.expiresAt <= now) continue;
      // Avoid blowing sessionStorage quota with legacy unmigrated huge base64 rows (>120 KB)
      const serializedSize = typeof entry.value === 'string'
        ? entry.value.length
        : JSON.stringify(entry.value ?? null).length;
      if (serializedSize > 120000) continue;
      obj[k] = entry;
    }
    sessionStorage.setItem(SETTINGS_SESSION_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota errors
  }
}

hydrateSettingCacheFromSessionStorage();

function getValidCachedSetting(key: string): { hit: boolean; value: any } {
  const entry = settingCache.get(key);
  if (entry && Date.now() < entry.expiresAt) {
    return { hit: true, value: entry.value };
  }
  if (entry) {
    settingCache.delete(key);
  }
  return { hit: false, value: undefined };
}

function setCachedSetting(key: string, value: any): void {
  settingCache.set(key, {
    value,
    expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS
  });
  persistSettingCacheToSessionStorage();
}

function parseSettingPayload(row: any): any {
  let configPayload = row.value !== undefined ? row.value
    : row.config !== undefined ? row.config
    : row.settings !== undefined ? row.settings
    : null;

  if (typeof configPayload === 'string') {
    const t = configPayload.trim();
    if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
      try {
        configPayload = JSON.parse(configPayload);
      } catch {
        // Keep string
      }
    }
  }
  return configPayload;
}

async function checkKeyColumnExists(): Promise<boolean> {
  if (hasKeyColumn !== null) return hasKeyColumn;
  if (!supabase) return true;
  try {
    const cachedCol = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('tast_settings_key_col') : null;
    if (cachedCol === 'key') { hasKeyColumn = true; return true; }
    if (cachedCol === 'id') { hasKeyColumn = false; return false; }

    const { error } = await supabase
      .from('settings')
      .select('key')
      .limit(1);
    if (error) {
      if (error.code === '42703' || error.message?.includes('column') || error.message?.includes('does not exist')) {
        hasKeyColumn = false;
        try { sessionStorage.setItem('tast_settings_key_col', 'id'); } catch {}
        return false;
      }
      if (error.code === '42P01') {
        return false;
      }
      return true;
    }
    hasKeyColumn = true;
    try { sessionStorage.setItem('tast_settings_key_col', 'key'); } catch {}
    return true;
  } catch {
    return true;
  }
}

/**
 * Batch-preloads a fixed list of setting keys using .in() in a single request
 * (selecting only key + value columns, never select('*')) and caches with 5-minute TTL.
 */
export async function preloadSupabaseSettings(keys: string[], bypassCache: boolean = false): Promise<void> {
  if (!supabase || !Array.isArray(keys) || keys.length === 0) return;

  const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
  if (bypassCache) {
    for (const k of uniqueKeys) {
      settingCache.delete(k);
    }
  }
  const missingKeys = bypassCache
    ? uniqueKeys
    : uniqueKeys.filter((k) => !getValidCachedSetting(k).hit);

  if (missingKeys.length === 0) return;

  try {
    const keyCol = (await checkKeyColumnExists()) ? 'key' : 'id';
    const { data, error } = await supabase
      .from('settings')
      .select(`${keyCol}, value`)
      .in(keyCol, missingKeys);

    if (error) {
      console.warn(`Warning batch-preloading settings from Supabase:`, error.message || error);
      return;
    }

    const foundKeys = new Set<string>();
    for (const row of data || []) {
      const rowKey = row[keyCol];
      if (rowKey !== undefined && rowKey !== null) {
        const kStr = String(rowKey);
        foundKeys.add(kStr);
        setCachedSetting(kStr, parseSettingPayload(row));
      }
    }

    // Mark keys absent in DB so we don't repeatedly miss-query them within the TTL window
    for (const k of missingKeys) {
      if (!foundKeys.has(k)) {
        setCachedSetting(k, NOT_FOUND_MARKER);
      }
    }
  } catch (err) {
    console.warn(`Exception batch-preloading settings:`, err);
  }
}

/**
 * Targeted getter for a single setting key in Supabase (NO select('*')).
 * Uses in-memory + sessionStorage cache with 5-minute TTL.
 */
export async function getSupabaseSetting<T>(key: string, defaultValue: T, bypassCache: boolean = false): Promise<T> {
  if (!bypassCache) {
    const cached = getValidCachedSetting(key);
    if (cached.hit) {
      return cached.value === NOT_FOUND_MARKER ? defaultValue : (cached.value as T);
    }
  }

  if (!supabase) {
    return defaultValue;
  }

  try {
    const keyCol = (await checkKeyColumnExists()) ? 'key' : 'id';
    const { data, error } = await supabase
      .from('settings')
      .select(`${keyCol}, value`)
      .eq(keyCol, key)
      .maybeSingle();

    if (error) {
      console.warn(`Warning reading setting [${key}] from Supabase:`, error.message || error);
      return defaultValue;
    }

    if (data) {
      const payload = parseSettingPayload(data);
      setCachedSetting(key, payload);
      return (payload !== null && payload !== undefined) ? (payload as T) : defaultValue;
    }

    setCachedSetting(key, NOT_FOUND_MARKER);
    return defaultValue;
  } catch (err) {
    console.warn(`Exception fetching setting [${key}] from Supabase:`, err);
    return defaultValue;
  }
}

/**
 * Generic setter function for any setting in Supabase.
 * Adaptive Column Mapping is done automatically.
 */
export async function saveSupabaseSetting(key: string, value: any): Promise<boolean> {
  // Always update in-memory and sessionStorage cache immediately
  setCachedSetting(key, value);

  if (!supabase) {
    return false;
  }

  // Diagnòstic abans d'escriure a 'settings'
  await logSupabaseWriteDiagnostic('settings', `UPSERT (key: ${key})`);

  try {
    // Remedy 3: Formatter guard - serialize object/array, keep string plain
    const normalizedValue = typeof value === 'object' && value !== null
      ? JSON.stringify(value)
      : value;

    const keyExistsInTable = await checkKeyColumnExists();
    const isNumericKey = /^\d+$/.test(key);

    let upsertPayload: any = { value: normalizedValue };
    let upsertOptions: any = {};

    if (keyExistsInTable) {
      upsertPayload.key = key;
      if (isNumericKey) {
        upsertPayload.id = parseInt(key, 10);
      }
      upsertOptions.onConflict = 'key';
    } else {
      upsertPayload.id = key;
    }

    const { error: upsertError } = await supabase
      .from('settings')
      .upsert(upsertPayload, upsertOptions);

    if (!upsertError) {
      console.log(`[Supabase Write Success] Taula: 'settings', Operació: UPSERT (key: ${key}) completada amb èxit.`);
      return true;
    }

    console.error(`[Supabase Write Error] Taula: 'settings', Operació: UPSERT (key: ${key}), Error complet:`, upsertError);

    // Update fallback
    if (keyExistsInTable) {
      const { error: updateKeyError } = await supabase
        .from('settings')
        .update({ value: normalizedValue })
        .eq('key', key);
      if (!updateKeyError) return true;
    } else {
      const { error: updateIdError } = await supabase
        .from('settings')
        .update({ value: normalizedValue })
        .eq('id', key);
      if (!updateIdError) return true;
    }

    // Insert fallback
    if (keyExistsInTable) {
      const insertPayload: any = { key: key, value: normalizedValue };
      if (isNumericKey) {
        insertPayload.id = parseInt(key, 10);
      }
      const { error: insertKeyError } = await supabase
        .from('settings')
        .insert(insertPayload);
      if (!insertKeyError) return true;
    } else {
      const { error: insertIdError } = await supabase
        .from('settings')
        .insert({ id: key, value: normalizedValue });
      if (!insertIdError) return true;
    }

    return false;
  } catch (err) {
    console.error(`Exception saving setting to Supabase for key [${key}]:`, err);
    return false;
  }
}

// Keep old exports in case any module is importing them
export async function getSupabaseSettings(): Promise<any | null> {
  return getSupabaseSetting('tast_portada_config_2026', null);
}

export async function saveSupabaseSettings(config: any): Promise<boolean> {
  return saveSupabaseSetting('tast_portada_config_2026', config);
}

/**
 * Reads the registration status for a given category ('ADULT' | 'JUVENIL') from Supabase/LocalStorage.
 * Follows fallback hierarchy: categoria_*_estat -> tast_config_2026 -> estat_inscripcio_global -> 'obertes'.
 */
export async function getEstatCategoriaFromDatabase(categoria?: string): Promise<'obertes' | 'espera' | 'tancades'> {
  const isJuvenil = String(categoria || '').toUpperCase() === 'JUVENIL';
  const specificKey = isJuvenil ? 'categoria_juvenil_estat' : 'categoria_adulta_estat';

  if (supabase) {
    try {
      // Bypass 5-min cache for tiny status & limit keys
      await preloadSupabaseSettings([
        'categoria_adulta_estat',
        'categoria_juvenil_estat',
        'categoria_adulta_limit',
        'categoria_juvenil_limit',
        'estat_inscripcio_global'
      ], true);
      const val = await getSupabaseSetting<string | null>(specificKey, null, false);
      if (val && typeof val === 'string') {
        const clean = val.trim().toLowerCase();
        if (clean === 'obertes' || clean === 'espera' || clean === 'tancades') return clean;
        if (clean === 'llista_espera') return 'espera';
      }

      // Fallback 1: check tast_config_2026 (bypass cache)
      const sc = await getSupabaseSetting<any>('tast_config_2026', null, true);
      if (sc) {
        const catVal = isJuvenil ? sc.estatInscripcionsJuvenil : sc.estatInscripcionsAdult;
        if (catVal === 'obertes' || catVal === 'espera' || catVal === 'tancades') return catVal;
        if (catVal === 'llista_espera') return 'espera';
      }

      // Fallback 2: check global estat_inscripcio_global (already freshly preloaded)
      const globalVal = await getSupabaseSetting<string | null>('estat_inscripcio_global', null, false);
      if (globalVal && typeof globalVal === 'string') {
        const clean = globalVal.trim().toLowerCase();
        if (clean === 'obertes' || clean === 'espera' || clean === 'tancades') return clean;
        if (clean === 'llista_espera') return 'espera';
      }
    } catch (e) {
      console.warn(`[getEstatCategoriaFromDatabase] Error reading from Supabase for ${specificKey}:`, e);
    }
  }

  // LocalStorage fallback
  if (typeof localStorage !== 'undefined') {
    try {
      const localCat = localStorage.getItem(specificKey);
      if (localCat) {
        const clean = localCat.trim().toLowerCase();
        if (clean === 'obertes' || clean === 'espera' || clean === 'tancades') return clean;
        if (clean === 'llista_espera') return 'espera';
      }

      const scJson = localStorage.getItem('tast_config_2026');
      if (scJson) {
        const sc = JSON.parse(scJson);
        const catVal = isJuvenil ? sc.estatInscripcionsJuvenil : sc.estatInscripcionsAdult;
        if (catVal === 'obertes' || catVal === 'espera' || catVal === 'tancades') return catVal;
        if (catVal === 'llista_espera') return 'espera';
      }

      const globalLocal = localStorage.getItem('estat_inscripcio_global');
      if (globalLocal) {
        const clean = globalLocal.trim().toLowerCase();
        if (clean === 'obertes' || clean === 'espera' || clean === 'tancades') return clean;
        if (clean === 'llista_espera') return 'espera';
      }
    } catch {}
  }

  return 'obertes';
}

/* ==========================================
 * REAL INSCRIPTIONS PERSISTENCE (SUPABASE)
 * ========================================== */

function parseJSON(val: any): any {
  if (typeof val === 'object' && val !== null) return val;
  try {
    return JSON.parse(val);
  } catch(e) {}
  return {};
}

function parseInscripcionesRows(rows: any[]): Inscripcio[] {
  if (!rows) return [];
  const seenIds = new Set<string>();
  const uniqueRows: any[] = [];
  for (const r of rows) {
    if (!r) continue;
    const rowId = String(r.id || r.key || '');
    if (rowId && seenIds.has(rowId)) continue;
    if (rowId) seenIds.add(rowId);
    uniqueRows.push(r);
  }
  return uniqueRows.map(r => {
    // Fallback if the whole object was saved inside a single JSON field
    if (r.value && typeof r.value === 'object') return r.value;
    if (r.data && typeof r.data === 'object') return r.data;
    if (r.payload && typeof r.payload === 'object') return r.payload;
    if (r.config && typeof r.config === 'object') return r.config;

    // Parse questionnaire responses first to safely extract legacy contact fields before purging
    const rawRespostes: Record<string, any> = typeof r.respostesCuestionari === 'object' && r.respostesCuestionari ? { ...r.respostesCuestionari } :
                          typeof r.respostes_cuestionari === 'object' && r.respostes_cuestionari ? { ...r.respostes_cuestionari } :
                          typeof r.respostes === 'object' && r.respostes ? { ...r.respostes } :
                          parseJSON(r.respostesCuestionari || r.respostes_cuestionari || r.respostes || '{}');

    // Common couple contact extraction with migration from old c1/c2 fields and questionnaire
    const rawC1Email = r.c1Email !== undefined ? r.c1Email : (r.c1_email || r.c1email || '');
    const rawC2Email = r.c2Email !== undefined ? r.c2Email : (r.c2_email || r.c2email || '');
    const rawC1Telefon = r.c1Telefon !== undefined ? r.c1Telefon : (r.c1_telefon || r.c1telefon || '');
    const rawC2Telefon = r.c2Telefon !== undefined ? r.c2Telefon : (r.c2_telefon || r.c2telefon || '');

    const explicitEmail = r.emailContactoPareja !== undefined ? r.emailContactoPareja
      : (r.email_contacto_pareja || r.emailcontactopareja || rawRespostes?.emailContactoPareja || rawRespostes?.correuContacteParella || '');
    const explicitTelefon = r.telefonContactoPareja !== undefined ? r.telefonContactoPareja
      : (r.telefon_contacto_pareja || r.telefoncontactopareja || rawRespostes?.telefonContactoPareja || rawRespostes?.telefonContacteParella || rawRespostes?.telefon || '');

    // Migration rule: Use explicit if set, otherwise first valid email/phone found
    const emailContactoPareja = explicitEmail ||
      (rawC1Email && rawC1Email.includes('@') ? rawC1Email : '') ||
      (rawC2Email && rawC2Email.includes('@') ? rawC2Email : '') ||
      rawC1Email || rawC2Email || '';

    const telefonContactoPareja = explicitTelefon ||
      (rawC1Telefon && String(rawC1Telefon).trim().length > 0 ? rawC1Telefon : '') ||
      (rawC2Telefon && String(rawC2Telefon).trim().length > 0 ? rawC2Telefon : '') ||
      rawC1Telefon || rawC2Telefon || '';

    // Purge legacy contact and internal fields from questionnaire answers (do NOT delete mail status or materials)
    const FORBIDDEN_KEYS = [
      'domas_qty', 'mocadors_qty', 'correuContacteParella',
      'telefonContacteParella', 'emailContactoPareja', 'telefonContactoPareja',
      'teDomasBalco', 'teMocadorsExtra'
    ];
    FORBIDDEN_KEYS.forEach(k => delete rawRespostes[k]);

    // Safe status normalization that never drops records on unknown or missing values
    const rawPagament = String(r.estatPagament || r.estat_pagament || r.estatpagament || 'PENDENT').toUpperCase();
    const estatPagament = rawPagament === 'PAGAT' ? 'PAGAT' : 'PENDENT';

    const rawDni = String(r.estatDni || r.estat_dni || r.estatdni || 'PENDENT').toUpperCase();
    const estatDni = rawDni === 'VALIDAT' ? 'VALIDAT' : (rawDni === 'REBUTJAT' ? 'REBUTJAT' : 'PENDENT');

    const rawEntrega = String(r.entregaMaterial || r.entrega_material || r.entregamaterial || 'PENDENT').toUpperCase();
    const entregaMaterial = rawEntrega === 'ENTREGAT' ? 'ENTREGAT' : 'PENDENT';

    const rawEstat = String(r.estatInscripcio || r.estat_inscripcio || r.estatinscripcio || 'obertes').toLowerCase();
    const estatInscripcio = rawEstat.includes('espera') ? 'llista_espera' : 'obertes';

    const rawCategoria = String(r.categoria || 'ADULT').toUpperCase();
    const categoria = rawCategoria === 'JUVENIL' ? CategoriaParella.JUVENIL : CategoriaParella.ADULT;

    // Standard column parse with snake_case and casing fallback modes
    const codiSeguiment = String(
      r.codiSeguiment !== undefined && r.codiSeguiment !== null ? r.codiSeguiment :
      (r.codi_seguiment || r.codigo || r.codigo_inscripcion || r.codigo_seguimiento || r.codiseguiment || r.codi || '')
    ).trim();

    const extresRaw = r.extresSeleccionats || r.extres_seleccionats || rawRespostes?.extresSeleccionats || rawRespostes?.extres_seleccionats;
    const extresSeleccionats = Array.isArray(extresRaw) ? extresRaw : (typeof extresRaw === 'string' ? parseJSON(extresRaw) : undefined);

    return {
      id: String(r.id || r.key || ''),
      codiSeguiment,
      categoria,

      // Single couple contact
      emailContactoPareja: String(emailContactoPareja || ''),
      telefonContactoPareja: String(telefonContactoPareja || ''),
      
      c1Nom: String(r.c1Nom !== undefined ? r.c1Nom : (r.c1_nom || r.c1nom || '')),
      c1Cognoms: String(r.c1Cognoms !== undefined ? r.c1Cognoms : (r.c1_cognoms || r.c1cognoms || '')),
      c1Email: String(emailContactoPareja || ''),
      c1Telefon: String(telefonContactoPareja || ''),
      c1Talla: (r.c1Talla !== undefined && r.c1Talla !== null) 
        ? (String(r.c1Talla).trim() === 'null' || String(r.c1Talla).trim() === 'undefined' ? '' : String(r.c1Talla).trim())
        : ((r.c1_talla || r.c1talla) ? String(r.c1_talla || r.c1talla).trim() : ''),
      c1DniUrl: String(r.c1DniUrl !== undefined ? r.c1DniUrl : (r.c1_dni_url || r.c1dni_url || r.c1_dni || r.c1dni || '')),
      c1EsMenor: r.c1EsMenor !== undefined ? !!r.c1EsMenor : !!(r.c1_es_menor || r.c1esmenor),
      c1TutorNom: r.c1TutorNom ? String(r.c1TutorNom) : '',
      c1TutorCognoms: r.c1TutorCognoms ? String(r.c1TutorCognoms) : '',
      c1TutorDni: r.c1TutorDni ? String(r.c1TutorDni) : '',
      c1TutorTelefon: r.c1TutorTelefon ? String(r.c1TutorTelefon) : '',
      c1UniformeTipus: (r.c1UniformeTipus !== undefined && r.c1UniformeTipus !== null)
        ? (String(r.c1UniformeTipus).trim() === 'null' || String(r.c1UniformeTipus).trim() === 'undefined' ? '' : String(r.c1UniformeTipus).trim())
        : ((r.c1_uniforme_tipus || r.c1uniformetipus) ? String(r.c1_uniforme_tipus || r.c1uniformetipus).trim() : ''),

      c2Nom: String(r.c2Nom !== undefined ? r.c2Nom : (r.c2_nom || r.c2nom || '')),
      c2Cognoms: String(r.c2Cognoms !== undefined ? r.c2Cognoms : (r.c2_cognoms || r.c2cognoms || '')),
      c2Email: String(emailContactoPareja || ''),
      c2Telefon: String(telefonContactoPareja || ''),
      c2Talla: (r.c2Talla !== undefined && r.c2Talla !== null)
        ? (String(r.c2Talla).trim() === 'null' || String(r.c2Talla).trim() === 'undefined' ? '' : String(r.c2Talla).trim())
        : ((r.c2_talla || r.c2talla) ? String(r.c2_talla || r.c2talla).trim() : ''),
      c2DniUrl: String(r.c2DniUrl !== undefined ? r.c2DniUrl : (r.c2_dni_url || r.c2dni_url || r.c2_dni || r.c2dni || '')),
      c2EsMenor: r.c2EsMenor !== undefined ? !!r.c2EsMenor : !!(r.c2_es_menor || r.c2esmenor),
      c2TutorNom: r.c2TutorNom ? String(r.c2TutorNom) : '',
      c2TutorCognoms: r.c2TutorCognoms ? String(r.c2TutorCognoms) : '',
      c2TutorDni: r.c2TutorDni ? String(r.c2TutorDni) : '',
      c2TutorTelefon: r.c2TutorTelefon ? String(r.c2TutorTelefon) : '',
      c2UniformeTipus: (r.c2UniformeTipus !== undefined && r.c2UniformeTipus !== null)
        ? (String(r.c2UniformeTipus).trim() === 'null' || String(r.c2UniformeTipus).trim() === 'undefined' ? '' : String(r.c2UniformeTipus).trim())
        : ((r.c2_uniforme_tipus || r.c2uniformetipus) ? String(r.c2_uniforme_tipus || r.c2uniformetipus).trim() : ''),

      respostesCuestionari: rawRespostes || {},
      extresSeleccionats,
    
      seleccionsUniforme: typeof r.seleccionsUniforme === 'object' && r.seleccionsUniforme ? r.seleccionsUniforme :
                          typeof r.seleccions_uniforme === 'object' && r.seleccions_uniforme ? r.seleccions_uniforme :
                          parseJSON(r.seleccionsUniforme || r.seleccions_uniforme || '{}'),

      preuCalculat: Number(r.preuCalculat !== undefined ? r.preuCalculat : (r.preu_calculat || r.preucalculat || 0)),
      teDomasBalco: r.teDomasBalco !== undefined ? !!r.teDomasBalco : !!(r.te_domas_balco || r.tedomasbalco),
      teMocadorsExtra: Number(r.teMocadorsExtra !== undefined ? r.teMocadorsExtra : (r.te_mocadors_extra || r.temocadorsextra || 0)),

      pagaments: (() => {
        const rawP = r.pagaments !== undefined ? r.pagaments : (r.pagaments_registrats !== undefined ? r.pagaments_registrats : undefined);
        if (Array.isArray(rawP)) {
          return rawP.filter(isValidPagament);
        }
        if (typeof rawP === 'string' && rawP.trim()) {
          try {
            const parsed = JSON.parse(rawP);
            if (Array.isArray(parsed)) {
              return parsed.filter(isValidPagament);
            }
          } catch {
            return undefined;
          }
        }
        return undefined;
      })(),

      estatPagament: estatPagament as any,
      metodePagament: r.metodePagament || r.metode_pagament || r.metodepagament || null,
      estatDni: estatDni as any,
      entregaMaterial: entregaMaterial as any,
      estatInscripcio,
      posicioGlobal: r.posicioGlobal !== undefined ? Number(r.posicioGlobal) : (r.posicio_global !== undefined ? Number(r.posicio_global) : undefined),
      bandera: r.bandera !== undefined ? Number(r.bandera) : 0,

      // Mail delivery status tracking
      mailEnviat: r.mailEnviat !== undefined ? Boolean(r.mailEnviat)
        : (r.mail_enviat !== undefined ? Boolean(r.mail_enviat)
        : (rawRespostes.mailEnviat !== undefined ? Boolean(rawRespostes.mailEnviat)
        : (rawRespostes.estatCorreu === 'enviat'))),
      mailData: r.mailData || r.mail_data || rawRespostes.mailData || rawRespostes.dataUltimCorreu || undefined,
      mailError: r.mailError || r.mail_error || rawRespostes.mailError || undefined,
      mailEstat: (() => {
        const val = r.mailEstat || r.mail_estat || rawRespostes.mailEstat;
        if (val) {
          const s = String(val).toLowerCase();
          return s === 'enviat' ? 'enviat' : (s === 'fallat' ? 'fallat' : 'pendent');
        }
        if (rawRespostes.estatCorreu === 'enviat' || r.mail_enviat === true || r.mailEnviat === true) return 'enviat';
        if (rawRespostes.estatCorreu === 'fallat' || r.mail_error || rawRespostes.mailError) return 'fallat';
        return 'pendent';
      })(),

      creadoEn: String(r.creadoEn || r.creado_en || r.created_at || new Date().toISOString()),
      actualizadoEn: String(r.actualizadoEn || r.actualizado_en || r.updated_at || new Date().toISOString())
    };
  });
}

const CAMEL_COLUMNS = "id, codiSeguiment, categoria, c1Nom, c1Cognoms, c1Email, c1Telefon, c1Talla, c1DniUrl, c1EsMenor, c1TutorNom, c1TutorCognoms, c1TutorDni, c1TutorTelefon, c1UniformeTipus, c2Nom, c2Cognoms, c2Email, c2Telefon, c2Talla, c2DniUrl, c2EsMenor, c2TutorNom, c2TutorCognoms, c2TutorDni, c2TutorTelefon, c2UniformeTipus, respostesCuestionari, seleccionsUniforme, preuCalculat, teDomasBalco, teMocadorsExtra, pagaments, estatPagament, metodePagament, estatDni, entregaMaterial, estat_inscripcio, posicio_global, bandera, creadoEn, actualizadoEn";

const CAMEL_COLUMNS_NO_DNI = "id, codiSeguiment, categoria, c1Nom, c1Cognoms, c1Email, c1Telefon, c1Talla, c1EsMenor, c1TutorNom, c1TutorCognoms, c1TutorDni, c1TutorTelefon, c1UniformeTipus, c2Nom, c2Cognoms, c2Email, c2Telefon, c2Talla, c2EsMenor, c2TutorNom, c2TutorCognoms, c2TutorDni, c2TutorTelefon, c2UniformeTipus, respostesCuestionari, seleccionsUniforme, preuCalculat, teDomasBalco, teMocadorsExtra, pagaments, estatPagament, metodePagament, estatDni, entregaMaterial, estat_inscripcio, posicio_global, bandera, creadoEn, actualizadoEn";

const SNAKE_COLUMNS = "id, codi_seguiment, categoria, c1_nom, c1_cognoms, c1_email, c1_telefon, c1_talla, c1_dni_url, c1_es_menor, c1_tutor_nom, c1_tutor_cognoms, c1_tutor_dni, c1_tutor_telefon, c1_uniforme_tipus, c2_nom, c2_cognoms, c2_email, c2_telefon, c2_talla, c2_dni_url, c2_es_menor, c2_tutor_nom, c2_tutor_cognoms, c2_tutor_dni, c2_tutor_telefon, c2_uniforme_tipus, respostes_cuestionari, seleccions_uniforme, preu_calculat, te_domas_balco, te_mocadors_extra, estat_pagament, metode_pagament, estat_dni, entrega_material, estat_inscripcio, posicio_global, bandera, creado_en, actualizado_en";

export interface InscripcionesQueryResult {
  ok: boolean;
  table: string;
  data: Inscripcio[];
  count: number;
  error?: string | null;
  code?: string | null;
  details?: any;
}

export interface SaveInscripcionResult {
  ok: boolean;
  step?: string;
  id?: string;
  codiSeguiment?: string;
  error?: string;
  code?: string;
  details?: any;
  hint?: string;
  data?: any;
}

/**
 * Downloads lightweight metadata of inscriptions directly from Supabase (excluding highly heavy Base64 DNI blobs).
 * Reads directly from public.inscripciones using authoritative server API or direct Supabase client.
 * Returns both the normalized inscriptions array and detailed diagnostic metadata.
 */
export async function getSupabaseInscripcionesResult(): Promise<InscripcionesQueryResult> {
  const table = 'public.inscripciones';

  // 1. Authoritative API route reading directly from public.inscripciones with Service Role
  try {
    const adminToken = await getAdminAccessToken();
    const headers: Record<string, string> = {};
    if (adminToken) {
      headers['Authorization'] = `Bearer ${adminToken}`;
    }
    const apiRes = await fetch('/api/inscriptions?action=list', {
      headers,
      cache: 'no-store'
    });
    if (apiRes.ok) {
      const json = await apiRes.json();
      if (json && json.ok && Array.isArray(json.data)) {
        const parsed = parseInscripcionesRows(json.data);
        console.log('[Secretaría SELECT ok]:', {
          tabla: table,
          filasDevueltas: parsed.length,
          errorRealSupabase: null
        });
        return {
          ok: true,
          table,
          data: parsed,
          count: parsed.length,
          error: null
        };
      } else if (json && json.error) {
        console.warn('[Secretaría SELECT api error response]:', {
          tabla: table,
          errorRealSupabase: json.error,
          code: json.code
        });
      }
    }
  } catch (e: any) {
    console.warn("Could not fetch /api/inscriptions?action=list, attempting direct Supabase client query:", e?.message || e);
  }

  // 2. Direct Supabase Client Query from public.inscripciones
  if (!supabase) {
    const err = "El client de Supabase no està inicialitzat";
    console.error('[Secretaría SELECT error]:', { tabla: table, errorRealSupabase: err });
    return {
      ok: false,
      table,
      data: [],
      count: 0,
      error: err
    };
  }

  try {
    const { data, error } = await supabase
      .from('inscripciones')
      .select(CAMEL_COLUMNS_NO_DNI)
      .order('creadoEn', { ascending: false })
      .order('id', { ascending: true })
      .limit(3000);

    if (error) {
      console.error('[Secretaría SELECT error]:', {
        tabla: table,
        errorRealSupabase: {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        }
      });
      return {
        ok: false,
        table,
        data: [],
        count: 0,
        error: error.message || "Error desconegut consultant public.inscripciones",
        code: error.code,
        details: error.details
      };
    }

    const parsed = parseInscripcionesRows(data || []);
    console.log('[Secretaría SELECT ok]:', {
      tabla: table,
      filasDevueltas: parsed.length,
      errorRealSupabase: null
    });

    return {
      ok: true,
      table,
      data: parsed,
      count: parsed.length,
      error: null
    };
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.error('[Secretaría SELECT exception]:', {
      tabla: table,
      errorRealSupabase: msg
    });
    return {
      ok: false,
      table,
      data: [],
      count: 0,
      error: msg
    };
  }
}

export async function getSupabaseInscripciones(): Promise<Inscripcio[]> {
  const result = await getSupabaseInscripcionesResult();
  return result.data;
}

/**
 * Downloads a single inscription by ID with all details (including heavy binary DNI attachments).
 */
export async function getSupabaseInscripcionById(id: string): Promise<Inscripcio | null> {
  // Strategy 1: Server endpoint using Service Role (bypasses RLS issues for admin ficha)
  try {
    const adminToken = await getAdminAccessToken();
    const headers: Record<string, string> = {};
    if (adminToken) {
      headers['Authorization'] = `Bearer ${adminToken}`;
    }
    const res = await fetch(`/api/inscriptions?action=get&id=${encodeURIComponent(id)}`, {
      headers
    });
    if (res.ok) {
      const json = await res.json();
      if (json.ok && json.data) {
        return parseInscripcionesRows([json.data])[0] || null;
      }
    }
  } catch (apiErr) {
    console.warn("API get-by-id failed, falling back to direct client Supabase:", apiErr);
  }

  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('inscripciones')
      .select(CAMEL_COLUMNS)
      .eq('id', id)
      .maybeSingle();
      
    if (error || !data) {
      return null;
    }
    return parseInscripcionesRows([data])[0] || null;
  } catch (err) {
    console.error("Exception fetching single inscription details by ID:", err);
    return null;
  }
}

/**
 * Searches and retrieves a single inscription by tracking code (codiSeguiment) or UUID/ID.
 * Validates the format, queries Supabase securely, and returns the full parsed registration.
 */
export async function getSupabaseInscripcionByCodeOrId(codeOrId: string): Promise<Inscripcio | null> {
  if (!supabase || !codeOrId) return null;
  const clean = codeOrId.trim();
  if (!clean) return null;

  try {
    // 1. Try finding by codiSeguiment in 'inscripciones'
    let { data, error } = await supabase
      .from('inscripciones')
      .select(CAMEL_COLUMNS_NO_DNI)
      .ilike('codiSeguiment', clean)
      .maybeSingle();

    // 2. Try finding by id
    if (!data) {
      const resId = await supabase
        .from('inscripciones')
        .select(CAMEL_COLUMNS_NO_DNI)
        .eq('id', clean)
        .maybeSingle();
      data = resId.data;
    }

    if (data) {
      const parsed = parseInscripcionesRows([data])[0];
      return parsed || null;
    }
    return null;
  } catch (err) {
    console.error("Exception fetching inscription by code or ID:", err);
    return null;
  }
}


/**
 * Saves and updates a single inscription on the 'inscripciones' table (Supabase).
 * Uses the authoritative server API route (/api/inscriptions?action=create) with Service Role,
 * preventing RLS rejection and returning the real Supabase error if the INSERT fails.
 */
export async function saveSupabaseInscripcion(ins: Inscripcio): Promise<SaveInscripcionResult> {
  const contactEmail = (ins.emailContactoPareja || ins.c1Email || ins.c2Email || '').trim();
  const contactTelefon = (ins.telefonContactoPareja || ins.c1Telefon || ins.c2Telefon || '').trim();

  // 1. Authoritative primary route via backend server (uses Service Role to bypass RLS)
  try {
    const adminToken = await getAdminAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'Authorization': `Bearer ${adminToken}` } : {})
    };
    const apiRes = await fetch('/api/inscriptions?action=create', {
      method: 'POST',
      headers,
      body: JSON.stringify({ registration: ins })
    });

    const resJson = await apiRes.json().catch(() => null);

    if (apiRes.ok && resJson?.ok) {
      console.log(`[INSERT ok]: table public.inscripciones, id: ${resJson.id || ins.id}, codi: ${resJson.codiSeguiment || ins.codiSeguiment}, user: ${ins.c1Nom} & ${ins.c2Nom}`);
      return {
        ok: true,
        step: 'database_insert',
        id: resJson.id || ins.id,
        codiSeguiment: resJson.codiSeguiment || ins.codiSeguiment,
        data: resJson.data
      };
    }

    if (resJson && resJson.ok === false) {
      console.error("[INSERT error]:", {
        table: "public.inscripciones",
        step: resJson.step,
        message: resJson.error,
        code: resJson.code,
        details: resJson.details,
        hint: resJson.hint
      });
      return {
        ok: false,
        step: resJson.step || 'database_insert',
        error: resJson.error || "Error en guardar la inscripció a la base de dades.",
        code: resJson.code || String(apiRes.status),
        details: resJson.details,
        hint: resJson.hint
      };
    }
  } catch (netErr: any) {
    console.warn("Could not reach /api/inscriptions?action=create, trying direct client fallback:", netErr);
  }

  // 2. Direct client fallback (using public anonymous client to strictly adhere to anon_insert_inscripciones RLS)
  const insertClient = publicAnonSupabase || supabase;
  if (!insertClient) {
    return {
      ok: false,
      step: 'database_insert',
      error: "Supabase no està configurat ni disponible.",
      code: "NO_CLIENT"
    };
  }

  await logSupabaseWriteDiagnostic('inscripciones', `INSERT (id: ${ins.id}, codi: ${ins.codiSeguiment})`);

  try {
    const tableName = 'inscripciones';

    // Check if another inscription already exists with same email and same two members (Point 5)
    try {
      const norm = (s: string) => (s || '').trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ' ');
      const myEmail = contactEmail.toLowerCase();
      const safeEmailFilter = myEmail.replace(/["\\(),]/g, '');

      const { data: existingRows } = await insertClient
        .from(tableName)
        .select('c1Nom, c1Cognoms, c2Nom, c2Cognoms, c1Email, c2Email')
        .or(`c1Email.ilike."${safeEmailFilter}",c2Email.ilike."${safeEmailFilter}"`);

      const myC1 = `${norm(ins.c1Nom)} ${norm(ins.c1Cognoms)}`;
      const myC2 = `${norm(ins.c2Nom)} ${norm(ins.c2Cognoms)}`;

      const coupleAlreadyExists = (existingRows || []).some((r: any) => {
        const rEmail = (r.emailContactoPareja || r.c1Email || r.c2Email || '').trim().toLowerCase();
        if (rEmail !== myEmail) return false;
        const rC1 = `${norm(r.c1Nom)} ${norm(r.c1Cognoms)}`;
        const rC2 = `${norm(r.c2Nom)} ${norm(r.c2Cognoms)}`;
        return (
          (myC1 === rC1 && myC2 === rC2) ||
          (myC1 === rC2 && myC2 === rC1)
        );
      });

      if (coupleAlreadyExists) {
        return {
          ok: false,
          step: 'validation',
          error: "Aquesta parella ja consta inscrita amb aquest correu electrònic. Si necessiteu fer canvis, contacteu amb secretaria.",
          code: "COUPLE_ALREADY_REGISTERED"
        };
      }
    } catch (chkErr) {
      console.warn("Notice checking couple duplicate on direct client:", chkErr);
    }

    const enrichedRespostes = {
      ...(ins.respostesCuestionari || {}),
      emailContactoPareja: contactEmail,
      telefonContactoPareja: contactTelefon,
      mailEnviat: ins.mailEnviat !== undefined ? ins.mailEnviat : false,
      mailData: ins.mailData || null,
      mailError: ins.mailError || null,
      mailEstat: ins.mailEstat || 'pendent',
      estatCorreu: ins.mailEstat || 'pendent'
    };

    // Clean column mapping strictly adhering to public.inscripciones schema
    const insertRow: Record<string, any> = {
      id: ins.id,
      categoria: ins.categoria,
      c1Nom: ins.c1Nom,
      c1Cognoms: ins.c1Cognoms,
      c1Email: contactEmail,
      c1Telefon: contactTelefon,
      c1Talla: ins.c1Talla,
      c1DniUrl: ins.c1DniUrl && !ins.c1DniUrl.startsWith('data:') ? ins.c1DniUrl : null,
      c1EsMenor: Boolean(ins.c1EsMenor),
      c1TutorNom: ins.c1TutorNom || null,
      c1TutorCognoms: ins.c1TutorCognoms || null,
      c1TutorDni: ins.c1TutorDni || null,
      c1TutorTelefon: ins.c1TutorTelefon || null,
      c1UniformeTipus: ins.c1UniformeTipus || null,
      c2Nom: ins.c2Nom,
      c2Cognoms: ins.c2Cognoms,
      c2Email: contactEmail,
      c2Telefon: contactTelefon,
      c2Talla: ins.c2Talla,
      c2DniUrl: ins.c2DniUrl && !ins.c2DniUrl.startsWith('data:') ? ins.c2DniUrl : null,
      c2EsMenor: Boolean(ins.c2EsMenor),
      c2TutorNom: ins.c2TutorNom || null,
      c2TutorCognoms: ins.c2TutorCognoms || null,
      c2TutorDni: ins.c2TutorDni || null,
      c2TutorTelefon: ins.c2TutorTelefon || null,
      c2UniformeTipus: ins.c2UniformeTipus || null,
      respostesCuestionari: enrichedRespostes,
      seleccionsUniforme: ins.seleccionsUniforme || {},
      preuCalculat: Number(ins.preuCalculat || 0),
      teDomasBalco: Boolean(ins.teDomasBalco),
      teMocadorsExtra: Number(ins.teMocadorsExtra || 0),
      estatPagament: ins.estatPagament || 'PENDENT',
      metodePagament: ins.metodePagament || null,
      estatDni: ins.estatDni || 'PENDENT',
      entregaMaterial: ins.entregaMaterial || 'PENDENT',
      estat_inscripcio: ins.estatInscripcio || 'obertes',
      bandera: typeof ins.bandera === 'number' ? ins.bandera : 0,
      creadoEn: ins.creadoEn || new Date().toISOString(),
      actualizadoEn: ins.actualizadoEn || new Date().toISOString()
    };

    if (ins.codiSeguiment && ins.codiSeguiment.trim()) {
      insertRow.codiSeguiment = ins.codiSeguiment.trim();
    }

    const response = await insertClient
      .from(tableName)
      .insert(insertRow);

    if (!response.error) {
      // Read the trigger-assigned canonical code and position (Point 4)
      let finalCode = ins.codiSeguiment || '';
      let finalPos: number | undefined = undefined;
      try {
        const { data: rowCheck } = await insertClient
          .from(tableName)
          .select('codiSeguiment, codi_seguiment, posicio_global')
          .eq('id', ins.id)
          .maybeSingle();
        if (rowCheck) {
          finalCode = (rowCheck.codiSeguiment || rowCheck.codi_seguiment || finalCode).trim();
          finalPos = rowCheck.posicio_global;
        }
      } catch {}

      console.log(`[INSERT ok]: table public.inscripciones, id: ${ins.id}, codi: ${finalCode}, user: ${ins.c1Nom} & ${ins.c2Nom}`);
      return {
        ok: true,
        step: 'database_insert',
        id: ins.id,
        codiSeguiment: finalCode,
        details: { posicioGlobal: finalPos }
      };
    }

    console.error("[INSERT error]:", {
      table: "public.inscripciones",
      message: response.error.message,
      code: response.error.code,
      details: response.error.details,
      hint: response.error.hint
    });

    return {
      ok: false,
      step: 'database_insert',
      error: response.error.message,
      code: response.error.code,
      details: response.error.details,
      hint: response.error.hint
    };
  } catch (err: any) {
    console.error("[INSERT error]: Exception saving inscription to Supabase:", err);
    return {
      ok: false,
      step: 'database_insert',
      error: err?.message || "Excepció no controlada registrant a Supabase.",
      code: err?.code || "UNEXPECTED_ERROR"
    };
  }
}

/**
 * Updates an existing inscription in public.inscripciones.
 */
export async function updateSupabaseInscripcion(
  ins: Partial<Inscripcio> & { id: string },
  changedFields?: Record<string, any>
): Promise<{ ok: boolean; error?: string; code?: string; data?: any }> {
  const summary = getPaymentSummary(ins as any);
  const derivedEstat = derivedEstatPagament(summary);
  const derivedMetode = derivedMetodePagament(ins.pagaments);
  const pagamentsPayload = ins.pagaments || [];

  const contactEmailVal = ins.emailContactoPareja !== undefined ? ins.emailContactoPareja : (ins.c1Email || ins.c2Email || '');
  const contactTelefonVal = ins.telefonContactoPareja !== undefined ? ins.telefonContactoPareja : (ins.c1Telefon || ins.c2Telefon || '');

  const updatesPayload: Record<string, any> = changedFields ? { ...changedFields } : {
    codiSeguiment: ins.codiSeguiment,
    categoria: ins.categoria,
    c1Nom: ins.c1Nom,
    c1Cognoms: ins.c1Cognoms,
    c1Email: contactEmailVal,
    c1Telefon: contactTelefonVal,
    c1Talla: ins.c1Talla,
    c1UniformeTipus: ins.c1UniformeTipus,
    c1TutorNom: ins.c1TutorNom,
    c1TutorCognoms: ins.c1TutorCognoms,
    c1TutorDni: ins.c1TutorDni,
    c1TutorTelefon: ins.c1TutorTelefon,
    c2Nom: ins.c2Nom,
    c2Cognoms: ins.c2Cognoms,
    c2Email: contactEmailVal,
    c2Telefon: contactTelefonVal,
    c2Talla: ins.c2Talla,
    c2UniformeTipus: ins.c2UniformeTipus,
    c2TutorNom: ins.c2TutorNom,
    c2TutorCognoms: ins.c2TutorCognoms,
    c2TutorDni: ins.c2TutorDni,
    c2TutorTelefon: ins.c2TutorTelefon,
    preuCalculat: ins.preuCalculat,
    pagaments: pagamentsPayload,
    estatPagament: derivedEstat,
    metodePagament: derivedMetode,
    estatDni: ins.estatDni,
    entregaMaterial: ins.entregaMaterial,
    estat_inscripcio: ins.estatInscripcio,
    bandera: ins.bandera,
    actualizadoEn: new Date().toISOString()
  };

  if (ins.respostesCuestionari && !changedFields?.respostesCuestionari) {
    updatesPayload.respostesCuestionari = ins.respostesCuestionari;
  }
  if (ins.seleccionsUniforme && !changedFields?.seleccionsUniforme) {
    updatesPayload.seleccionsUniforme = ins.seleccionsUniforme;
  }

  // Ensure extresSeleccionats is never sent as a top-level column; merge into respostesCuestionari
  if (updatesPayload.extresSeleccionats !== undefined || updatesPayload.extres_seleccionats !== undefined) {
    const extVal = updatesPayload.extresSeleccionats !== undefined ? updatesPayload.extresSeleccionats : updatesPayload.extres_seleccionats;
    delete updatesPayload.extresSeleccionats;
    delete updatesPayload.extres_seleccionats;
    const currentResp = updatesPayload.respostesCuestionari || ins.respostesCuestionari || {};
    updatesPayload.respostesCuestionari = {
      ...(typeof currentResp === 'object' && currentResp !== null ? currentResp : {}),
      extresSeleccionats: extVal
    };
  }

  // Sanitize non-existent top-level columns before sending to Supabase
  delete updatesPayload.id;
  delete updatesPayload.emailContactoPareja;
  delete updatesPayload.telefonContactoPareja;
  delete updatesPayload.c1Vol;
  delete updatesPayload.c2Vol;
  delete updatesPayload.clavells;
  delete updatesPayload.corbati;
  delete updatesPayload.extresSeleccionats;
  delete updatesPayload.extres_seleccionats;

  try {
    const adminToken = await getAdminAccessToken();
    const authHeaders: Record<string, string> = adminToken ? { 'Authorization': `Bearer ${adminToken}` } : {};
    const postHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      ...authHeaders
    };
    const apiRes = await fetch(`/api/inscriptions?action=update&id=${encodeURIComponent(ins.id)}`, {
      method: "POST",
      headers: postHeaders,
      body: JSON.stringify({
        id: ins.id,
        updates: updatesPayload
      })
    });

    const data = await apiRes.json().catch(() => null);
    if (apiRes.ok && data?.ok) {
      return { ok: true, data: data.data };
    }
    if (data && data.ok === false) {
      return { ok: false, error: data.error, code: data.code };
    }
    if (!apiRes.ok) {
      return { ok: false, error: data?.error || `Error ${apiRes.status}`, code: data?.code };
    }
  } catch (err: any) {
    console.warn("API update failed with network error, trying direct Supabase client:", err);
  }

  if (!supabase) return { ok: false, error: "Supabase no disponible" };

  const { data: directData, error } = await supabase
    .from("inscripciones")
    .update(updatesPayload)
    .eq("id", ins.id)
    .select('id, codiSeguiment, categoria, c1Nom, c1Cognoms, c1Email, c1Telefon, c1Talla, c1EsMenor, c1TutorNom, c1TutorCognoms, c1TutorDni, c1TutorTelefon, c1UniformeTipus, c2Nom, c2Cognoms, c2Email, c2Telefon, c2Talla, c2EsMenor, c2TutorNom, c2TutorCognoms, c2TutorDni, c2TutorTelefon, c2UniformeTipus, respostesCuestionari, seleccionsUniforme, preuCalculat, teDomasBalco, teMocadorsExtra, pagaments, estatPagament, metodePagament, estatDni, entregaMaterial, estat_inscripcio, posicio_global, bandera, creadoEn, actualizadoEn')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message, code: error.code };
  }

  return { ok: true, data: directData };
}

export async function deleteSupabaseInscripcion(id: string): Promise<boolean> {
  try {
    const adminToken = await getAdminAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'Authorization': `Bearer ${adminToken}` } : {})
    };
    const res = await fetch('/api/inscriptions?action=delete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ id })
    });
    if (res.ok) {
      const json = await res.json();
      if (json.ok) return true;
    }
  } catch (e) {
    console.warn("API delete route unavailable, falling back to direct client:", e);
  }

  if (!supabase) return false;
  await logSupabaseWriteDiagnostic('inscripciones', `DELETE (id: ${id})`);
  try {
    let response = await supabase
      .from('inscripciones')
      .delete()
      .eq('id', id);
    if (!response.error) return true;
    console.error(`[Supabase Write Error] Taula: 'inscripciones', Operació: DELETE (id: ${id}), Error complet:`, response.error);
    
    // Fallback Catalan
    response = await supabase
      .from('inscripcions')
      .delete()
      .eq('id', id);
    if (response.error) {
      console.error("[Supabase Write Error] Fallback 'inscripcions' DELETE també ha fallat:", response.error);
    }
    return !response.error;
  } catch(e) {
    console.error("Exception deleting inscription from Supabase:", e);
    return false;
  }
}

/**
 * Mass deletes multiple inscriptions by ID.
 */
export async function deleteMultipleSupabaseInscripciones(ids: string[]): Promise<boolean> {
  if (!supabase) return false;
  await logSupabaseWriteDiagnostic('inscripciones', `DELETE MULTIPLE (${ids.length} registres)`);
  try {
    let response = await supabase
      .from('inscripciones')
      .delete()
      .in('id', ids);
    if (!response.error) return true;
    console.error("[Supabase Write Error] Taula: 'inscripciones', Operació: DELETE MULTIPLE, Error complet:", response.error);
    
    // Fallback Catalan
    response = await supabase
      .from('inscripcions')
      .delete()
      .in('id', ids);
    if (response.error) {
      console.error("[Supabase Write Error] Fallback 'inscripcions' DELETE MULTIPLE també ha fallat:", response.error);
    }
    return !response.error;
  } catch(e) {
    console.error("Exception deleting multi inscriptions from Supabase:", e);
    return false;
  }
}

/**
 * Deletes all registrations completely.
 */
export async function clearAllSupabaseInscripciones(): Promise<boolean> {
  if (!supabase) return false;
  await logSupabaseWriteDiagnostic('inscripciones', 'DELETE ALL');
  try {
    let response = await supabase
      .from('inscripciones')
      .delete()
      .neq('id', '_dummy_placeholder_id_string_that_does_not_exist_');
    if (!response.error) return true;
    console.error("[Supabase Write Error] Taula: 'inscripciones', Operació: DELETE ALL, Error complet:", response.error);
    
    // Fallback Catalan
    response = await supabase
      .from('inscripcions')
      .delete()
      .neq('id', '_dummy_placeholder_id_string_that_does_not_exist_');
    if (response.error) {
      console.error("[Supabase Write Error] Fallback 'inscripcions' DELETE ALL també ha fallat:", response.error);
    }
    return !response.error;
  } catch(e) {
    console.error("Exception clearing inscriptions from Supabase:", e);
    return false;
  }
}

/**
 * Reads the current authenticated user's authoritative role from public.profiles.
 * Returns 'admin', 'staff', or null.
 */
export async function getCurrentUserRole(userId?: string): Promise<'admin' | 'staff' | null> {
  if (!supabase) return null;
  try {
    let targetId = userId;
    if (!targetId) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      targetId = user.id;
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', targetId)
      .maybeSingle();

    if (!error && profile) {
      if (profile.role === 'admin') return 'admin';
      if (profile.role === 'staff') return 'staff';
    }

    return null;
  } catch (err) {
    console.warn("Failed checking user profile role:", err);
    return null;
  }
}

/**
 * Checks if the current authenticated user has the 'admin' role in public.profiles.
 * Authenticated alone does NOT mean admin.
 */
export async function checkCurrentUserIsAdmin(userId?: string): Promise<boolean> {
  const role = await getCurrentUserRole(userId);
  return role === 'admin';
}

// In-memory cache of signed DNI URLs (valid for 50 minutes, inside the 60-minute signature TTL)
const dniSignedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const DNI_URL_CACHE_TTL_MS = 50 * 60 * 1000;

/**
 * Resolves a signed URL for a protected DNI stored in the private 'dnis' bucket.
 * Uses server-side endpoint with service role credentials first, with fallback to client SDK.
 * Caches signed URLs in memory while valid (50 min) to avoid redundant re-signing egress.
 */
export async function getDniSignedUrl(pathOrUrl: string): Promise<string> {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // If already an external non-supabase storage URL, return it
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const isSupabaseDniStorage = trimmed.includes('/storage/v1/object/') && trimmed.includes('/dnis/');
    if (!isSupabaseDniStorage) {
      return trimmed;
    }
  }

  const cleanPath = trimmed
    .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/(?:public|sign)\/dnis\//, '')
    .replace(/^storage:\/\/dnis\//, '')
    .replace(/^dnis\//, '');

  const cached = dniSignedUrlCache.get(cleanPath);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.url;
  }

  // 1. Try server endpoint first (uses service role, generates secure 1-hour signed URL)
  try {
    const adminToken = await getAdminAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(adminToken ? { 'Authorization': `Bearer ${adminToken}` } : {})
    };
    const res = await fetch('/api/inscriptions?action=signed-dni-url', {
      method: 'POST',
      headers,
      body: JSON.stringify({ path: trimmed })
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok && json.signedUrl) {
        dniSignedUrlCache.set(cleanPath, {
          url: json.signedUrl,
          expiresAt: Date.now() + DNI_URL_CACHE_TTL_MS
        });
        return json.signedUrl;
      }
    }
  } catch {
    // fallback to client SDK
  }

  // 2. Client SDK fallback
  if (supabase) {
    try {
      const { data, error } = await supabase.storage.from('dnis').createSignedUrl(cleanPath, 3600);
      if (!error && data?.signedUrl) {
        dniSignedUrlCache.set(cleanPath, {
          url: data.signedUrl,
          expiresAt: Date.now() + DNI_URL_CACHE_TTL_MS
        });
        return data.signedUrl;
      }
    } catch (e) {
      console.warn("Could not create signed URL for DNI via client SDK:", e);
    }
  }

  return trimmed;
}

export interface SistemaConfigItem {
  clau: string;
  valor: any;
}

/**
 * Fetches configuration records from the 'sistema_config' table selecting only needed columns
 * (never select('*')) and caches in memory + sessionStorage with 5-minute TTL.
 */
export async function fetchSistemaConfig(): Promise<SistemaConfigItem[]> {
  const sanitizeCategoryText = (key: string, fallback: string): string => {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        if (/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(stored)) {
          localStorage.setItem(key, fallback);
          return fallback;
        }
        return stored;
      }
    } catch {}
    return fallback;
  };

  const defaults: SistemaConfigItem[] = [
    { 
      clau: 'descripcio_parella_adulta_ca', 
      valor: { text: sanitizeCategoryText('descripcio_parella_adulta_ca', "Per a majors de 18 anys [Criteri 16-17 anys pendent de confirmació per la Junta].") } 
    },
    { 
      clau: 'descripcio_parella_adulta_es', 
      valor: { text: sanitizeCategoryText('descripcio_parella_adulta_es', "Para mayores de 18 años [Criterio 16-17 años pendiente de confirmación por la Junta].") } 
    },
    { 
      clau: 'descripcio_parella_juvenil_ca', 
      valor: { text: sanitizeCategoryText('descripcio_parella_juvenil_ca', "Per a parelles de 14 a 17 anys amb autorització del tutor/a legal.") } 
    },
    { 
      clau: 'descripcio_parella_juvenil_es', 
      valor: { text: sanitizeCategoryText('descripcio_parella_juvenil_es', "Para parejas de 14 a 17 años con autorización del tutor/a legal.") } 
    },
    { 
      clau: 'armilla_opcional', 
      valor: { opcional: localStorage.getItem('armilla_opcional') === 'true' } 
    },
  ];

  const now = Date.now();
  if (sistemaConfigCache && now < sistemaConfigCache.expiresAt) {
    return sistemaConfigCache.items;
  }

  if (typeof sessionStorage !== 'undefined') {
    try {
      const cachedRaw = sessionStorage.getItem(SISTEMA_CONFIG_SESSION_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now && Array.isArray(parsed.items)) {
          sistemaConfigCache = { items: parsed.items, expiresAt: parsed.expiresAt };
          return parsed.items;
        }
      }
    } catch {}
  }

  if (!supabase) {
    return defaults;
  }

  try {
    const { data, error } = await supabase
      .from('sistema_config')
      .select('clau, valor, key, value');
    if (!error && data && data.length > 0) {
      const items: SistemaConfigItem[] = data.map((row: any) => {
        const clau = row.clau || row.key;
        let valor = row.valor !== undefined ? row.valor : row.value;
        if (typeof valor === 'string') {
          try { valor = JSON.parse(valor); } catch {}
        }
        return { clau, valor };
      });
      const expiresAt = Date.now() + SETTINGS_CACHE_TTL_MS;
      sistemaConfigCache = { items, expiresAt };
      try {
        sessionStorage.setItem(SISTEMA_CONFIG_SESSION_KEY, JSON.stringify({ items, expiresAt }));
      } catch {}
      return items;
    }
  } catch (err) {
    console.warn("Could not fetch sistema_config directly:", err);
  }

  return defaults;
}

/**
 * Saves a single configuration record to 'sistema_config' (and synchronizes with 'settings' and localStorage).
 */
export async function saveSistemaConfigItem(clau: string, valor: any): Promise<boolean> {
  try {
    // Invalidate sistema_config TTL cache so subsequent reads see fresh data
    sistemaConfigCache = null;
    try { sessionStorage.removeItem(SISTEMA_CONFIG_SESSION_KEY); } catch {}

    if (typeof valor === 'object' && valor !== null && valor.text) {
      localStorage.setItem(clau, valor.text);
    } else if (typeof valor === 'object' && valor !== null && valor.opcional !== undefined) {
      localStorage.setItem(clau, String(valor.opcional));
    } else if (typeof valor === 'string') {
      localStorage.setItem(clau, valor);
    }

    if (!supabase) return true;

    // Diagnòstic abans d'escriure a 'sistema_config'
    await logSupabaseWriteDiagnostic('sistema_config', `UPSERT (clau: ${clau})`);

    const payload = {
      clau,
      valor,
      key: clau,
      value: valor
    };

    const { error } = await supabase
      .from('sistema_config')
      .upsert(payload, { onConflict: 'clau' });

    if (error) {
      console.error(`[Supabase Write Error] Taula: 'sistema_config', Operació: UPSERT (clau: ${clau}), Error complet:`, error);
      const { error: err2 } = await supabase
        .from('sistema_config')
        .upsert({ clau, valor }, { onConflict: 'clau' });
      if (err2) {
        console.error(`[Supabase Write Error] Taula: 'sistema_config', Fallback UPSERT (clau: ${clau}), Error complet:`, err2);
      }
    }

    // Also synchronize to settings table for backward compatibility
    await saveSupabaseSetting(clau, typeof valor === 'object' ? JSON.stringify(valor) : valor);
    return true;
  } catch (e) {
    console.warn(`Exception saving sistema_config item [${clau}]:`, e);
    return false;
  }
}

/**
 * Reads the dress code video URL strictly from Supabase ('sistema_config' or 'settings' table)
 * selecting only the matching key and caching with 5-minute TTL.
 */
export async function getCodigoVestimentaUrl(bypassCache: boolean = false): Promise<string> {
  if (!bypassCache) {
    const cached = getValidCachedSetting('codigo_vestimenta_url');
    if (cached.hit && cached.value !== NOT_FOUND_MARKER) {
      return cached.value || '';
    }
  }

  let url = '';

  // 1. Try 'sistema_config' table first (targeted filter, no select('*'))
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('sistema_config')
        .select('clau, valor, key, value')
        .or('clau.eq.codigo_vestimenta_url,key.eq.codigo_vestimenta_url');

      if (!error && data && data.length > 0) {
        const row = data[0];
        let val = row.valor !== undefined ? row.valor : row.value;
        if (typeof val === 'string') {
          try {
            const parsed = JSON.parse(val);
            if (typeof parsed === 'string') val = parsed;
            else if (parsed && typeof parsed === 'object') {
              val = parsed.url || parsed.text || parsed.valor || parsed.value || val;
            }
          } catch {
            // plain string
          }
        } else if (val && typeof val === 'object') {
          val = val.url || val.text || val.valor || val.value || '';
        }
        if (typeof val === 'string' && val.trim()) {
          url = val.trim();
        }
      }
    } catch (err) {
      console.warn('[getCodigoVestimentaUrl] Error reading from sistema_config:', err);
    }
  }

  // 2. Try 'settings' table if not found yet
  if (!url && supabase) {
    try {
      const settingVal = await getSupabaseSetting<any>('codigo_vestimenta_url', '', bypassCache);
      if (typeof settingVal === 'string' && settingVal.trim()) {
        url = settingVal.trim();
      } else if (settingVal && typeof settingVal === 'object') {
        const extracted = (settingVal.url || settingVal.text || settingVal.valor || settingVal.value || '').trim();
        if (extracted) url = extracted;
      }
    } catch (err) {
      console.warn('[getCodigoVestimentaUrl] Error reading from settings:', err);
    }
  }

  // 3. Fallback to localStorage if still not found
  if (!url) {
    try {
      if (typeof localStorage !== 'undefined') {
        const local = localStorage.getItem('codigo_vestimenta_url');
        if (local && typeof local === 'string' && local.trim()) {
          let clean = local.trim();
          if (clean.startsWith('"') && clean.endsWith('"')) {
            try { clean = JSON.parse(clean); } catch {}
          }
          if (clean && typeof clean === 'string' && clean.trim()) {
            url = clean.trim();
          }
        }
      }
    } catch {}
  }

  // If found anywhere, synchronize to localStorage and TTL cache
  if (url) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('codigo_vestimenta_url', url);
      }
    } catch {}
    setCachedSetting('codigo_vestimenta_url', url);
  } else {
    url = 'https://vimeo.com/1207785599';
    setCachedSetting('codigo_vestimenta_url', url);
  }

  return url;
}

/**
 * Saves the dress code video URL simultaneously into Supabase ('sistema_config' and 'settings')
 * and localStorage, broadcasting the change to all open views.
 */
export async function saveCodigoVestimentaUrl(url: string): Promise<boolean> {
  const trimmed = (url || '').trim();

  // 1. Always update TTL cache immediately
  setCachedSetting('codigo_vestimenta_url', trimmed);
  sistemaConfigCache = null;
  try { sessionStorage.removeItem(SISTEMA_CONFIG_SESSION_KEY); } catch {}

  // 2. Always update localStorage immediately
  try {
    if (typeof localStorage !== 'undefined') {
      if (trimmed) {
        localStorage.setItem('codigo_vestimenta_url', trimmed);
      } else {
        localStorage.removeItem('codigo_vestimenta_url');
      }
    }
  } catch {}

  let success = false;

  // 3. Save to 'sistema_config' table
  if (supabase) {
    try {
      await logSupabaseWriteDiagnostic('sistema_config', `UPSERT (codigo_vestimenta_url: ${trimmed})`);
      const payload: any = {
        clau: 'codigo_vestimenta_url',
        valor: trimmed,
        key: 'codigo_vestimenta_url',
        value: trimmed
      };
      const { error: err1 } = await supabase
        .from('sistema_config')
        .upsert(payload, { onConflict: 'clau' });

      if (!err1) {
        success = true;
      } else {
        const { error: err2 } = await supabase
          .from('sistema_config')
          .upsert({ clau: 'codigo_vestimenta_url', valor: trimmed });
        if (!err2) success = true;
      }
    } catch (err) {
      console.warn('[saveCodigoVestimentaUrl] Error saving to sistema_config:', err);
    }

    // 4. Save to 'settings' table
    try {
      const sOk = await saveSupabaseSetting('codigo_vestimenta_url', trimmed);
      if (sOk) success = true;
    } catch (err) {
      console.warn('[saveCodigoVestimentaUrl] Error saving to settings:', err);
    }
  } else {
    success = true;
  }

  // 5. Broadcast custom event
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('codigoVestimentaChanged', { detail: trimmed }));
  }

  return success;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  name: string;
  nombre?: string;
  role: 'admin' | 'staff';
  rol?: 'admin' | 'staff';
  created_at: string;
  fecha_creacion?: string;
  updated_at?: string;
  last_sign_in_at?: string | null;
  actiu: boolean;
  estado?: 'actiu' | 'inactiu';
  isCurrentCaller?: boolean;
}

/**
 * Gets the current Supabase session access token for authenticated requests to /api/admin/*
 */
export async function getAdminAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  } catch (e) {
    console.warn("Failed retrieving access token:", e);
    return null;
  }
}

/**
 * Safely executes a fetch request expecting a JSON response.
 * Strictly verifies response.ok and Content-Type before executing any JSON parsing.
 * Extracts text first to avoid syntax errors like "Unexpected token < in JSON at position 0"
 * if the server returns HTML or plain text (e.g. FUNCTION_INVOCATION_FAILED).
 */
async function safeFetchJson<T = any>(
  url: string,
  options: RequestInit
): Promise<{ ok: boolean; status: number; data?: T; error?: string; rawBody?: string }> {
  try {
    const res = await fetch(url, options);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();

    // Check if the response is not JSON
    if (!contentType.includes('application/json')) {
      const snippet = rawText.trim().slice(0, 180).replace(/\s+/g, ' ');
      const isHtml = rawText.includes('<html') || rawText.includes('<!DOCTYPE') || rawText.includes('The page') || rawText.includes('FUNCTION_INVOCATION_FAILED');
      const errDetail = isHtml
        ? `El servidor ha retornat un error intern (HTTP ${res.status}): ${snippet || 'Servei no disponible'}`
        : `El servidor no ha retornat JSON (HTTP ${res.status}): "${snippet || 'buit'}"`;
      return {
        ok: false,
        status: res.status,
        rawBody: rawText,
        error: errDetail
      };
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch (parseErr: any) {
      const snippet = rawText.trim().slice(0, 160).replace(/\s+/g, ' ');
      return {
        ok: false,
        status: res.status,
        rawBody: rawText,
        error: `Error de format JSON en la resposta del servidor (HTTP ${res.status}): ${parseErr.message}. Contingut: "${snippet}"`
      };
    }

    // Check standard response errors (HTTP error or JSON payload with ok: false)
    if (!res.ok || parsed?.ok === false) {
      const serverErrMsg = parsed?.message || parsed?.error || `Error del servidor (HTTP ${res.status})`;
      return {
        ok: false,
        status: res.status,
        data: parsed,
        error: typeof serverErrMsg === 'string' ? serverErrMsg : JSON.stringify(serverErrMsg)
      };
    }

    return {
      ok: true,
      status: res.status,
      data: parsed
    };
  } catch (netErr: any) {
    return {
      ok: false,
      status: 0,
      error: `Error de connexió de xarxa amb '${url}': ${netErr?.message || String(netErr)}`
    };
  }
}

/**
 * Diagnostic health check for the admin module: GET /api/admin?action=health
 */
export async function checkAdminHealth(): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
  return safeFetchJson('/api/admin?action=health', { method: 'GET' });
}

/**
 * Fetches the real list of administrators and staff directly from the secure /api/admin?action=list endpoint
 * (which queries auth.users + public.profiles on the server).
 */
export async function fetchAdminUsers(): Promise<{ users: AdminUserRecord[]; error?: string }> {
  try {
    const token = await getAdminAccessToken();
    if (!token) {
      return { users: [], error: "No s'ha trobat cap sessió d'administrador activa (token no disponible)." };
    }

    const res = await safeFetchJson<{
      ok?: boolean;
      success?: boolean;
      data?: { users?: any[]; count?: number };
      users?: any[];
      error?: string;
      message?: string;
    }>('/api/admin?action=list', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!res.ok || !res.data) {
      return { users: [], error: res.error || `Error HTTP ${res.status} al sol·licitar /api/admin` };
    }

    const rawList: any[] = res.data.data?.users || res.data.users || (Array.isArray(res.data.data) ? res.data.data : []);

    const normalizedUsers: AdminUserRecord[] = rawList.map((u: any) => {
      const name = String(u.nombre || u.name || (u.email ? u.email.split('@')[0] : 'Usuari')).trim();
      const role: 'admin' | 'staff' = (u.rol === 'admin' || u.role === 'admin') ? 'admin' : 'staff';
      const isActiu = u.actiu !== undefined
        ? Boolean(u.actiu)
        : (u.estado === 'actiu' || u.estado === 'activo' || u.estado !== 'inactiu');

      return {
        id: String(u.id),
        email: String(u.email || ''),
        name,
        nombre: name,
        role,
        rol: role,
        created_at: u.created_at || u.fecha_creacion || '',
        fecha_creacion: u.fecha_creacion || u.created_at || '',
        updated_at: u.updated_at,
        last_sign_in_at: u.last_sign_in_at || null,
        actiu: isActiu,
        estado: isActiu ? 'actiu' : 'inactiu',
        isCurrentCaller: Boolean(u.isCurrentCaller)
      };
    });

    return { users: normalizedUsers };
  } catch (err: any) {
    console.error("fetchAdminUsers failed:", err);
    return { users: [], error: err?.message || "Error de connexió amb el servidor" };
  }
}

/**
 * Creates a new administrator or staff user securely via /api/admin?action=create.
 * Never stores or transmits the password outside of this protected API call.
 */
export async function createAdminUser(params: {
  nom: string;
  email: string;
  role: 'admin' | 'staff';
  password: string;
  confirmPassword: string;
}): Promise<{ success: boolean; user?: AdminUserRecord; error?: string }> {
  try {
    const token = await getAdminAccessToken();
    if (!token) {
      return { success: false, error: "Cal tenir una sessió activa d'administrador per donar d'alta personal." };
    }

    const res = await safeFetchJson<{
      ok?: boolean;
      success?: boolean;
      data?: { user?: any; message?: string };
      user?: any;
      error?: string;
      message?: string;
    }>('/api/admin?action=create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(params)
    });

    if (!res.ok || !res.data) {
      return { success: false, error: res.error || `Error HTTP ${res.status} al crear usuari` };
    }

    const rawUser = res.data.data?.user || res.data.user;
    if (!rawUser) {
      return { success: true };
    }

    const name = String(rawUser.nombre || rawUser.name || params.nom).trim();
    const role: 'admin' | 'staff' = (rawUser.rol === 'admin' || rawUser.role === 'admin' || params.role === 'admin') ? 'admin' : 'staff';
    const isActiu = rawUser.actiu !== undefined ? Boolean(rawUser.actiu) : true;

    const normalizedUser: AdminUserRecord = {
      id: String(rawUser.id),
      email: String(rawUser.email || params.email),
      name,
      nombre: name,
      role,
      rol: role,
      created_at: rawUser.created_at || rawUser.fecha_creacion || new Date().toISOString(),
      fecha_creacion: rawUser.fecha_creacion || rawUser.created_at || new Date().toISOString(),
      updated_at: rawUser.updated_at,
      last_sign_in_at: rawUser.last_sign_in_at || null,
      actiu: isActiu,
      estado: isActiu ? 'actiu' : 'inactiu',
      isCurrentCaller: false
    };

    return { success: true, user: normalizedUser };
  } catch (err: any) {
    console.error("createAdminUser failed:", err);
    return { success: false, error: err?.message || "Error de connexió en crear l'usuari" };
  }
}

/**
 * Updates an admin/staff user role via /api/admin?action=update.
 */
export async function updateAdminUserRole(
  id: string,
  role: 'admin' | 'staff'
): Promise<{ success: boolean; error?: string }> {
  try {
    const token = await getAdminAccessToken();
    if (!token) {
      return { success: false, error: "Cal tenir una sessió activa d'administrador." };
    }

    const res = await safeFetchJson<{ ok?: boolean; success?: boolean; error?: string; message?: string }>('/api/admin?action=update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ id, role, rol: role })
    });

    if (!res.ok) {
      return { success: false, error: res.error || `Error HTTP ${res.status} en actualitzar rol` };
    }

    return { success: true };
  } catch (err: any) {
    console.error("updateAdminUserRole failed:", err);
    return { success: false, error: err?.message || "Error de connexió en actualitzar el rol" };
  }
}

/**
 * Toggles an admin/staff user's active status via /api/admin?action=update.
 */
export async function toggleAdminUserActive(
  id: string,
  actiu: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const token = await getAdminAccessToken();
    if (!token) {
      return { success: false, error: "Cal tenir una sessió activa d'administrador." };
    }

    const res = await safeFetchJson<{ ok?: boolean; success?: boolean; error?: string; message?: string }>('/api/admin?action=update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ id, actiu, estado: actiu ? 'actiu' : 'inactiu' })
    });

    if (!res.ok) {
      return { success: false, error: res.error || `Error HTTP ${res.status} en actualitzar l'estat` };
    }

    return { success: true };
  } catch (err: any) {
    console.error("toggleAdminUserActive failed:", err);
    return { success: false, error: err?.message || "Error de connexió en actualitzar l'estat" };
  }
}

/**
 * Deletes an admin/staff user securely via /api/admin?action=delete.
 * Crucially, does NOT touch inscriptions or any event data.
 */
export async function deleteAdminUser(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const token = await getAdminAccessToken();
    if (!token) {
      return { success: false, error: "Cal tenir una sessió activa d'administrador." };
    }

    const res = await safeFetchJson<{ ok?: boolean; success?: boolean; error?: string; message?: string }>('/api/admin?action=delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ id })
    });

    if (!res.ok) {
      return { success: false, error: res.error || `Error HTTP ${res.status} en eliminar l'usuari` };
    }

    return { success: true };
  } catch (err: any) {
    console.error("deleteAdminUser failed:", err);
    return { success: false, error: err?.message || "Error de connexió en eliminar l'usuari" };
  }
}

export interface CategoryAdmissionStatus {
  admitted: number;
  waitlist: number;
  limit: number;
  full: boolean;
}

export interface InscriptionsCategoryStatus {
  adult: CategoryAdmissionStatus;
  juvenil: CategoryAdmissionStatus;
}

/**
 * Public endpoint helper to fetch admission counts and limits per category:
 * /api/inscriptions?action=category-status
 */
export async function fetchCategoryAdmissionStatus(): Promise<InscriptionsCategoryStatus | null> {
  try {
    const res = await fetch('/api/inscriptions?action=category-status');
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || (!json.adult && !json.ok)) return null;

    return {
      adult: {
        admitted: json.adult?.admitted ?? json.adult?.admitidas ?? json.adult?.admeses ?? 0,
        waitlist: json.adult?.waitlist ?? json.adult?.espera ?? 0,
        limit: json.adult?.limit ?? json.adult?.limite ?? 0,
        full: Boolean(json.adult?.full ?? json.adult?.lleno)
      },
      juvenil: {
        admitted: json.juvenil?.admitted ?? json.juvenil?.admitidas ?? json.juvenil?.admeses ?? 0,
        waitlist: json.juvenil?.waitlist ?? json.juvenil?.espera ?? 0,
        limit: json.juvenil?.limit ?? json.juvenil?.limite ?? 0,
        full: Boolean(json.juvenil?.full ?? json.juvenil?.lleno)
      }
    };
  } catch (err) {
    console.warn("fetchCategoryAdmissionStatus exception:", err);
    return null;
  }
}

