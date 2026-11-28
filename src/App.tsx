/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  ShieldCheck, 
  Compass, 
  Volume2, 
  HelpCircle,
  Megaphone,
  Facebook,
  Instagram,
  Terminal,
  Clock
} from 'lucide-react';

import { 
  Inscripcio, 
  SistemaConfig, 
  CategoriaParella, 
  EstatPagament, 
  EstatVerificacio, 
  EstatInscripcio,
  NoticiaXarxes,
  StaffMember,
  PreguntaDinamica
} from './types';
import { cargarPreguntes } from './api/questionnaireApi';

import { 
  CONFIG_INICIAL, 
  INSCRIPCIONS_INICIALS 
} from './data';

import { useLanguage } from './LanguageContext';
import { useActiveYear } from './hooks/useActiveYear';
import { useToast } from './hooks/useToast';
import { saveLogger } from './services/SaveLogger';

// Component imports
import PublicForm from './components/PublicForm';
import Confirmation from './components/Confirmation';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import AdminFicha from './components/AdminFicha';
import { AdminStatusPanel } from './components/AdminStatusPanel';
import AdminConfig from './components/AdminConfig';
import AdminScanner from './components/AdminScanner';
import NotificationFeed from './components/NotificationFeed';
import MobileRemoteScanner from './components/MobileRemoteScanner';
import PortadaPage, { PortadaConfig } from './components/PortadaPage';
import { PORTADA_CONFIG_DEFAULTS, ensureValidPortadaConfig } from './components/AdminPortada';
import Chatbot from './components/Chatbot';
import { 
  supabase,
  isSupabaseConfigured, 
  getSupabaseSetting, 
  preloadSupabaseSettings,
  saveSupabaseSetting, 
  getSupabaseInscripcionesResult,
  saveSupabaseInscripcion, 
  updateSupabaseInscripcion,
  deleteSupabaseInscripcion, 
  deleteMultipleSupabaseInscripciones, 
  clearAllSupabaseInscripciones,
  getCurrentUserRole,
  fetchAdminUsers
} from './supabaseClient';

interface SecretariaErrorBoundaryProps {
  children: React.ReactNode;
  fallbackMessage?: string;
  reloadText?: string;
}

interface SecretariaErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class SecretariaErrorBoundary extends React.Component<
  SecretariaErrorBoundaryProps,
  SecretariaErrorBoundaryState
