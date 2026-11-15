import React, { useState, useEffect } from 'react';
import { Compass, Sparkles, CheckCircle2, RotateCcw, Image as ImageIcon, Video, Palette, Play, Eye, FileText, LayoutTemplate, Sliders, Upload, Trash2, Users, Save } from 'lucide-react';
import { PortadaConfig } from './PortadaPage';
import { saveSupabaseSettings, getSupabaseSettings, isSupabaseConfigured, getSupabaseSetting, saveSupabaseSetting } from '../supabaseClient';
import { useLanguage } from '../LanguageContext';
import { useToast } from '../hooks/useToast';
import { saveLogger } from '../services/SaveLogger';
import { useActiveYear } from '../hooks/useActiveYear';
import { DEFAULT_CATEGORIA_DESCRIPTIONS } from '../data';
import { uploadImageToPortadaBucket } from '../utils/storageMedia';

export const DEFAULT_PORTADA_DATA = {
  ca: {
    heading: "Inscripcions Comparses El Tast 2027",
    subtitol: "",
    welcome: "BENVINGUTS AL ESPAI DE REGISTRE OFICIAL DEL TAST",
    description: "Enguany us presentem un qüestionari àgil i integrat amb el nostre sistema de secretaria digital de l'Associació Cultural El Tast. Prepara el teu DNI, escolleix la teva talla d'armilla o samarreta, i obtén el teu QR instantani per recollir el mocador oficial sense cues a la seu social!",
    buttonText: "Inscripció en línia",
    badgeText: "Inscripcions Obertes 2027",
    footerText: "© 2027 ASSOCIACIÓ COMPARSES EL TAST • VILANOVA",
    footerLink1Label: "Normativa",
    footerLink2Label: "secretaria@eltast.cat",
    adminBtn: "Accés Secretaria",
    destacat: "Destacat"
  },
  es: {
    heading: "Inscripciones Comparses El Tast 2027",
    subtitol: "",
    welcome: "BIENVENIDOS AL ESPACIO DE REGISTRO OFICIAL DEL TAST",
    description: "Este año os presentamos un cuestionario ágil e integrado con nuestro sistema de secretaría digital de la Asociación Cultural El Tast. ¡Prepara tu DNI, elige tu talla de chaleco o camiseta, y obtén tu QR instantáneo para recoger el pañuelo oficial sin colas en la sede social!",
    buttonText: "Inscripción en línea",
    badgeText: "Inscripciones Abiertas 2027",
    footerText: "© 2027 ASOCIACIÓN COMPARSAS EL TAST • VILANOVA",
    footerLink1Label: "Normativa",
    footerLink2Label: "secretaria@eltast.cat",
    adminBtn: "Acceso Secretaría",
    destacat: "Destacado"
  }
};

export const PORTADA_CONFIG_DEFAULTS: PortadaConfig = {
  activa: true,
  titolCA: 'Inscripcions Comparses El Tast 2027',
  titolES: 'Inscripciones Comparses El Tast 2027',
  subtitolCA: '',
  subtitolES: '',
  benvingudaCA: "BENVINGUTS AL ESPAI DE REGISTRE OFICIAL DEL TAST",
  benvingudaES: "BIENVENIDOS AL ESPACIO DE REGISTRO OFICIAL DEL TAST",
  descripcioCA: "Enguany us presentem un qüestionari àgil i integrat amb el nostre sistema de secretaria digital de l'Associació Cultural El Tast. Prepara el teu DNI, escolleix la teva talla d'armilla o samarreta, i obtén el teu QR instantani per recollir el mocador oficial sense cues a la seu social!",
  descripcioES: 'Este año os presentamos un cuestionario ágil e integrado con nuestro sistema de secretaría digital de la Asociación Cultural El Tast. ¡Prepara tu DNI, elige tu talla de chaleco o camiseta, y obtén tu QR instantáneo para recoger el pañuelo oficial sin colas en la sede social!',
  
  bgTipus: 'imatge',
  bgColor: '#0c0c0e',
  bgImatgeUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=1200&auto=format&fit=crop', // Beautiful festival lights
  bgVideoUrl: 'https://www.youtube.com/watch?v=5df06uXk7nQ', // Placeholder or generic festival reel
  
  contingutTipus: 'imatge',
  contingutImatgeUrl: 'https://images.unsplash.com/photo-1533227268428-f9ed0900fb3b?q=80&w=800&auto=format&fit=crop', // Festive candies
  contingutVideoUrl: '',
  
  botoTextCA: 'Inscripció en línia',
  botoTextES: 'Inscripción en línea',

  // Defaults for image crop and colors
  bgImatgeX: 50,
  bgImatgeY: 50,
  bgImatgeScale: 'cover',
  bgImatgeOpacity: 40,
  bgImatgeSaturacio: 100,
  bgImatgeBrightness: 100,

  contingutImatgeX: 50,
  contingutImatgeY: 50,
  contingutImatgeScale: 'cover',

  // Color customization defaults
  accentColor: '#ff0090',
  titolColor: '#ffffff',
  subtitolColor: '#a1a1aa',
  descripcioColor: '#d4d4d8',
  botoBgColor: '#ff0090',
  botoTextColor: '#ffffff',

  // Badge customization defaults
  badgeTextCA: 'Inscripcions Obertes 2027',
  badgeTextES: 'Inscripciones Abiertas 2027',
  badgeIcon: 'compass',
  badgeStyle: 'custom',
  badgeBgColor: '#ff0090',
  badgeTextColor: '#ffffff',
  badgeBorderColor: 'rgba(255, 0, 144, 0.4)',
  badgeSpinIcon: true,

  // Footer customization defaults
  footerTextCA: '© 2027 ASSOCIACIÓ COMPARSES EL TAST • VILANOVA',
  footerTextES: '© 2027 ASOCIACIÓN COMPARSAS EL TAST • VILANOVA',
  footerLink1LabelCA: 'Normativa',
  footerLink1LabelES: 'Normativa',
  footerLink1Url: '#',
  footerLink2LabelCA: 'secretaria@eltast.cat',
  footerLink2LabelES: 'secretaria@eltast.cat',
  footerLink2Url: 'mailto:secretaria@eltast.cat',
  footerTextColor: '#71717a',

  // Button advanced customization defaults
  botoTextSize: 'text-xs md:text-sm',
  botoFontWeight: 'font-black',
  botoRounded: 'rounded-2xl',
  botoShadowSize: 'shadow-xl',
  botoShadowColor: '#ff0090',
  botoBorderWidth: 0,
  botoBorderColor: 'transparent',
  botoLetterSpacing: 'tracking-wider',
  botoUppercase: true,

  // Footer styling helper defaults
  footerLinkHoverColor: '#ff0090',
  footerTextSize: 'text-[10px]',
  footerFontWeight: 'font-normal',
  footerUppercase: true,
  footerLetterSpacing: 'tracking-wider',
  footerBorderTopColor: 'rgba(255, 255, 255, 0.1)',
  footerFontMono: true,
  footerShadowEnabled: false,
  cuestionariActiu: true,
  ca: {
    heading: "Inscripcions Comparses El Tast 2027",
    subtitol: "",
    welcome: "BENVINGUTS AL ESPAI DE REGISTRE OFICIAL DEL TAST",
    description: "Enguany us presentem un qüestionari àgil i integrat amb el nostre sistema de secretaria digital de l'Associació Cultural El Tast. Prepara el teu DNI, escolleix la teva talla d'armilla o samarreta, i obtén el teu QR instantani per recollir el mocador oficial sense cues a la seu social!",
    buttonText: "Inscripció en línia",
    badgeText: "Inscripcions Obertes 2027",
    footerText: "© 2027 ASSOCIACIÓ COMPARSES EL TAST • VILANOVA"
  },
  es: {
    heading: "Inscripciones Comparses El Tast 2027",
    subtitol: "",
    welcome: "BIENVENIDOS AL ESPACIO DE REGISTRO OFICIAL DEL TAST",
    description: "Este año os presentamos un cuestionario ágil e integrado con nuestro sistema de secretaría digital de la Asociación Cultural El Tast. ¡Prepara tu DNI, elige tu talla de chaleco o camiseta, y obtén tu QR instantáneo para recoger el pañuelo oficial sin colas en la sede social!",
    buttonText: "Inscripción en línea",
    badgeText: "Inscripciones Abiertas 2027",
    footerText: "© 2027 ASOCIACIÓN COMPARSAS EL TAST • VILANOVA"
  }
};

export function ensureValidPortadaConfig(raw: any, activeYear: string = '2027'): PortadaConfig {
  if (!raw) return { ...PORTADA_CONFIG_DEFAULTS };
  const base = { ...PORTADA_CONFIG_DEFAULTS, ...raw };
  
  // 1. Process Catalan heading (preserve what user set, do not invent old texts)
  const caHeading = raw?.titolCA !== undefined 
    ? raw.titolCA 
    : (raw?.ca?.heading ?? `Inscripcions Comparses El Tast ${activeYear}`);

  // 2. Process Catalan welcome & subtitle
  let caWelcome = raw?.benvingudaCA !== undefined 
    ? raw.benvingudaCA 
    : raw?.ca?.welcome;

  let caSubtitol = raw?.subtitolCA !== undefined 
    ? raw.subtitolCA 
    : raw?.ca?.subtitol;

  if (caWelcome === undefined) {
    if (caSubtitol && (caSubtitol.toLowerCase().includes('benvingut') || caSubtitol.toLowerCase().includes('bienvenido'))) {
      caWelcome = caSubtitol;
      caSubtitol = '';
    } else {
      caWelcome = PORTADA_CONFIG_DEFAULTS.benvingudaCA || DEFAULT_PORTADA_DATA.ca.welcome;
    }
  }
  if (caSubtitol === undefined) {
    caSubtitol = '';
  }

  // 3. Process Catalan description
  const caDesc = raw?.descripcioCA !== undefined 
    ? raw.descripcioCA 
    : (raw?.ca?.description ?? PORTADA_CONFIG_DEFAULTS.descripcioCA);

  // 4. Process Spanish heading
  const esHeading = raw?.titolES !== undefined 
    ? raw.titolES 
    : (raw?.es?.heading ?? `Inscripciones Comparses El Tast ${activeYear}`);

  // 5. Process Spanish welcome & subtitle
  let esWelcome = raw?.benvingudaES !== undefined 
    ? raw.benvingudaES 
    : raw?.es?.welcome;

  let esSubtitol = raw?.subtitolES !== undefined 
    ? raw.subtitolES 
    : raw?.es?.subtitol;

  if (esWelcome === undefined) {
    if (esSubtitol && (esSubtitol.toLowerCase().includes('bienvenido') || esSubtitol.toLowerCase().includes('benvingut'))) {
      esWelcome = esSubtitol;
      esSubtitol = '';
    } else {
      esWelcome = PORTADA_CONFIG_DEFAULTS.benvingudaES || DEFAULT_PORTADA_DATA.es.welcome;
    }
  }
  if (esSubtitol === undefined) {
    esSubtitol = '';
  }

  // 6. Process Spanish description
  const esDesc = raw?.descripcioES !== undefined 
    ? raw.descripcioES 
    : (raw?.es?.description ?? PORTADA_CONFIG_DEFAULTS.descripcioES);

  const caBtn = raw?.botoTextCA !== undefined ? raw.botoTextCA : (raw?.ca?.buttonText ?? 'Inscripció en línia');
  const esBtn = raw?.botoTextES !== undefined ? raw.botoTextES : (raw?.es?.buttonText ?? 'Inscripción en línea');

  const caBadge = raw?.badgeTextCA !== undefined ? raw.badgeTextCA : (raw?.ca?.badgeText ?? `Inscripcions Obertes ${activeYear}`);
  const esBadge = raw?.badgeTextES !== undefined ? raw.badgeTextES : (raw?.es?.badgeText ?? `Inscripciones Abiertas ${activeYear}`);

  const caFooter = raw?.footerTextCA !== undefined ? raw.footerTextCA : (raw?.ca?.footerText ?? `© ${activeYear} ASSOCIACIÓ COMPARSES EL TAST • VILANOVA`);
  const esFooter = raw?.footerTextES !== undefined ? raw.footerTextES : (raw?.es?.footerText ?? `© ${activeYear} ASOCIACIÓN COMPARSAS EL TAST • VILANOVA`);

  return {
    ...base,
    titolCA: caHeading,
    titolES: esHeading,
    subtitolCA: caSubtitol,
    subtitolES: esSubtitol,
    benvingudaCA: caWelcome,
    benvingudaES: esWelcome,
    descripcioCA: caDesc,
    descripcioES: esDesc,
    botoTextCA: caBtn,
    botoTextES: esBtn,
    badgeTextCA: caBadge,
    badgeTextES: esBadge,
    footerTextCA: caFooter,
    footerTextES: esFooter,
    ca: {
      ...(raw?.ca || {}),
      heading: caHeading,
      subtitol: caSubtitol,
      welcome: caWelcome,
      description: caDesc,
      buttonText: caBtn,
      badgeText: caBadge,
      footerText: caFooter
    },
    es: {
      ...(raw?.es || {}),
      heading: esHeading,
      subtitol: esSubtitol,
      welcome: esWelcome,
      description: esDesc,
      buttonText: esBtn,
      badgeText: esBadge,
      footerText: esFooter
    }
  };
}

interface AdminPortadaProps {
  language?: 'ca' | 'es';
  onAddLog?: (txt: string) => void;
}