> {
  constructor(props: SecretariaErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): SecretariaErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[Secretaría ErrorBoundary caught error]:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: undefined });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto my-12 p-8 bg-zinc-900 border border-zinc-800 rounded-2xl text-center shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-5 text-red-400">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-white mb-2">
            {this.props.fallbackMessage || "Hi ha hagut un error, torna a carregar"}
          </h2>
          <p className="text-zinc-400 text-sm mb-6 max-w-md mx-auto">
            {this.state.error?.message || "S'ha produït un error inesperat en el panell de secretaria."}
          </p>
          <button
            onClick={this.handleReload}
            className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl transition-all shadow-lg hover:shadow-amber-500/20 active:scale-95 inline-flex items-center gap-2 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {this.props.reloadText || "Torna a carregar"}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const { language, setLanguage, t } = useLanguage();
  const activeYear = useActiveYear();
  const { toasts, showToast, removeToast } = useToast();
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Portada Configuration State
  const [portadaConfig, setPortadaConfig] = useState<PortadaConfig>(() => {
    try {
      const saved = localStorage.getItem('tast_portada_config_2026');
      if (saved) {
        return ensureValidPortadaConfig(JSON.parse(saved), activeYear);
      }
    } catch (e) {}
    return ensureValidPortadaConfig(PORTADA_CONFIG_DEFAULTS, activeYear);
  });

  // Navigation Routing States
  // 'portada' | 'public' | 'confirmacio' | 'login' | 'admin-dashboard' | 'admin-ficha' | 'admin-config' | 'admin-scanner' | 'mobile-scanner'
  const [view, setView] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        if (searchParams.get('mode') === 'mobile-scanner' && searchParams.get('syncKey')) {
          return 'mobile-scanner';
        }
        const hash = window.location.hash;
        const path = window.location.pathname;
        if (hash === '#admin' || path === '/admin' || window.location.search.includes('admin=true')) {
          return 'login';
        }
      }
      const saved = localStorage.getItem('tast_portada_config_2026');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.activa === false) {
          return 'public';
        }
      }
    } catch (e) {}
    return 'portada';
  });
  const [mobileScannerSyncKey, setMobileScannerSyncKey] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('syncKey');
    }
    return null;
  });
  const [mobileScannerSessionId, setMobileScannerSessionId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return p.get('sessionId') || p.get('syncKey');
    }
    return null;
  });
  const [mobileScannerMobileId, setMobileScannerMobileId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('mobileId') || 'mob_1';
    }
    return null;
  });
  const [mobileScannerMobileName, setMobileScannerMobileName] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('mobileName') || 'Mòbil 1';
    }
    return null;
  });
  const [openPairingModalOnScanner, setOpenPairingModalOnScanner] = useState(false);
  const [activeScannedRecord, setActiveScannedRecord] = useState<Inscripcio | null>(null);
  const [previousAdminView, setPreviousAdminView] = useState<string>('admin-dashboard');
  const [scannerBackgroundActive, setScannerBackgroundActive] = useState(false);
  const [scannerConnectedCount, setScannerConnectedCount] = useState(0);
  const [pendingScans, setPendingScans] = useState<Inscripcio[]>([]);

  // React to URL changes (e.g. navigation or direct link clicks)
  useEffect(() => {
    const handleUrlChange = () => {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('mode') === 'mobile-scanner') {
        const k = searchParams.get('syncKey');
        const s = searchParams.get('sessionId') || k;
        const mid = searchParams.get('mobileId') || 'mob_1';
        const mname = searchParams.get('mobileName') || 'Mòbil 1';
        if (k) {
          setMobileScannerSyncKey(k);
          setMobileScannerSessionId(s);
          setMobileScannerMobileId(mid);
          setMobileScannerMobileName(mname);
          setView('mobile-scanner');
        }
      }
    };
    window.addEventListener('popstate', handleUrlChange);
    return () => window.removeEventListener('popstate', handleUrlChange);
  }, []);

  // Security cleanup on boot: purge any sensitive legacy tokens from localStorage
  useEffect(() => {
    localStorage.removeItem('tast_saved_password');
    localStorage.removeItem('tast_admin_session_2026');
    sessionStorage.removeItem('tast_admin_session_2026');
    localStorage.removeItem('tast_inscripcions_2026');
  }, []);

  // Load from Supabase on component mount
  useEffect(() => {
    async function loadConfigFromSupabase() {
      if (!isSupabaseConfigured) return;
      try {
        const dbConfig = await getSupabaseSetting<PortadaConfig | null>('tast_portada_config_2026', null);
        if (dbConfig) {
          const validated = ensureValidPortadaConfig(dbConfig, activeYear);
          setPortadaConfig(validated);
          // Auto route to public if the loaded Supabase landing page is set to inactive
          if (validated.activa === false && view === 'portada') {
            setView('public');
          }
        }
      } catch (err) {
        console.error("Failed to load Supabase settings:", err);
      }
    }
    loadConfigFromSupabase();
  }, [view, activeYear]);

  const [categoryQuotaStatus, setCategoryQuotaStatus] = useState<{
    adult?: { full: boolean };
    juvenil?: { full: boolean };
  } | null>(null);

  // Sync Portada state dynamically with localStorage & Supabase changes
  useEffect(() => {
    const loadCategoryStatus = async () => {
      try {
        const { fetchCategoryAdmissionStatus } = await import('./supabaseClient');
        const st = await fetchCategoryAdmissionStatus();
        if (st) {
          setCategoryQuotaStatus({
            adult: { full: st.adult.full },
            juvenil: { full: st.juvenil.full }
          });
        }
      } catch {}
    };

    loadCategoryStatus();

    const handlePortadaChange = () => {
      loadCategoryStatus();
      (async () => {
        try {
          if (isSupabaseConfigured) {
            await preloadSupabaseSettings([
              'tast_portada_config_2026',
              'categoria_adulta_estat',
              'categoria_juvenil_estat',
              'tast_config_2026'
            ], true);
            const [dbPortada, adultStatus, juvenilStatus, dbConfig] = await Promise.all([
              getSupabaseSetting<PortadaConfig | null>('tast_portada_config_2026', null, false),
              getSupabaseSetting<string | null>('categoria_adulta_estat', null, false),
              getSupabaseSetting<string | null>('categoria_juvenil_estat', null, false),
              getSupabaseSetting<SistemaConfig | null>('tast_config_2026', null, false),
            ]);
            if (dbPortada) {
              const validated = ensureValidPortadaConfig(dbPortada, activeYear);
              setPortadaConfig(validated);
            }
            setConfig(prev => ({
              ...prev,
              ...(dbConfig || {}),
              estatInscripcionsAdult: (adultStatus as any) || dbConfig?.estatInscripcionsAdult || prev.estatInscripcionsAdult,
              estatInscripcionsJuvenil: (juvenilStatus as any) || dbConfig?.estatInscripcionsJuvenil || prev.estatInscripcionsJuvenil,
            }));
            return;
          }
          
          const saved = localStorage.getItem('tast_portada_config_2026');
          if (saved) {
            const validated = ensureValidPortadaConfig(JSON.parse(saved), activeYear);
            setPortadaConfig(validated);
          }
          const localAdult = localStorage.getItem('categoria_adulta_estat') as any;
          const localJuvenil = localStorage.getItem('categoria_juvenil_estat') as any;
          if (localAdult || localJuvenil) {
            setConfig(prev => ({
              ...prev,
              estatInscripcionsAdult: localAdult || prev.estatInscripcionsAdult,
              estatInscripcionsJuvenil: localJuvenil || prev.estatInscripcionsJuvenil,
            }));
          }
        } catch (e) {
          console.warn("Handled error in handlePortadaChange:", e);
        }
      })().catch(err => console.warn("Unhandled promise catch in handlePortadaChange:", err));
    };
    window.addEventListener('portadaConfigChanged', handlePortadaChange);
    return () => {
      window.removeEventListener('portadaConfigChanged', handlePortadaChange);
    };
  }, []);

  // Persistence States
  const [config, setConfig] = useState<SistemaConfig>(CONFIG_INICIAL);
  const [inscripcions, setInscripcions] = useState<Inscripcio[]>([]);
  const [isLoadingInscripcions, setIsLoadingInscripcions] = useState<boolean>(false);
  const [inscripcionsError, setInscripcionsError] = useState<string | null>(null);
  const [noticies, setNoticies] = useState<NoticiaXarxes[]>([]);
  const [activeRegistration, setActiveRegistration] = useState<Inscripcio | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [userRole, setUserRole] = useState<'admin' | 'staff' | null>(null);

  // Practical guidance card hours state (marked pending until confirmed by Junta)
  const [hoursConfig, setHoursConfig] = useState({
    ca: "[Horari d'atenció i dates de recollida de materials: pendents de confirmació oficial per la Junta]",
    es: "[Horario de atención y fechas de recogida de materiales: pendientes de confirmación oficial por la Junta]"
  });

  const [emailLogo, setEmailLogo] = useState(() => localStorage.getItem('tast_email_logo') || "");

  useEffect(() => {
    const loadHoursAndLogo = () => {
      const savedCa = localStorage.getItem('tast_secretaria_hours_ca');
      const savedEs = localStorage.getItem('tast_secretaria_hours_es');
      setHoursConfig({
        ca: savedCa || "[Horari d'atenció i dates de recollida de materials: pendents de confirmació oficial per la Junta]",
        es: savedEs || "[Horario de atención y fechas de recogida de materiales: pendientes de confirmación oficial por la Junta]"
      });
      setEmailLogo(localStorage.getItem('tast_email_logo') || "");
    };
    loadHoursAndLogo();
    window.addEventListener('storage', loadHoursAndLogo);
    window.addEventListener('hoursConfigChanged', loadHoursAndLogo);
    window.addEventListener('localStorage', loadHoursAndLogo);
    return () => {
      window.removeEventListener('storage', loadHoursAndLogo);
      window.removeEventListener('hoursConfigChanged', loadHoursAndLogo);
      window.removeEventListener('localStorage', loadHoursAndLogo);
    };
  }, []);

  // Operations activity logs for demonstration realism inside iframe
  const [operationLogs, setOperationLogs] = useState<string[]>([]);

  useEffect(() => {
    setOperationLogs([
      language === 'ca' ? "Sistema de gestió El Tast inicialitzat correctament." : "Sistema de gestión El Tast inicializado correctamente.",
      language === 'ca' ? "Formulari públic de parelles preparat." : "Formulario público de parejas preparado."
    ]);
  }, [language]);

  // Check for mobile remote scanner sync request on mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const mode = params.get('mode');
      const syncKey = params.get('syncKey');
      if (mode === 'mobile-scanner' && syncKey) {
        setMobileScannerSyncKey(syncKey);
        setView('mobile-scanner');
        addLog(`S'ha iniciat el terminal mòbil d'escaneig síncron amb la clau: ${syncKey}`);
      }
    } catch (e) {
      console.error("Error parsing query params", e);
    }
  }, []);

  // Listen for configUpdated and sistemaConfigChanged events to update global config in real time
  useEffect(() => {
    const handleConfigUpdated = (e: any) => {
      if (e.detail) {
        setConfig(e.detail);
      }
    };
    window.addEventListener('configUpdated', handleConfigUpdated);
    window.addEventListener('sistemaConfigChanged', handleConfigUpdated);
    return () => {
      window.removeEventListener('configUpdated', handleConfigUpdated);
      window.removeEventListener('sistemaConfigChanged', handleConfigUpdated);
    };
  }, []);

  // Load and recover state from Supabase / LocalStorage on mount
  useEffect(() => {
    async function loadAllFromDatabase() {
      if (isSupabaseConfigured) {
        try {
          // 0. Single batched preload of all public app & form settings (cached 5 min in sessionStorage)
          await preloadSupabaseSettings([
            'tast_config_2026',
            'categoria_adulta_estat',
            'categoria_juvenil_estat',
            'tast_portada_config_2026',
            'tast_noticies_2026',
            'tast_email_logo',
            'tast_secretaria_hours_ca',
            'tast_secretaria_hours_es',
            'tast_nom_esdeveniment',
            'tast_direccio_esdeveniment',
            'categoria_adulta_desc_ca',
            'categoria_adulta_desc_es',
            'categoria_juvenil_desc_ca',
            'categoria_juvenil_desc_es',
          ], false);

          // 1. Fetch Global Config & Category Statuses (from cache populated above)
          const [dbConfig, adultStatus, juvenilStatus] = await Promise.all([
            getSupabaseSetting<SistemaConfig | null>('tast_config_2026', null),
            getSupabaseSetting<string | null>('categoria_adulta_estat', null),
            getSupabaseSetting<string | null>('categoria_juvenil_estat', null),
          ]);
          if (dbConfig) {
            const mergedConfig: SistemaConfig = {
              ...CONFIG_INICIAL,
              ...dbConfig,
              estatInscripcionsAdult: (adultStatus as any) || dbConfig.estatInscripcionsAdult || CONFIG_INICIAL.estatInscripcionsAdult,
              estatInscripcionsJuvenil: (juvenilStatus as any) || dbConfig.estatInscripcionsJuvenil || CONFIG_INICIAL.estatInscripcionsJuvenil,
              tarifesDinamiques: (dbConfig.tarifesDinamiques && dbConfig.tarifesDinamiques.length > 0)
                ? dbConfig.tarifesDinamiques
                : CONFIG_INICIAL.tarifesDinamiques
            };
            setConfig(mergedConfig);
            localStorage.setItem('tast_config_2026', JSON.stringify(mergedConfig));
          } else {
            console.log("No config found in Supabase settings table, uploading CONFIG_INICIAL...");
            setConfig(CONFIG_INICIAL);
            localStorage.setItem('tast_config_2026', JSON.stringify(CONFIG_INICIAL));
          }

          // Sync questions from the dedicated 'preguntes' table into global config
          try {
            const { cargarPreguntesDetallat } = await import('./api/questionnaireApi');
            const result = await cargarPreguntesDetallat(false);
            if (result.data !== null) {
              setConfig(prev => ({
                ...prev,
                preguntesFormulari: result.data || []
              }));
              console.log(`[App.tsx Cüestionari] Font usada: ${result.source}. Nombre de preguntes sincronitzades a config: ${result.data.length}.`);
            }
          } catch (pregErr) {
            console.warn("Could not sync preguntes into global config in App.tsx:", pregErr);
          }
        } catch (e) {
          console.error("Error loading config from Supabase:", e);
          setConfig(CONFIG_INICIAL);
        }

        // Sensitive inscription loading has been deferred and is handled dynamically only after admin logs in!

        try {
          // 3. Fetch social news / noticies (via serverless API with auto-cache refresh & Supabase fallback)
          let fetchedNoticies: NoticiaXarxes[] | null = null;
          try {
            const feedRes = await fetch('/api/social?action=feed');
            if (feedRes.ok) {
              const feedData = await feedRes.json();
              if (feedData && Array.isArray(feedData.noticies) && feedData.noticies.length > 0) {
                fetchedNoticies = feedData.noticies;
              }
            }
          } catch {
            // Silently fall through to direct Supabase read
          }

          if (!fetchedNoticies || fetchedNoticies.length === 0) {
            fetchedNoticies = await getSupabaseSetting<NoticiaXarxes[] | null>('tast_noticies_2026', null);
          }

          if (fetchedNoticies && fetchedNoticies.length > 0) {
            setNoticies(fetchedNoticies);
            localStorage.setItem('tast_noticies_2026', JSON.stringify(fetchedNoticies));
          } else {
            const module = await import('./data');
            setNoticies(module.COMPARTIDES_XARXES);
            localStorage.setItem('tast_noticies_2026', JSON.stringify(module.COMPARTIDES_XARXES));
          }
        } catch (e) {
          console.error("Error loading news:", e);
        }

        try {
          // 4. Fetch extra customization settings
          const dbPortada = await getSupabaseSetting<PortadaConfig | null>('tast_portada_config_2026', null);
          if (dbPortada) {
            const validated = ensureValidPortadaConfig(dbPortada, activeYear);
            setPortadaConfig(validated);
            localStorage.setItem('tast_portada_config_2026', JSON.stringify(validated));
          }

          const lg = await getSupabaseSetting('tast_email_logo', '');
          const hrCa = await getSupabaseSetting('tast_secretaria_hours_ca', '');
          const hrEs = await getSupabaseSetting('tast_secretaria_hours_es', '');
          const evName = await getSupabaseSetting('tast_nom_esdeveniment', '');
          const evAddr = await getSupabaseSetting('tast_direccio_esdeveniment', '');

          // Proactively purge any obsolete SMTP keys from client storage
          ['tast_smtp_host', 'tast_smtp_port', 'tast_smtp_usuari', 'tast_smtp_contrasenya', 'tast_smtp_from'].forEach(k => localStorage.removeItem(k));

          if (lg) {
            localStorage.setItem('tast_email_logo', lg);
            setEmailLogo(lg);
          }
          if (hrCa) localStorage.setItem('tast_secretaria_hours_ca', hrCa);
          if (hrEs) localStorage.setItem('tast_secretaria_hours_es', hrEs);
          if (evName) localStorage.setItem('tast_nom_esdeveniment', evName);
          if (evAddr) localStorage.setItem('tast_direccio_esdeveniment', evAddr);

          if (hrCa || hrEs) {
            setHoursConfig({
              ca: hrCa || "Dimecres i divendres, de 18:00h a 21:30h directament a la seu social de l'Associació Cultural El Tast.",
              es: hrEs || "Miércoles y viernes, de 18:00h a 21:30h directamente en la sede social de la Asociación Cultural El Tast."
            });
          }
        } catch (e) {
          console.error("Error loading extra settings from Supabase:", e);
        }
      } else {
        // Traditional LocalStorage loading fallback
        try {
          const savedConfig = localStorage.getItem('tast_config_2026');
          if (savedConfig) {
            const parsed = JSON.parse(savedConfig);
            const mergedConfig: SistemaConfig = {
              ...CONFIG_INICIAL,
              ...parsed,
              tarifesDinamiques: (parsed.tarifesDinamiques && parsed.tarifesDinamiques.length > 0)
                ? parsed.tarifesDinamiques
                : CONFIG_INICIAL.tarifesDinamiques
            };
            setConfig(mergedConfig);
          } else {
            setConfig(CONFIG_INICIAL);
          }
          setInscripcions([]); // Clear any public in-memory inscriptions on load
          const savedNoticies = localStorage.getItem('tast_noticies_2026');
          if (savedNoticies) {
            setNoticies(JSON.parse(savedNoticies));
          } else {
            const module = await import('./data');
            setNoticies(module.COMPARTIDES_XARXES);
          }
        } catch (e) {
          console.error("LocalStorage fallback load failed:", e);
          setInscripcions([]);
        }
      }

      setIsLoading(false);
    }

    loadAllFromDatabase().catch(err => console.error("Unhandled error in loadAllFromDatabase:", err));
  }, []);

  // Maintain session via Supabase Auth with strict Role verification
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    // Check current session once on mount and verify admin role in public.profiles
    supabase.auth.getSession().then(async ({ data: { session }, error: sessionErr }) => {
      console.log('[App.tsx Diagnostic Session Check]:', {
        sessionExists: !!session,
        uid: session?.user?.id || null,
        email: session?.user?.email || null,
        error: sessionErr?.message || null
      });
      if (!session) {
        setIsAdminLoggedIn(false);
        setUserRole(null);
        return;
      }
      const role = await getCurrentUserRole(session.user?.id);
      const hasAccess = role === 'admin' || role === 'staff';
      console.log('[App.tsx Diagnostic Role Check]:', {
        uid: session.user.id,
        email: session.user.email,
        role
      });
      setIsAdminLoggedIn(hasAccess);
      setUserRole(role);
      if (!hasAccess && ['admin-dashboard', 'admin-ficha', 'admin-config', 'admin-scanner'].includes(viewRef.current)) {
        setView('login');
      } else if (role === 'staff' && viewRef.current === 'admin-config') {
        setView('admin-dashboard');
      }
    }).catch(err => {
      console.warn("Failed to get Supabase session:", err);
      setIsAdminLoggedIn(false);
      setUserRole(null);
    });

    // Listen to auth changes with clean subscription (single listener on mount)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log(`[App.tsx Auth Event: ${event}]`, {
        sessionExists: !!session,
        uid: session?.user?.id || null,
        email: session?.user?.email || null
      });
      if (!session) {
        setIsAdminLoggedIn(false);
        setUserRole(null);
        if (['admin-dashboard', 'admin-ficha', 'admin-config', 'admin-scanner'].includes(viewRef.current)) {
          setView('login');
        }
        return;
      }

      const role = await getCurrentUserRole(session.user?.id);
      const hasAccess = role === 'admin' || role === 'staff';
      console.log('[App.tsx Auth Event Role Check]:', {
        uid: session.user.id,
        email: session.user.email,
        role
      });
      setIsAdminLoggedIn(hasAccess);
      setUserRole(role);
      if (hasAccess) {
        if (viewRef.current === 'login') {
          setView('admin-dashboard');
        } else if (role === 'staff' && viewRef.current === 'admin-config') {
          setView('admin-dashboard');
        }
      } else {
        // Authenticated but neither admin nor staff
        if (['admin-dashboard', 'admin-ficha', 'admin-config', 'admin-scanner'].includes(viewRef.current)) {
          setView('login');
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Guard: staff users cannot access admin-config view
  useEffect(() => {
    if (userRole === 'staff' && view === 'admin-config') {
      setView('admin-dashboard');
    }
  }, [userRole, view]);

  // Lazy-load inscriptions ONLY when logged in to protect participant privacy
  useEffect(() => {
    async function loadInscripcions() {
      if (!isAdminLoggedIn) {
        setInscripcions([]);
        setInscripcionsError(null);
        return;
      }
      
      setIsLoadingInscripcions(true);
      setInscripcionsError(null);

      if (isSupabaseConfigured) {
        try {
          const queryRes = await getSupabaseInscripcionesResult();
          console.log(`[Secretaría SELECT query]:`, {
            tabla: queryRes.table,
            filasDevueltas: queryRes.count,
            ok: queryRes.ok,
            errorRealSupabase: queryRes.error || null
          });

          if (queryRes.ok) {
            setInscripcions(queryRes.data);
            setInscripcionsError(null);
          } else {
            console.error(`[Secretaría SELECT failed]: ${queryRes.error}`);
            setInscripcionsError(queryRes.error || "Error desconegut consultant public.inscripciones");
          }
        } catch (e: any) {
          const msg = e?.message || String(e);
          console.error("[Secretaría SELECT error]: Error carregant inscripcions:", msg);
          setInscripcionsError(msg);
        } finally {
          setIsLoadingInscripcions(false);
        }
      } else {
        setInscripcions([]);
        setIsLoadingInscripcions(false);
      }
    }

    loadInscripcions().catch(err => console.error("Unhandled error in loadInscripcions:", err));
  }, [isAdminLoggedIn]);

  const handleRefreshInscripcions = async (): Promise<number> => {
    setIsLoadingInscripcions(true);
    setInscripcionsError(null);
    if (isSupabaseConfigured) {
      try {
        const queryRes = await getSupabaseInscripcionesResult();
        console.log(`[Secretaría SELECT manual refresh]:`, {
          tabla: queryRes.table,
          filasDevueltas: queryRes.count,
          ok: queryRes.ok,
          errorRealSupabase: queryRes.error || null
        });

        if (queryRes.ok) {
          setInscripcions(queryRes.data);
          setInscripcionsError(null);
          return queryRes.count;
        } else {
          setInscripcionsError(queryRes.error || "Error consultant Supabase");
          throw new Error(queryRes.error || "Error consultant Supabase");
        }
      } catch (e: any) {
        const msg = e?.message || String(e);
        console.error("[Secretaría SELECT refresh error]:", msg);
        setInscripcionsError(msg);
        throw e;
      } finally {
        setIsLoadingInscripcions(false);
      }
    }
    setIsLoadingInscripcions(false);
    return inscripcions.length;
  };

  // Route guard: Prevent direct unauthorized access to admin views
  useEffect(() => {
    if (!isAdminLoggedIn && ['admin-dashboard', 'admin-ficha', 'admin-config', 'admin-scanner'].includes(view)) {
      setView('login');
    }
  }, [isAdminLoggedIn, view]);

  // Route authenticated admins automatically
  useEffect(() => {
    if (isAdminLoggedIn && view === 'login') {
      setView('admin-dashboard');
    }
  }, [isAdminLoggedIn, view]);

  // Listen for real-time questionnaire config changes from AdminConfig
  useEffect(() => {
    const handlePreguntesChange = (e: Event) => {
      const customEv = e as CustomEvent<PreguntaDinamica[]>;
      if (customEv.detail && Array.isArray(customEv.detail)) {
        setConfig(prev => ({
          ...prev,
          preguntesFormulari: customEv.detail
        }));
      }
    };
    window.addEventListener('preguntesConfigChanged', handlePreguntesChange);
    return () => {
      window.removeEventListener('preguntesConfigChanged', handlePreguntesChange);
    };
  }, []);

  // Quick logger function
  const addLog = (text: string) => {
    const time = new Date().toLocaleTimeString('ca-ES');
    setOperationLogs(prev => [`[${time}] ${text}`, ...prev.slice(0, 4)]);
  };

  // Trigger background google sheet sync when inscriptions change or config updates
  const syncWithGoogle = (latestInscripcions: Inscripcio[], activeConfig: SistemaConfig = config) => {
    if (activeConfig.googleSheetSyncActive && activeConfig.googleSheetSyncUrl) {
      import('./googleSync').then(({ syncToGoogleSheet }) => {
        syncToGoogleSheet(latestInscripcions, activeConfig.googleSheetSyncUrl, activeConfig.googleSheetSyncActive, activeConfig)
          .catch(err => console.error("Error inside syncToGoogleSheet call:", err));
      }).catch(err => {
        console.error("Error dynamic importing googleSync:", err);
      });
    }
  };

  // State update actions
  const saveConfig = async (newConfig: SistemaConfig) => {
    setConfig(newConfig);
    localStorage.setItem('tast_config_2026', JSON.stringify(newConfig));
    if (newConfig.estatInscripcions) {
      localStorage.setItem('estat_inscripcio_global', newConfig.estatInscripcions);
    }
    if (newConfig.estatInscripcionsAdult) {
      localStorage.setItem('categoria_adulta_estat', newConfig.estatInscripcionsAdult);
    }
    if (newConfig.estatInscripcionsJuvenil) {
      localStorage.setItem('categoria_juvenil_estat', newConfig.estatInscripcionsJuvenil);
    }
    addLog("S'han modificat les tarifes i config.");
    syncWithGoogle(inscripcions, newConfig);
    if (isSupabaseConfigured) {
      try {
        await saveSupabaseSetting('tast_config_2026', newConfig);
        if (newConfig.estatInscripcions) {
          await saveSupabaseSetting('estat_inscripcio_global', newConfig.estatInscripcions);
        }
        if (newConfig.estatInscripcionsAdult) {
          await saveSupabaseSetting('categoria_adulta_estat', newConfig.estatInscripcionsAdult);
        }
        if (newConfig.estatInscripcionsJuvenil) {
          await saveSupabaseSetting('categoria_juvenil_estat', newConfig.estatInscripcionsJuvenil);
        }
        addLog("✓ Configuració desada globalment a la base de dades d'settings.");
        showToast(language === 'ca' ? '✓ Configuració desada correctament' : '✓ Configuración guardada correctamente', 'success');
        saveLogger.log(
          'Admin Diseño',
          language === 'ca' ? 'Guardar configuració' : 'Guardar configuración',
          'success',
          language === 'ca' ? 'Configuració i estat d\'inscripcions actualitzats a Supabase' : 'Configuración y estado de inscripciones actualizados en Supabase'
        );
      } catch (err) {
        console.error("Error saving config to Supabase:", err);
        showToast(language === 'ca' ? '❌ Error al desar la configuració a Supabase' : '❌ Error al guardar la configuración en Supabase', 'error');
        saveLogger.log(
          'Admin Secretaría',
          language === 'ca' ? 'Guardar configuració' : 'Guardar configuración',
          'error',
          undefined,
          err instanceof Error ? err.message : String(err)
        );
        throw err;
      }
    } else {
      showToast(language === 'ca' ? '✓ Configuració desada localment' : '✓ Configuración guardada localmente', 'success');
      saveLogger.log(
        'Admin Diseño',
        language === 'ca' ? 'Guardar configuració' : 'Guardar configuración',
        'success',
        language === 'ca' ? 'Desat localment' : 'Guardado localmente'
      );
    }
  };

  const handleResetConfig = async () => {
    setConfig(CONFIG_INICIAL);
    localStorage.setItem('tast_config_2026', JSON.stringify(CONFIG_INICIAL));
    addLog("S'ha restablert la configuració inicial de fàbrica.");
    syncWithGoogle(inscripcions, CONFIG_INICIAL);
    if (isSupabaseConfigured) {
      try {
        await saveSupabaseSetting('tast_config_2026', CONFIG_INICIAL);
        addLog("✓ Configuració de fàbrica desada globalment a Supabase.");
        showToast(language === 'ca' ? '✓ Configuració restablerta correctament' : '✓ Configuración restablecida correctamente', 'success');
        saveLogger.log(
          'Admin Diseño',
          language === 'ca' ? 'Restablir configuració' : 'Restablecer configuración',
          'success',
          language === 'ca' ? 'Configuració inicial de fàbrica restablerta a Supabase' : 'Configuración inicial de fábrica restablecida en Supabase'
        );
      } catch (err) {
        console.error("Error saving reset config to Supabase:", err);
        showToast(language === 'ca' ? '❌ Error al restablir la configuració' : '❌ Error al restablecer la configuración', 'error');
        saveLogger.log(
          'Admin Diseño',
          language === 'ca' ? 'Restablir configuració' : 'Restablecer configuración',
          'error',
          undefined,
          err instanceof Error ? err.message : String(err)
        );
      }
    } else {
      showToast(language === 'ca' ? '✓ Configuració restablerta localment' : '✓ Configuración restablecida localmente', 'success');
      saveLogger.log(
        'Admin Diseño',
        language === 'ca' ? 'Restablir configuració' : 'Restablecer configuración',
        'success',
        language === 'ca' ? 'Configuració restablerta localment' : 'Configuración restablecida localmente'
      );
    }
    // Force reload so that state hooks and variables inside subcomponents reinitialize cleanly!
    setTimeout(() => {
      window.location.reload();
    }, 1200); // give toast time to show up
  };

  const getEstatInscripcioGlobalFromDatabase = async (categoria?: CategoriaParella | string): Promise<'obertes' | 'llista_espera'> => {
    const isJuvenil = String(categoria || '').toUpperCase() === 'JUVENIL';
    const specificKey = isJuvenil ? 'categoria_juvenil_estat' : 'categoria_adulta_estat';
    const fallbackCategoryStatus = isJuvenil 
      ? (config.estatInscripcionsJuvenil || config.estatInscripcions || 'obertes')
      : (config.estatInscripcionsAdult || config.estatInscripcions || 'obertes');

    let categoryStatus: string = fallbackCategoryStatus;

    if (isSupabaseConfigured) {
      try {
        // Bypass 5-minute cache for tiny status & limit settings upon submission
        await preloadSupabaseSettings([
          'categoria_adulta_estat',
          'categoria_juvenil_estat',
          'categoria_adulta_limit',
          'categoria_juvenil_limit',
          'estat_inscripcio_global'
        ], true);

        const [dbStatus, adultLimitRaw, juvenilLimitRaw] = await Promise.all([
          getSupabaseSetting<string>(specificKey, '', false),
          getSupabaseSetting<any>('categoria_adulta_limit', null, false),
          getSupabaseSetting<any>('categoria_juvenil_limit', null, false),
        ]);

        // Keep fresh limits in localStorage
        try {
          if (adultLimitRaw !== null && adultLimitRaw !== undefined) {
            const parsedAdult = Math.max(0, parseInt(String(adultLimitRaw), 10) || 0);
            localStorage.setItem('categoria_adulta_limit', String(parsedAdult));
          }
          if (juvenilLimitRaw !== null && juvenilLimitRaw !== undefined) {
            const parsedJuvenil = Math.max(0, parseInt(String(juvenilLimitRaw), 10) || 0);
            localStorage.setItem('categoria_juvenil_limit', String(parsedJuvenil));
          }
        } catch {}

        if (dbStatus && dbStatus.trim()) {
          categoryStatus = dbStatus.trim();
        } else {
          const sc = await getSupabaseSetting<any>('tast_config_2026', null, true);
          const scCatVal = sc ? (isJuvenil ? sc.estatInscripcionsJuvenil : sc.estatInscripcionsAdult) : null;
          if (scCatVal && String(scCatVal).trim()) {
            categoryStatus = String(scCatVal).trim();
          } else {
            // Fallback to global setting if category-specific key does not exist
            const globalDbStatus = await getSupabaseSetting<string>('estat_inscripcio_global', '', false);
            if (globalDbStatus && globalDbStatus.trim()) {
              categoryStatus = globalDbStatus.trim();
            }
          }
        }
      } catch (e) {
        console.error("Error reading category status from Supabase:", e);
      }
    } else {
      try {
        const localStatus = localStorage.getItem(specificKey);
        if (localStatus) {
          categoryStatus = localStatus;
        } else {
          const globalLocal = localStorage.getItem('estat_inscripcio_global');
          if (globalLocal) categoryStatus = globalLocal;
        }
      } catch {}
    }
    
    // Map 'espera', 'llista_espera', or 'tancades' to 'llista_espera', and 'obertes' to 'obertes'
    if (categoryStatus === 'espera' || categoryStatus === 'llista_espera' || categoryStatus === 'tancades') {
      return 'llista_espera';
    }
    return 'obertes';
  };

  const addRegistration = async (newReg: Inscripcio): Promise<{ ok: boolean; error?: string; code?: string; details?: any; hint?: string }> => {
    // 1. Determine local registration status directly from category setting (bypassing 5-min cache)
    const categoryStatus = await getEstatInscripcioGlobalFromDatabase(newReg.categoria);
    newReg.estatInscripcio = categoryStatus;
    newReg.llistaEspera = categoryStatus === 'llista_espera';

    // Do NOT calculate or send codiSeguiment or posicio_global upon creation (Point 4).
    // The database triggers assign them on INSERT; we read what the database returns.
    newReg.codiSeguiment = '';
    delete (newReg as any).posicioGlobal;

    // 3. PERSIST FIRST IN SUPABASE:
    // Only proceed to confirmation if the DB insert completes with ok: true!
    if (isSupabaseConfigured) {
      const dbResult = await saveSupabaseInscripcion(newReg);
      if (!dbResult.ok) {
        console.error("[INSERT error]:", {
          table: "public.inscripciones",
          message: dbResult.error,
          code: dbResult.code,
          details: dbResult.details,
          hint: dbResult.hint
        });
        saveLogger.log(
          'Inscripción',
          language === 'ca' ? `Error nova inscripció: ${newReg.c1Nom} & ${newReg.c2Nom}` : `Error nueva inscripción: ${newReg.c1Nom} & ${newReg.c2Nom}`,
          'error',
          undefined,
          dbResult.error || 'Error inserint inscripció a Supabase'
        );
        return {
          ok: false,
          error: dbResult.error || "No s'ha pogut guardar la inscripció a la base de dades.",
          code: dbResult.code || "DB_INSERT_FAILED",
          details: dbResult.details,
          hint: dbResult.hint
        };
      }

      // Rule 14: Confirm code and authoritative waitlist status returned by server
      newReg.codiSeguiment = dbResult.codiSeguiment;
      if (dbResult.id) newReg.id = dbResult.id;
      if (dbResult.data) {
        const serverWaitlist = Boolean(
          dbResult.data.isWaitlist ||
          dbResult.data.estat_inscripcio === 'espera' ||
          dbResult.data.estat_inscripcio === 'llista_espera'
        );
        newReg.llistaEspera = serverWaitlist;
        newReg.estatInscripcio = serverWaitlist ? 'llista_espera' : 'obertes';
      }

      console.log(`[INSERT ok]: table public.inscripciones, id: ${newReg.id}, codi: ${newReg.codiSeguiment}, user: ${newReg.c1Nom} & ${newReg.c2Nom}`);
      addLog(`✓ Inscripció registrada persistentment a Supabase: ${newReg.codiSeguiment}`);
      saveLogger.log(
        'Inscripción',
        language === 'ca' ? `Nova inscripció: ${newReg.c1Nom} & ${newReg.c2Nom}` : `Nueva inscripción: ${newReg.c1Nom} & ${newReg.c2Nom}`,
        'success',
        language === 'ca' ? `Codi: ${newReg.codiSeguiment} - Registrada a Supabase` : `Código: ${newReg.codiSeguiment} - Registrada en Supabase`
      );
    } else {
      return {
        ok: false,
        error: "Supabase no està configurat al servidor.",
        code: "CONFIG_ERROR"
      };
    }

    // 4. Advance to confirmation view only after DB insert confirmation
    const updated = [newReg, ...inscripcions];
    setInscripcions(updated);
    syncWithGoogle(updated);
    setActiveRegistration(newReg);
    setView('confirmacio');
    addLog(`Preinscripció realitzada amb èxit per a: ${newReg.c1Nom} & ${newReg.c2Nom}. Codi: ${newReg.codiSeguiment}`);
    
    return { ok: true };
  };

  const addRegistrationManual = async (newReg: Inscripcio) => {
    // 1. Determine local registration status directly from category setting (bypassing 5-min cache)
    const categoryStatus = await getEstatInscripcioGlobalFromDatabase(newReg.categoria);
    newReg.estatInscripcio = categoryStatus;
    newReg.llistaEspera = categoryStatus === 'llista_espera';

    // Do NOT pre-calculate code or position; let database trigger assign them (Point 4)
    newReg.codiSeguiment = '';
    delete (newReg as any).posicioGlobal;

    if (!isSupabaseConfigured) {
      console.error("Supabase no està configurat per desar l'alta manual.");
      return;
    }

    try {
      const res = await saveSupabaseInscripcion(newReg);
      if (res.ok) {
        newReg.codiSeguiment = res.codiSeguiment;
        if (res.id) newReg.id = res.id;
        if (res.data) {
          const serverWaitlist = Boolean(
            res.data.isWaitlist ||
            res.data.estat_inscripcio === 'espera' ||
            res.data.estat_inscripcio === 'llista_espera'
          );
          newReg.llistaEspera = serverWaitlist;
          newReg.estatInscripcio = serverWaitlist ? 'llista_espera' : 'obertes';
        }
        const updated = [newReg, ...inscripcions];
        setInscripcions(updated);
        syncWithGoogle(updated);
        addLog(`✓ Inscripció manual registrada persistentment a Supabase: ${newReg.codiSeguiment}`);
        saveLogger.log(
          'Inscripción Manual',
          language === 'ca' ? `Alta manual: ${newReg.c1Nom} & ${newReg.c2Nom}` : `Alta manual: ${newReg.c1Nom} & ${newReg.c2Nom}`,
          'success',
          language === 'ca' ? `Codi: ${newReg.codiSeguiment} - Sincronitzat amb Supabase` : `Código: ${newReg.codiSeguiment} - Sincronizado con Supabase`
        );
      } else {
        console.error("Error saving manual inscription to Supabase:", res.error);
        saveLogger.log(
          'Inscripción Manual',
          language === 'ca' ? `Alta manual: ${newReg.c1Nom} & ${newReg.c2Nom}` : `Alta manual: ${newReg.c1Nom} & ${newReg.c2Nom}`,
          'error',
          undefined,
          res.error
        );
      }
    } catch (err) {
      console.error("Error saving manual inscription to Supabase:", err);
    }
  };

  const deleteRegistration = async (id: string) => {
    const itemToDelete = inscripcions.find(i => i.id === id);
    if (isSupabaseConfigured) {
      try {
        const ok = await deleteSupabaseInscripcion(id);
        if (!ok) {
          throw new Error("No s'ha pogut eliminar la inscripció de la base de dades.");
        }
        const updated = inscripcions.filter(i => i.id !== id);
        setInscripcions(updated);
        syncWithGoogle(updated);
        addLog(`✓ Inscripció eliminada a Supabase: ${itemToDelete ? `${itemToDelete.c1Nom} & ${itemToDelete.c2Nom}` : id}`);
        saveLogger.log(
          'Inscripción',
          language === 'ca' ? `Eliminar inscripció: ${itemToDelete?.c1Nom || id}` : `Eliminar inscripción: ${itemToDelete?.c1Nom || id}`,
          'success',
          language === 'ca' ? `Sincronitzat amb Supabase` : `Sincronizado con Supabase`
        );
      } catch (err: any) {
        console.error("Error deleting inscription from Supabase:", err);
        showToast(language === 'ca' ? '❌ Error eliminant la inscripció' : '❌ Error eliminando la inscripción', 'error');
        saveLogger.log(
          'Inscripción',
          language === 'ca' ? `Eliminar inscripció: ${itemToDelete?.c1Nom || id}` : `Eliminar inscripción: ${itemToDelete?.c1Nom || id}`,
          'error',
          undefined,
          err instanceof Error ? err.message : String(err)
        );
      }
    } else {
      const updated = inscripcions.filter(i => i.id !== id);
      setInscripcions(updated);
      syncWithGoogle(updated);
      saveLogger.log(
        'Inscripción',
        language === 'ca' ? `Eliminar inscripció: ${itemToDelete?.c1Nom || id}` : `Eliminar inscripción: ${itemToDelete?.c1Nom || id}`,
        'success',
        language === 'ca' ? `Eliminat localment` : `Eliminado localmente`
      );
    }
  };

  const deleteMultipleRegistrations = async (ids: string[]) => {
    if (isSupabaseConfigured) {
      try {
        await deleteMultipleSupabaseInscripciones(ids);
        const updated = inscripcions.filter(i => !ids.includes(i.id));
        setInscripcions(updated);
        syncWithGoogle(updated);
        addLog(`✓ S'han eliminat ${ids.length} inscripcions a Supabase.`);
      } catch (err) {
        console.error("Error deleting multiple inscriptions from Supabase:", err);
        showToast(language === 'ca' ? '❌ Error en eliminació massiva' : '❌ Error en eliminación masiva', 'error');
      }
    } else {
      const updated = inscripcions.filter(i => !ids.includes(i.id));
      setInscripcions(updated);
      syncWithGoogle(updated);
      addLog(`S'han eliminat ${ids.length} inscripcions de forma massiva.`);
    }
  };

  const clearAllRegistrations = async () => {
    if (isSupabaseConfigured) {
      try {
        await clearAllSupabaseInscripciones();
        setInscripcions([]);
        syncWithGoogle([]);
        addLog(`✓ Base de dades d'inscripcions buidada a Supabase.`);
      } catch (err) {
        console.error("Error clearing all inscriptions from Supabase:", err);
        showToast(language === 'ca' ? '❌ Error buidant la base de dades' : '❌ Error vaciando la base de datos', 'error');
      }
    } else {
      setInscripcions([]);
      syncWithGoogle([]);
      addLog(`S'ha buidat completament la base de dades d'inscripcions.`);
    }
  };

  const saveNoticies = async (newNoticies: NoticiaXarxes[]) => {
    setNoticies(newNoticies);
    localStorage.setItem('tast_noticies_2026', JSON.stringify(newNoticies));
    addLog("S'han actualitzat les notícies de la xarxa social.");
    if (isSupabaseConfigured) {
      try {
        await saveSupabaseSetting('tast_noticies_2026', newNoticies);
        showToast(language === 'ca' ? '✓ Notícies actualitzades correctament' : '✓ Noticias actualizadas correctamente', 'success');
        saveLogger.log(
          'Admin Redes',
          language === 'ca' ? 'Actualitzar notícies' : 'Actualizar noticias',
          'success',
          language === 'ca' ? `S'han desat ${newNoticies.length} notícies correctament a Supabase` : `Se han guardado ${newNoticies.length} noticias correctamente en Supabase`
        );
      } catch (err) {
        console.error("Error saving news to Supabase:", err);
        showToast(language === 'ca' ? '❌ Error al desar les notícies' : '❌ Error al guardar las noticias', 'error');
        saveLogger.log(
          'Admin Redes',
          language === 'ca' ? 'Actualitzar notícies' : 'Actualizar noticias',
          'error',
          undefined,
          err instanceof Error ? err.message : String(err)
        );
      }
    } else {
      showToast(language === 'ca' ? '✓ Notícies actualitzades localment' : '✓ Noticias actualizadas localmente', 'success');
      saveLogger.log(
        'Admin Redes',
        language === 'ca' ? 'Actualitzar notícies' : 'Actualizar noticias',
        'success',
        language === 'ca' ? `Notícies actualitzades localment (${newNoticies.length} items)` : `Noticias actualizadas localmente (${newNoticies.length} items)`
      );
    }
  };

  const updateRegistration = async (updatedReg: Inscripcio, modifiedFields?: Record<string, any>) => {
    if (isSupabaseConfigured) {
      try {
        const res = await updateSupabaseInscripcion(updatedReg, modifiedFields);
        if (!res.ok) {
          throw new Error(res.error || "Error al desar canvis a la base de dades");
        }
        const confirmedRecord: Inscripcio = res.data ? { ...updatedReg, ...res.data } : updatedReg;
        const updated = inscripcions.map(i => i.id === confirmedRecord.id ? confirmedRecord : i);
        setInscripcions(updated);
        syncWithGoogle(updated);
        addLog(`✓ Ficha actualitzada persistentment a Supabase: ${confirmedRecord.c1Nom} (${confirmedRecord.codiSeguiment})`);
        showToast(language === 'ca' ? '✓ Inscripció actualitzada correctament' : '✓ Inscripción actualizada correctamente', 'success');
        saveLogger.log(
          'Inscripción',
          language === 'ca' ? `Actualitzar parella: ${confirmedRecord.c1Nom}` : `Actualizar pareja: ${confirmedRecord.c1Nom}`,
          'success',
          language === 'ca' ? `Codi: ${confirmedRecord.codiSeguiment} - Sincronitzat amb Supabase` : `Código: ${confirmedRecord.codiSeguiment} - Sincronizado con Supabase`
        );
        return { ok: true, data: confirmedRecord };
      } catch (err: any) {
        console.error("Error updating inscription on Supabase:", err);
        const errMsg = err?.message || String(err);
        showToast(language === 'ca' ? `❌ ${errMsg}` : `❌ ${errMsg}`, 'error');
        saveLogger.log(
          'Inscripción',
          language === 'ca' ? `Actualitzar parella: ${updatedReg.c1Nom}` : `Actualizar pareja: ${updatedReg.c1Nom}`,
          'error',
          undefined,
          errMsg
        );
        return { ok: false, error: errMsg };
      }
    } else {
      const updated = inscripcions.map(i => i.id === updatedReg.id ? updatedReg : i);
      setInscripcions(updated);
      syncWithGoogle(updated);
      showToast(language === 'ca' ? '✓ Inscripció actualitzada localment' : '✓ Inscripción actualizada localmente', 'success');
      saveLogger.log(
        'Inscripción',
        language === 'ca' ? `Actualitzar parella: ${updatedReg.c1Nom}` : `Actualizar pareja: ${updatedReg.c1Nom}`,
        'success',
        language === 'ca' ? `Codi: ${updatedReg.codiSeguiment} - Desat localment` : `Código: ${updatedReg.codiSeguiment} - Guardado localmente`
      );
      return { ok: true, data: updatedReg };
    }
  };

  const handleAdminLogin = (role?: 'admin' | 'staff') => {
    setIsAdminLoggedIn(true);
    if (role) {
      setUserRole(role);
    }
    setView('admin-dashboard');
    addLog("Sessió de secretaria iniciada correctament.");
  };

  const handleAdminLogout = async () => {
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.error("Sign out error:", e);
      }
    }
    setIsAdminLoggedIn(false);
    setUserRole(null);
    setScannerBackgroundActive(false);
    setScannerConnectedCount(0);
    setPendingScans([]);
    setInscripcions([]);
    setView(portadaConfig.activa ? 'portada' : 'public');
    addLog("Sessió de secretaria tancada de manera segura.");
  };

  // Dynamic Staff state to update header visual dynamically from Supabase Auth + profiles (admin only)
  const [staffCount, setStaffCount] = useState<number>(0);
  useEffect(() => {
    // Clear obsolete fake staff cache from localStorage
    try {
      localStorage.removeItem('tast_staff_2026');
    } catch {}

    const refreshStaffCount = async () => {
      if (!isAdminLoggedIn || userRole !== 'admin') return;
      try {
        const res = await fetchAdminUsers();
        if (res.users && Array.isArray(res.users)) {
          setStaffCount(res.users.length);
        }
      } catch (err) {
        console.warn("Could not refresh staff count:", err);
      }
    };

    if (isAdminLoggedIn && userRole === 'admin') {
      refreshStaffCount();
    } else {
      setStaffCount(0);
    }

    const handleStaffEvent = (e: any) => {
      if (userRole !== 'admin') return;
      if (e?.detail?.count !== undefined) {
        setStaffCount(e.detail.count);
      } else {
        refreshStaffCount();
      }
    };

    window.addEventListener('staffChanged', handleStaffEvent);
    return () => {
      window.removeEventListener('staffChanged', handleStaffEvent);
    };
  }, [isAdminLoggedIn, userRole]);

  useEffect(() => {
    document.title = `Inscripcions El Tast ${activeYear} — Secretariat Digital`;
    
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', `Registre i gestió d'inscripcions oficials de la parella saltadora per al Tast i les Comparses de Vilanova i la Geltrú ${activeYear}.`);
    }
    
    const ogTitleEl = document.querySelector('meta[property="og:title"]');
    if (ogTitleEl) {
      ogTitleEl.setAttribute('content', `Inscripcions El Tast ${activeYear}`);
    }

    const twTitleEl = document.querySelector('meta[name="twitter:title"]');
    if (twTitleEl) {
      twTitleEl.setAttribute('content', `Inscripcions El Tast ${activeYear}`);
    }
  }, [activeYear]);

  const logoText = config.logoText || 'T';
  const titolPrincipal = config.titolPrincipal || 'EL TAST';
  const titolSecundari = config.titolSecundari || 'VILANOVA';
  const subtitolRaw = config.subtitol || `Vilanova i la Geltrú ${activeYear}`;
  const subtitol = subtitolRaw.replace(/2026/g, activeYear).replace(/2027/g, activeYear);
  const logoColor = config.logoColor || '#ff0090';

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-4 border-brand border-t-transparent animate-spin" />
          <p className="text-zinc-500 font-mono text-xs tracking-widest uppercase">Carregant...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-bg text-white flex flex-col justify-between selection:bg-brand selection:text-white" id="app-root-container">
      {/* Top Banner header of El Tast branding style */}
      <header className="bg-dark-card text-white py-4 px-6 border-b border-white/10 flex justify-between items-center relative overflow-hidden shadow-2xl">
        {/* Abstract vector background lines representing festival confetti lights */}
        <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: logoColor }} />
        
        <div className="flex items-center gap-2.5">
          {emailLogo ? (
            <img 
              src={emailLogo} 
              alt="Logo El Tast" 
              className="w-9 h-9 object-contain rounded-lg shadow-lg border border-white/10 shrink-0 bg-white p-0.5"
              referrerPolicy="no-referrer"
            />
          ) : config.logoUseImage && config.logoImgUrl ? (
            <img 
              src={config.logoImgUrl} 
              alt="Logo El Tast" 
              className="w-9 h-9 object-contain rounded-lg shadow-lg border border-white/10 shrink-0 bg-white p-0.5"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div 
              className="w-8 h-8 rounded flex items-center justify-center font-bold text-black tracking-widest text-lg border border-white/10 shadow-lg uppercase transition-all shrink-0"
              style={{ backgroundColor: logoColor, boxShadow: `0 4px 12px ${logoColor}40` }}
            >
              {logoText}
            </div>
          )}
          <div>
            <h1 className="font-sans font-black text-sm md:text-base leading-none text-white tracking-tight">
              {titolPrincipal} <span style={{ color: logoColor }}>{titolSecundari}</span>
            </h1>
            <p className="font-mono text-[9px] text-zinc-500 tracking-widest font-semibold uppercase mt-0.5">{subtitol}</p>
          </div>
        </div>

        {/* Dynamic Staff Quick Indicator matchingFocused CSS Selector (admin only) */}
        {isAdminLoggedIn && userRole === 'admin' && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] text-zinc-400 font-mono">
            <ShieldCheck size={12} className="text-fuchsia-500 animate-pulse" />
            <span>{t('staff_count', { count: staffCount })}</span>
          </div>
        )}

        {/* Live operational log display (real-time feedback logger in page margin) */}
        {isAdminLoggedIn && (
          <div className="hidden lg:flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-lg max-w-sm text-[10px] text-zinc-400 font-mono">
            <Terminal size={12} className="text-brand shrink-0" />
            <span className="truncate">{operationLogs[0] || t('official_server')}</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          {/* Selector d'Idioma Castellà / Català */}
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-0.5 shrink-0" id="header-lang-selector">
            <button
              onClick={() => setLanguage('ca')}
              className={`text-[9px] font-sans font-black tracking-tight px-2 py-1 rounded-lg transition-all cursor-pointer ${
                language === 'ca' 
                  ? 'bg-[#ff0090] text-white shadow-md shadow-[#ff0090]/20' 
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="Català"
            >
              CAT
            </button>
            <button
              onClick={() => setLanguage('es')}
              className={`text-[9px] font-sans font-black tracking-tight px-2 py-1 rounded-lg transition-all cursor-pointer ${
                language === 'es' 
                  ? 'bg-[#ff0090] text-white shadow-md shadow-[#ff0090]/20' 
                  : 'text-zinc-400 hover:text-white'
              }`}
              title="Castellano"
            >
              ESP
            </button>
          </div>



          {isAdminLoggedIn ? (
            <button
              onClick={() => setView('admin-dashboard')}
              className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 hover:border-brand/40 text-zinc-200 font-bold px-3 py-2 rounded-xl transition cursor-pointer"
              id="header-btn-dashboard"
            >
              {t('admin_panel')}
            </button>
          ) : (
            <button
              onClick={() => setView('login')}
              className="text-xs bg-white/5 hover:bg-white/10 text-zinc-350 font-bold px-3.5 py-2 rounded-xl transition-all border border-white/10 hover:border-brand/35 font-mono tracking-tight cursor-pointer"
              id="header-btn-login"
            >
              {t('secretary')}
            </button>
          )}
        </div>
      </header>

      {/* Main Container Layout */}
      <main className={`flex-1 mx-auto w-full p-4 md:p-8 relative transition-all duration-300 ${
        view === 'admin-dashboard' ? 'max-w-[95%] xl:max-w-[98%]' : 'max-w-7xl'
      }`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="w-full"
          >
            {/* 0. Custom Landing Page / Portada */}
            {view === 'portada' && (
              <PortadaPage 
                config={portadaConfig}
                globalLogoColor={config.logoColor}
                globalLogoText={config.logoText}
                globalLogoUseImage={config.logoUseImage}
                estatAdult={(() => {
                  const manual = String(config.estatInscripcionsAdult || config.estatInscripcions || 'obertes').trim().toLowerCase();
                  if (manual === 'tancades') return 'tancades';
                  if (manual === 'espera' || manual === 'llista_espera') return 'espera';
                  if (categoryQuotaStatus?.adult?.full) return 'espera';
                  return 'obertes';
                })()}
                estatJuvenil={(() => {
                  const manual = String(config.estatInscripcionsJuvenil || config.estatInscripcions || 'obertes').trim().toLowerCase();
                  if (manual === 'tancades') return 'tancades';
                  if (manual === 'espera' || manual === 'llista_espera') return 'espera';
                  if (categoryQuotaStatus?.juvenil?.full) return 'espera';
                  return 'obertes';
                })()}
                onEnterForm={() => setView('public')}
                onGoToLogin={() => setView('login')}
              />
            )}

            {/* 1. Public Questionnaire form flow (with Feed on the side) */}
            {view === 'public' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">
                  <PublicForm 
                    config={config} 
                    onSubmit={addRegistration} 
                    onGoToLogin={() => setView('login')}
                  />
                </div>
                
                {/* Right side activity social bar */}
                <div className="lg:col-span-1 space-y-6">
                  {/* Realtime social activity feeds */}
                  <NotificationFeed 
                    onAddLog={addLog}
                    noticies={noticies}
                  />

                  {/* Practical guidance card */}
                  <div className="bg-dark-card rounded-3xl p-6 border border-white/10 shadow-lg space-y-4">
                    <h4 className="font-sans font-bold text-xs text-zinc-400 uppercase tracking-widest flex items-center gap-1">
                      <Clock size={14} className="text-brand" /> {language === 'ca' ? 'Horaris de secretaria:' : 'Horarios de secretaría:'}
                    </h4>
                    <p className="text-xs text-zinc-400 leading-relaxed font-sans">
                      {language === 'ca' ? hoursConfig.ca : hoursConfig.es}
                    </p>
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                      <span>{language === 'ca' ? "Inscripció lliure, parelles d'Adults/Juvenils sota reglament" : "Inscripción libre, parejas de Adultos/Juveniles bajo reglamento"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Registration Confirmation stage display layout */}
            {view === 'confirmacio' && activeRegistration && (
              <Confirmation 
                registration={activeRegistration} 
                config={config}
                onClear={() => {
                  setActiveRegistration(null);
                  setView('public');
                }}
                onUpdate={updateRegistration}
              />
            )}

            {/* 3. Secure Admin Access logging flow */}
            {view === 'login' && (
              <AdminLogin 
                onLoginSuccess={handleAdminLogin}
                onBackToPublic={() => setView(portadaConfig.activa ? 'portada' : 'public')}
              />
            )}

            {/* 4. Protected Workspace Manager: Metrics and general listings */}
            {view === 'admin-dashboard' && (
              <SecretariaErrorBoundary
                fallbackMessage={language === 'ca' ? "Hi ha hagut un error, torna a carregar" : "Ha habido un error, vuelve a cargar"}
                reloadText={language === 'ca' ? "Torna a carregar" : "Volver a cargar"}
              >
                <AdminDashboard 
                  inscripcions={inscripcions}
                  config={config}
                  userRole={userRole}
                  isLoadingInscripcions={isLoadingInscripcions}
                  inscripcionsError={inscripcionsError}
                  scannerConnected={scannerConnectedCount > 0}
                  scannerReconnecting={scannerBackgroundActive && scannerConnectedCount === 0}
                  pendingScansCount={pendingScans.length}
                  onOpenScannerPanel={() => {
                    setOpenPairingModalOnScanner(false);
                    setPreviousAdminView('admin-dashboard');
                    setView('admin-scanner');
                  }}
                  onDisconnectScanner={() => {
                    window.dispatchEvent(new Event('tast:disconnect-all-scanners'));
                    setTimeout(() => {
                      setScannerBackgroundActive(false);
                      setScannerConnectedCount(0);
                    }, 350);
                  }}
                  onSelectInscripcio={(id) => {
                    setActiveScannedRecord(null);
                    setEditId(id);
                    setPreviousAdminView('admin-dashboard');
                    setView('admin-ficha');
                  }}
                  onGoToScanner={(openPairing) => {
                    setOpenPairingModalOnScanner(!!openPairing);
                    setPreviousAdminView('admin-dashboard');
                    setView('admin-scanner');
                  }}
                  onGoToConfig={() => {
                    if (userRole !== 'staff') {
                      setView('admin-config');
                    }
                  }}
                  onLogout={handleAdminLogout}
                  onAddLog={addLog}
                  onDeleteInscripcio={deleteRegistration}
                  onDeleteMultipleInscripcions={deleteMultipleRegistrations}
                  onClearAllInscripcions={clearAllRegistrations}
                  onAddInscripcioManual={addRegistrationManual}
                  onSaveInscripcio={updateRegistration}
                  onRefreshInscripcions={handleRefreshInscripcions}
                />
              </SecretariaErrorBoundary>
            )}

            {/* 5. Detail Auditor sheet views */}
            {view === 'admin-ficha' && editId && (
              <AdminFicha 
                key={editId}
                registration={activeScannedRecord && activeScannedRecord.id === editId ? activeScannedRecord : (inscripcions.find(i => i.id === editId) || activeScannedRecord!)}
                allInscripcions={inscripcions}
                config={config}
                userRole={userRole}
                onBack={() => {
                  if (pendingScans.length > 0) {
                    const [nextRecord, ...remaining] = pendingScans;
                    setPendingScans(remaining);
                    setActiveScannedRecord(nextRecord);
                    setEditId(nextRecord.id);
                    setPreviousAdminView('admin-dashboard');
                    setView('admin-ficha');
                  } else {
                    setEditId(null);
                    setActiveScannedRecord(null);
                    setView(previousAdminView || 'admin-dashboard');
                  }
                }}
                onSave={updateRegistration}
                onRefresh={handleRefreshInscripcions}
              />
            )}

            {/* 6. System Prices & custom questionnaire togglers config (admin only) */}
            {view === 'admin-config' && userRole !== 'staff' && (
              <AdminConfig 
                config={config}
                userRole={userRole}
                onBack={() => setView('admin-dashboard')}
                onSave={saveConfig}
                onResetConfig={handleResetConfig}
                noticies={noticies}
                onSaveNoticies={saveNoticies}
              />
            )}

            {/* 8. Portable Mobile Remote QR Scanner */}
            {view === 'mobile-scanner' && mobileScannerSyncKey && (
              <MobileRemoteScanner 
                syncKey={mobileScannerSyncKey}
                sessionId={mobileScannerSessionId || mobileScannerSyncKey}
                mobileId={mobileScannerMobileId || 'mob_1'}
                mobileName={mobileScannerMobileName || 'Mòbil 1'}
                onBack={() => {
                  // clean URL parameters and go back to public
                  window.history.pushState({}, '', window.location.pathname);
                  setView(portadaConfig.activa ? 'portada' : 'public');
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* 7. Persistent QR Scanner (kept mounted outside AnimatePresence so Realtime stays alive across dashboard/ficha) */}
        {isAdminLoggedIn && (view === 'admin-scanner' || (scannerBackgroundActive && (view === 'admin-dashboard' || view === 'admin-ficha'))) && (
          <div style={view !== 'admin-scanner' ? { display: 'none' } : undefined} className="w-full">
            <AdminScanner 
              inscripcions={inscripcions}
              config={config}
              userRole={userRole}
              initialOpenPairing={openPairingModalOnScanner}
              hidden={view !== 'admin-scanner'}
              onMobileConnected={() => {
                setScannerBackgroundActive(true);
                setOpenPairingModalOnScanner(false);
                setView('admin-dashboard');
              }}
              onConnectionCountChange={(n) => {
                setScannerConnectedCount(n);
              }}
              onScanError={(message) => {
                showToast(message, 'error', 4000);
              }}
              onSelectInscripcio={(id, record) => {
                const resolvedRecord = record || inscripcions.find(i => i.id === id) || null;
                if (viewRef.current === 'admin-ficha') {
                  if (resolvedRecord) {
                    setPendingScans(prev => {
                      if (prev.some(item => item.id === resolvedRecord.id)) {
                        return prev;
                      }
                      return [...prev, resolvedRecord];
                    });
                    const codi = resolvedRecord.codiSeguiment || id;
                    const msg = language === 'ca'
                      ? `Nou escaneig en espera: ${codi} — ${resolvedRecord.c1Nom} & ${resolvedRecord.c2Nom}`
                      : `Nuevo escaneo en espera: ${codi} — ${resolvedRecord.c1Nom} & ${resolvedRecord.c2Nom}`;
                    showToast(msg, 'info', 4500);
                  }
                  return;
                }
                if (resolvedRecord) {
                  setActiveScannedRecord(resolvedRecord);
                }
                setEditId(id);
                setPreviousAdminView('admin-dashboard');
                setView('admin-ficha');
              }}
              onBack={() => {
                setOpenPairingModalOnScanner(false);
                setView('admin-dashboard');
              }}
              onAddLog={addLog}
              onSaveInscripcio={updateRegistration}
            />
          </div>
        )}
      </main>

      {/* Footer information bar */}
      <footer className="bg-zinc-950 py-6 px-8 text-center text-white border-t border-zinc-900 mt-12">
        <p className="font-sans font-black text-xs tracking-tight text-white flex items-center justify-center gap-1">
          {language === 'ca' ? 'ASSOCIACIÓ CULTURAL EL TAST' : 'ASOCIACIÓN CULTURAL EL TAST'} <span className="text-fuchsia-500">•</span> {language === 'ca' ? 'LES COMPARSES DE VILANOVA' : 'LAS COMPARSES DE VILANOVA'}
        </p>
        <p className="text-[10px] text-zinc-500 font-mono mt-1 uppercase tracking-wider">
          {language === 'ca' 
            ? `disseny del quadre de comandament i formulari integral ${activeYear}` 
            : `diseño del cuadro de mando y formulario integral ${activeYear}`}
        </p>
      </footer>

      {/* Floating System Status logs panel (Visible ONLY to authenticated admins in admin views) */}
      {isAdminLoggedIn && !['portada', 'public', 'confirmacio'].includes(view) && (
        <AdminStatusPanel 
          isAdmin={isAdminLoggedIn} 
          inscripcions={inscripcions}
          isLoading={isLoadingInscripcions}
          error={inscripcionsError}
          onRefresh={handleRefreshInscripcions}
        />
      )}

      {/* Floating Help Chatbot (Visible on Portada, Questionnaire, and Confirmation) */}
      {(view === 'portada' || view === 'public' || view === 'confirmacio') && (
        <Chatbot language={language} activeYear={activeYear} />
      )}
    </div>
  );
}