export default function AdminPortada({ onAddLog }: AdminPortadaProps) {
  const { language, t } = useLanguage();
  const activeYear = useActiveYear();
  const { showToast } = useToast();
  const [config, setConfig] = useState<PortadaConfig>(() => {
    try {
      const saved = localStorage.getItem('tast_portada_config_2026');
      if (saved) {
        return { ...PORTADA_CONFIG_DEFAULTS, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error("Error loading Portada config", e);
    }
    return PORTADA_CONFIG_DEFAULTS;
  });

  const [estatInscripcions, setEstatInscripcions] = useState<'obertes' | 'espera' | 'tancades'>('obertes');
  const [estatAdult, setEstatAdult] = useState<'obertes' | 'espera' | 'tancades'>('obertes');
  const [estatJuvenil, setEstatJuvenil] = useState<'obertes' | 'espera' | 'tancades'>('obertes');
  const [limitAdult, setLimitAdult] = useState<string>(() => {
    try {
      const v = localStorage.getItem('categoria_adulta_limit');
      return (v && v !== '0') ? v : '';
    } catch {
      return '';
    }
  });
  const [limitJuvenil, setLimitJuvenil] = useState<string>(() => {
    try {
      const v = localStorage.getItem('categoria_juvenil_limit');
      return (v && v !== '0') ? v : '';
    } catch {
      return '';
    }
  });
  const [savingLimitAdult, setSavingLimitAdult] = useState(false);
  const [savingLimitJuvenil, setSavingLimitJuvenil] = useState(false);
  const [categoryLiveCounts, setCategoryLiveCounts] = useState<{
    adult: { admitted: number; waitlist: number };
    juvenil: { admitted: number; waitlist: number };
  }>({
    adult: { admitted: 0, waitlist: 0 },
    juvenil: { admitted: 0, waitlist: 0 }
  });
  const [activeTab, setActiveTab] = useState<'semaforo' | 'textos' | 'fondo'>('semaforo');

  // Load from Supabase on mount
  useEffect(() => {
    async function loadConfig() {
      const norm = (v: any): 'obertes' | 'espera' | 'tancades' | null => {
        if (!v) return null;
        const s = String(v).trim().toLowerCase();
        if (s === 'espera' || s === 'llista_espera') return 'espera';
        if (s === 'tancades') return 'tancades';
        if (s === 'obertes') return 'obertes';
        return null;
      };

      // Load category live counts from public status endpoint
      try {
        const { fetchCategoryAdmissionStatus } = await import('../supabaseClient');
        const status = await fetchCategoryAdmissionStatus();
        if (status) {
          setCategoryLiveCounts({
            adult: { admitted: status.adult.admitted, waitlist: status.adult.waitlist },
            juvenil: { admitted: status.juvenil.admitted, waitlist: status.juvenil.waitlist }
          });
          if (status.adult.limit > 0) {
            setLimitAdult(String(status.adult.limit));
          }
          if (status.juvenil.limit > 0) {
            setLimitJuvenil(String(status.juvenil.limit));
          }
        }
      } catch (err) {
        console.warn("Could not load initial category admission counts:", err);
      }

      if (!isSupabaseConfigured) {
        try {
          const localAdult = norm(localStorage.getItem('categoria_adulta_estat'));
          const localJuvenil = norm(localStorage.getItem('categoria_juvenil_estat'));
          const localGlobal = norm(localStorage.getItem('estat_inscripcio_global'));
          const scJson = localStorage.getItem('tast_config_2026');
          let scAdult: any = null;
          let scJuvenil: any = null;
          let scGlobal: any = null;
          if (scJson) {
            const sc = JSON.parse(scJson);
            scAdult = norm(sc.estatInscripcionsAdult);
            scJuvenil = norm(sc.estatInscripcionsJuvenil);
            scGlobal = norm(sc.estatInscripcions);
          }
          const finalGlobal = localGlobal || scGlobal || 'obertes';
          const finalAdult = localAdult || scAdult || finalGlobal;
          const finalJuvenil = localJuvenil || scJuvenil || finalGlobal;
          setEstatAdult(finalAdult);
          setEstatJuvenil(finalJuvenil);
          setEstatInscripcions(finalAdult === 'tancades' && finalJuvenil === 'tancades' ? 'tancades' : (finalAdult === 'espera' && finalJuvenil === 'espera' ? 'espera' : 'obertes'));
        } catch {}
        return;
      }
      try {
        const dbConfig = await getSupabaseSettings();
        if (dbConfig) {
          const validated = ensureValidPortadaConfig(dbConfig, activeYear);
          setConfig(validated);
        }
        
        const { getSupabaseSetting } = await import('../supabaseClient');
        const [sc, dbAdult, dbJuvenil, dbGlobal, dbLimitAdult, dbLimitJuvenil] = await Promise.all([
          getSupabaseSetting<any>('tast_config_2026', null, true),
          getSupabaseSetting<string | null>('categoria_adulta_estat', null, true),
          getSupabaseSetting<string | null>('categoria_juvenil_estat', null, true),
          getSupabaseSetting<string | null>('estat_inscripcio_global', null, true),
          getSupabaseSetting<any>('categoria_adulta_limit', null, true),
          getSupabaseSetting<any>('categoria_juvenil_limit', null, true),
        ]);

        const fallbackGlobal = norm(dbGlobal) || norm(sc?.estatInscripcions) || 'obertes';
        const adultVal = norm(dbAdult) || norm(sc?.estatInscripcionsAdult) || fallbackGlobal;
        const juvenilVal = norm(dbJuvenil) || norm(sc?.estatInscripcionsJuvenil) || fallbackGlobal;

        setEstatAdult(adultVal);
        setEstatJuvenil(juvenilVal);
        setEstatInscripcions(adultVal === 'tancades' && juvenilVal === 'tancades' ? 'tancades' : (adultVal === 'espera' && juvenilVal === 'espera' ? 'espera' : 'obertes'));

        if (dbLimitAdult !== null && dbLimitAdult !== undefined) {
          const parsed = parseInt(String(dbLimitAdult), 10) || 0;
          setLimitAdult(parsed > 0 ? String(parsed) : '');
          localStorage.setItem('categoria_adulta_limit', String(parsed));
        }
        if (dbLimitJuvenil !== null && dbLimitJuvenil !== undefined) {
          const parsed = parseInt(String(dbLimitJuvenil), 10) || 0;
          setLimitJuvenil(parsed > 0 ? String(parsed) : '');
          localStorage.setItem('categoria_juvenil_limit', String(parsed));
        }
      } catch (e) {
        console.error("Error fetching admin config from Supabase:", e);
      }
    }
    loadConfig().catch(err => console.error("Unhandled error in loadConfig inside AdminPortada:", err));
  }, []);

  // Category Descriptions (Adulta & Juvenil) state
  const [catDesc, setCatDesc] = useState(() => {
    try {
      const c1 = localStorage.getItem('categoria_adulta_desc_ca');
      const c2 = localStorage.getItem('categoria_adulta_desc_es');
      const c3 = localStorage.getItem('categoria_juvenil_desc_ca');
      const c4 = localStorage.getItem('categoria_juvenil_desc_es');
      return {
        categoria_adulta_desc_ca: c1 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_ca,
        categoria_adulta_desc_es: c2 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_es,
        categoria_juvenil_desc_ca: c3 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_ca,
        categoria_juvenil_desc_es: c4 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_es,
      };
    } catch {
      return DEFAULT_CATEGORIA_DESCRIPTIONS;
    }
  });

  const [savingCatDesc, setSavingCatDesc] = useState(false);
  const [catDescSavedSuccess, setCatDescSavedSuccess] = useState(false);
  const [catDescError, setCatDescError] = useState<string | null>(null);

  // Fetch categoria descriptions from Supabase settings table on mount
  useEffect(() => {
    async function loadCategoriaDescriptions() {
      // 1. Check localStorage first
      try {
        const c1 = localStorage.getItem('categoria_adulta_desc_ca');
        const c2 = localStorage.getItem('categoria_adulta_desc_es');
        const c3 = localStorage.getItem('categoria_juvenil_desc_ca');
        const c4 = localStorage.getItem('categoria_juvenil_desc_es');
        if (c1 || c2 || c3 || c4) {
          setCatDesc({
            categoria_adulta_desc_ca: c1 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_ca,
            categoria_adulta_desc_es: c2 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_es,
            categoria_juvenil_desc_ca: c3 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_ca,
            categoria_juvenil_desc_es: c4 || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_es,
          });
        }
      } catch (e) {}

      // 2. Fetch from Supabase
      if (isSupabaseConfigured) {
        try {
          const [dbCaAdulta, dbEsAdulta, dbCaJuvenil, dbEsJuvenil] = await Promise.all([
            getSupabaseSetting<string | null>('categoria_adulta_desc_ca', null, true),
            getSupabaseSetting<string | null>('categoria_adulta_desc_es', null, true),
            getSupabaseSetting<string | null>('categoria_juvenil_desc_ca', null, true),
            getSupabaseSetting<string | null>('categoria_juvenil_desc_es', null, true),
          ]);

          const resolved = {
            categoria_adulta_desc_ca: dbCaAdulta || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_ca,
            categoria_adulta_desc_es: dbEsAdulta || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_es,
            categoria_juvenil_desc_ca: dbCaJuvenil || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_ca,
            categoria_juvenil_desc_es: dbEsJuvenil || DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_es,
          };

          setCatDesc(resolved);

          try {
            localStorage.setItem('categoria_adulta_desc_ca', resolved.categoria_adulta_desc_ca);
            localStorage.setItem('categoria_adulta_desc_es', resolved.categoria_adulta_desc_es);
            localStorage.setItem('categoria_juvenil_desc_ca', resolved.categoria_juvenil_desc_ca);
            localStorage.setItem('categoria_juvenil_desc_es', resolved.categoria_juvenil_desc_es);
          } catch {}

          // Ensure settings records exist in Supabase by inserting defaults if missing
          if (!dbCaAdulta) await saveSupabaseSetting('categoria_adulta_desc_ca', resolved.categoria_adulta_desc_ca);
          if (!dbEsAdulta) await saveSupabaseSetting('categoria_adulta_desc_es', resolved.categoria_adulta_desc_es);
          if (!dbCaJuvenil) await saveSupabaseSetting('categoria_juvenil_desc_ca', resolved.categoria_juvenil_desc_ca);
          if (!dbEsJuvenil) await saveSupabaseSetting('categoria_juvenil_desc_es', resolved.categoria_juvenil_desc_es);
        } catch (err) {
          console.error("Error loading category descriptions in AdminPortada:", err);
        }
      }
    }

    loadCategoriaDescriptions().catch(err => console.error("Unhandled error in loadCategoriaDescriptions:", err));
  }, []);

  const handleSaveCategoriaDescriptions = async () => {
    setSavingCatDesc(true);
    setCatDescError(null);
    setCatDescSavedSuccess(false);

    try {
      // 1. Save to LocalStorage immediately
      localStorage.setItem('categoria_adulta_desc_ca', catDesc.categoria_adulta_desc_ca);
      localStorage.setItem('categoria_adulta_desc_es', catDesc.categoria_adulta_desc_es);
      localStorage.setItem('categoria_juvenil_desc_ca', catDesc.categoria_juvenil_desc_ca);
      localStorage.setItem('categoria_juvenil_desc_es', catDesc.categoria_juvenil_desc_es);

      // 2. Save to Supabase settings table
      if (isSupabaseConfigured) {
        await Promise.all([
          saveSupabaseSetting('categoria_adulta_desc_ca', catDesc.categoria_adulta_desc_ca),
          saveSupabaseSetting('categoria_adulta_desc_es', catDesc.categoria_adulta_desc_es),
          saveSupabaseSetting('categoria_juvenil_desc_ca', catDesc.categoria_juvenil_desc_ca),
          saveSupabaseSetting('categoria_juvenil_desc_es', catDesc.categoria_juvenil_desc_es),
        ]);
      }

      // 3. Dispatch events to notify PublicForm and other open components/tabs
      window.dispatchEvent(new Event('categoriaDescChanged'));
      window.dispatchEvent(new Event('storage'));

      setCatDescSavedSuccess(true);
      setTimeout(() => setCatDescSavedSuccess(false), 4000);

      showToast(
        language === 'ca'
          ? "✓ Descripcions de categories desades correctament a Supabase"
          : "✓ Descripciones de categorías guardadas correctamente en Supabase",
        'success'
      );

      saveLogger.log(
        'Admin Portada',
        language === 'ca' ? 'Descripcions de categories actualitzades' : 'Descripciones de categorías actualizadas',
        'success',
        language === 'ca' ? 'Sincronitzat amb Supabase (4 registres de categories)' : 'Sincronizado con Supabase (4 registros de categorías)'
      );

      if (onAddLog) {
        onAddLog(
          language === 'ca'
            ? "S'han desat les descripcions de les modalitats Adulta i Juvenil a Supabase."
            : "Se han guardado las descripciones de las modalidades Adulta y Juvenil en Supabase."
        );
      }
    } catch (err: any) {
      console.error("Error saving category descriptions to Supabase:", err);
      setCatDescError(err.message || String(err));
      showToast(
        language === 'ca'
          ? "Error en desar les descripcions a Supabase"
          : "Error al guardar las descripciones en Supabase",
        'error'
      );
    } finally {
      setSavingCatDesc(false);
    }
  };

  const handleResetCategoriaDescriptions = () => {
    if (window.confirm(language === 'ca'
      ? "Voleu restaurar les descripcions per defecte de les categories?"
      : "¿Desea restaurar las descripciones por defecto de las categorías?")) {
      setCatDesc({
        categoria_adulta_desc_ca: DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_ca,
        categoria_adulta_desc_es: DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_es,
        categoria_juvenil_desc_ca: DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_ca,
        categoria_juvenil_desc_es: DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_es,
      });
      showToast(
        language === 'ca'
          ? "Valors restaurats. Recordeu fer clic a 'Guardar Descripcions'."
          : "Valores restaurados. Recuerde hacer clic en 'Guardar Descripciones'.",
        'info'
      );
    }
  };

  const [activeLangTab, setActiveLangTab] = useState<'ca' | 'es'>('ca');
  const [saveSuccess, setSaveSuccess] = useState(false);
  
  const [savingSemafor, setSavingSemafor] = useState<boolean>(false);
  const [semaforSaveError, setSemaforSaveError] = useState<string | null>(null);
  const [semaforSaveSuccess, setSemaforSaveSuccess] = useState<boolean>(false);

  const handleEstatCategoriaChange = async (
    categoria: 'adult' | 'juvenil',
    newState: 'obertes' | 'espera' | 'tancades'
  ) => {
    if (categoria === 'adult') {
      setEstatAdult(newState);
    } else {
      setEstatJuvenil(newState);
    }
    setSavingSemafor(true);
    setSemaforSaveError(null);
    setSemaforSaveSuccess(false);

    const settingKey = categoria === 'adult' ? 'categoria_adulta_estat' : 'categoria_juvenil_estat';
    const configProp = categoria === 'adult' ? 'estatInscripcionsAdult' : 'estatInscripcionsJuvenil';

    const currentAdult = categoria === 'adult' ? newState : estatAdult;
    const currentJuvenil = categoria === 'juvenil' ? newState : estatJuvenil;
    const combinedGlobal = currentAdult === 'tancades' && currentJuvenil === 'tancades'
      ? 'tancades'
      : (currentAdult === 'espera' && currentJuvenil === 'espera' ? 'espera' : 'obertes');

    setEstatInscripcions(combinedGlobal);

    try {
      // 1. Save to LocalStorage first
      localStorage.setItem(settingKey, newState);
      localStorage.setItem('estat_inscripcio_global', combinedGlobal);

      const scJson = localStorage.getItem('tast_config_2026');
      if (scJson) {
        try {
          const sc = JSON.parse(scJson);
          sc[configProp] = newState;
          sc.estatInscripcions = combinedGlobal;
          localStorage.setItem('tast_config_2026', JSON.stringify(sc));
        } catch {}
      }

      // Dispatch custom event to let App & PublicForm know configuration changed
      window.dispatchEvent(new Event('portadaConfigChanged'));
      window.dispatchEvent(new Event('sistemaConfigChanged'));

      // 2. Save to Supabase
      if (isSupabaseConfigured) {
        const { getSupabaseSetting, saveSupabaseSetting } = await import('../supabaseClient');
        
        // Save the direct category setting key
        const successKey = await saveSupabaseSetting(settingKey, newState);
        if (!successKey) {
          throw new Error(`No s'ha pogut canviar la clau '${settingKey}' a Supabase.`);
        }

        // Also update tast_config_2026 and estat_inscripcio_global
        const sc = await getSupabaseSetting<any>('tast_config_2026', null, true);
        if (sc) {
          sc[configProp] = newState;
          sc.estatInscripcions = combinedGlobal;
          const successConfig = await saveSupabaseSetting('tast_config_2026', sc);
          if (!successConfig) {
            throw new Error("No s'ha pogut actualitzar la clau 'tast_config_2026' a Supabase.");
          }
        }
        await saveSupabaseSetting('estat_inscripcio_global', combinedGlobal);
      }

      setSemaforSaveSuccess(true);
      setTimeout(() => setSemaforSaveSuccess(false), 3000);
      const catLabel = categoria === 'adult'
        ? (language === 'ca' ? 'Parella Adulta' : 'Pareja Adulta')
        : (language === 'ca' ? 'Parella Juvenil' : 'Pareja Juvenil');

      showToast(
        language === 'ca'
          ? `✓ ${catLabel}: Estat actualitzat a ${newState.toUpperCase()}`
          : `✓ ${catLabel}: Estado actualizado a ${newState.toUpperCase()}`,
        'success'
      );
      saveLogger.log(
        'Admin Portada',
        language === 'ca' ? `Actualitzar estat ${catLabel}: ${newState.toUpperCase()}` : `Actualizar estado ${catLabel}: ${newState.toUpperCase()}`,
        'success',
        language === 'ca' ? 'Sincronitzat amb Supabase' : 'Sincronizado con Supabase'
      );

      if (onAddLog) {
        onAddLog(language === 'ca' 
          ? `S'ha canviat l'estat de ${catLabel} a: ${newState.toUpperCase()} a Supabase.` 
          : `Se ha cambiado el estado de ${catLabel} a: ${newState.toUpperCase()} en Supabase.`
        );
      }
    } catch (err: any) {
      console.error(`Error canviant estat per a ${categoria}:`, err);
      const errorMsg = err.message || JSON.stringify(err);
      setSemaforSaveError(language === 'ca'
        ? `Error en desar a Supabase: ${errorMsg}`
        : `Error al guardar en Supabase: ${errorMsg}`
      );
      showToast(
        language === 'ca'
          ? `❌ Error al desar l'estat: ${errorMsg}`
          : `❌ Error al guardar el estado: ${errorMsg}`,
        'error'
      );
      saveLogger.log(
        'Admin Portada',
        language === 'ca' ? `Actualitzar estat ${categoria}: ${newState.toUpperCase()}` : `Actualizar estado ${categoria}: ${newState.toUpperCase()}`,
        'error',
        undefined,
        errorMsg
      );
    } finally {
      setSavingSemafor(false);
    }
  };

  const handleEstatInscripcionsChange = async (newState: 'obertes' | 'espera' | 'tancades') => {
    await handleEstatCategoriaChange('adult', newState);
    await handleEstatCategoriaChange('juvenil', newState);
  };

  const handleSaveLimit = async (cat: 'adult' | 'juvenil', rawVal: string) => {
    const isAdult = cat === 'adult';
    const setSaving = isAdult ? setSavingLimitAdult : setSavingLimitJuvenil;
    setSaving(true);
    const key = isAdult ? 'categoria_adulta_limit' : 'categoria_juvenil_limit';
    const num = Math.max(0, parseInt(rawVal.trim() || '0', 10) || 0);

    try {
      localStorage.setItem(key, String(num));
      const { saveSupabaseSetting, fetchCategoryAdmissionStatus } = await import('../supabaseClient');
      await saveSupabaseSetting(key, num);

      // Also update tast_config_2026 if present
      const scJson = localStorage.getItem('tast_config_2026');
      if (scJson) {
        try {
          const sc = JSON.parse(scJson);
          if (isAdult) sc.categoriaAdultaLimit = num;
          else sc.categoriaJuvenilLimit = num;
          localStorage.setItem('tast_config_2026', JSON.stringify(sc));
        } catch {}
      }

      window.dispatchEvent(new Event('portadaConfigChanged'));
      window.dispatchEvent(new Event('sistemaConfigChanged'));

      showToast(
        language === 'ca'
          ? `✓ Límit per a ${isAdult ? 'Parella Adulta' : 'Parella Juvenil'} desat (${num > 0 ? num : 'sense límit'})`
          : `✓ Límite para ${isAdult ? 'Pareja Adulta' : 'Pareja Juvenil'} guardado (${num > 0 ? num : 'sin límite'})`,
        'success'
      );

      // Refresh live counts & status
      const status = await fetchCategoryAdmissionStatus();
      if (status) {
        setCategoryLiveCounts({
          adult: { admitted: status.adult.admitted, waitlist: status.adult.waitlist },
          juvenil: { admitted: status.juvenil.admitted, waitlist: status.juvenil.waitlist }
        });
      }
    } catch (err: any) {
      console.error(`Error desant límit per a ${cat}:`, err);
      showToast(
        language === 'ca'
          ? `❌ Error en desar el límit: ${err.message || err}`
          : `❌ Error al guardar el límite: ${err.message || err}`,
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const configToSave = ensureValidPortadaConfig(config, activeYear);
    setConfig(configToSave);

    const numAdultLimit = Math.max(0, parseInt(String(limitAdult || '0'), 10) || 0);
    const numJuvenilLimit = Math.max(0, parseInt(String(limitJuvenil || '0'), 10) || 0);

    // Save to localStorage as a fast local copy fallback
    localStorage.setItem('tast_portada_config_2026', JSON.stringify(configToSave));
    localStorage.setItem('estat_inscripcio_global', estatInscripcions);
    localStorage.setItem('categoria_adulta_estat', estatAdult);
    localStorage.setItem('categoria_juvenil_estat', estatJuvenil);
    localStorage.setItem('categoria_adulta_limit', String(numAdultLimit));
    localStorage.setItem('categoria_juvenil_limit', String(numJuvenilLimit));
    
    const scJson = localStorage.getItem('tast_config_2026');
    if (scJson) {
      try {
        const sc = JSON.parse(scJson);
        sc.estatInscripcions = estatInscripcions;
        sc.estatInscripcionsAdult = estatAdult;
        sc.estatInscripcionsJuvenil = estatJuvenil;
        sc.categoriaAdultaLimit = numAdultLimit;
        sc.categoriaJuvenilLimit = numJuvenilLimit;
        localStorage.setItem('tast_config_2026', JSON.stringify(sc));
      } catch {}
    }
    
    try {
      // Save to Supabase using settings table
      let synced = false;
      if (isSupabaseConfigured) {
        synced = await saveSupabaseSettings(configToSave);
        
        const { getSupabaseSetting, saveSupabaseSetting } = await import('../supabaseClient');
        const sc = await getSupabaseSetting('tast_config_2026', null, true);
        if (sc) {
          sc.estatInscripcions = estatInscripcions;
          sc.estatInscripcionsAdult = estatAdult;
          sc.estatInscripcionsJuvenil = estatJuvenil;
          sc.categoriaAdultaLimit = numAdultLimit;
          sc.categoriaJuvenilLimit = numJuvenilLimit;
          await saveSupabaseSetting('tast_config_2026', sc);
        }
        await saveSupabaseSetting('estat_inscripcio_global', estatInscripcions);
        await saveSupabaseSetting('categoria_adulta_estat', estatAdult);
        await saveSupabaseSetting('categoria_juvenil_estat', estatJuvenil);
        await saveSupabaseSetting('categoria_adulta_limit', numAdultLimit);
        await saveSupabaseSetting('categoria_juvenil_limit', numJuvenilLimit);
      }
      
      // Dispatch custom event to let App know configuration changed
      window.dispatchEvent(new Event('portadaConfigChanged'));
      window.dispatchEvent(new Event('sistemaConfigChanged'));
      
      setSaveSuccess(true);
      showToast(
        language === 'ca' 
          ? `✓ Configuració de la Portada desada correctament${synced ? " (Sincronitzat)" : ""}` 
          : `✓ Configuración de la Portada guardada correctamente${synced ? " (Sincronizado)" : ""}`,
        'success'
      );
      saveLogger.log(
        'Admin Portada',
        language === 'ca' ? 'Guardar portada' : 'Guardar portada',
        'success',
        language === 'ca' ? `Textos i fons actualitzats${synced ? " (Sincronitzat)" : ""}` : `Textos y fondo actualizados${synced ? " (Sincronizado)" : ""}`
      );
      if (onAddLog) {
        onAddLog(language === 'ca' 
          ? `Configuració de la pantalla de Portada actualitzada correctament${synced ? " (Sincronitzat amb Supabase)" : ""}.` 
          : `Configuración de la pantalla de Portada actualizada correctamente${synced ? " (Sincronizado con Supabase)" : ""}.`
        );
      }
    } catch (err: any) {
      console.error("Error saving portada config:", err);
      const errorMsg = err?.message || String(err);
      showToast(
        language === 'ca'
          ? `❌ Error al desar la configuració: ${errorMsg}`
          : `❌ Error al guardar la configuración: ${errorMsg}`,
        'error'
      );
      saveLogger.log(
        'Admin Portada',
        language === 'ca' ? 'Guardar portada' : 'Guardar portada',
        'error',
        undefined,
        errorMsg
      );
    }
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleResetDefaults = async () => {
    if (window.confirm(language === 'ca' 
      ? "Segur que vols restaurar els valors per defecte de la Portada?" 
      : "¿Seguro que quieres restaurar los valores por defecto de la Portada?")) {
      
      setConfig(PORTADA_CONFIG_DEFAULTS);
      localStorage.setItem('tast_portada_config_2026', JSON.stringify(PORTADA_CONFIG_DEFAULTS));
      
      try {
        let synced = false;
        if (isSupabaseConfigured) {
          synced = await saveSupabaseSettings(PORTADA_CONFIG_DEFAULTS);
        }
        
        window.dispatchEvent(new Event('portadaConfigChanged'));
        showToast(
          language === 'ca'
            ? `✓ Portada restablerta als valors per defecte`
            : `✓ Portada restablecida a los valores por defecto`,
          'success'
        );
        saveLogger.log(
          'Admin Portada',
          language === 'ca' ? 'Restablir portada' : 'Restablecer portada',
          'success',
          language === 'ca' ? 'Valors per defecte de la Portada restablerts correctament' : 'Valores por defecto de la Portada restablecidos correctamente'
        );
        
        if (onAddLog) {
          onAddLog(language === 'ca' 
            ? `Restaurats valors per defecte de la Portada${synced ? " (Sincronitzat amb Supabase)" : ""}.` 
            : `Restaurado valores por defecto de la Portada${synced ? " (Sincronizado con Supabase)" : ""}.`
          );
        }
      } catch (err: any) {
        const errorMsg = err?.message || String(err);
        showToast(
          language === 'ca'
            ? `❌ Error al restablir la portada: ${errorMsg}`
            : `❌ Error al restablecer la portada: ${errorMsg}`,
          'error'
        );
        saveLogger.log(
          'Admin Portada',
          language === 'ca' ? 'Restablir portada' : 'Restablecer portada',
          'error',
          undefined,
          errorMsg
        );
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    }
  };

  const [textEditingLang, setTextEditingLang] = useState<'ca' | 'es'>(language === 'es' ? 'es' : 'ca');

  const updateField = <K extends keyof PortadaConfig>(field: K, value: PortadaConfig[K]) => {
    setConfig(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'titolCA') next.ca = { ...next.ca, heading: value as string };
      if (field === 'titolES') next.es = { ...next.es, heading: value as string };
      if (field === 'subtitolCA') next.ca = { ...next.ca, subtitol: value as string };
      if (field === 'subtitolES') next.es = { ...next.es, subtitol: value as string };
      if (field === 'benvingudaCA') next.ca = { ...next.ca, welcome: value as string };
      if (field === 'benvingudaES') next.es = { ...next.es, welcome: value as string };
      if (field === 'descripcioCA') next.ca = { ...next.ca, description: value as string };
      if (field === 'descripcioES') next.es = { ...next.es, description: value as string };
      if (field === 'botoTextCA') next.ca = { ...next.ca, buttonText: value as string };
      if (field === 'botoTextES') next.es = { ...next.es, buttonText: value as string };
      if (field === 'badgeTextCA') next.ca = { ...next.ca, badgeText: value as string };
      if (field === 'badgeTextES') next.es = { ...next.es, badgeText: value as string };
      if (field === 'footerTextCA') next.ca = { ...next.ca, footerText: value as string };
      if (field === 'footerTextES') next.es = { ...next.es, footerText: value as string };
      return next;
    });
  };

  const handleResetTextosDefaults = () => {
    const confirmMsg = language === 'ca'
      ? "Vols restaurar els textos per defecte de la portada (Català i Castellà)? Els colors, fons i altres ajustos no es modificaran."
      : "¿Deseas restaurar los textos por defecto de la portada (Catalán y Castellano)? Los colores, fondos y demás ajustes no se modificarán.";
    if (!window.confirm(confirmMsg)) return;

    setConfig(prev => {
      const next = {
        ...prev,
        titolCA: PORTADA_CONFIG_DEFAULTS.titolCA,
        titolES: PORTADA_CONFIG_DEFAULTS.titolES,
        subtitolCA: PORTADA_CONFIG_DEFAULTS.subtitolCA || '',
        subtitolES: PORTADA_CONFIG_DEFAULTS.subtitolES || '',
        benvingudaCA: PORTADA_CONFIG_DEFAULTS.benvingudaCA || DEFAULT_PORTADA_DATA.ca.welcome,
        benvingudaES: PORTADA_CONFIG_DEFAULTS.benvingudaES || DEFAULT_PORTADA_DATA.es.welcome,
        descripcioCA: PORTADA_CONFIG_DEFAULTS.descripcioCA,
        descripcioES: PORTADA_CONFIG_DEFAULTS.descripcioES,
        botoTextCA: PORTADA_CONFIG_DEFAULTS.botoTextCA,
        botoTextES: PORTADA_CONFIG_DEFAULTS.botoTextES,
        badgeTextCA: `Inscripcions Obertes ${activeYear}`,
        badgeTextES: `Inscripciones Abiertas ${activeYear}`,
        ca: {
          ...(prev.ca || {}),
          heading: PORTADA_CONFIG_DEFAULTS.titolCA,
          subtitol: PORTADA_CONFIG_DEFAULTS.subtitolCA || '',
          welcome: PORTADA_CONFIG_DEFAULTS.benvingudaCA || DEFAULT_PORTADA_DATA.ca.welcome,
          description: PORTADA_CONFIG_DEFAULTS.descripcioCA,
          buttonText: PORTADA_CONFIG_DEFAULTS.botoTextCA,
          badgeText: `Inscripcions Obertes ${activeYear}`
        },
        es: {
          ...(prev.es || {}),
          heading: PORTADA_CONFIG_DEFAULTS.titolES,
          subtitol: PORTADA_CONFIG_DEFAULTS.subtitolES || '',
          welcome: PORTADA_CONFIG_DEFAULTS.benvingudaES || DEFAULT_PORTADA_DATA.es.welcome,
          description: PORTADA_CONFIG_DEFAULTS.descripcioES,
          buttonText: PORTADA_CONFIG_DEFAULTS.botoTextES,
          badgeText: `Inscripciones Abiertas ${activeYear}`
        }
      };
      return next;
    });

    showToast(
      language === 'ca'
        ? "✓ Textos restaurats als valors per defecte. Fes clic a 'Desar' per confirmar a Supabase."
        : "✓ Textos restaurados a los valores por defecto. Haz clic en 'Guardar' para confirmar en Supabase.",
      'info'
    );
  };

  const [autoTranslate, setAutoTranslate] = useState(false);
  const [translatingFields, setTranslatingFields] = useState<Record<string, boolean>>({});
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(() => {
    return typeof window !== 'undefined' && window.sessionStorage?.getItem('tast_translation_quota_exceeded') === 'true';
  });

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setIsQuotaExceeded(true);
    };
    window.addEventListener('translationQuotaExceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('translationQuotaExceeded', handleQuotaExceeded);
    };
  }, []);

  const handleBlurTranslate = async (sourceField: keyof PortadaConfig, targetField: keyof PortadaConfig, sourceLang: 'ca' | 'es', targetLang: 'ca' | 'es') => {
    if (!autoTranslate) return;
    const textToTranslate = config[sourceField] as string;
    if (!textToTranslate || !textToTranslate.trim()) return;

    setTranslatingFields(prev => ({ ...prev, [targetField as string]: true }));
    try {
      const { translateText } = await import('../translateService');
      const translated = await translateText(textToTranslate, sourceLang, targetLang);
      if (translated && translated.trim()) {
        updateField(targetField, translated.trim());
      }
    } catch (e) {
      console.error("Auto translation error:", e);
    } finally {
      setTranslatingFields(prev => ({ ...prev, [targetField as string]: false }));
    }
  };

  const FileOrUrlInput = ({
    labelCa,
    labelEs,
    id,
    value,
    onChange,
    type,
    placeholder,
    maxWidth = 1600
  }: {
    labelCa: string;
    labelEs: string;
    id: string;
    value: string;
    onChange: (val: string) => void;
    type: 'image' | 'video';
    placeholder: string;
    maxWidth?: number;
  }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(true);
    };

    const handleDragLeave = () => {
      setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        processFile(file);
      }
    };

    const processFile = async (file: File) => {
      if (type === 'video') {
        alert(language === 'ca'
          ? "Els vídeos no es poden desar en Base64. Introdueix una URL externa (Vimeo, YouTube o MP4 allotjat)."
          : "Los vídeos no se pueden guardar en Base64. Introduce una URL externa (Vimeo, YouTube o MP4 alojado)."
        );
        return;
      }

      if (!file.type.startsWith('image/')) {
        alert(language === 'ca'
          ? "El fitxer ha de ser un format d'imatge."
          : "El archivo debe ser un formato de imagen."
        );
        return;
      }

      setIsUploading(true);
      try {
        const { publicUrl } = await uploadImageToPortadaBucket(file, {
          folder: 'portada',
          maxWidth,
          quality: 0.8
        });
        onChange(publicUrl);
      } catch (err: any) {
        console.error("Error pujant imatge a Storage portada:", err);
        alert(language === 'ca'
          ? `Error pujant la imatge a Storage: ${err?.message || 'Error desconegut'}`
          : `Error subiendo la imagen a Storage: ${err?.message || 'Error desconocido'}`
        );
      } finally {
        setIsUploading(false);
      }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        processFile(file);
      }
    };

    const isBase64 = value && value.startsWith('data:');

    return (
      <div className="space-y-2 text-left" id={`container-${id}`}>
        <label className="block text-[10px] text-zinc-550 uppercase font-mono mb-1 font-extrabold" htmlFor={id}>
          {language === 'ca' ? labelCa : labelEs}
        </label>
        
        {/* URL Input field matching target selector */}
        <div className="flex gap-2">
          <input 
            type="url"
            id={id}
            required
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all font-mono"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition flex items-center justify-center cursor-pointer border border-rose-200"
              title={language === 'ca' ? "Netejar" : "Limpiar"}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>

        {/* Upload Zone (images only) or external URL notice for videos */}
        {type === 'video' ? (
          <div className="border border-dashed border-zinc-200 rounded-xl p-2.5 text-center bg-zinc-50 text-[10px] text-zinc-500 font-mono">
            {language === 'ca'
              ? "Introdueix un enllaç extern de Vimeo, YouTube o MP4 (els vídeos locals en Base64 no es permeten)."
              : "Introduce un enlace externo de Vimeo, YouTube o MP4 (no se permiten vídeos locales en Base64)."}
          </div>
        ) : (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (isUploading) return;
              const el = document.getElementById(`file-picker-${id}`);
              el?.click();
            }}
            className={`border border-dashed rounded-xl p-3 text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
              isDragging 
                ? 'border-[#ff0090] bg-fuchsia-50/20' 
                : isBase64
                  ? 'border-amber-300 bg-amber-50/20'
                  : 'border-zinc-200 bg-white hover:border-[#ff0090]'
            }`}
          >
            <input 
              type="file"
              id={`file-picker-${id}`}
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
            />
            
            {isUploading ? (
              <div className="flex items-center gap-2 py-2 text-xs font-bold text-[#ff0090]">
                <Upload size={14} className="animate-bounce shrink-0" />
                <span>{language === 'ca' ? "Optimitzant WebP i pujant a Storage..." : "Optimizando WebP y subiendo a Storage..."}</span>
              </div>
            ) : isBase64 ? (
              <div className="flex items-center gap-2 text-xs">
                <img 
                  src={value} 
                  alt="thumbnail" 
                  className="w-10 h-8 rounded object-cover border bg-white" 
                />
                <div className="text-left leading-none">
                  <span className="text-[10px] text-amber-700 font-bold block">
                    ⚠️ {language === 'ca' ? "IMATGE BASE64 ANTIGA" : "IMAGEN BASE64 ANTIGUA"}
                  </span>
                  <span className="text-[8px] text-zinc-500 font-mono mt-0.5 block">
                    {(value.length * 0.75 / 1024).toFixed(0)} kB &bull; {language === 'ca' ? "Puja un nou fitxer o migra-ho a Storage" : "Sube un archivo nuevo o mígralo a Storage"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 justify-center py-2.5">
                <Upload size={14} className="text-[#ff0090] shrink-0" />
                <div className="text-left leading-tight">
                  <span className="text-[10px] font-bold text-zinc-700 block">
                    {language === 'ca' 
                      ? "Arrossega o puja una imatge (WebP optimitzat a Storage)" 
                      : "Arrastra o sube una imagen (WebP optimizado a Storage)"}
                  </span>
                  <span className="text-[8px] text-zinc-400 block font-mono">
                    {language === 'ca'
                      ? `Redimensionat automàtic a ${maxWidth}px WebP (q=0.8)`
                      : `Redimensionado automático a ${maxWidth}px WebP (q=0.8)`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="bg-white rounded-3xl border border-zinc-200 shadow-md p-6 sm:p-8 space-y-8" id="panel-view-portada">
      
      {/* Title block */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 pb-5 border-b border-zinc-100">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-fuchsia-50 text-[#ff0090] rounded-2xl shrink-0">
              <Compass size={24} />
            </div>
            <div>
              <h3 className="font-sans font-black text-lg text-zinc-900 uppercase tracking-tight">
                {language === 'ca' ? "PERSONALITZACIÓ PORTADA" : "PERSONALIZACIÓN PORTADA"}
              </h3>
              <p className="text-xs text-zinc-500 max-w-sm hidden md:block">
                {language === 'ca'
                  ? "Dissenya i edita completament la pantalla de benvinguda de les inscripcions."
                  : "Diseña y edita completamente la pantalla de bienvenida de las inscripciones."}
              </p>
            </div>
          </div>

          {/* Horizontal Tabs next to the title */}
          <div className="flex gap-1 bg-zinc-100 border border-zinc-200 p-1.5 rounded-2xl shadow-xs self-stretch sm:self-auto">
            <button
              type="button"
              className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'semaforo'
                  ? 'bg-zinc-900 text-[#ff0090] shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-white/50'
              }`}
              onClick={() => setActiveTab('semaforo')}
            >
              <span>🚦</span>
              <span>{language === 'ca' ? "Semàfor" : "Semáforo"}</span>
            </button>
            <button
              type="button"
              className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'textos'
                  ? 'bg-zinc-900 text-[#ff0090] shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-white/50'
              }`}
              onClick={() => setActiveTab('textos')}
            >
              <FileText size={12} />
              <span>{language === 'ca' ? "Textos" : "Textos"}</span>
            </button>
            <button
              type="button"
              className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'fondo'
                  ? 'bg-zinc-900 text-[#ff0090] shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950 hover:bg-white/50'
              }`}
              onClick={() => setActiveTab('fondo')}
            >
              <Palette size={12} />
              <span>{language === 'ca' ? "Fons" : "Fondo"}</span>
            </button>
          </div>
        </div>

        {/* Portada and Questionnaire Toggle Switches */}
        <div className="flex flex-col sm:flex-row gap-3 self-stretch sm:self-auto">
          {/* Switch 1: Portada Activa */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-xs">
            <div className="text-left">
              <p className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-widest leading-none">{t('estat_portada')}</p>
              <p className="text-xs font-semibold text-zinc-800 mt-1">
                {config.activa 
                  ? (language === 'ca' ? "✅ Activa abans de l'app" : "✅ Activa antes de la app")
                  : (language === 'ca' ? "❌ Salt directe a la fitxa" : "❌ Salto directo a la ficha")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateField('activa', !config.activa)}
              className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer ${config.activa ? 'bg-[#ff0090]' : 'bg-zinc-300'}`}
              id="btn-portada-activa-switch"
            >
              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${config.activa ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>

          {/* Switch 2: Qüestionari Actiu */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-xs">
            <div className="text-left">
              <p className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-widest leading-none">{t('bloc_questionari')}</p>
              <p className="text-xs font-semibold text-zinc-800 mt-1">
                {config.cuestionariActiu !== false
                  ? (language === 'ca' ? "✅ Qüestionari Visible" : "✅ Cuestionario Visible")
                  : (language === 'ca' ? "❌ Qüestionari Ocult" : "❌ Cuestionario Oculto")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateField('cuestionariActiu', config.cuestionariActiu === false ? true : false)}
              className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer ${config.cuestionariActiu !== false ? 'bg-[#ff0090]' : 'bg-zinc-300'}`}
              id="btn-cuestionari-actiu-switch"
            >
              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${config.cuestionariActiu !== false ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Top Action Control Strip with Guardar and Defectes buttons */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-zinc-50 border border-zinc-200 px-4 py-3 rounded-2xl">
        <div className="text-left">
          <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-widest block">{t('control_configuracio')}</span>
          <span className="text-xs text-zinc-600">
            {activeTab === 'semaforo' && (language === 'ca' ? "Ajusta els períodes de registre actius" : "Ajusta los períodos de registro activos")}
            {activeTab === 'textos' && (language === 'ca' ? "Gestiona els títols i etiquetes principals" : "Gestiona los títulos y etiquetas principales")}
            {activeTab === 'fondo' && (language === 'ca' ? "Personalitza aspecte visual, colors i fons" : "Personaliza aspecto visual, colores y fondo")}
          </span>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex-1 sm:flex-none px-3.5 py-2 bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 font-bold rounded-xl transition text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RotateCcw size={13} className="text-[#ff0090]" />
            <span>{language === 'ca' ? "Restaurar Defecte" : "Restaurar Defectos"}</span>
          </button>

          <button
            type="submit"
            form="portada-editor-form"
            className="flex-1 sm:flex-none px-4 py-2 bg-[#ff0090] hover:bg-[#ff0090]/90 text-white font-bold rounded-xl transition text-[11px] flex items-center justify-center gap-1.5 shadow-md shadow-fuchsia-100 uppercase tracking-widest cursor-pointer"
          >
            <CheckCircle2 size={13} />
            <span>{language === 'ca' ? "Desar" : "Guardar"}</span>
          </button>
        </div>
      </div>

      <form id="portada-editor-form" onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Parameters customize form */}
        <div className="lg:col-span-7 space-y-6">

          {/* TAB 1: SEMÀFOR */}
          {activeTab === 'semaforo' && (
            <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-5" id="config-semafor-card">
              <div className="border-b border-zinc-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                    <span className="text-xl">🚦</span> {language === 'ca' ? "Semàfor d'Estat de les Inscripcions" : "Semáforo de Estado de Inscripciones"}
                  </h3>
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' 
                      ? "Controla la fase de registre. Canvia els indicadors en temps real." 
                      : "Controla la fase de registro. Modifica los indicadores en tiempo real."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {savingSemafor && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
                      <svg className="animate-spin h-3.5 w-3.5 text-[#ff0090]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {language === 'ca' ? "Desant estat..." : "Guardando estado..."}
                    </span>
                  )}
                  {semaforSaveSuccess && (
                    <span className="text-xs text-emerald-600 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      ✓ {language === 'ca' ? "Sincronitzat amb Supabase" : "Sincronizado con Supabase"}
                    </span>
                  )}
                </div>
              </div>

              {semaforSaveError && (
                <div className="bg-red-50 border-2 border-red-300 text-red-900 p-4 rounded-xl text-xs font-medium space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-red-700">
                    ⚠️ {language === 'ca' ? "Error en canviar l'estat a Supabase" : "Error al cambiar el estado en Supabase"}
                  </p>
                  <p className="font-mono bg-white/50 p-2 rounded border border-red-100 text-red-800 break-all">{semaforSaveError}</p>
                </div>
              )}

              <div className="space-y-6">
                {/* SEMÀFOR 1: PARELLA ADULTA */}
                <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-sans font-bold text-sm text-zinc-900 flex items-center gap-2">
                      <span>👥</span> {language === 'ca' ? "Parella Adulta" : "Pareja Adulta"}
                    </span>
                    <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      estatAdult === 'obertes'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : estatAdult === 'espera'
                          ? 'bg-amber-50 text-amber-700 border-amber-300'
                          : 'bg-rose-50 text-rose-700 border-rose-300'
                    }`}>
                      {estatAdult === 'obertes'
                        ? (language === 'ca' ? "Obertes" : "Abiertas")
                        : estatAdult === 'espera'
                          ? (language === 'ca' ? "Llista d'espera" : "Lista de espera")
                          : (language === 'ca' ? "Tancades" : "Cerradas")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Adult - Obertes */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('adult', 'obertes')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatAdult === 'obertes'
                          ? 'bg-emerald-50 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)] font-black text-emerald-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-adult-obertes"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-emerald-500 relative shrink-0 ${estatAdult === 'obertes' ? 'animate-ping' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Inscripcions Obertes" : "Inscripciones Abiertas"}
                      </span>
                    </button>

                    {/* Adult - Espera */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('adult', 'espera')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatAdult === 'espera'
                          ? 'bg-amber-50 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.15)] font-black text-amber-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-adult-espera"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-amber-500 relative shrink-0 ${estatAdult === 'espera' ? 'animate-ping' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Llista d'Espera" : "Lista de Espera"}
                      </span>
                    </button>

                    {/* Adult - Tancades */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('adult', 'tancades')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatAdult === 'tancades'
                          ? 'bg-rose-50 border-rose-400 shadow-[0_0_20px_rgba(239,68,68,0.25)] font-black text-rose-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-adult-tancades"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-red-600 relative shrink-0 ${estatAdult === 'tancades' ? 'animate-pulse' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-red-600 shadow-[0_0_12px_#ef4444]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Inscripcions Tancades" : "Inscripciones Cerradas"}
                      </span>
                    </button>
                  </div>

                  {/* LÍMIT AUTOMÀTIC I CONTADOR EN VIVO: ADULTA */}
                  <div className="pt-3 border-t border-zinc-200/80 space-y-2 text-left">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label htmlFor="input-limit-adulta" className="block text-xs font-bold text-zinc-800">
                          {language === 'ca' ? "Límit d'inscripcions admeses" : "Límite de inscripciones admitidas"}
                        </label>
                        <span className="text-[10px] text-zinc-500">
                          {language === 'ca' ? "0 o buit = sense límit" : "0 o vacío = sin límite"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          id="input-limit-adulta"
                          type="number"
                          min="0"
                          step="1"
                          value={limitAdult}
                          onChange={(e) => setLimitAdult(e.target.value)}
                          placeholder="0"
                          className="w-24 px-3 py-1.5 bg-white border border-zinc-200 focus:border-[#ff0090] rounded-xl text-xs font-mono font-bold text-zinc-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingLimitAdult}
                          onClick={() => handleSaveLimit('adult', limitAdult)}
                          className="px-3 py-1.5 bg-[#ff0090] hover:bg-[#d9007a] text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                          {savingLimitAdult ? "..." : (language === 'ca' ? "Desar" : "Guardar")}
                        </button>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-100 rounded-lg text-[11px] font-mono text-zinc-700">
                      <span className="font-bold text-zinc-900">
                        {(() => {
                          const lim = parseInt(String(limitAdult || '0'), 10) || 0;
                          const adm = categoryLiveCounts.adult.admitted;
                          const esp = categoryLiveCounts.adult.waitlist;
                          if (lim > 0) {
                            return language === 'ca'
                              ? `Admeses: ${adm} / ${lim} · En espera: ${esp}`
                              : `Admitidas: ${adm} / ${lim} · En espera: ${esp}`;
                          }
                          return language === 'ca'
                            ? `Admeses: ${adm} · En espera: ${esp}`
                            : `Admitidas: ${adm} · En espera: ${esp}`;
                        })()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* SEMÀFOR 2: PARELLA JUVENIL */}
                <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-sans font-bold text-sm text-zinc-900 flex items-center gap-2">
                      <span>🎒</span> {language === 'ca' ? "Parella Juvenil" : "Pareja Juvenil"}
                    </span>
                    <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      estatJuvenil === 'obertes'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : estatJuvenil === 'espera'
                          ? 'bg-amber-50 text-amber-700 border-amber-300'
                          : 'bg-rose-50 text-rose-700 border-rose-300'
                    }`}>
                      {estatJuvenil === 'obertes'
                        ? (language === 'ca' ? "Obertes" : "Abiertas")
                        : estatJuvenil === 'espera'
                          ? (language === 'ca' ? "Llista d'espera" : "Lista de espera")
                          : (language === 'ca' ? "Tancades" : "Cerradas")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Juvenil - Obertes */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('juvenil', 'obertes')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatJuvenil === 'obertes'
                          ? 'bg-emerald-50 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)] font-black text-emerald-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-juvenil-obertes"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-emerald-500 relative shrink-0 ${estatJuvenil === 'obertes' ? 'animate-ping' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Inscripcions Obertes" : "Inscripciones Abiertas"}
                      </span>
                    </button>

                    {/* Juvenil - Espera */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('juvenil', 'espera')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatJuvenil === 'espera'
                          ? 'bg-amber-50 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.15)] font-black text-amber-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-juvenil-espera"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-amber-500 relative shrink-0 ${estatJuvenil === 'espera' ? 'animate-ping' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Llista d'Espera" : "Lista de Espera"}
                      </span>
                    </button>

                    {/* Juvenil - Tancades */}
                    <button
                      type="button"
                      disabled={savingSemafor}
                      onClick={() => handleEstatCategoriaChange('juvenil', 'tancades')}
                      className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                        estatJuvenil === 'tancades'
                          ? 'bg-rose-50 border-rose-400 shadow-[0_0_20px_rgba(239,68,68,0.25)] font-black text-rose-950'
                          : 'bg-white hover:bg-zinc-100 border-zinc-200 opacity-60'
                      } disabled:cursor-not-allowed`}
                      id="btn-semafor-juvenil-tancades"
                    >
                      <div className={`w-5 h-5 mb-1.5 rounded-full bg-red-600 relative shrink-0 ${estatJuvenil === 'tancades' ? 'animate-pulse' : ''}`}>
                        <div className="absolute inset-0 rounded-full bg-red-600 shadow-[0_0_12px_#ef4444]" />
                      </div>
                      <span className="block font-sans font-bold text-xs text-zinc-850">
                        {language === 'ca' ? "Inscripcions Tancades" : "Inscripciones Cerradas"}
                      </span>
                    </button>
                  </div>

                  {/* LÍMIT AUTOMÀTIC I CONTADOR EN VIVO: JUVENIL */}
                  <div className="pt-3 border-t border-zinc-200/80 space-y-2 text-left">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label htmlFor="input-limit-juvenil" className="block text-xs font-bold text-zinc-800">
                          {language === 'ca' ? "Límit d'inscripcions admeses" : "Límite de inscripciones admitidas"}
                        </label>
                        <span className="text-[10px] text-zinc-500">
                          {language === 'ca' ? "0 o buit = sense límit" : "0 o vacío = sin límite"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          id="input-limit-juvenil"
                          type="number"
                          min="0"
                          step="1"
                          value={limitJuvenil}
                          onChange={(e) => setLimitJuvenil(e.target.value)}
                          placeholder="0"
                          className="w-24 px-3 py-1.5 bg-white border border-zinc-200 focus:border-[#ff0090] rounded-xl text-xs font-mono font-bold text-zinc-800 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingLimitJuvenil}
                          onClick={() => handleSaveLimit('juvenil', limitJuvenil)}
                          className="px-3 py-1.5 bg-[#ff0090] hover:bg-[#d9007a] text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                          {savingLimitJuvenil ? "..." : (language === 'ca' ? "Desar" : "Guardar")}
                        </button>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-zinc-100 rounded-lg text-[11px] font-mono text-zinc-700">
                      <span className="font-bold text-zinc-900">
                        {(() => {
                          const lim = parseInt(String(limitJuvenil || '0'), 10) || 0;
                          const adm = categoryLiveCounts.juvenil.admitted;
                          const esp = categoryLiveCounts.juvenil.waitlist;
                          if (lim > 0) {
                            return language === 'ca'
                              ? `Admeses: ${adm} / ${lim} · En espera: ${esp}`
                              : `Admitidas: ${adm} / ${lim} · En espera: ${esp}`;
                          }
                          return language === 'ca'
                            ? `Admeses: ${adm} · En espera: ${esp}`
                            : `Admitidas: ${adm} · En espera: ${esp}`;
                        })()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* TAB 2: TEXTOS */}
          {activeTab === 'textos' && (
            <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-5 space-y-5 text-left">
              {/* Header with Title and Language Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200 pb-4">
                <div>
                  <h4 className="font-sans font-bold text-sm text-zinc-800 flex items-center gap-2">
                    <FileText size={16} className="text-[#ff0090]" />
                    {language === 'ca' ? "Edició Completa dels Textos de la Portada" : "Edición Completa de los Textos de la Portada"}
                  </h4>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {language === 'ca'
                      ? "Edició independent per Català i Castellà. S'emmagatzema directament a Supabase."
                      : "Edición independiente para Catalán y Castellano. Se almacena directamente en Supabase."}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Language Switcher Tabs */}
                  <div className="flex bg-zinc-200/80 p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTextEditingLang('ca');
                        setActiveLangTab('ca');
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        textEditingLang === 'ca'
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                      id="btn-tab-lang-ca"
                    >
                      <span className="w-2 h-2 rounded-full bg-[#ff0090]" />
                      Català (CAT)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTextEditingLang('es');
                        setActiveLangTab('es');
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        textEditingLang === 'es'
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                      id="btn-tab-lang-es"
                    >
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Castellano (ESP)
                    </button>
                  </div>

                  {/* Reset defaults button */}
                  <button
                    type="button"
                    onClick={handleResetTextosDefaults}
                    className="px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:text-rose-600 bg-white hover:bg-rose-50 border border-zinc-200 hover:border-rose-200 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                    title={language === 'ca' ? "Restaurar només textos per defecte" : "Restaurar solo textos por defecto"}
                    id="btn-reset-textos"
                  >
                    <RotateCcw size={13} />
                    <span className="hidden sm:inline">
                      {language === 'ca' ? "Restaurar valors per defecte" : "Restaurar valores por defecto"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Active editing banner */}
              <div className="bg-white border border-zinc-200/80 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full ${
                    textEditingLang === 'ca' ? 'bg-[#ff0090]/10 text-[#ff0090] border border-[#ff0090]/30' : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}>
                    {textEditingLang === 'ca' ? "CATALÀ" : "CASTELLANO"}
                  </span>
                  <span className="text-xs text-zinc-600">
                    {language === 'ca' 
                      ? `Modificant els textos en ${textEditingLang === 'ca' ? 'Català' : 'Castellà'}. Es mostra en directe al mòbil de la dreta.`
                      : `Modificando los textos en ${textEditingLang === 'ca' ? 'Catalán' : 'Castellano'}. Se muestra en directo en el móvil de la derecha.`
                    }
                  </span>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const sourceLang = textEditingLang === 'ca' ? 'ca' : 'es';
                    const targetLang = textEditingLang === 'ca' ? 'es' : 'ca';
                    if (!window.confirm(
                      language === 'ca'
                        ? `Vols traduir automàticament els textos de ${sourceLang.toUpperCase()} a ${targetLang.toUpperCase()}?`
                        : `¿Deseas traducir automáticamente los textos de ${sourceLang.toUpperCase()} a ${targetLang.toUpperCase()}?`
                    )) return;

                    try {
                      const { translateText } = await import('../translateService');
                      if (sourceLang === 'ca') {
                        if (config.titolCA) {
                          const t = await translateText(config.titolCA, 'ca', 'es');
                          if (t) updateField('titolES', t);
                        }
                        if (config.subtitolCA) {
                          const t = await translateText(config.subtitolCA, 'ca', 'es');
                          if (t) updateField('subtitolES', t);
                        }
                        if (config.benvingudaCA) {
                          const t = await translateText(config.benvingudaCA, 'ca', 'es');
                          if (t) updateField('benvingudaES', t);
                        }
                        if (config.descripcioCA) {
                          const t = await translateText(config.descripcioCA, 'ca', 'es');
                          if (t) updateField('descripcioES', t);
                        }
                        if (config.botoTextCA) {
                          const t = await translateText(config.botoTextCA, 'ca', 'es');
                          if (t) updateField('botoTextES', t);
                        }
                        if (config.badgeTextCA) {
                          const t = await translateText(config.badgeTextCA, 'ca', 'es');
                          if (t) updateField('badgeTextES', t);
                        }
                      } else {
                        if (config.titolES) {
                          const t = await translateText(config.titolES, 'es', 'ca');
                          if (t) updateField('titolCA', t);
                        }
                        if (config.subtitolES) {
                          const t = await translateText(config.subtitolES, 'es', 'ca');
                          if (t) updateField('subtitolCA', t);
                        }
                        if (config.benvingudaES) {
                          const t = await translateText(config.benvingudaES, 'es', 'ca');
                          if (t) updateField('benvingudaCA', t);
                        }
                        if (config.descripcioES) {
                          const t = await translateText(config.descripcioES, 'es', 'ca');
                          if (t) updateField('descripcioCA', t);
                        }
                        if (config.botoTextES) {
                          const t = await translateText(config.botoTextES, 'es', 'ca');
                          if (t) updateField('botoTextCA', t);
                        }
                        if (config.badgeTextES) {
                          const t = await translateText(config.badgeTextES, 'es', 'ca');
                          if (t) updateField('badgeTextCA', t);
                        }
                      }
                      showToast(
                        language === 'ca' ? "✓ Textos copiats i traduïts a l'altre idioma" : "✓ Textos copiados y traducidos al otro idioma",
                        'success'
                      );
                    } catch (e: any) {
                      showToast(e?.message || "Error al traduir", 'error');
                    }
                  }}
                  className="text-[11px] font-medium text-[#ff0090] hover:text-[#e0007f] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>{language === 'ca' ? "Copiar i traduir a l'altre idioma" : "Copiar y traducir al otro idioma"}</span>
                </button>
              </div>

              {/* Text Fields List */}
              <div className="space-y-4">
                {/* 1. Títol principal */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "1. Títol Principal" : "1. Título Principal"}
                      <span className="text-rose-500 ml-0.5">*</span>
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'titolCA' : 'titolES'}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={textEditingLang === 'ca' ? (config.titolCA ?? '') : (config.titolES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('titolCA', val);
                      } else {
                        updateField('titolES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? "Ex: Inscripcions Comparses El Tast 2027"
                        : "Ej: Inscripciones Comparsas El Tast 2027"
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans"
                    id="input-text-titol"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "El gran encapçalament que identifica l'esdeveniment a la portada." : "El gran encabezado que identifica el evento en la portada."}
                  </p>
                </div>

                {/* 2. Subtítol */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "2. Subtítol" : "2. Subtítulo"}
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'subtitolCA' : 'subtitolES'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={textEditingLang === 'ca' ? (config.subtitolCA ?? '') : (config.subtitolES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('subtitolCA', val);
                      } else {
                        updateField('subtitolES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? "Ex: L'esdeveniment més esperat de l'any a Vilanova i la Geltrú"
                        : "Ej: El evento más esperado del año en Vilanova i la Geltrú"
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans"
                    id="input-text-subtitol"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "Frase complementària que apareix sota el títol principal." : "Frase complementaria que aparece bajo el título principal."}
                  </p>
                </div>

                {/* 3. Text de benvinguda */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "3. Text de Benvinguda" : "3. Texto de Bienvenida"}
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'benvingudaCA' : 'benvingudaES'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={textEditingLang === 'ca' ? (config.benvingudaCA ?? '') : (config.benvingudaES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('benvingudaCA', val);
                      } else {
                        updateField('benvingudaES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? "Ex: BENVINGUTS AL PORTAL OFICIAL D'INSCRIPCIONS"
                        : "Ej: BIENVENIDOS AL PORTAL OFICIAL DE INSCRIPCIONES"
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans"
                    id="input-text-benvinguda"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "Text superior d'obertura que dóna la benvinguda als participants." : "Texto superior de apertura que da la bienvenida a los participantes."}
                  </p>
                </div>

                {/* 4. Text descriptiu */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "4. Text Descriptiu o Reglament" : "4. Texto Descriptivo o Reglamento"}
                      <span className="text-rose-500 ml-0.5">*</span>
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'descripcioCA' : 'descripcioES'}
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={textEditingLang === 'ca' ? (config.descripcioCA ?? '') : (config.descripcioES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('descripcioCA', val);
                      } else {
                        updateField('descripcioES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? "Descriu breument el funcionament, dates importants o requisits de participació..."
                        : "Describe brevemente el funcionamiento, fechas importantes o requisitos de participación..."
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans resize-none leading-relaxed"
                    id="textarea-text-descripcio"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "El paràgraf principal amb el resum del funcionament del registre." : "El párrafo principal con el resumen del funcionamiento del registro."}
                  </p>
                </div>

                {/* 5. Text del botó */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "5. Text del Botó Principal" : "5. Texto del Botón Principal"}
                      <span className="text-rose-500 ml-0.5">*</span>
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'botoTextCA' : 'botoTextES'}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={textEditingLang === 'ca' ? (config.botoTextCA ?? '') : (config.botoTextES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('botoTextCA', val);
                      } else {
                        updateField('botoTextES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? "Ex: Iniciar Formulari d'Inscripció"
                        : "Ej: Iniciar Formulario de Inscripción"
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans"
                    id="input-text-bototext"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "L'acció principal que fa clic el participant per accedir al formulari." : "La acción principal que pulsa el participante para acceder al formulario."}
                  </p>
                </div>

                {/* 6. Etiqueta de l'esdeveniment (Badge) */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "6. Etiqueta de l'Esdeveniment (Badge)" : "6. Etiqueta del Evento (Badge)"}
                    </label>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {textEditingLang === 'ca' ? 'badgeTextCA' : 'badgeTextES'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={textEditingLang === 'ca' ? (config.badgeTextCA ?? '') : (config.badgeTextES ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (textEditingLang === 'ca') {
                        updateField('badgeTextCA', val);
                      } else {
                        updateField('badgeTextES', val);
                      }
                    }}
                    placeholder={
                      textEditingLang === 'ca'
                        ? `Ex: Inscripcions Obertes ${activeYear}`
                        : `Ej: Inscripciones Abiertas ${activeYear}`
                    }
                    className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] focus:ring-1 focus:ring-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all placeholder-zinc-400 font-sans"
                    id="input-text-badgetext"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    {language === 'ca' ? "Text destacat dins la píndola flotant sobre el títol." : "Texto destacado dentro de la píldora flotante sobre el título."}
                  </p>
                </div>
              </div>

              {/* Bottom Actions Bar for Textos tab */}
              <div className="pt-4 border-t border-zinc-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-500" />
                  {language === 'ca' 
                    ? "Previsualització activa en directe. En prémer 'Desar', s'actualitza la portada pública."
                    : "Previsualización activa en directo. Al pulsar 'Guardar', se actualiza la portada pública."}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleResetTextosDefaults}
                    className="flex-1 sm:flex-none px-3.5 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition cursor-pointer"
                  >
                    {language === 'ca' ? "Restaurar Textos" : "Restaurar Textos"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="flex-1 sm:flex-none px-5 py-2 text-xs font-bold text-white bg-[#ff0090] hover:bg-[#e0007f] shadow-md shadow-[#ff0090]/20 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                    id="btn-save-textos"
                  >
                    <Save size={14} />
                    {saveSuccess
                      ? (language === 'ca' ? "✓ Desat!" : "✓ ¡Guardado!")
                      : (language === 'ca' ? "Desar a Supabase" : "Guardar en Supabase")
                    }
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FONTS I DISSENY */}
          {activeTab === 'fondo' && (
            <div className="space-y-6">
              {/* Background customizable rules with photos, HTML, video */}
              <div className="bg-zinc-50 border border-zinc-150 rounded-2xl p-5 space-y-4 text-left">
            <h4 className="font-sans font-bold text-xs text-zinc-700 uppercase tracking-widest flex items-center gap-1.5 border-b border-zinc-200 pb-2">
              <Palette size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "Dissenya el Fons de Pantalla" : "Diseña el Fondo de Pantalla"}
            </h4>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => updateField('bgTipus', 'color')}
                className={`py-2.5 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.bgTipus === 'color' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Palette size={16} />
                <span>Color</span>
              </button>
              <button
                type="button"
                onClick={() => updateField('bgTipus', 'imatge')}
                className={`py-2.5 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.bgTipus === 'imatge' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <ImageIcon size={16} />
                <span>Imatge / Foto</span>
              </button>
              <button
                type="button"
                onClick={() => updateField('bgTipus', 'video')}
                className={`py-2.5 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.bgTipus === 'video' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Video size={16} />
                <span>Vídeo Ambient</span>
              </button>
            </div>

            {config.bgTipus === 'color' && (
              <div>
                <label className="block text-[10px] text-zinc-550 uppercase font-mono mb-1 font-extrabold">Color d'Hexadecimal del Fons *</label>
                <div className="flex gap-2">
                  <input 
                    type="color"
                    value={config.bgColor}
                    onChange={(e) => updateField('bgColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-250 rounded-xl cursor-pointer"
                  />
                  <input 
                    type="text"
                    required
                    value={config.bgColor}
                    onChange={(e) => updateField('bgColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none transition-all font-mono"
                    placeholder="#121214"
                  />
                </div>
              </div>
            )}
            {config.bgTipus === 'imatge' && (
              <div className="space-y-4">
                <FileOrUrlInput 
                  id="bgImatgeUrl"
                  labelCa="Enllaç / Fitxer de la Foto de Fons *"
                  labelEs="Enlace / Archivo de la Foto de Fondo *"
                  type="image"
                  value={config.bgImatgeUrl}
                  onChange={(val) => updateField('bgImatgeUrl', val)}
                  placeholder="https://images.unsplash.com/photo-... o puja un fitxer"
                />

                {config.bgImatgeUrl && (
                  <div className="bg-zinc-100 rounded-2xl p-4 border border-zinc-200 text-left space-y-3.5">
                    <div className="flex items-center gap-1.5 border-b border-zinc-200 pb-1.5">
                      <Sliders size={13} className="text-[#ff0090]" />
                      <span className="text-[10px] font-mono font-bold text-zinc-700 uppercase tracking-widest">
                        {language === 'ca' ? "Ajustaments de la Foto de Fons" : "Ajustes de la Foto de Fondo"}
                      </span>
                    </div>

                    {/* Framing / Alignments row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {/* Vertical Crop slider */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Enquadrament Vertical" : "Encuadre Vertical"}</span>
                          <span className="text-[#ff0090] font-bold">{config.bgImatgeY ?? 50}%</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="100"
                          value={config.bgImatgeY ?? 50}
                          onChange={(e) => updateField('bgImatgeY', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Dalt" : "Arriba"} (0%)</span>
                          <span>{language === 'ca' ? "Baix" : "Abajo"} (100%)</span>
                        </div>
                      </div>

                      {/* Horizontal Crop slider */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Enquadrament Horizontal" : "Encuadre Horizontal"}</span>
                          <span className="text-[#ff0090] font-bold">{config.bgImatgeX ?? 50}%</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="100"
                          value={config.bgImatgeX ?? 50}
                          onChange={(e) => updateField('bgImatgeX', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Esquerra" : "Izquierda"} (0%)</span>
                          <span>{language === 'ca' ? "Dreta" : "Derecha"} (100%)</span>
                        </div>
                      </div>
                    </div>

                    {/* Mode of Scaling dropdown & Opacity slider row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="block text-[9px] text-zinc-550 font-mono font-bold">{language === 'ca' ? "Mida d'ajust d'escala" : "Ajuste de escala"}</label>
                        <select
                          value={config.bgImatgeScale || 'cover'}
                          onChange={(e) => updateField('bgImatgeScale', e.target.value as any)}
                          className="w-full bg-white text-zinc-800 border border-zinc-200 rounded-xl px-2 py-1.5 text-[11px] focus:outline-none focus:border-[#ff0090]"
                        >
                          <option value="cover">{language === 'ca' ? "Emplenar (Cover - Recomanat)" : "Rellenar (Cover - Recomendado)"}</option>
                          <option value="contain">{language === 'ca' ? "Encaixar (Contain)" : "Encajar (Contain)"}</option>
                          <option value="auto">{language === 'ca' ? "Mida original" : "Tamaño original"}</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Opacitat / Brillantor" : "Opacidad / Luminosidad"}</span>
                          <span className="text-[#ff0090] font-bold">{config.bgImatgeOpacity ?? 40}%</span>
                        </div>
                        <input 
                          type="range"
                          min="10"
                          max="100"
                          value={config.bgImatgeOpacity ?? 40}
                          onChange={(e) => updateField('bgImatgeOpacity', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Més fosc" : "Más oscuro"}</span>
                          <span>{language === 'ca' ? "Més clar" : "Más claro"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Saturation and Brightness correction sliders (to keep natural color or tweak it) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Intensitat del Color (Saturació)" : "Intensidad del Color (Saturación)"}</span>
                          <span className="text-[#ff0090] font-bold">{config.bgImatgeSaturacio ?? 100}%</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="200"
                          value={config.bgImatgeSaturacio ?? 100}
                          onChange={(e) => updateField('bgImatgeSaturacio', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Blanc i Negre" : "Blanco y Negro"} (0%)</span>
                          <span>{language === 'ca' ? "Viu" : "Vivo"} (200%)</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Correcció de Brillantor" : "Corrección de Brillo"}</span>
                          <span className="text-[#ff0090] font-bold">{config.bgImatgeBrightness ?? 100}%</span>
                        </div>
                        <input 
                          type="range"
                          min="50"
                          max="150"
                          value={config.bgImatgeBrightness ?? 100}
                          onChange={(e) => updateField('bgImatgeBrightness', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Fosc" : "Oscuro"}</span>
                          <span>{language === 'ca' ? "Brillant" : "Brillante"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {config.bgTipus === 'video' && (
              <FileOrUrlInput 
                id="bgVideoUrl"
                labelCa="Enllaç / Fitxer del Vídeo de Fons *"
                labelEs="Enlace / Archivo del Vídeo del Fondo *"
                type="video"
                value={config.bgVideoUrl}
                onChange={(val) => updateField('bgVideoUrl', val)}
                placeholder="https://www.youtube.com/watch?v=... o puja un fitxer"
              />
            )}
          </div>

          {/* Estil i Disseny del Badge / Etiqueta de Capçalera */}
          <div className="bg-zinc-50 border border-zinc-150 rounded-2xl p-5 space-y-4 text-left">
            <h4 className="font-sans font-bold text-xs text-zinc-700 uppercase tracking-widest flex items-center gap-1.5 border-b border-zinc-200 pb-2">
              <Sparkles size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "Etiqueta Destacada / Badge de Portada" : "Etiqueta Destacada / Badge de Portada"}
            </h4>
            <p className="text-[11px] text-zinc-550 leading-normal mb-1">
              {language === 'ca' 
                ? "Dissenya l'etiqueta flotant que apareix a sobre del títol principal. Escull presets de marca moderns com Instagram o crea el teu estil propi."
                : "Diseña la etiqueta flotante que aparece sobre el título principal. Escoge presets de marca modernos como Instagram o crea tu propio estilo."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Preset d'Estil del Badge */}
              <div className="space-y-1.5 col-span-1 md:col-span-2">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Preset d'Estil de l'Etiqueta" : "Preset de Estilo de la Etiqueta"}
                </label>
                <select
                  value={config.badgeStyle || 'custom'}
                  onChange={(e) => updateField('badgeStyle', e.target.value as any)}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2.5 text-xs focus:outline-none transition-all"
                >
                  <option value="custom">⚙️ {language === 'ca' ? "Estil Personalitzat (Color sòlid i vora)" : "Estilo Personalizado (Color sólido y borde)"}</option>
                  <option value="instagram-gradient">📸 Instagram Story Gradient (Vibrant Color Wheel)</option>
                  <option value="glass-retro">🪟 Efecte Vidre Transmès (Glassmorphism Retro)</option>
                  <option value="solid-neon">🔋 Neon Elèctric Glow (Green/Acid)</option>
                  <option value="cyberpunk">👾 Cyberpunk Retro-Neon Pulse</option>
                </select>
              </div>

              {/* Icona de l'Etiqueta */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Icona de l'Etiqueta" : "Icono de la Etiqueta"}
                </label>
                <select
                  value={config.badgeIcon || 'compass'}
                  onChange={(e) => updateField('badgeIcon', e.target.value as any)}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2.5 text-xs focus:outline-none transition-all"
                >
                  <option value="compass">🧭 Compass (Brúixola)</option>
                  <option value="instagram">📸 Instagram</option>
                  <option value="sparkles">✨ Sparkles (Destells)</option>
                  <option value="heart">❤️ Heart (Cor)</option>
                  <option value="star">⭐️ Star (Estrella)</option>
                  <option value="lightning">⚡️ Lightning (Rampell)</option>
                  <option value="bell">🔔 Bell (Campana)</option>
                  <option value="none">🚫 {language === 'ca' ? "Sense icona" : "Sin icono"}</option>
                </select>
              </div>

              {/* Animació / Gir de la icona */}
              <div className="flex items-center gap-2 py-2 col-span-1 md:col-span-2">
                <input 
                  type="checkbox"
                  id="badgeSpinIcon"
                  checked={config.badgeSpinIcon !== false}
                  onChange={(e) => updateField('badgeSpinIcon', e.target.checked)}
                  className="rounded text-[#ff0090] focus:ring-[#ff0090] h-4 w-4 border-zinc-300 cursor-pointer"
                />
                <label htmlFor="badgeSpinIcon" className="text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                  🌀 {language === 'ca' ? "Rotar l'icona contínuament (Animació dinàmica)" : "Rotar el icono continuamente (Animación dinámica)"}
                </label>
              </div>

              {/* Camps opcionals de color per a estil custom */}
              {config.badgeStyle === 'custom' && (
                <>
                  {/* Color de Fons */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Fons de l'Etiqueta" : "Fondo de la Etiqueta"}
                    </label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={config.badgeBgColor || '#ff0090'} 
                        onChange={(e) => updateField('badgeBgColor', e.target.value)}
                        className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.badgeBgColor || '#ff0090'} 
                        onChange={(e) => updateField('badgeBgColor', e.target.value)}
                        className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="#ff0090"
                        maxLength={7}
                      />
                    </div>
                  </div>

                  {/* Color del Text */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Text de l'Etiqueta" : "Texto de la Etiqueta"}
                    </label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={config.badgeTextColor || '#ffffff'} 
                        onChange={(e) => updateField('badgeTextColor', e.target.value)}
                        className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.badgeTextColor || '#ffffff'} 
                        onChange={(e) => updateField('badgeTextColor', e.target.value)}
                        className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="#ffffff"
                        maxLength={7}
                      />
                    </div>
                  </div>

                  {/* Color de la Vora */}
                  <div className="space-y-1.5 col-span-1 md:col-span-2">
                    <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Color de la Vora" : "Color del Borde"}
                    </label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={config.badgeBorderColor || 'rgba(255, 0, 144, 0.4)'} 
                        onChange={(e) => updateField('badgeBorderColor', e.target.value)}
                        className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.badgeBorderColor || 'rgba(255, 0, 144, 0.4)'} 
                        onChange={(e) => updateField('badgeBorderColor', e.target.value)}
                        className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="rgba(255, 0, 144, 0.4)"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Colors i Estils de Textos */}
          <div className="bg-zinc-50 border border-zinc-150 rounded-2xl p-5 space-y-4 text-left">
            <h4 className="font-sans font-bold text-xs text-zinc-700 uppercase tracking-widest flex items-center gap-1.5 border-b border-zinc-200 pb-2">
              <Palette size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "Colors i Estils Visuals de la Portada" : "Colores y Estilos Visuales de la Portada"}
            </h4>
            <p className="text-[11px] text-zinc-550 leading-normal mb-1">
              {language === 'ca' 
                ? "Estableix la combinació de colors per als textos i botons per donar una identitat unificada i personalitzada a la portada."
                : "Establece la combinación de colores para los textos y botones para dar una identidad unificada y personalizada a la portada."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Color d'accent global (marca) */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Color d'accent / Detalls" : "Color de acento / Detalles"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.accentColor || '#ff0090'} 
                    onChange={(e) => updateField('accentColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.accentColor || '#ff0090'} 
                    onChange={(e) => updateField('accentColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#ff0090"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Color del fons del botó CTA */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Fons del Botó Principal" : "Fondo del Botón Principal"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.botoBgColor || config.accentColor || '#ff0090'} 
                    onChange={(e) => updateField('botoBgColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.botoBgColor || config.accentColor || '#ff0090'} 
                    onChange={(e) => updateField('botoBgColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#ff0090"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Color del text del botó CTA */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Text del Botó Principal" : "Texto del Botón Principal"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.botoTextColor || '#ffffff'} 
                    onChange={(e) => updateField('botoTextColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.botoTextColor || '#ffffff'} 
                    onChange={(e) => updateField('botoTextColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#ffffff"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Ajusts Avançats del Botó CTA */}
              <div className="col-span-1 md:col-span-2 bg-white/40 border border-zinc-200/50 rounded-xl p-4.5 space-y-4">
                <div className="flex items-center gap-1.5 border-b border-zinc-250 pb-1.5 font-sans font-black text-[11px] text-zinc-700 uppercase tracking-wider">
                  <Sparkles size={13} className="text-[#ff0090]" />
                  <span>
                    {language === 'ca' ? "Estil i Sombreado del Botó" : "Estilo y Sombreado del Botón"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {/* Text Size */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Mida del Text" : "Tamaño del Texto"}
                    </label>
                    <select
                      value={config.botoTextSize || 'text-xs md:text-sm'}
                      onChange={(e) => updateField('botoTextSize', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="text-[10px]">{language === 'ca' ? "Molt petit" : "Muy pequeño"}</option>
                      <option value="text-xs">{language === 'ca' ? "Petit" : "Pequeño"}</option>
                      <option value="text-xs md:text-sm">{language === 'ca' ? "Original (Estàndard)" : "Original (Estándar)"}</option>
                      <option value="text-sm">{language === 'ca' ? "Mitjà" : "Mediano"}</option>
                      <option value="text-base">{language === 'ca' ? "Gran" : "Grande"}</option>
                      <option value="text-lg">{language === 'ca' ? "Molt gran" : "Muy grande"}</option>
                    </select>
                  </div>

                  {/* Font Weight */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Gruix de Lletra" : "Grosor de Letra"}
                    </label>
                    <select
                      value={config.botoFontWeight || 'font-black'}
                      onChange={(e) => updateField('botoFontWeight', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="font-normal">{language === 'ca' ? "Normal" : "Normal"}</option>
                      <option value="font-medium">{language === 'ca' ? "Mitjà" : "Medio"}</option>
                      <option value="font-semibold">{language === 'ca' ? "Seminegre" : "Seminegrita"}</option>
                      <option value="font-bold">{language === 'ca' ? "Negre" : "Negrita"}</option>
                      <option value="font-extrabold">{language === 'ca' ? "Extra Negre" : "Extra Negrita"}</option>
                      <option value="font-black">{language === 'ca' ? "Original (Supernegre)" : "Original (Supernegrita)"}</option>
                    </select>
                  </div>

                  {/* Arrodoniment */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Arrodoniment (Cantons)" : "Redondeado (Esquinas)"}
                    </label>
                    <select
                      value={config.botoRounded || 'rounded-2xl'}
                      onChange={(e) => updateField('botoRounded', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="rounded-none">{language === 'ca' ? "Rectangle Recte" : "Rectángulo Recto"}</option>
                      <option value="rounded-sm">{language === 'ca' ? "Mínim" : "Mínimo"}</option>
                      <option value="rounded">{language === 'ca' ? "Petit" : "Pequeño"}</option>
                      <option value="rounded-md">{language === 'ca' ? "Mitjà" : "Medio"}</option>
                      <option value="rounded-lg">{language === 'ca' ? "Suau (L)" : "Suave (L)"}</option>
                      <option value="rounded-xl">{language === 'ca' ? "Bonic (XL)" : "Elegante (XL)"}</option>
                      <option value="rounded-2xl">{language === 'ca' ? "Original (2nd XL)" : "Original (2nd XL)"}</option>
                      <option value="rounded-3xl">{language === 'ca' ? "Màxim (3rd XL)" : "Máximo (3rd XL)"}</option>
                      <option value="rounded-full">{language === 'ca' ? "Pastilla (Full)" : "Cápsula (Full)"}</option>
                    </select>
                  </div>

                  {/* Distanciament de Lletres */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Espaiat de lletres" : "Espaciado de letras"}
                    </label>
                    <select
                      value={config.botoLetterSpacing || 'tracking-wider'}
                      onChange={(e) => updateField('botoLetterSpacing', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="tracking-tighter">{language === 'ca' ? "Molt estret" : "Muy estrecho"}</option>
                      <option value="tracking-normal">{language === 'ca' ? "Normal" : "Normal"}</option>
                      <option value="tracking-wide">{language === 'ca' ? "Ample" : "Ancho"}</option>
                      <option value="tracking-wider">{language === 'ca' ? "Original (Més Ample)" : "Original (Más Ancho)"}</option>
                      <option value="tracking-widest">{language === 'ca' ? "El més ample" : "El más ancho"}</option>
                    </select>
                  </div>

                  {/* Sombreado del Botó */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Mida del Sombreado (Ombra)" : "Tamaño del Sombreado (Sombra)"}
                    </label>
                    <select
                      value={config.botoShadowSize || 'shadow-xl'}
                      onChange={(e) => updateField('botoShadowSize', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="shadow-none">{language === 'ca' ? "Sense Sombra (Pla)" : "Sin Sombra (Plano)"}</option>
                      <option value="shadow-sm">{language === 'ca' ? "Molt lleugera" : "Muy ligera"}</option>
                      <option value="shadow">{language === 'ca' ? "Bàsica" : "Básica"}</option>
                      <option value="shadow-md">{language === 'ca' ? "Mitjana" : "Mediana"}</option>
                      <option value="shadow-lg">{language === 'ca' ? "Nítida (L)" : "Nítida (L)"}</option>
                      <option value="shadow-xl">{language === 'ca' ? "Original (Flotant XL)" : "Original (Flotante XL)"}</option>
                      <option value="shadow-2xl">{language === 'ca' ? "Màxima (Glow 2XL)" : "Máxima (Glow 2XL)"}</option>
                    </select>
                  </div>

                  {/* Color de la Sombra */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Color del Sombreado" : "Color del Sombreado"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="color" 
                        value={config.botoShadowColor || config.botoBgColor || config.accentColor || '#ff0090'} 
                        onChange={(e) => updateField('botoShadowColor', e.target.value)}
                        className="w-7 h-7 border border-zinc-200 rounded-lg cursor-pointer p-0.5 shrink-0"
                        title={language === 'ca' ? "Escollir color d'ombra" : "Elegir color de sombra"}
                      />
                      <input 
                        type="text" 
                        value={config.botoShadowColor || config.botoBgColor || config.accentColor || '#ff0090'} 
                        onChange={(e) => updateField('botoShadowColor', e.target.value)}
                        className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="#ff0090"
                        maxLength={7}
                      />
                    </div>
                  </div>

                  {/* Gruix de la Vora */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Gruix de la Vora" : "Grosor del Borde"}
                    </label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="range" 
                        min={0} 
                        max={4} 
                        step={1}
                        value={config.botoBorderWidth ?? 0}
                        onChange={(e) => updateField('botoBorderWidth', parseInt(e.target.value))}
                        className="w-2/3 accent-[#ff0090] h-1.5 bg-zinc-200 rounded-lg cursor-pointer"
                      />
                      <span className="text-xs font-bold text-zinc-700 font-mono shrink-0">{(config.botoBorderWidth ?? 0)}px</span>
                    </div>
                  </div>

                  {/* Color de la Vora */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Color de la Vora" : "Color del Borde"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="color" 
                        value={config.botoBorderColor || 'transparent'} 
                        onChange={(e) => updateField('botoBorderColor', e.target.value)}
                        className="w-7 h-7 border border-zinc-200 rounded-lg cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.botoBorderColor || ''} 
                        onChange={(e) => updateField('botoBorderColor', e.target.value)}
                        className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="Ex: #ffffff"
                        maxLength={7}
                      />
                    </div>
                  </div>

                  {/* Majúscules toggle */}
                  <div className="sm:col-span-2 pt-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "Text completament en majúscules" : "Texto completamente en mayúsculas"}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={config.botoUppercase !== false} 
                        onChange={(e) => updateField('botoUppercase', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#ff0090]"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Color del Títol */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Color del Títol Principal" : "Color del Título Principal"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.titolColor || '#ffffff'} 
                    onChange={(e) => updateField('titolColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.titolColor || '#ffffff'} 
                    onChange={(e) => updateField('titolColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#ffffff"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Color del Subtítol */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Color del Subtítol" : "Color del Subtítulo"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.subtitolColor || '#a1a1aa'} 
                    onChange={(e) => updateField('subtitolColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.subtitolColor || '#a1a1aa'} 
                    onChange={(e) => updateField('subtitolColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#a1a1aa"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Color de la Descripció */}
              <div className="space-y-1.5">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Color de la Descripció" : "Color de la Descripción"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.descripcioColor || '#d4d4d8'} 
                    onChange={(e) => updateField('descripcioColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.descripcioColor || '#d4d4d8'} 
                    onChange={(e) => updateField('descripcioColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#d4d4d8"
                    maxLength={7}
                  />
                </div>
              </div>
            </div>

            {/* Presets ràpids per simplicitat */}
            <div className="pt-2">
              <label className="block text-[9px] text-zinc-400 font-mono font-bold uppercase tracking-wider mb-2">
                {language === 'ca' ? "Paletes de Presets Ràpides" : "Paletas de Presets Rápidas"}
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { name: 'Tast Fuchsia (Original)', accent: '#ff0090', titol: '#ffffff', sub: '#a1a1aa', desc: '#d4d4d8', buttonBg: '#ff0090', buttonText: '#ffffff' },
                  { name: 'VNG Gold & Amber', accent: '#fbbf24', titol: '#ffffff', sub: '#fcd34d', desc: '#e5e7eb', buttonBg: '#fbbf24', buttonText: '#18181b' },
                  { name: 'Deep Electric Cyan', accent: '#06b6d4', titol: '#ffffff', sub: '#67e8f9', desc: '#f3f4f6', buttonBg: '#06b6d4', buttonText: '#ffffff' },
                  { name: 'Carnaval Acid Green', accent: '#84cc16', titol: '#ffffff', sub: '#bef264', desc: '#f3f4f6', buttonBg: '#84cc16', buttonText: '#111827' },
                  { name: 'Cosmic Royal Violet', accent: '#8b5cf6', titol: '#ffffff', sub: '#c084fc', desc: '#e2e8f0', buttonBg: '#8b5cf6', buttonText: '#ffffff' },
                  { name: 'Sunset Terracotta', accent: '#f97316', titol: '#ffffff', sub: '#fdba74', desc: '#cbd5e1', buttonBg: '#f97316', buttonText: '#ffffff' },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      updateField('accentColor', preset.accent);
                      updateField('titolColor', preset.titol);
                      updateField('subtitolColor', preset.sub);
                      updateField('descripcioColor', preset.desc);
                      updateField('botoBgColor', preset.buttonBg);
                      updateField('botoTextColor', preset.buttonText);
                    }}
                    className="px-2.5 py-1.5 bg-white hover:bg-zinc-100 border border-zinc-200 text-[10px] font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer text-zinc-700 font-sans"
                  >
                    <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ backgroundColor: preset.accent }} />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Personalització del Peu de Pàgina */}
          <div className="bg-zinc-50 border border-zinc-150 rounded-2xl p-5 space-y-4 text-left">
            <h4 className="font-sans font-bold text-xs text-zinc-700 uppercase tracking-widest flex items-center gap-1.5 border-b border-zinc-200 pb-2">
              <Sliders size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "Personalització del Peu de Pàgina (Footer)" : "Personalización del Pie de Página (Footer)"}
            </h4>
            <p className="text-[11px] text-zinc-550 leading-normal mb-1">
              {language === 'ca' 
                ? "Editeu els textos, colors i enllaços legals o de contacte situats a la part inferior de la portada."
                : "Edita los textos, colores y enlaces legales o de contacto ubicados en la parte inferior de la portada."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Text de copyright / Principal - UNIFIED SINGLE FIELD */}
              <div className="space-y-1 md:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                    {language === 'ca' ? "Text del Peu de Pàgina *" : "Texto del Pie de Página *"}
                  </label>
                  {translatingFields['footerText'] && <span className="text-[8px] text-[#ff0090] font-black animate-pulse">✨ Sincronitzant IA...</span>}
                </div>
                <input 
                  type="text"
                  required
                  value={language === 'ca' ? (config.footerTextCA ?? '') : (config.footerTextES ?? '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (language === 'ca') {
                      updateField('footerTextCA', val);
                    } else {
                      updateField('footerTextES', val);
                    }
                  }}
                  onBlur={async (e) => {
                    if (!autoTranslate) return;
                    const val = e.target.value;
                    try {
                      const { syncDetectAndTranslate } = await import('../translateService');
                      await syncDetectAndTranslate(
                        val,
                        (translated) => updateField('footerTextCA', translated),
                        (translated) => updateField('footerTextES', translated),
                        (loading) => setTranslatingFields(prev => ({ ...prev, footerText: loading }))
                      );
                    } catch (err) {
                      console.error("Error in footerText translation onBlur:", err);
                    }
                  }}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0"
                  placeholder={language === 'ca' ? `Ex: © ${activeYear} ASSOCIACIÓ COMPARSES EL TAST` : `Ej: © ${activeYear} ASOCIACIÓN COMPARSAS EL TAST`}
                />
              </div>

              {/* Color del text del footer */}
              <div className="space-y-1.5 md:col-span-2">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "Color del Text del Peu de Pàgina" : "Color de Texto del Pie de Página"}
                </label>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={config.footerTextColor || '#71717a'} 
                    onChange={(e) => updateField('footerTextColor', e.target.value)}
                    className="w-10 h-10 border border-zinc-200 rounded-xl cursor-pointer p-0.5 shrink-0"
                  />
                  <input 
                    type="text" 
                    value={config.footerTextColor || '#71717a'} 
                    onChange={(e) => updateField('footerTextColor', e.target.value)}
                    className="flex-1 bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                    placeholder="#71717a"
                    maxLength={7}
                  />
                </div>
              </div>

              {/* Enllaç 1 - UNIFIED SINGLE FIELD */}
              <div className="space-y-1 md:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                    {language === 'ca' ? "Etiqueta Enllaç 1" : "Etiqueta Enlace 1"}
                  </label>
                  {translatingFields['footerLink1Label'] && <span className="text-[8px] text-[#ff0090] font-black animate-pulse">✨ Sincronitzant IA...</span>}
                </div>
                <input 
                  type="text"
                  value={language === 'ca' ? (config.footerLink1LabelCA ?? '') : (config.footerLink1LabelES ?? '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (language === 'ca') {
                      updateField('footerLink1LabelCA', val);
                    } else {
                      updateField('footerLink1LabelES', val);
                    }
                  }}
                  onBlur={async (e) => {
                    if (!autoTranslate) return;
                    const val = e.target.value;
                    try {
                      const { syncDetectAndTranslate } = await import('../translateService');
                      await syncDetectAndTranslate(
                        val,
                        (translated) => updateField('footerLink1LabelCA', translated),
                        (translated) => updateField('footerLink1LabelES', translated),
                        (loading) => setTranslatingFields(prev => ({ ...prev, footerLink1Label: loading }))
                      );
                    } catch (err) {
                      console.error("Error in footerLink1Label translation onBlur:", err);
                    }
                  }}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0"
                  placeholder={language === 'ca' ? "Ex: Normativa" : "Ej: Normativa"}
                />
              </div>

              {/* URL Enllaç 1 */}
              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "URL / Destí d'Enllaç 1" : "URL / Destino de Enlace 1"}
                </label>
                <input 
                  type="text"
                  value={config.footerLink1Url ?? ''}
                  onChange={(e) => updateField('footerLink1Url', e.target.value)}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0"
                  placeholder="https://eltast.cat/normativa.pdf o #"
                />
              </div>

              {/* Enllaç 2 - UNIFIED SINGLE FIELD */}
              <div className="space-y-1 md:col-span-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                    {language === 'ca' ? "Etiqueta Enllaç 2" : "Etiqueta Enlace 2"}
                  </label>
                  {translatingFields['footerLink2Label'] && <span className="text-[8px] text-[#ff0090] font-black animate-pulse">✨ Sincronitzant IA...</span>}
                </div>
                <input 
                  type="text"
                  value={language === 'ca' ? (config.footerLink2LabelCA ?? '') : (config.footerLink2LabelES ?? '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (language === 'ca') {
                      updateField('footerLink2LabelCA', val);
                    } else {
                      updateField('footerLink2LabelES', val);
                    }
                  }}
                  onBlur={async (e) => {
                    if (!autoTranslate) return;
                    const val = e.target.value;
                    try {
                      const { syncDetectAndTranslate } = await import('../translateService');
                      await syncDetectAndTranslate(
                        val,
                        (translated) => updateField('footerLink2LabelCA', translated),
                        (translated) => updateField('footerLink2LabelES', translated),
                        (loading) => setTranslatingFields(prev => ({ ...prev, footerLink2Label: loading }))
                      );
                    } catch (err) {
                      console.error("Error in footerLink2Label translation onBlur:", err);
                    }
                  }}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0"
                  placeholder={language === 'ca' ? "Ex: secretaria@eltast.cat" : "Ej: secretaria@eltast.cat"}
                />
              </div>

              {/* URL Enllaç 2 */}
              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] text-zinc-650 font-mono font-bold uppercase tracking-wider">
                  {language === 'ca' ? "URL / Destí d'Enllaç 2" : "URL / Destino de Enlace 2"}
                </label>
                <input 
                  type="text"
                  value={config.footerLink2Url ?? ''}
                  onChange={(e) => updateField('footerLink2Url', e.target.value)}
                  className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-0"
                  placeholder="mailto:secretaria@eltast.cat o https://..."
                />
              </div>

              {/* Ajusts de Disseny de Peu de Pàgina */}
              <div className="col-span-1 md:col-span-2 bg-white/40 border border-zinc-200/50 rounded-xl p-4.5 space-y-4 text-left">
                <div className="flex items-center gap-1.5 border-b border-zinc-250 pb-1.5 font-sans font-black text-[11px] text-zinc-700 uppercase tracking-wider">
                  <Palette size={13} className="text-[#ff0090]" />
                  <span>
                    {language === 'ca' ? "Estil del Peu de Pàgina" : "Estilo del Pie de Página"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Mida de lletra del footer */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Mida del Text" : "Tamaño del Texto"}
                    </label>
                    <select
                      value={config.footerTextSize || 'text-[10px]'}
                      onChange={(e) => updateField('footerTextSize', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="text-[9px]">{language === 'ca' ? "Extra petit (9px)" : "Extra pequeño (9px)"}</option>
                      <option value="text-[10px]">{language === 'ca' ? "Original (10px)" : "Original (10px)"}</option>
                      <option value="text-xs">{language === 'ca' ? "Petit (12px)" : "Pequeño (12px)"}</option>
                      <option value="text-sm">{language === 'ca' ? "Mitjà (14px)" : "Mediano (14px)"}</option>
                    </select>
                  </div>

                  {/* Gruix de lletra del footer */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Gruix del text" : "Grosor del texto"}
                    </label>
                    <select
                      value={config.footerFontWeight || 'font-normal'}
                      onChange={(e) => updateField('footerFontWeight', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="font-normal">{language === 'ca' ? "Original (Normal)" : "Original (Normal)"}</option>
                      <option value="font-medium">{language === 'ca' ? "Mitjà d'accent" : "Grosor medio"}</option>
                      <option value="font-bold">{language === 'ca' ? "Gruixut" : "Negrita"}</option>
                    </select>
                  </div>

                  {/* Font tipus: Mono o Sans */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Família de Fonts" : "Familia de Fuentes"}
                    </label>
                    <select
                      value={config.footerFontMono !== false ? 'mono' : 'sans'}
                      onChange={(e) => updateField('footerFontMono', e.target.value === 'mono')}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="mono">{language === 'ca' ? "Original (Tipografia Mono)" : "Original (Tipografía Mono)"}</option>
                      <option value="sans">{language === 'ca' ? "Senzilla (Tipografia Sans-Serif)" : "Sencilla (Tipografía Sans-Serif)"}</option>
                    </select>
                  </div>

                  {/* Color de Hover dels Links */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Color del Link al passar el ratolí" : "Color del Link al pasar el ratón"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="color" 
                        value={config.footerLinkHoverColor || config.accentColor || '#ff0090'} 
                        onChange={(e) => updateField('footerLinkHoverColor', e.target.value)}
                        className="w-7 h-7 border border-zinc-200 rounded-lg cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.footerLinkHoverColor || config.accentColor || '#ff0090'} 
                        onChange={(e) => updateField('footerLinkHoverColor', e.target.value)}
                        className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-0 uppercase font-mono"
                        placeholder="#ff0090"
                        maxLength={7}
                      />
                    </div>
                  </div>

                  {/* Color de la línia superior del footer (Separador) */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Color de la línia separadora" : "Color de la línea separadora"}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input 
                        type="color" 
                        value={config.footerBorderTopColor || 'rgba(255, 255, 255, 0.1)'} 
                        onChange={(e) => updateField('footerBorderTopColor', e.target.value)}
                        className="w-7 h-7 border border-zinc-200 rounded-lg cursor-pointer p-0.5 shrink-0"
                      />
                      <input 
                        type="text" 
                        value={config.footerBorderTopColor || ''} 
                        onChange={(e) => updateField('footerBorderTopColor', e.target.value)}
                        className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-0 font-mono"
                        placeholder="Ex: rgba(255,255,255,0.1)"
                      />
                    </div>
                  </div>

                  {/* Espaiat de lletres del footer */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-zinc-550 font-mono font-bold uppercase tracking-wider">
                      {language === 'ca' ? "Espaiat de lletres" : "Espaciado de letras"}
                    </label>
                    <select
                      value={config.footerLetterSpacing || 'tracking-wider'}
                      onChange={(e) => updateField('footerLetterSpacing', e.target.value)}
                      className="w-full bg-white text-zinc-900 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-0"
                    >
                      <option value="tracking-normal">{language === 'ca' ? "Normal" : "Normal"}</option>
                      <option value="tracking-wide">{language === 'ca' ? "Ample" : "Ancho"}</option>
                      <option value="tracking-wider">{language === 'ca' ? "Original (Més ample)" : "Original (Más ancho)"}</option>
                      <option value="tracking-widest">{language === 'ca' ? "El més ample" : "El más ancho"}</option>
                    </select>
                  </div>

                  {/* Majúscules text toggle */}
                  <div className="sm:col-span-1 pt-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-zinc-700">
                      {language === 'ca' ? "Text complet en majúscules" : "Texto completo en mayúsculas"}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={config.footerUppercase !== false} 
                        onChange={(e) => updateField('footerUppercase', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#ff0090]"></div>
                    </label>
                  </div>

                  {/* Sombreado de Text en Footer (per llegibilitat) */}
                  <div className="sm:col-span-1 pt-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-zinc-700">
                      {language === 'ca' ? "Sombreado per a llegibilitat" : "Sombreado para legibilidad"}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={!!config.footerShadowEnabled} 
                        onChange={(e) => updateField('footerShadowEnabled', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#ff0090]"></div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Spotlight Highlight Showcase Content Card on Portada */}
          <div className="bg-zinc-50 border border-zinc-150 rounded-2xl p-5 space-y-4 text-left">
            <h4 className="font-sans font-bold text-xs text-zinc-700 uppercase tracking-widest flex items-center gap-1.5 border-b border-zinc-200 pb-2">
              <LayoutTemplate size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "Targeta de Contingut Destacat" : "Tarjeta de Contenido Destacado"}
            </h4>
            <p className="text-[11px] text-zinc-550 leading-normal mb-3">
              Configureu si voleu mostrar una targeta visual de suport (a la banda dreta en pantalles d'escriptori) amb una imatge clau o un reproductor de vídeo del festival.
            </p>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => updateField('contingutTipus', 'none')}
                className={`py-2 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.contingutTipus === 'none' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Eye size={15} className="opacity-50" />
                <span>Oculta</span>
              </button>
              <button
                type="button"
                onClick={() => updateField('contingutTipus', 'imatge')}
                className={`py-2 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.contingutTipus === 'imatge' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <ImageIcon size={15} />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={() => updateField('contingutTipus', 'video')}
                className={`py-2 text-xs rounded-xl font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer border ${
                  config.contingutTipus === 'video' 
                    ? 'bg-zinc-900 border-zinc-900 text-[#ff0090]' 
                    : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <Video size={15} />
                <span>Vídeo</span>
              </button>
            </div>

            {config.contingutTipus === 'imatge' && (
              <div className="space-y-4">
                <FileOrUrlInput 
                  id="contingutImatgeUrl"
                  labelCa="Enllaç / Fitxer del Spotlight *"
                  labelEs="Enlace / Archivo del Spotlight *"
                  type="image"
                  value={config.contingutImatgeUrl}
                  onChange={(val) => updateField('contingutImatgeUrl', val)}
                  placeholder="https://images.unsplash.com/photo-... o puja un fitxer"
                />

                {config.contingutImatgeUrl && (
                  <div className="bg-zinc-100 rounded-2xl p-4 border border-zinc-200 text-left space-y-3.5">
                    <div className="flex items-center gap-1.5 border-b border-zinc-200 pb-1.5 font-bold">
                      <Sliders size={13} className="text-[#ff0090]" />
                      <span className="text-[10px] font-mono text-zinc-700 uppercase tracking-widest">
                        {language === 'ca' ? "Ajustaments de la Targeta Spotlight" : "Ajustes de la Tarjeta Spotlight"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {/* Vertical alignment */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Enquadrament Vertical" : "Encuadre Vertical"}</span>
                          <span className="text-[#ff0090] font-bold">{config.contingutImatgeY ?? 50}%</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="100"
                          value={config.contingutImatgeY ?? 50}
                          onChange={(e) => updateField('contingutImatgeY', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Dalt" : "Arriba"} (0%)</span>
                          <span>{language === 'ca' ? "Baix" : "Abajo"} (100%)</span>
                        </div>
                      </div>

                      {/* Horizontal alignment */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono">
                          <span className="text-zinc-550 font-bold">{language === 'ca' ? "Enquadrament Horizontal" : "Encuadre Horizontal"}</span>
                          <span className="text-[#ff0090] font-bold">{config.contingutImatgeX ?? 50}%</span>
                        </div>
                        <input 
                          type="range"
                          min="0"
                          max="100"
                          value={config.contingutImatgeX ?? 50}
                          onChange={(e) => updateField('contingutImatgeX', parseInt(e.target.value))}
                          className="w-full accent-[#ff0090] cursor-pointer h-1.5 bg-zinc-250 rounded-lg"
                        />
                        <div className="flex justify-between text-[8px] text-zinc-400 font-mono">
                          <span>{language === 'ca' ? "Esquerra" : "Izquierda"} (0%)</span>
                          <span>{language === 'ca' ? "Dreta" : "Derecha"} (100%)</span>
                        </div>
                      </div>
                    </div>

                    {/* Scale Mode Selector */}
                    <div className="space-y-1">
                      <label className="block text-[9px] text-zinc-550 font-mono font-bold">{language === 'ca' ? "Mida d'ajust d'escala" : "Ajuste de escala"}</label>
                      <select
                        value={config.contingutImatgeScale || 'cover'}
                        onChange={(e) => updateField('contingutImatgeScale', e.target.value as any)}
                        className="w-full bg-white text-zinc-800 border border-zinc-200 rounded-xl px-2 py-1.5 text-[11px] focus:outline-none focus:border-[#ff0090]"
                      >
                        <option value="cover">{language === 'ca' ? "Retallar i Emplenar (Cover)" : "Recortar y Rellenar (Cover)"}</option>
                        <option value="contain">{language === 'ca' ? "Encaixar completament (Contain)" : "Encajar por completo (Contain)"}</option>
                        <option value="fill">{language === 'ca' ? "Ajustar forçat (Stretch Fill)" : "Ajustar forzado (Stretch Fill)"}</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {config.contingutTipus === 'video' && (
              <FileOrUrlInput 
                id="contingutVideoUrl"
                labelCa="Enllaç / Fitxer del Vídeo del Spotlight *"
                labelEs="Enlace / Archivo del Vídeo del Spotlight *"
                type="video"
                value={config.contingutVideoUrl}
                onChange={(val) => updateField('contingutVideoUrl', val)}
                placeholder="https://www.youtube.com/watch?v=... o puja un fitxer"
              />
            )}
          </div>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-xl flex items-center gap-2 border border-emerald-200 animate-pulse text-left font-sans shadow-xs">
          <CheckCircle2 size={16} className="text-emerald-500" />
          <span>{language === 'ca' ? "Canvis desats amb èxit! La Portada ha estat actualitzada a l'instant." : "¡Cambios guardados con éxito! La Portada ha sido actualizada al instante."}</span>
        </div>
      )}

        </div>

        {/* Right Side: Interactive Smart Live Mock Preview Frame! */}
        <div className="lg:col-span-5 space-y-4">
          <div className="sticky top-6">
            <h4 className="font-sans font-bold text-xs text-zinc-400 uppercase tracking-widest flex items-center gap-1.5 mb-2 text-left">
              <Eye size={14} className="text-[#ff0090]" />
              {language === 'ca' ? "PREESTRENA EN DIRECTE" : "PREESTRENO EN DIRECTO"}
            </h4>
            
            {/* The Live Interactive mockup phone shell view */}
            <div className="w-full aspect-[9/16] max-h-[620px] bg-[#0c0c0e] rounded-3xl border border-zinc-800/85 relative overflow-hidden shadow-2xl flex flex-col justify-between p-4 text-xs font-sans">
              
              {/* Solid of image ambient preview */}
              {config.bgTipus === 'imatge' && config.bgImatgeUrl && (
                <img 
                  src={config.bgImatgeUrl} 
                  alt="Ambient Preview" 
                  className="absolute inset-0 w-full h-full z-0 transition-all duration-300"
                  style={{
                    objectPosition: `${config.bgImatgeX ?? 50}% ${config.bgImatgeY ?? 50}%`,
                    objectFit: (config.bgImatgeScale as any) || 'cover',
                    opacity: (config.bgImatgeOpacity ?? 40) / 100,
                    filter: `saturate(${config.bgImatgeSaturacio ?? 100}%) brightness(${config.bgImatgeBrightness ?? 100}%)`
                  }}
                  referrerPolicy="no-referrer"
                />
              )}

              {config.bgTipus === 'video' && (
                <div className="absolute inset-0 bg-neutral-900 border border-neutral-800 z-0 flex items-center justify-center opacity-30 text-[9px] text-neutral-500">
                  <Play size={12} className="text-[#ff0090]" /> [Vídeo ambient actiu]
                </div>
              )}

              {config.bgTipus === 'color' && (
                <div className="absolute inset-0 z-0" style={{ backgroundColor: config.bgColor, opacity: 0.8 }} />
              )}

              {/* Gradient layer */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30 z-5 pointer-events-none" />

              {/* Shell mock header */}
              <div className="relative z-10 w-full flex justify-between items-center text-[8px] text-zinc-400 uppercase tracking-widest border-b border-white/10 pb-2 font-mono">
                <span>⚡ el tast vng {activeYear}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { setActiveLangTab('ca'); setTextEditingLang('ca'); }}
                    className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold transition cursor-pointer ${
                      activeLangTab === 'ca' ? 'bg-[#ff0090] text-white shadow' : 'bg-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    CAT
                  </button>
                  <button
                    type="button"
                    onClick={() => { setActiveLangTab('es'); setTextEditingLang('es'); }}
                    className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold transition cursor-pointer ${
                      activeLangTab === 'es' ? 'bg-[#ff0090] text-white shadow' : 'bg-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    ESP
                  </button>
                </div>
              </div>

              {/* Shell mock body */}
              <div className="relative z-10 flex-1 flex flex-col justify-center space-y-3 py-4 text-left">
                {(() => {
                  const badgeText = activeLangTab === 'ca' 
                    ? (config.badgeTextCA || `Inscripcions Obertes ${activeYear}`) 
                    : (config.badgeTextES || `Inscripciones Abiertas ${activeYear}`);
                  
                  const badgeIconName = config.badgeIcon || 'compass';
                  const badgeStyleType = config.badgeStyle || 'custom';
                  const badgeBg = config.badgeBgColor || config.accentColor || '#ff0090';
                  const badgeTxtColor = config.badgeTextColor || '#ffffff';
                  const badgeBrdColor = config.badgeBorderColor || `rgba(255, 0, 144, 0.4)`;
                  const badgeSpinIcon = config.badgeSpinIcon !== false;

                  let badgeClasses = "px-2 py-1 text-[7.5px] font-mono tracking-wider font-extrabold uppercase w-max rounded-full transition-all duration-300 flex items-center gap-1 ";
                  let badgeStyles: React.CSSProperties = {};

                  if (badgeStyleType === 'instagram-gradient') {
                    badgeClasses += "bg-gradient-to-r from-amber-400 via-pink-600 to-purple-600 text-white shadow-md border border-white/10";
                  } else if (badgeStyleType === 'glass-retro') {
                    badgeClasses += "bg-white/10 backdrop-blur-md border border-white/20 text-white !rounded-xl";
                  } else if (badgeStyleType === 'solid-neon') {
                    badgeClasses += "bg-green-400 text-black border border-green-300 shadow-[0_0_8px_rgba(74,222,128,0.5)] font-bold";
                    badgeStyles = {
                      backgroundColor: '#22c55e',
                      color: '#000000',
                      borderColor: '#4ade80'
                    };
                  } else if (badgeStyleType === 'cyberpunk') {
                    badgeClasses += "bg-black text-rose-500 border border-fuchsia-500 !rounded-none shadow-[inset_0_0_5px_rgba(236,72,153,0.3)] animate-pulse";
                  } else {
                    badgeClasses += "bg-white/5 border";
                    badgeStyles = {
                      color: badgeTxtColor,
                      backgroundColor: badgeBg.startsWith('#') ? `${badgeBg}20` : badgeBg,
                      borderColor: badgeBrdColor
                    };
                  }

                  return (
                    <span className={badgeClasses} style={badgeStyles}>
                      {badgeIconName !== 'none' && (
                        <span className={badgeSpinIcon ? "animate-spin inline-block origin-center" : "inline-block"}>
                          {badgeIconName === 'instagram' ? '📸' : 
                           badgeIconName === 'sparkles' ? '✨' : 
                           badgeIconName === 'heart' ? '❤️' :
                           badgeIconName === 'star' ? '⭐️' :
                           badgeIconName === 'lightning' ? '⚡️' :
                           badgeIconName === 'bell' ? '🔔' : '🧭'}
                        </span>
                      )}
                      <span>{badgeText}</span>
                    </span>
                  );
                })()}

                {/* Welcome text */}
                {(() => {
                  const welcomeText = activeLangTab === 'ca' 
                    ? (config.benvingudaCA || DEFAULT_PORTADA_DATA.ca.welcome) 
                    : (config.benvingudaES || DEFAULT_PORTADA_DATA.es.welcome);
                  if (!welcomeText) return null;
                  return (
                    <p 
                      className="text-[7.5px] font-mono uppercase tracking-wider font-semibold line-clamp-1 break-words"
                      style={{ color: config.subtitolColor || '#a1a1aa' }}
                    >
                      {welcomeText}
                    </p>
                  );
                })()}

                {/* Main title */}
                <h5 
                  className="font-sans font-black text-base md:text-lg leading-tight tracking-tight break-words"
                  style={{ color: config.titolColor || '#ffffff' }}
                >
                  {activeLangTab === 'ca' ? config.titolCA : config.titolES}
                </h5>

                {/* Subtitle */}
                {(() => {
                  const subText = activeLangTab === 'ca' ? config.subtitolCA : config.subtitolES;
                  if (!subText) return null;
                  return (
                    <p 
                      className="text-[8.5px] tracking-wide font-sans font-medium line-clamp-2 break-words"
                      style={{ color: config.subtitolColor || '#a1a1aa' }}
                    >
                      {subText}
                    </p>
                  );
                })()}

                {/* Description */}
                <p 
                  className="text-[8.5px] leading-relaxed line-clamp-3 break-words"
                  style={{ color: config.descripcioColor || '#d4d4d8' }}
                >
                  {activeLangTab === 'ca' ? config.descripcioCA : config.descripcioES}
                </p>

                {config.contingutTipus !== 'none' && (
                  <div className="bg-black/60 p-1.5 aspect-[16/10] rounded-xl border border-white/5 overflow-hidden flex items-center justify-center text-[8px] text-zinc-500 font-mono">
                    {config.contingutTipus === 'imatge' ? (
                       config.contingutImatgeUrl ? (
                        <img 
                          src={config.contingutImatgeUrl} 
                          alt="preview" 
                          className="w-full h-full rounded-lg transition-all duration-300"
                          style={{
                            objectPosition: `${config.contingutImatgeX ?? 50}% ${config.contingutImatgeY ?? 50}%`,
                            objectFit: config.contingutImatgeScale || 'cover'
                          }}
                        />
                      ) : 'Falta enllaç...'
                    ) : (
                      <span className="flex items-center gap-1"><Play size={9} /> Reproductor Spotlight</span>
                    )}
                  </div>
                )}

                {/* Simulated Click button CTA */}
                <div className="pt-2">
                  <div 
                    className="w-full text-center font-black py-2.5 rounded-xl uppercase tracking-wider text-[8px] shadow-lg"
                    style={{ 
                      backgroundColor: config.botoBgColor || config.accentColor || '#ff0090', 
                      color: config.botoTextColor || '#ffffff' 
                    }}
                  >
                    {activeLangTab === 'ca' ? config.botoTextCA : config.botoTextES}
                  </div>
                </div>
              </div>

              {/* Shell mock footer */}
              <div className="relative z-10 w-full pt-2 border-t border-white/5 text-[7px] text-zinc-550 flex justify-between tracking-tight font-mono">
                <span>© EL TAST PORTADA PREVIEW</span>
                <span>CAT • ESP</span>
              </div>

            </div>

            <p className="text-[10px] text-zinc-550 mt-2 italic flex justify-center items-center gap-1">
              <Sparkles size={11} className="text-[#ff0090]" />
              <span>{language === 'ca' ? "Canvia els camps d'esquerra per veure actualització síncrona en viu" : "Cambia los campos de izquierda para ver actualización síncrona en vivo"}</span>
            </p>
          </div>
        </div>

      </form>
    </div>

    {/* SECCIÓ: Descripcions de Categories (Adulta i Juvenil) */}
    <div className="bg-white rounded-3xl border border-zinc-200 shadow-md p-6 sm:p-8 space-y-6" id="panel-categoria-descriptions">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-zinc-100">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-fuchsia-50 text-[#ff0090] rounded-2xl shrink-0">
            <Users size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-sans font-black text-lg text-zinc-900 uppercase tracking-tight">
                {language === 'ca' ? "Descripcions de Categories" : "Descripciones de Categorías"}
              </h3>
              <span className="bg-fuchsia-100 text-[#ff0090] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase">
                {language === 'ca' ? "Formulari Públic" : "Formulario Público"}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              {language === 'ca'
                ? "Edita els textos descriptius que acompanyen les opcions de Parella Adulta i Parella Juvenil al formulari d'inscripció."
                : "Edita los textos descriptivos que acompañan las opciones de Pareja Adulta y Pareja Juvenil en el formulario de inscripción."}
            </p>
          </div>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleResetCategoriaDescriptions}
            className="flex-1 sm:flex-none px-3.5 py-2 bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 font-bold rounded-xl transition text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            title={language === 'ca' ? "Restaurar textos per defecte" : "Restaurar textos por defecto"}
          >
            <RotateCcw size={13} className="text-[#ff0090]" />
            <span>{language === 'ca' ? "Restaurar Defecte" : "Restaurar Defectos"}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveCategoriaDescriptions}
            disabled={savingCatDesc}
            id="btn-guardar-categoria-desc"
            className="flex-1 sm:flex-none px-4 py-2 bg-[#ff0090] hover:bg-[#ff0090]/90 disabled:opacity-50 text-white font-bold rounded-xl transition text-[11px] flex items-center justify-center gap-1.5 shadow-md shadow-fuchsia-100 uppercase tracking-widest cursor-pointer"
          >
            {savingCatDesc ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{language === 'ca' ? "Desant..." : "Guardando..."}</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={14} />
                <span>{language === 'ca' ? "Guardar Descripcions" : "Guardar Descripciones"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Banner if error */}
      {catDescError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
          <span className="font-bold">Error:</span> {catDescError}
        </div>
      )}

      {/* Banner if success */}
      {catDescSavedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>
            {language === 'ca'
              ? "✓ S'han desat correctament les descripcions a la base de dades de Supabase!"
              : "✓ ¡Se han guardado correctamente las descripciones en la base de datos de Supabase!"}
          </span>
        </div>
      )}

      {/* Two Category Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Parella Adulta */}
        <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-5 space-y-4 hover:border-zinc-300 transition-colors shadow-2xs">
          <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[#ff0090]" />
              <h4 className="font-sans font-bold text-sm text-zinc-900">
                {language === 'ca' ? "Parella Adulta" : "Pareja Adulta"}
              </h4>
            </div>
            <span className="text-[10px] font-mono bg-zinc-200/70 text-zinc-600 px-2 py-0.5 rounded-full font-bold">
              {language === 'ca' ? "16+ anys" : "16+ años"}
            </span>
          </div>

          {/* CA Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5" htmlFor="cat-adulta-desc-ca">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                <span>{language === 'ca' ? "Descripció en Català (CA)" : "Descripción en Catalán (CA)"}</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {catDesc.categoria_adulta_desc_ca.length} {language === 'ca' ? "caràcters" : "caracteres"}
              </span>
            </div>
            <textarea
              id="cat-adulta-desc-ca"
              rows={3}
              value={catDesc.categoria_adulta_desc_ca}
              onChange={(e) => setCatDesc(prev => ({ ...prev, categoria_adulta_desc_ca: e.target.value }))}
              placeholder={DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_ca}
              className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] focus:ring-2 focus:ring-[#ff0090]/20 rounded-xl p-3 text-xs text-zinc-800 transition outline-none resize-y leading-relaxed shadow-2xs"
            />
          </div>

          {/* ES Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5" htmlFor="cat-adulta-desc-es">
                <span className="w-2 h-2 rounded-full bg-sky-500 inline-block" />
                <span>{language === 'ca' ? "Descripció en Castellà (ES)" : "Descripción en Español (ES)"}</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {catDesc.categoria_adulta_desc_es.length} {language === 'ca' ? "caràcters" : "caracteres"}
              </span>
            </div>
            <textarea
              id="cat-adulta-desc-es"
              rows={3}
              value={catDesc.categoria_adulta_desc_es}
              onChange={(e) => setCatDesc(prev => ({ ...prev, categoria_adulta_desc_es: e.target.value }))}
              placeholder={DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_adulta_desc_es}
              className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] focus:ring-2 focus:ring-[#ff0090]/20 rounded-xl p-3 text-xs text-zinc-800 transition outline-none resize-y leading-relaxed shadow-2xs"
            />
          </div>

          {/* Live card preview snippet */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-left">
            <div className="flex justify-between items-center text-[10px] font-mono text-zinc-500 pb-1 mb-1 border-b border-zinc-800">
              <span>{language === 'ca' ? "PREVISUALITZACIÓ TARGETA (PÚBLICA)" : "PREVISUALIZACIÓN TARJETA (PÚBLICA)"}</span>
              <span className="text-[#ff0090] font-bold">{language === 'ca' ? "VISTA CA" : "VISTA ES"}</span>
            </div>
            <p className="text-zinc-300 text-xs leading-relaxed italic">
              "{language === 'ca' ? (catDesc.categoria_adulta_desc_ca || '...') : (catDesc.categoria_adulta_desc_es || '...')}"
            </p>
          </div>
        </div>

        {/* Card 2: Parella Juvenil */}
        <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-5 space-y-4 hover:border-zinc-300 transition-colors shadow-2xs">
          <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-fuchsia-500" />
              <h4 className="font-sans font-bold text-sm text-zinc-900">
                {language === 'ca' ? "Parella Juvenil" : "Pareja Juvenil"}
              </h4>
            </div>
            <span className="text-[10px] font-mono bg-zinc-200/70 text-zinc-600 px-2 py-0.5 rounded-full font-bold">
              {language === 'ca' ? "Fins a 15 anys" : "Hasta 15 años"}
            </span>
          </div>

          {/* CA Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5" htmlFor="cat-juvenil-desc-ca">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                <span>{language === 'ca' ? "Descripció en Català (CA)" : "Descripción en Catalán (CA)"}</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {catDesc.categoria_juvenil_desc_ca.length} {language === 'ca' ? "caràcters" : "caracteres"}
              </span>
            </div>
            <textarea
              id="cat-juvenil-desc-ca"
              rows={3}
              value={catDesc.categoria_juvenil_desc_ca}
              onChange={(e) => setCatDesc(prev => ({ ...prev, categoria_juvenil_desc_ca: e.target.value }))}
              placeholder={DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_ca}
              className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] focus:ring-2 focus:ring-[#ff0090]/20 rounded-xl p-3 text-xs text-zinc-800 transition outline-none resize-y leading-relaxed shadow-2xs"
            />
          </div>

          {/* ES Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5" htmlFor="cat-juvenil-desc-es">
                <span className="w-2 h-2 rounded-full bg-sky-500 inline-block" />
                <span>{language === 'ca' ? "Descripció en Castellà (ES)" : "Descripción en Español (ES)"}</span>
              </label>
              <span className="text-[10px] text-zinc-400 font-mono">
                {catDesc.categoria_juvenil_desc_es.length} {language === 'ca' ? "caràcters" : "caracteres"}
              </span>
            </div>
            <textarea
              id="cat-juvenil-desc-es"
              rows={3}
              value={catDesc.categoria_juvenil_desc_es}
              onChange={(e) => setCatDesc(prev => ({ ...prev, categoria_juvenil_desc_es: e.target.value }))}
              placeholder={DEFAULT_CATEGORIA_DESCRIPTIONS.categoria_juvenil_desc_es}
              className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] focus:ring-2 focus:ring-[#ff0090]/20 rounded-xl p-3 text-xs text-zinc-800 transition outline-none resize-y leading-relaxed shadow-2xs"
            />
          </div>

          {/* Live card preview snippet */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-left">
            <div className="flex justify-between items-center text-[10px] font-mono text-zinc-500 pb-1 mb-1 border-b border-zinc-800">
              <span>{language === 'ca' ? "PREVISUALITZACIÓ TARGETA (PÚBLICA)" : "PREVISUALIZACIÓN TARJETA (PÚBLICA)"}</span>
              <span className="text-[#ff0090] font-bold">{language === 'ca' ? "VISTA CA" : "VISTA ES"}</span>
            </div>
            <p className="text-zinc-300 text-xs leading-relaxed italic">
              "{language === 'ca' ? (catDesc.categoria_juvenil_desc_ca || '...') : (catDesc.categoria_juvenil_desc_es || '...')}"
            </p>
          </div>
        </div>
      </div>

      {/* Bottom save bar */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-zinc-100">
        <span className="text-xs text-zinc-500">
          {language === 'ca' 
            ? "Els canvis es sincronitzen automàticament amb la taula 'settings' de Supabase i s'apliquen al formulari públic." 
            : "Los cambios se sincronizan automáticamente con la tabla 'settings' de Supabase y se aplican al formulario público."}
        </span>
        <button
          type="button"
          onClick={handleSaveCategoriaDescriptions}
          disabled={savingCatDesc}
          id="btn-bottom-guardar-categoria-desc"
          className="w-full sm:w-auto px-6 py-2.5 bg-[#ff0090] hover:bg-[#ff0090]/90 disabled:opacity-50 text-white font-bold rounded-xl transition text-xs flex items-center justify-center gap-2 shadow-md shadow-fuchsia-100 uppercase tracking-wider cursor-pointer"
        >
          {savingCatDesc ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>{language === 'ca' ? "Desant a Supabase..." : "Guardando en Supabase..."}</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={16} />
              <span>{language === 'ca' ? "Guardar Descripcions" : "Guardar Descripciones"}</span>
            </>
          )}
        </button>
      </div>
    </div>
  </div>
  );
}
