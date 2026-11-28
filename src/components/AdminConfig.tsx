/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../LanguageContext';
import { useActiveYear } from '../hooks/useActiveYear';
import { 
  ArrowLeft, 
  ArrowUp,
  ArrowDown,
  Save, 
  Coins, 
  Plus, 
  Trash2, 
  Eye, 
  EyeOff, 
  LayoutList, 
  RefreshCw, 
  Sparkles,
  Megaphone,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  Palette,
  Type,
  Shirt,
  ShieldCheck,
  Copy,
  AlertCircle,
  UtensilsCrossed
} from 'lucide-react';
import { SistemaConfig, PreguntaDinamica, NoticiaXarxes, TarifaConcept, LiniaUniforme } from '../types';
import { cargarPreguntes, cargarPreguntesDetallat, guardarPreguntes, eliminarPregunta } from '../api/questionnaireApi';
import { fetchSistemaConfig, saveSistemaConfigItem, supabase, isSupabaseConfigured, logSupabaseWriteDiagnostic } from '../supabaseClient';
import { AdminStaffManagement } from './AdminStaffManagement';
import { BlocPreguntaCard } from './admin/BlocPreguntaCard';
import { isOrphanCondition, hasConditionCycle, detectAnyConditionCycle } from '../utils/questionVisibility';
import { uploadImageToPortadaBucket } from '../utils/storageMedia';

interface AdminConfigProps {
  config: SistemaConfig;
  userRole?: 'admin' | 'staff' | null;
  onBack: () => void;
  onSave: (updatedConfig: SistemaConfig) => void;
  onResetConfig?: () => void;
  noticies?: NoticiaXarxes[];
  onSaveNoticies?: (updatedNoticies: NoticiaXarxes[]) => void;
}

export default function AdminConfig({ config, userRole, onBack, onSave, onResetConfig, noticies, onSaveNoticies }: AdminConfigProps) {
  const { language, t } = useLanguage();
  const activeYear = useActiveYear();

  useEffect(() => {
    if (userRole === 'staff') {
      onBack();
    }
  }, [userRole, onBack]);
  // Config parameters state
  const [showResetModal, setShowResetModal] = useState(false);
  const [preuAdult, setPreuAdult] = useState(config.preuAdult);
  const [preuJuvenil, setPreuJuvenil] = useState(config.preuJuvenil);
  const [preuDomasBalco, setPreuDomasBalco] = useState(config.preuDomasBalco);
  const [preuMocadorExtra, setPreuMocadorExtra] = useState(config.preuMocadorExtra);
  const [estatInscripcions, setEstatInscripcions] = useState<'obertes' | 'espera' | 'tancades'>(config.estatInscripcions || 'obertes');

  // Supabase dynamic setup states
  const [dbUrlSetup, setDbUrlSetup] = useState(() => localStorage.getItem('VITE_SUPABASE_URL') || '');
  const [dbAnonSetup, setDbAnonSetup] = useState(() => localStorage.getItem('VITE_SUPABASE_ANON_KEY') || '');
  const [dbConfigSaved, setDbConfigSaved] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);

  // Authenticated user diagnostic state
  const [adminAuthInfo, setAdminAuthInfo] = useState<{
    uid: string | null;
    email: string | null;
    sessionActive: boolean;
  }>({
    uid: null,
    email: null,
    sessionActive: false
  });

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data: { session }, error }) => {
        const info = {
          uid: session?.user?.id || null,
          email: session?.user?.email || null,
          sessionActive: !!session
        };
        setAdminAuthInfo(info);
        console.log('[AdminConfig Diagnostic Inicial] Usuari autenticat detectat a AdminConfig:', {
          ...info,
          sessionError: error?.message || null
        });
      }).catch(err => {
        console.warn('[AdminConfig Diagnostic Inicial] Error obtenint sessió:', err);
      });
    }
  }, []);

  const handleSaveLocalSupabase = () => {
    localStorage.setItem('VITE_SUPABASE_URL', dbUrlSetup.trim());
    localStorage.setItem('VITE_SUPABASE_ANON_KEY', dbAnonSetup.trim());
    setDbConfigSaved(true);
    setTimeout(() => {
      setDbConfigSaved(false);
      window.location.reload();
    }, 1500);
  };

  const handleClearLocalSupabase = () => {
    localStorage.removeItem('VITE_SUPABASE_URL');
    localStorage.removeItem('VITE_SUPABASE_ANON_KEY');
    setDbUrlSetup('');
    setDbAnonSetup('');
    window.location.reload();
  };

  // States for dynamic customizable tariffs/payment lines
  const [titolSeccioTarifes, setTitolSeccioTarifes] = useState(config.titolSeccioTarifes || `Tarifes i Cànons ${activeYear}`);
  const [tarifesDinamiques, setTarifesDinamiques] = useState<TarifaConcept[]>(() => {
    if (config.tarifesDinamiques && config.tarifesDinamiques.length > 0) {
      return config.tarifesDinamiques;
    }
    return [
      { id: 'adults', nom: 'Preu Parella Adulta (€)', nomES: 'Precio Pareja Adulta (€)', valor: config.preuAdult, actiu: true, tipus: 'categoria_adult' },
      { id: 'juvenils', nom: 'Preu Parella Juvenil (€)', nomES: 'Precio Pareja Juvenil (€)', valor: config.preuJuvenil, actiu: true, tipus: 'categoria_juvenil' },
      { id: 'domas', nom: 'Cànon Domàs de Balcó (€)', nomES: 'Canon Domás de Balcón (€)', valor: config.preuDomasBalco, actiu: true, tipus: 'extra_domas' },
      { id: 'mocador', nom: 'Cànon Mocador Extra (€)', nomES: 'Canon Pañuelo Extra (€)', valor: config.preuMocadorExtra, actiu: true, tipus: 'extra_mocador' },
      { id: 'clavells', nom: 'Clavells', nomES: 'Claveles', valor: 8.00, actiu: true, tipus: 'extra_generic' },
      { id: 'corbati', nom: 'Corbatí', nomES: 'Corbatín', valor: 10.00, actiu: true, tipus: 'extra_generic' }
    ];
  });

  useEffect(() => {
    if (config.tarifesDinamiques && config.tarifesDinamiques.length > 0) {
      setTarifesDinamiques(config.tarifesDinamiques);
    }
  }, [config.tarifesDinamiques]);

  // Generate Apps Script dynamically based on the active state of the dynamic rates
  const domasTarifaFromList = tarifesDinamiques.find(t => t.id === 'domas' || t.tipus === 'extra_domas');
  const isDomasActiveInConfig = domasTarifaFromList ? domasTarifaFromList.actiu : false;
  const domasNameInConfig = domasTarifaFromList?.nom 
    ? domasTarifaFromList.nom.replace(/\s*\(€\)\s*/g, '').replace('Cànon ', '') 
    : "Domàs de Balcó";

  const mocadorTarifaFromList = tarifesDinamiques.find(t => t.id === 'mocador' || t.tipus === 'extra_mocador');
  const isMocadorActiveInConfig = mocadorTarifaFromList ? mocadorTarifaFromList.actiu : false;
  const mocadorNameInConfig = mocadorTarifaFromList?.nom 
    ? mocadorTarifaFromList.nom.replace(/\s*\(€\)\s*/g, '').replace('Cànon ', '') 
    : "Mocadors Extra";

  const appsScriptCode = `function doPost(e) {
  try {
    var jsonString = e.postData.contents;
    var payload = JSON.parse(jsonString);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. RAW INSCRIPICTIONS TAB
    var sheetInsc = ss.getSheetByName("Inscripcions") || ss.insertSheet("Inscripcions");
    sheetInsc.clear();
    
    var headers = [
      "Codis Seguiment", "Categoria", "C1 Nom", "C1 Cognoms", "C1 Email", "C1 Telèfon", "C1 Talla", "C1 Tipus Uniforme", "C1 Menor", "C1 Nom Tutor", "C1 Cognoms Tutor", "C1 DNI Tutor", "C1 Telèfon Tutor",
      "C2 Nom", "C2 Cognoms", "C2 Email", "C2 Telèfon", "C2 Talla", "C2 Tipus Uniforme", "C2 Menor", "C2 Nom Tutor", "C2 Cognoms Tutor", "C2 DNI Tutor", "C2 Telèfon Tutor",
      "Preu Total (€)"
    ];
    ${isDomasActiveInConfig ? `headers.push(${JSON.stringify(domasNameInConfig)});` : ''}
    ${isMocadorActiveInConfig ? `headers.push(${JSON.stringify(mocadorNameInConfig)});` : ''}
    headers.push("Import Pagat (€)", "Pendent (€)", "Estat Pagament", "Mètode Pagament", "Validació DNI", "Entrega Material", "Llista Espera", "Data Creació");

    sheetInsc.appendRow(headers);
    sheetInsc.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#f4f4f5");

    if (payload.data && payload.data.length > 0) {
      var rowsToWrite = [];
      for (var i = 0; i < payload.data.length; i++) {
        var r = payload.data[i];
        var row = [
          r.codiSeguiment, r.categoria, r.c1Nom, r.c1Cognoms, r.c1Email, r.c1Telefon, r.c1Talla, r.c1UniformeTipus, r.c1EsMenor, r.c1TutorNom, r.c1TutorCognoms, r.c1TutorDni, r.c1TutorTelefon,
          r.c2Nom, r.c2Cognoms, r.c2Email, r.c2Telefon, r.c2Talla, r.c2UniformeTipus, r.c2EsMenor, r.c2TutorNom, r.c2TutorCognoms, r.c2TutorDni, r.c2TutorTelefon,
          r.preuTotal
        ];
        ${isDomasActiveInConfig ? `row.push(r.domasBalco);` : ''}
        ${isMocadorActiveInConfig ? `row.push(r.mocadorsExtra);` : ''}
        row.push(r.importPagat, r.pendent, r.estatPagament, r.metodePagament, r.validacioDni, r.entregaMaterial, r.llistaEspera, r.dataCreacio);
        rowsToWrite.push(row);
      }
      sheetInsc.getRange(2, 1, rowsToWrite.length, headers.length).setValues(rowsToWrite);
    }
    for (var col = 1; col <= headers.length; col++) {
      sheetInsc.autoResizeColumn(col);
    }

    // 2. DAILY CLOSURE TAB ("Cierre del Dia")
    var sheetSumm = ss.getSheetByName("Cierre del Dia") || ss.insertSheet("Cierre del Dia");
    sheetSumm.clear();
    
    var sumHeaders = [
      "Data Inscripció", "Parelles Registrades", "A la Llista d'Espera", "Recaudació Total (€)", "Efectiu (€)", "Bizum (€)", "Inscripcions Adults", "Inscripcions Juvenils", "Total Menors d'Edat"
    ];
    ${isDomasActiveInConfig ? `sumHeaders.push(${JSON.stringify(domasNameInConfig + 's')});` : ''}
    ${isMocadorActiveInConfig ? `sumHeaders.push(${JSON.stringify(mocadorNameInConfig + 's')});` : ''}

    sheetSumm.appendRow(sumHeaders);
    sheetSumm.getRange(1, 1, 1, sumHeaders.length).setFontWeight("bold").setBackground("#dcfce7");

    if (payload.summaries && payload.summaries.length > 0) {
      var sumRows = [];
      for (var j = 0; j < payload.summaries.length; j++) {
        var s = payload.summaries[j];
        var sRow = [
          s.dateStr,
          s.totalRegistrations,
          s.waitingListCount,
          s.totalRevenue,
          s.cashRevenue,
          s.bizumRevenue,
          s.adultsCount,
          s.juvenilsCount,
          s.minorsCount
        ];
        ${isDomasActiveInConfig ? `sRow.push(s.domasCount);` : ''}
        ${isMocadorActiveInConfig ? `sRow.push(s.extraMocadorsCount);` : ''}
        sumRows.push(sRow);
      }
      sheetSumm.getRange(2, 1, sumRows.length, sumHeaders.length).setValues(sumRows);
    }
    for (var colS = 1; colS <= sumHeaders.length; colS++) {
      sheetSumm.autoResizeColumn(colS);
    }

    return ContentService.createTextOutput(JSON.stringify({ success: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

  const appsScriptDesayunosCode = `// ===== EL TAST · Pestanya DESAYUNOS (enganxa-ho al final del teu Apps Script, sense esborrar res) =====
// Crida'l des del teu doPost, un cop tinguis "ss" i "payload":   var avisEsm = syncEsmorzars_(ss, payload);
//
// ABREVIATURES: si un any canvies els ingredients, afegeix o edita una línia aquí.
// "re" s'aplica sobre el text sense accents ni majúscules (p. ex. "Pernil dolç" -> "pernil dolc").
var ABREVIATURES_ = [
  { abr: 'P.DOLÇ',  re: /dolc|dulce|york/ },
  { abr: 'P.SALAT', re: /salat|salado|serrano/ },
  { abr: 'LLONG',   re: /llong|salchich|salsich|fuet/ },
  { abr: 'XORIÇO',  re: /xori|chori/ },
  { abr: 'FORM.',   re: /form|queso|queixo/ },
  { abr: 'ATUN',    re: /ton[yi]|atun|tun/ }
];

function esmNorm_(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function esmAbr_(text) {
  var n = esmNorm_(text);
  for (var i = 0; i < ABREVIATURES_.length; i++) {
    if (ABREVIATURES_[i].re.test(n)) return ABREVIATURES_[i].abr;
  }
  return String(text || '').toUpperCase().trim();
}
// Text que es guarda a "Bocadillo 1/2". Ex.: "P.DOLÇ AMB TOMAQUET", "LLONG SENSE TOMAQUET S/GLUTEN"
function esmTextBocata_(b) {
  if (!b || !b.tipus) return '';
  var t = esmAbr_(b.tipus);
  if (b.tomaquet === 'amb') t += ' AMB TOMAQUET';
  else if (b.tomaquet === 'sense') t += ' SENSE TOMAQUET';
  if (b.gluten === 'sense') t += ' S/GLUTEN';
  return t;
}
function esmColLletra_(n) { // 1 -> A
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function syncEsmorzars_(ss, payload) {
  var e = payload && payload.esmorzars;
  if (!e) return '';
  var avisos = [];

  // 1) Troba la pestanya (NO la crea)
  var sh = null, sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (/desayun|esmorz|almuerz/.test(esmNorm_(sheets[i].getName()))) { sh = sheets[i]; break; }
  }
  if (!sh) return 'No trobo la pestanya DESAYUNOS';

  // 2) Columnes per capçalera (fila 2). La capçalera NO es toca.
  var HDR = 2, FIRST = 3;
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var hdr = sh.getRange(HDR, 1, 1, lastCol).getValues()[0].map(function (x) { return esmNorm_(x).replace(/[^a-z0-9]/g, ''); });
  function col(re) { for (var k = 0; k < hdr.length; k++) if (re.test(hdr[k])) return k + 1; return 0; }
  var cC1 = col(/^comparsero$/), cC2 = col(/^comparsera$/), cDes = col(/^desayunos$/),
      cB1 = col(/^bocadillo1$/), cB2 = col(/^bocadillo2$/);
  if (!cC1 || !cC2 || !cDes || !cB1 || !cB2) return 'Falten capçaleres a la fila 2 (Comparsero, Comparsera, Desayunos, Bocadillo 1, Bocadillo 2)';
  var cCodi = cC1 - 1;
  if (cCodi < 1) return 'No trobo la columna Nº';
  var cFirst = cCodi, cLast = Math.max(cB1, cB2);

  // 3) Llegeix el bloc A..Bocadillo 2
  var N = Math.min(Math.max(sh.getMaxRows() - HDR, 1), 2000);
  var width = cLast - cFirst + 1;
  var rng = sh.getRange(FIRST, cFirst, N, width);
  var vals = rng.getValues();
  var idx = function (c) { return c - cFirst; };
  var rowOfCodi = {};
  for (var r = 0; r < N; r++) {
    var cd = String(vals[r][0]).trim();
    if (cd) rowOfCodi[cd] = r;
  }

  var parelles = e.parelles || [];
  var codisConeguts = {};
  (e.codisConeguts || []).forEach(function (c) { codisConeguts[String(c).trim()] = true; });
  var escrits = {};
  var lastRowUsed = -1;
  for (var q = 0; q < N; q++) { if (String(vals[q][0]).trim() || String(vals[q][idx(cB1)]).trim()) lastRowUsed = q; }
  var nextFree = function () {
    for (var z = 0; z < N; z++) {
      var empty = true;
      for (var c = 0; c < width; c++) if (String(vals[z][c]).trim() !== '') { empty = false; break; }
      if (empty && !escrits[z]) return z;
    }
    return -1;
  };

  // 4) Escriu / actualitza (la clau és el Nº = codi d'inscripció; el Comentari no es toca)
  parelles.forEach(function (p) {
    var codi = String(p.codi || '').trim();
    if (!codi) return;
    var r = rowOfCodi.hasOwnProperty(codi) ? rowOfCodi[codi] : nextFree();
    if (r < 0) { avisos.push('Sense files lliures a la taula per al Nº ' + codi + ' (amplia la taula)'); return; }
    vals[r][0] = codi;
    vals[r][idx(cC1)] = p.c1NomCognoms || '';
    vals[r][idx(cC2)] = p.c2NomCognoms || '';
    vals[r][idx(cDes)] = p.desayunos || '';
    vals[r][idx(cB1)] = esmTextBocata_(p.bocata1);
    vals[r][idx(cB2)] = esmTextBocata_(p.bocata2);
    escrits[r] = true; rowOfCodi[codi] = r;
  });

  // 5) Parelles que ja no tenen esmorzar (o han passat a llista d'espera): buida la fila (menys el Comentari)
  for (var r2 = 0; r2 < N; r2++) {
    var cd2 = String(vals[r2][0]).trim();
    if (cd2 && !escrits[r2] && codisConeguts[cd2]) {
      for (var c2 = 0; c2 < width; c2++) vals[r2][c2] = '';
    }
  }
  rng.setValues(vals);

  // 6) Desplegables de Bocadillo 1 i 2 amb les combinacions actuals (permet escriure a mà igualment)
  var combos = [];
  (e.tipusOpcions || []).forEach(function (t) {
    var tomOpts = e.teTomaquet ? ['amb', 'sense'] : [''];
    tomOpts.forEach(function (tm) {
      combos.push(esmTextBocata_({ tipus: t, tomaquet: tm }));
      if (e.teGluten) combos.push(esmTextBocata_({ tipus: t, tomaquet: tm, gluten: 'sense' }));
    });
  });
  if (combos.length > 0) {
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(combos, true).setAllowInvalid(true).build();
    [cB1, cB2].forEach(function (c) { sh.getRange(FIRST, c, N, 1).setDataValidation(rule); });
  }

  // 7) Taula de recompte de la dreta (llegeix les capçaleres de les files 1 i 2)
  var gridStart = cLast + 1; // la columna Comentario i les buides s'ignoren: només compten les capçaleres reconegudes
  var gridCols = Math.max(sh.getLastColumn() - gridStart + 1, 0);
  if (gridCols > 0) {
    var h1 = sh.getRange(1, gridStart, 1, gridCols).getValues()[0];
    var h2 = sh.getRange(HDR, gridStart, 1, gridCols).getValues()[0];
    var rngBoc = '$' + esmColLletra_(cB1) + '$' + FIRST + ':$' + esmColLletra_(cB2) + '$' + (FIRST + N - 1);
    var grup = '';
    var lastGridCol = 0, firstGridCol = 0;
    for (var g = 0; g < gridCols; g++) {
      if (String(h1[g]).trim() !== '') grup = esmNorm_(h1[g]);
      var t2 = esmNorm_(h2[g]);
      if (!t2.trim()) continue;
      var abr = null;
      for (var a = 0; a < ABREVIATURES_.length; a++) if (ABREVIATURES_[a].re.test(t2)) { abr = ABREVIATURES_[a].abr; break; }
      if (!abr) continue; // p. ex. BANDERA
      var crit;
      if (/gluten/.test(t2)) crit = abr + '*S/GLUTEN';
      else if (/sense|sin/.test(grup)) crit = abr + ' SENSE TOMAQUET';
      else if (/amb|con/.test(grup)) crit = abr + ' AMB TOMAQUET';
      else continue;
      var f = '=LET(n,COUNTIF(' + rngBoc + ',"' + crit + '"),IF(n=0,"-",n))';
      sh.getRange(FIRST, gridStart + g).setFormula(f);
      lastGridCol = gridStart + g;
      if (!firstGridCol) firstGridCol = gridStart + g;
    }
    // Control: bocates que no s'han pogut classificar a cap columna (hauria de ser 0)
    if (lastGridCol > 0) {
      var cc = lastGridCol + 1;
      if (String(sh.getRange(FIRST, cc).getValue()).trim() === '' || String(sh.getRange(HDR, cc).getValue()) === 'CONTROL') {
        sh.getRange(HDR, cc).setValue('CONTROL');
        sh.getRange(FIRST, cc).setFormula('=COUNTA(' + rngBoc + ')-SUM(' + esmColLletra_(firstGridCol) + FIRST + ':' + esmColLletra_(lastGridCol) + FIRST + ')');
      }
    }
  }
  return avisos.join(' | ');
}`;
  const [newTarifaNom, setNewTarifaNom] = useState('');
  const [newTarifaValor, setNewTarifaValor] = useState<number>(0);

  const handleAddTarifa = () => {
    if (!newTarifaNom.trim()) return;
    const nova: TarifaConcept = {
      id: 'tf-' + Math.random().toString(36).substr(2, 9),
      nom: newTarifaNom.trim(),
      valor: Number(newTarifaValor) || 0,
      actiu: true,
      tipus: 'extra_generic'
    };
    setTarifesDinamiques([...tarifesDinamiques, nova]);
    setNewTarifaNom('');
    setNewTarifaValor(0);
  };

  const handleRemoveTarifa = (id: string) => {
    setTarifesDinamiques(tarifesDinamiques.filter(t => t.id !== id));
  };

  const moveTarifa = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= tarifesDinamiques.length) return;
    const copy = [...tarifesDinamiques];
    const temp = copy[index];
    copy[index] = copy[newIndex];
    copy[newIndex] = temp;
    setTarifesDinamiques(copy);
  };

  const updateTarifaConcept = (id: string, updates: Partial<TarifaConcept>) => {
    setTarifesDinamiques(prev => prev.map(t => {
      if (t.id === id) {
        const updatedItem = { ...t, ...updates };
        if (updatedItem.tipus === 'categoria_adult' && updates.valor !== undefined) setPreuAdult(updatedItem.valor);
        if (updatedItem.tipus === 'categoria_juvenil' && updates.valor !== undefined) setPreuJuvenil(updatedItem.valor);
        if (updatedItem.tipus === 'extra_domas' && updates.valor !== undefined) setPreuDomasBalco(updatedItem.valor);
        if (updatedItem.tipus === 'extra_mocador' && updates.valor !== undefined) setPreuMocadorExtra(updatedItem.valor);
        return updatedItem;
      }
      return t;
    }));
  };

  // Customization state
  const [logoText, setLogoText] = useState(config.logoText || 'T');
  const [titolPrincipal, setTitolPrincipal] = useState(config.titolPrincipal || 'EL TAST');
  const [titolSecundari, setTitolSecundari] = useState(config.titolSecundari || 'VILANOVA');
  const [subtitol, setSubtitol] = useState(config.subtitol || `Vilanova i la Geltrú ${activeYear}`);
  const [logoColor, setLogoColor] = useState(config.logoColor || '#ff0090');
  const [titolFormulariDinamic, setTitolFormulariDinamic] = useState(config.titolFormulariDinamic || "Preguntes del Qüestionari d'El Tast");
  const [logoImgUrl, setLogoImgUrl] = useState(config.logoImgUrl || '');
  const [logoUseImage, setLogoUseImage] = useState(!!config.logoUseImage);

  // Clothing lines & custom equipment options states
  const [nomUniforme, setNomUniforme] = useState(config.nomUniforme || 'Talla de Samarreta');
  const [nomUniformeES, setNomUniformeES] = useState(config.nomUniformeES || 'Talla de Camiseta');
  const [opcionsUniformeCsv, setOpcionsUniformeCsv] = useState(
    (config.opcionsUniforme || ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']).join(', ')
  );

  const [liniisUniforme, setLiniisUniforme] = useState<LiniaUniforme[]>(
    config.liniisUniforme || [
      {
        id: 'lin-1',
        nom: config.nomUniforme || 'Talla de Samarreta',
        nomES: config.nomUniformeES || 'Talla de Camiseta',
        opcions: config.opcionsUniforme || ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'],
        requeixQuantitat: false,
        opcional: config.armilla_opcional !== undefined ? config.armilla_opcional : true,
        armilla_opcional: config.armilla_opcional !== undefined ? config.armilla_opcional : true
      }
    ]
  );

  // Parella descriptions (JSONB in sistema_config)
  const [descripcioAdultaCA, setDescripcioAdultaCA] = useState(
    () => {
      const v = localStorage.getItem('descripcio_parella_adulta_ca');
      if (v && !/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(v)) return v;
      return "Especial per a majors de 18 anys (o 16-17 amb autorització).";
    }
  );
  const [descripcioAdultaES, setDescripcioAdultaES] = useState(
    () => {
      const v = localStorage.getItem('descripcio_parella_adulta_es');
      if (v && !/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(v)) return v;
      return "Especial para mayores de 18 años (o 16-17 con autorización).";
    }
  );
  const [descripcioJuvenilCA, setDescripcioJuvenilCA] = useState(
    () => {
      const v = localStorage.getItem('descripcio_parella_juvenil_ca');
      if (v && !/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(v)) return v;
      return "Especial per a parelles de 14 a 17 anys amb autorització de pares/tutors.";
    }
  );
  const [descripcioJuvenilES, setDescripcioJuvenilES] = useState(
    () => {
      const v = localStorage.getItem('descripcio_parella_juvenil_es');
      if (v && !/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(v)) return v;
      return "Especial para parejas de 14 a 17 años con autorización de padres/tutores.";
    }
  );
  const [armillaOpcional, setArmillaOpcional] = useState(
    () => config.armilla_opcional !== undefined ? config.armilla_opcional : (localStorage.getItem('armilla_opcional') !== 'false')
  );

  useEffect(() => {
    let active = true;
    const loadConfigDesc = async () => {
      try {
        const items = await fetchSistemaConfig();
        if (!active) return;
        const dAdultCA = items.find(i => i.clau === 'descripcio_parella_adulta_ca')?.valor?.text;
        const dAdultES = items.find(i => i.clau === 'descripcio_parella_adulta_es')?.valor?.text;
        const dJuvCA = items.find(i => i.clau === 'descripcio_parella_juvenil_ca')?.valor?.text;
        const dJuvES = items.find(i => i.clau === 'descripcio_parella_juvenil_es')?.valor?.text;
        const armOpc = items.find(i => i.clau === 'armilla_opcional')?.valor?.opcional;

        const cleanT = (v?: string) => {
          if (!v) return undefined;
          if (/samarretr|samarreta|camiseta|purs dol|puro.*dulce|fulard|pañuelo|domas|mocador/i.test(v)) return undefined;
          return v;
        };
        if (cleanT(dAdultCA)) setDescripcioAdultaCA(dAdultCA!);
        if (cleanT(dAdultES)) setDescripcioAdultaES(dAdultES!);
        if (cleanT(dJuvCA)) setDescripcioJuvenilCA(dJuvCA!);
        if (cleanT(dJuvES)) setDescripcioJuvenilES(dJuvES!);
        if (armOpc !== undefined) setArmillaOpcional(armOpc);
      } catch (err) {
        console.warn("Could not load sistema_config in AdminConfig:", err);
      }
    };
    loadConfigDesc();
    return () => { active = false; };
  }, []);

  // Questionnaire questions state
  const [preguntes, setPreguntes] = useState<PreguntaDinamica[]>(config.preguntesFormulari);
  const [cuestionariActiu, setCuestionariActiu] = useState<boolean>(config.cuestionariActiu !== false);

  // Announcements / News Feed State
  const [newsList, setNewsList] = useState<NoticiaXarxes[]>(noticies || []);
  const [newPostXarxa, setNewPostXarxa] = useState<'instagram' | 'facebook' | 'entitat'>('entitat');
  const [newPostUsuari, setNewPostUsuari] = useState('Associació Cultural El Tast');
  const [newPostText, setNewPostText] = useState('');
  const [newPostImatge, setNewPostImatge] = useState('');
  const [newPostLikes, setNewPostLikes] = useState(0);
  
  // Custom enhanced fields for multi-media entity notices
  const [newPostTipus, setNewPostTipus] = useState<'normal' | 'video' | 'nota' | 'alerta'>('normal');
  const [newPostTitol, setNewPostTitol] = useState('');
  const [newPostVideoUrl, setNewPostVideoUrl] = useState('');
  const [newPostRessaltat, setNewPostRessaltat] = useState(false);
  const [newPostEnllacUrl, setNewPostEnllacUrl] = useState('');
  
  // Create novel question states
  const [newTitol, setNewTitol] = useState('');
  const [newDescripcio, setNewDescripcio] = useState('');
  const [newTipus, setNewTipus] = useState<'text' | 'select' | 'boolean'>('text');
  const [newOpcionsCsv, setNewOpcionsCsv] = useState('');
  const [newAmbit, setNewAmbit] = useState<'parella' | 'comparser'>('parella');
  const [newPresentacio, setNewPresentacio] = useState<'desplegable' | 'botons'>('desplegable');
  const [newCondicioPreguntaId, setNewCondicioPreguntaId] = useState('');
  const [newCondicioValor, setNewCondicioValor] = useState('');
  const [newConcepte, setNewConcepte] = useState('');
  const [newConcepteES, setNewConcepteES] = useState('');
  const [newPreus, setNewPreus] = useState<Record<string, number>>({});
  const [avisPlantillaEsmorzar, setAvisPlantillaEsmorzar] = useState(false);

  const [textLegalAutoritzacioMenors, setTextLegalAutoritzacioMenors] = useState(config.textLegalAutoritzacioMenors || `AUTORITZACIÓ DE PARTICIPACIÓ DE MENORS D'EDAT\n\nCom a pare/mare o tutor/a legal del menor d'edat inscrit, autoritzo expressament la seva participació a l'activitat de les Comparses ${activeYear} organitzada per l'Associació Cultural El Tast.\n\nDeclaro haver estat informat/da de les condicions i normativa de participació, que les dades de contacte facilitades són veraces per a qualsevol comunicació organitzativa o d'urgència durant l'activitat, i que aportaré la documentació identificativa acreditativa requerida per l'organització.`);
  const [textLegalAutoritzacioMenorsES, setTextLegalAutoritzacioMenorsES] = useState(config.textLegalAutoritzacioMenorsES || `AUTORIZACIÓN DE PARTICIPACIÓN DE MENORES DE EDAD\n\nComo padre/madre o tutor/a legal del menor de edad inscrito, autorizo expresamente su participación en la actividad de las Comparsas ${activeYear} organizada por la Associació Cultural El Tast.\n\nDeclaro haber sido informado/a de las condiciones y normativa de participación, que los datos de contacto facilitados son veraces para cualquier comunicación organizativa o de urgencia durante la actividad, y que aportaré la documentación identificativa acreditativa requerida por la organización.`);

  // DNI & Documentation state
  const [requerirDni, setRequerirDni] = useState<boolean>(config.requerirDni !== false);
  const [instruccionsDniCA, setInstruccionsDniCA] = useState<string>(config.instruccionsDniCA || '');
  const [instruccionsDniES, setInstruccionsDniES] = useState<string>(config.instruccionsDniES || '');

  // Dynamic Categories names & activations
  const [categoriaAdultaNom, setCategoriaAdultaNom] = useState(config.categoriaAdultaNom || 'Parella Adulta');
  const [categoriaAdultaNomES, setCategoriaAdultaNomES] = useState(config.categoriaAdultaNomES || 'Pareja Adulta');
  const [categoriaJuvenilNom, setCategoriaJuvenilNom] = useState(config.categoriaJuvenilNom || 'Parella Juvenil');
  const [categoriaJuvenilNomES, setCategoriaJuvenilNomES] = useState(config.categoriaJuvenilNomES || 'Pareja Juvenil');
  const [categoriaAdultaActiva, setCategoriaAdultaActiva] = useState(config.categoriaAdultaActiva !== false);
  const [categoriaJuvenilActiva, setCategoriaJuvenilActiva] = useState(config.categoriaJuvenilActiva !== false);

  // Legal RGPD state
  const [textLegalRgpd, setTextLegalRgpd] = useState(config.textLegalRgpd || "En compliment del RGPD i la LOPDGDD, les dades recollides s'utilitzaran exclusivament per a l'organització de l'acte per l'Associació Cultural El Tast.");
  const [textLegalRgpdES, setTextLegalRgpdES] = useState(config.textLegalRgpdES || "En cumplimiento del RGPD y la LOPDGDD, los datos recogidos se utilizarán exclusivamente para la organización del acto por la Associació Cultural El Tast.");

  // Confirmation messages state
  const [titolConfirmacioCA, setTitolConfirmacioCA] = useState(config.titolConfirmacioCA || '');
  const [titolConfirmacioES, setTitolConfirmacioES] = useState(config.titolConfirmacioES || '');
  const [missatgeConfirmacioCA, setMissatgeConfirmacioCA] = useState(config.missatgeConfirmacioCA || '');
  const [missatgeConfirmacioES, setMissatgeConfirmacioES] = useState(config.missatgeConfirmacioES || '');

  const [notifSuccess, setNotifSuccess] = useState(false);

  // Google Sheets Real-time sync states
  const [googleSheetSyncUrl, setGoogleSheetSyncUrl] = useState(config.googleSheetSyncUrl || '');
  const [googleSheetSyncActive, setGoogleSheetSyncActive] = useState(!!config.googleSheetSyncActive);
  const [showSyncInstructions, setShowSyncInstructions] = useState(false);
  const [isTestingSync, setIsTestingSync] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showSyncTestModal, setShowSyncTestModal] = useState(false);
  const [syncTestModalMessage, setSyncTestModalMessage] = useState('');
  const [syncTestModalSuccess, setSyncTestModalSuccess] = useState(true);

  const testSyncConnection = async () => {
    if (!googleSheetSyncUrl) {
      alert(language === 'ca' ? "Introduïu primer l'URL d'Apps Script." : "Introduzca primero la URL de Apps Script.");
      return;
    }
    setIsTestingSync(true);
    setTestResult(null);
    try {
      const testInscripcio = [{
        id: 'test-conn-id',
        codiSeguiment: "TEST-CONN",
        categoria: "adults",
        c1Nom: "Parella Prova",
        c1Cognoms: "Sincro 1",
        c1Email: "secretaria@eltast.cat",
        c1Telefon: "600000000",
        c1Talla: "M",
        c1UniformeTipus: "compra",
        c1EsMenor: false,
        c2Nom: "Parella Prova",
        c2Cognoms: "Sincro 2",
        c2Email: "secretaria@eltast.cat",
        c2Telefon: "600000000",
        c2Talla: "L",
        c2UniformeTipus: "compra",
        c2EsMenor: false,
        preuCalculat: 0,
        teDomasBalco: false,
        teMocadorsExtra: 0,
        estatPagament: "pendent",
        creadoEn: new Date().toISOString()
      }] as any[];

      const { syncToGoogleSheet } = await import('../googleSync');
      const ok = await syncToGoogleSheet(testInscripcio, googleSheetSyncUrl, true, { ...config, tarifesDinamiques });
      if (ok) {
        const warningMessage = language === 'ca'
          ? "Petició enviada a Google Sheets. Si us plau, comproveu el vostre full de càlcul per confirmar que la fila de prova ha arribat correctament, ja que per les restriccions de seguretat del navegador no podem confirmar automàticament si Google l'ha acceptat o rebutjat."
          : "Petición enviada a Google Sheets. Por favor, comprueba tu hoja de cálculo para confirmar que la fila de prueba ha llegado correctamente, ya que por las restricciones de seguridad del navegador no podemos confirmar automáticamente si Google la ha aceptado o rechazado.";

        setTestResult({
          success: true,
          message: warningMessage
        });
        setSyncTestModalSuccess(true);
        setSyncTestModalMessage(warningMessage);
        setShowSyncTestModal(true);
      } else {
        const failureMessage = language === 'ca'
          ? "No s'ha pogut completar. Reviseu que la deployed Apps Script URL tingui permisos totals per a tothom ('Anyone')."
          : "No se pudo completar. Revisa que la URL de Apps Script desplegada tenga permisos de acceso para todos ('Anyone').";

        setTestResult({
          success: false,
          message: failureMessage
        });
        setSyncTestModalSuccess(false);
        setSyncTestModalMessage(failureMessage);
        setShowSyncTestModal(true);
      }
    } catch(e: any) {
      const errMsg = e.message || "Error";
      setTestResult({
        success: false,
        message: errMsg
      });
      setSyncTestModalSuccess(false);
      setSyncTestModalMessage(errMsg);
      setShowSyncTestModal(true);
    } finally {
      setIsTestingSync(false);
    }
  };

  const [autoTranslate, setAutoTranslate] = useState(true);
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

  useEffect(() => {
    async function loadQuestionsFromSupabase() {
      try {
        const result = await cargarPreguntesDetallat(false);
        if (result.data !== null) {
          console.log(`[AdminConfig Cüestionari] Font usada: ${result.source}. Preguntes carregades: ${result.data.length}.`);
          setPreguntes(result.data);
        }
      } catch (err) {
        console.warn("Could not fetch questions from Supabase in AdminConfig:", err);
      }
    }
    loadQuestionsFromSupabase().catch(err => console.error("Unhandled error in loadQuestionsFromSupabase:", err));
  }, []);

  const handleBlurTranslate = async (
    textToTranslate: string,
    setTargetValue: (val: string) => void,
    targetKey: string,
    sourceLang: 'ca' | 'es',
    targetLang: 'ca' | 'es'
  ) => {
    if (!autoTranslate || !textToTranslate || !textToTranslate.trim()) return;

    setTranslatingFields(prev => ({ ...prev, [targetKey]: true }));
    try {
      const { translateText } = await import('../translateService');
      const translated = await translateText(textToTranslate, sourceLang, targetLang);
      if (translated && translated.trim()) {
        setTargetValue(translated.trim());
      }
    } catch (e) {
      console.error("Auto translation error in AdminConfig:", e);
    } finally {
      setTranslatingFields(prev => ({ ...prev, [targetKey]: false }));
    }
  };

  // States and Handlers for Logo Drag & Drop / Upload
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert(language === 'ca' ? "El fitxer ha de ser una imatge." : "El archivo debe ser una imagen.");
      return;
    }
    try {
      const { publicUrl } = await uploadImageToPortadaBucket(file, {
        folder: 'logos',
        maxWidth: 400,
        quality: 0.8
      });
      setLogoImgUrl(publicUrl);
    } catch (err: any) {
      console.error("Error pujant logo a Storage:", err);
      alert(language === 'ca'
        ? `Error pujant el logo a Storage: ${err?.message || 'Error desconegut'}`
        : `Error subiendo el logo a Storage: ${err?.message || 'Error desconocido'}`
      );
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const updatePreguntaTitol = (id: string, value: string) => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, titol: value } : p));
  };

  const updatePreguntaDescripcio = (id: string, value: string) => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, descripcio: value } : p));
  };

  const updatePreguntaAmbit = (id: string, value: 'parella' | 'comparser') => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, ambit: value } : p));
  };

  const updatePreguntaPresentacio = (id: string, value: 'desplegable' | 'botons') => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, presentacio: value } : p));
  };

  const updatePreguntaCondicio = (id: string, condicio: { preguntaId: string; valor: string } | null) => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, condicio } : p));
  };

  const updatePreguntaPreu = (id: string, opcio: string, valStr: string) => {
    setPreguntes(prev => prev.map(p => {
      if (p.id !== id) return p;
      const current = { ...(p.preus || {}) };
      if (valStr === '' || valStr === undefined) {
        delete current[opcio];
      } else {
        const num = parseFloat(valStr);
        if (!isNaN(num)) {
          current[opcio] = num;
        }
      }
      return { ...p, preus: Object.keys(current).length > 0 ? current : undefined };
    }));
  };

  const updatePreguntaConcepte = (id: string, concepte: string) => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, concepte } : p));
  };

  const updatePreguntaConcepteES = (id: string, concepteES: string) => {
    setPreguntes(prev => prev.map(p => p.id === id ? { ...p, concepteES } : p));
  };

  const updatePreguntaOpcions = (id: string, value: string) => {
    const newArr = value.split(',').map(s => s.trim()).filter(Boolean);
    setPreguntes(prev => {
      const target = prev.find(p => p.id === id);
      if (!target) return prev;
      const oldArr = target.opcions || [];

      // Check if exactly one option was renamed
      let renamedOld: string | null = null;
      let renamedNew: string | null = null;
      if (oldArr.length === newArr.length && oldArr.length > 0) {
        let diffCount = 0;
        for (let i = 0; i < oldArr.length; i++) {
          if (oldArr[i] !== newArr[i]) {
            diffCount++;
            renamedOld = oldArr[i];
            renamedNew = newArr[i];
          }
        }
        if (diffCount !== 1) {
          renamedOld = null;
          renamedNew = null;
        }
      }

      return prev.map(p => {
        if (p.id === id) {
          let newPreus = p.preus ? { ...p.preus } : undefined;
          if (renamedOld && renamedNew && newPreus && renamedOld in newPreus) {
            const price = newPreus[renamedOld];
            delete newPreus[renamedOld];
            newPreus[renamedNew] = price;
          }
          return { ...p, opcions: newArr, preus: newPreus };
        } else if (renamedOld && renamedNew && p.condicio?.preguntaId === id && p.condicio.valor === renamedOld) {
          // Automatically update dependent condition to avoid losing it
          return { ...p, condicio: { ...p.condicio, valor: renamedNew } };
        }
        return p;
      });
    });
  };

  const handleDuplicatePregunta = (id: string) => {
    const orig = preguntes.find(p => p.id === id);
    if (!orig) return;

    const copia: PreguntaDinamica = {
      ...orig,
      id: 'preg-' + Math.random().toString(36).substr(2, 9),
      titol: `${orig.titol} (${language === 'ca' ? 'Còpia' : 'Copia'})`,
      activa: false,
      ordre: preguntes.length
    };

    setPreguntes([...preguntes, copia]);
  };

  const handleAfegirPlantillaEsmorzar = () => {
    const tEsmorzar = "Voleu esmorzar?";
    const tTomaquet = "Amb tomàquet o sense?";
    const tGluten = "Amb gluten o sense gluten?";
    const tEntrepa = "Quin tipus d'entrepà voleu?";

    const existingTitles = preguntes.map(p => p.titol.trim().toLowerCase());
    const alreadyExists = [tEsmorzar, tTomaquet, tGluten, tEntrepa].some(t => 
      existingTitles.includes(t.toLowerCase())
    ) || preguntes.some(p => /esmorz|almuerz/i.test(p.titol) || p.concepte === 'Esmorzar');

    if (alreadyExists) {
      const msg = language === 'ca'
        ? "Ja existeix un bloc o preguntes d'esmorzar a la configuració. Voleu afegir-les igualment?"
        : "Ya existe un bloque o preguntas de almuerzo en la configuración. ¿Desea añadirlas igualmente?";
      if (!window.confirm(msg)) return;
    }

    const idEsmorzar = 'preg-esmorzar-' + Math.random().toString(36).substr(2, 7);
    const idTomaquet = 'preg-tomaquet-' + Math.random().toString(36).substr(2, 7);
    const idGluten = 'preg-gluten-' + Math.random().toString(36).substr(2, 7);
    const idEntrepa = 'preg-entrepa-' + Math.random().toString(36).substr(2, 7);
    const baseOrdre = preguntes.length;

    const q1: PreguntaDinamica = {
      id: idEsmorzar,
      titol: tEsmorzar,
      tipus: 'select',
      opcions: ['Sí', 'No'],
      requerit: true,
      activa: true,
      ordre: baseOrdre,
      ambit: 'comparser',
      presentacio: 'botons',
      concepte: 'Esmorzar',
      concepteES: 'Almuerzo',
      preus: undefined
    };

    const q2: PreguntaDinamica = {
      id: idTomaquet,
      titol: tTomaquet,
      tipus: 'select',
      opcions: ['Amb tomàquet', 'Sense tomàquet'],
      requerit: true,
      activa: true,
      ordre: baseOrdre + 1,
      ambit: 'comparser',
      presentacio: 'botons',
      condicio: { preguntaId: idEsmorzar, valor: 'Sí' }
    };

    const q3: PreguntaDinamica = {
      id: idGluten,
      titol: tGluten,
      tipus: 'select',
      opcions: ['Amb gluten', 'Sense gluten'],
      requerit: true,
      activa: true,
      ordre: baseOrdre + 2,
      ambit: 'comparser',
      presentacio: 'botons',
      condicio: { preguntaId: idEsmorzar, valor: 'Sí' }
    };

    const q4: PreguntaDinamica = {
      id: idEntrepa,
      titol: tEntrepa,
      tipus: 'select',
      opcions: ['Pernil dolç', 'Pernil salat', 'Xoriço', 'Salsitxó', 'Formatge', 'Tonyina'],
      requerit: true,
      activa: true,
      ordre: baseOrdre + 3,
      ambit: 'comparser',
      presentacio: 'botons',
      condicio: { preguntaId: idEsmorzar, valor: 'Sí' }
    };

    setPreguntes([...preguntes, q1, q2, q3, q4]);
    setAvisPlantillaEsmorzar(true);
  };

  const handleAddPregunta = () => {
    if (!newTitol.trim()) return;

    const opcionsArray = newTipus === 'select' 
      ? newOpcionsCsv.split(',').map(s => s.trim()).filter(Boolean) 
      : undefined;

    let condicioObj: { preguntaId: string; valor: string } | null = null;
    if (newCondicioPreguntaId && newCondicioValor) {
      condicioObj = { preguntaId: newCondicioPreguntaId, valor: newCondicioValor };
    }

    const nova: PreguntaDinamica = {
      id: 'preg-' + Math.random().toString(36).substr(2, 9),
      titol: newTitol.trim(),
      descripcio: newDescripcio.trim() || undefined,
      tipus: newTipus,
      opcions: opcionsArray,
      requerit: false,
      activa: true,
      ordre: preguntes.length,
      ambit: newAmbit,
      presentacio: newTipus === 'select' ? newPresentacio : undefined,
      condicio: condicioObj,
      concepte: newConcepte.trim() || undefined,
      concepteES: newConcepteES.trim() || undefined,
      preus: newTipus === 'select' && Object.keys(newPreus).length > 0 ? newPreus : undefined
    };

    setPreguntes([...preguntes, nova]);
    setNewTitol('');
    setNewDescripcio('');
    setNewOpcionsCsv('');
    setNewAmbit('parella');
    setNewPresentacio('desplegable');
    setNewCondicioPreguntaId('');
    setNewCondicioValor('');
    setNewConcepte('');
    setNewConcepteES('');
    setNewPreus({});
  };

  const handleRemovePregunta = async (id: string) => {
    const confirmMessage = language === 'ca'
      ? 'Esteu segurs que voleu eliminar aquesta pregunta?'
      : '¿Está seguro de que desea eliminar esta pregunta?';

    if (!window.confirm(confirmMessage)) return;

    // Guardar el estado original para posible rollback
    const originalPreguntes = [...preguntes];
    // Actualización optimista de la interfaz
    setPreguntes(preguntes.filter(p => p.id !== id));

    try {
      const res = await eliminarPregunta(id);
      if (!res.success) {
        throw new Error(res.error || 'Database deletion failed or returned false');
      }
      console.log(`[AdminConfig] Resultat real d'eliminar de Supabase: Pregunta ${id} eliminada amb èxit.`);
    } catch (err) {
      console.error("Failed to delete question from Supabase, performing rollback:", err);
      setPreguntes(originalPreguntes);

      const errorMessage = language === 'ca'
        ? `No s'ha pogut esborrar la pregunta de la base de dades: ${err instanceof Error ? err.message : String(err)}`
        : `No se pudo borrar la pregunta de la base de datos: ${err instanceof Error ? err.message : String(err)}`;
      alert(errorMessage);
    }
  };

  const togglePreguntaActiva = (id: string) => {
    setPreguntes(preguntes.map(p => p.id === id ? { ...p, activa: !p.activa } : p));
  };

  const togglePreguntaRequerida = (id: string) => {
    setPreguntes(preguntes.map(p => p.id === id ? { ...p, requerit: !p.requerit } : p));
  };

  const handleMovePregunta = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= preguntes.length) return;
    const newArr = [...preguntes];
    const [moved] = newArr.splice(index, 1);
    newArr.splice(targetIndex, 0, moved);
    setPreguntes(newArr);
  };

  // Memoized block and orphan detection
  const { displayItems, orphanQuestions } = useMemo(() => {
    const existingIds = new Set(preguntes.map(p => p.id));

    // Map of parentId -> children[]
    const blockChildrenMap = new Map<string, PreguntaDinamica[]>();
    const childIdsInBlock = new Set<string>();

    preguntes.forEach(p => {
      if (p.condicio?.preguntaId && existingIds.has(p.condicio.preguntaId)) {
        const parentId = p.condicio.preguntaId;
        const list = blockChildrenMap.get(parentId) || [];
        list.push(p);
        blockChildrenMap.set(parentId, list);
        childIdsInBlock.add(p.id);
      }
    });

    // Root questions of a block: select, no condition, and has at least one child in blockChildrenMap
    const blockRootIds = new Set<string>();
    preguntes.forEach(p => {
      const hasChildren = (blockChildrenMap.get(p.id)?.length || 0) > 0;
      const isRoot = !p.condicio || !p.condicio.preguntaId;
      if (isRoot && hasChildren && p.tipus === 'select') {
        blockRootIds.add(p.id);
      }
    });

    // Orphans: condicio?.preguntaId set, but parent doesn't exist
    const orphans: PreguntaDinamica[] = preguntes.filter(p => 
      Boolean(p.condicio?.preguntaId) && !existingIds.has(p.condicio!.preguntaId)
    );

    type DisplayItem = 
      | { type: 'block'; root: PreguntaDinamica; children: PreguntaDinamica[] }
      | { type: 'single'; pregunta: PreguntaDinamica };

    const items: DisplayItem[] = [];

    preguntes.forEach(p => {
      // If it's an orphan, handled separately in orphan card
      if (p.condicio?.preguntaId && !existingIds.has(p.condicio.preguntaId)) {
        return;
      }
      // If it's a child inside a block, rendered inside BlocPreguntaCard
      if (childIdsInBlock.has(p.id)) {
        return;
      }
      // If it's a block root:
      if (blockRootIds.has(p.id)) {
        const children = blockChildrenMap.get(p.id) || [];
        items.push({ type: 'block', root: p, children });
      } else {
        items.push({ type: 'single', pregunta: p });
      }
    });

    return { displayItems: items, orphanQuestions: orphans };
  }, [preguntes]);

  const handleMoveDisplayItem = (itemIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? itemIndex - 1 : itemIndex + 1;
    if (targetIndex < 0 || targetIndex >= displayItems.length) return;

    const newItems = [...displayItems];
    const [moved] = newItems.splice(itemIndex, 1);
    newItems.splice(targetIndex, 0, moved);

    const flattened: PreguntaDinamica[] = [];
    newItems.forEach(item => {
      if (item.type === 'block') {
        flattened.push(item.root);
        flattened.push(...item.children);
      } else {
        flattened.push(item.pregunta);
      }
    });

    if (orphanQuestions.length > 0) {
      flattened.push(...orphanQuestions);
    }

    setPreguntes(flattened.map((p, idx) => ({ ...p, ordre: idx })));
  };

  const handleToggleActiveBlock = (rootId: string) => {
    const root = preguntes.find(p => p.id === rootId);
    if (!root) return;
    const nextActive = !root.activa;
    setPreguntes(preguntes.map(p => 
      (p.id === rootId || p.condicio?.preguntaId === rootId) 
        ? { ...p, activa: nextActive } 
        : p
    ));
  };

  const handleToggleRequeritRoot = (rootId: string) => {
    setPreguntes(preguntes.map(p => p.id === rootId ? { ...p, requerit: !p.requerit } : p));
  };

  const handleDuplicateBlock = (rootId: string) => {
    const root = preguntes.find(p => p.id === rootId);
    if (!root) return;
    const children = preguntes.filter(p => p.condicio?.preguntaId === rootId);

    const newRootId = 'preg-' + Math.random().toString(36).substr(2, 9);
    const rootCopy: PreguntaDinamica = {
      ...root,
      id: newRootId,
      titol: `${root.titol} (${language === 'ca' ? 'Còpia' : 'Copia'})`,
      activa: false,
      condicio: undefined
    };

    const childrenCopies: PreguntaDinamica[] = children.map(child => ({
      ...child,
      id: 'preg-' + Math.random().toString(36).substr(2, 9),
      activa: false,
      condicio: {
        preguntaId: newRootId,
        valor: child.condicio?.valor || rootCopy.opcions?.[0] || 'Sí'
      }
    }));

    const lastChildIdx = preguntes.reduce((acc, curr, idx) => curr.condicio?.preguntaId === rootId ? idx : acc, -1);
    const insertIdx = lastChildIdx !== -1 ? lastChildIdx + 1 : preguntes.findIndex(p => p.id === rootId) + 1;

    const newArr = [...preguntes];
    newArr.splice(insertIdx, 0, rootCopy, ...childrenCopies);
    setPreguntes(newArr.map((p, idx) => ({ ...p, ordre: idx })));
  };

  const handleDeleteBlock = async (rootId: string) => {
    const root = preguntes.find(p => p.id === rootId);
    if (!root) return;
    const children = preguntes.filter(p => p.condicio?.preguntaId === rootId);
    const totalSub = children.length;

    const confirmMsg = language === 'ca'
      ? `S'eliminaran la pregunta i les ${totalSub} subpreguntes. Continuar?`
      : `Se eliminarán la pregunta y las ${totalSub} subpreguntas. ¿Continuar?`;
    if (!window.confirm(confirmMsg)) return;

    const idsToDelete = [rootId, ...children.map(c => c.id)];
    const originalPreguntes = [...preguntes];
    setPreguntes(preguntes.filter(p => !idsToDelete.includes(p.id)));

    try {
      for (const id of idsToDelete) {
        const res = await eliminarPregunta(id);
        if (!res.success) {
          throw new Error(res.error || `Error deleting question ${id}`);
        }
      }
    } catch (err) {
      setPreguntes(originalPreguntes);
      alert(language === 'ca' ? `Error esborrant el bloc: ${err instanceof Error ? err.message : String(err)}` : `Error al borrar el bloque: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleUpdateBlockAmbit = (rootId: string, val: 'parella' | 'comparser') => {
    setPreguntes(preguntes.map(p => 
      (p.id === rootId || p.condicio?.preguntaId === rootId) 
        ? { ...p, ambit: val } 
        : p
    ));
  };

  const handleUpdateBlockPresentacio = (rootId: string, val: 'desplegable' | 'botons') => {
    setPreguntes(preguntes.map(p => 
      (p.id === rootId || p.condicio?.preguntaId === rootId) 
        ? { ...p, presentacio: val } 
        : p
    ));
  };

  const handleUpdateRootTriggerOption = (rootId: string, newOption: string) => {
    setPreguntes(preguntes.map(p => {
      if (p.condicio?.preguntaId === rootId) {
        return {
          ...p,
          condicio: { preguntaId: rootId, valor: newOption }
        };
      }
      return p;
    }));
  };

  const handleMoveChildInBlock = (rootId: string, childIndex: number, direction: 'up' | 'down') => {
    const children = preguntes.filter(p => p.condicio?.preguntaId === rootId);
    const targetIndex = direction === 'up' ? childIndex - 1 : childIndex + 1;
    if (targetIndex < 0 || targetIndex >= children.length) return;

    const newChildren = [...children];
    const [moved] = newChildren.splice(childIndex, 1);
    newChildren.splice(targetIndex, 0, moved);

    const childIds = new Set(newChildren.map(c => c.id));
    let ptr = 0;
    const newArr = preguntes.map(p => {
      if (childIds.has(p.id)) {
        const repl = newChildren[ptr];
        ptr++;
        return repl;
      }
      return p;
    });
    setPreguntes(newArr.map((p, idx) => ({ ...p, ordre: idx })));
  };

  const handleAddChildToBlock = (rootId: string, titol: string, opcions: string[]) => {
    const root = preguntes.find(p => p.id === rootId);
    if (!root) return;
    const children = preguntes.filter(p => p.condicio?.preguntaId === rootId);
    const currentTriggerOption = children[0]?.condicio?.valor || root.opcions?.[0] || 'Sí';

    const newChild: PreguntaDinamica = {
      id: 'preg-' + Math.random().toString(36).substr(2, 9),
      titol,
      tipus: 'select',
      opcions,
      requerit: true,
      activa: true,
      ordre: preguntes.length,
      ambit: root.ambit || 'comparser',
      presentacio: root.presentacio || 'botons',
      condicio: { preguntaId: root.id, valor: currentTriggerOption }
    };

    const lastChildIdx = preguntes.reduce((acc, curr, idx) => curr.condicio?.preguntaId === rootId ? idx : acc, -1);
    const insertIdx = lastChildIdx !== -1 ? lastChildIdx + 1 : preguntes.findIndex(p => p.id === rootId) + 1;

    const newArr = [...preguntes];
    newArr.splice(insertIdx, 0, newChild);
    setPreguntes(newArr.map((p, idx) => ({ ...p, ordre: idx })));
  };

  const handleRepararOrfenes = () => {
    const newRootId = 'preg-esmorzar-' + Math.random().toString(36).substr(2, 7);
    const newRoot: PreguntaDinamica = {
      id: newRootId,
      titol: 'Voleu esmorzar?',
      tipus: 'select',
      opcions: ['Sí', 'No'],
      requerit: true,
      activa: true,
      ambit: 'comparser',
      presentacio: 'botons',
      concepte: 'Esmorzar',
      concepteES: 'Almuerzo',
      preus: undefined,
      ordre: 0
    };

    const orphanIds = new Set(orphanQuestions.map(o => o.id));
    const updated = preguntes.map(p => {
      if (orphanIds.has(p.id)) {
        return {
          ...p,
          condicio: { preguntaId: newRootId, valor: 'Sí' },
          ambit: 'comparser' as const,
          presentacio: 'botons' as const
        };
      }
      return p;
    });

    const firstOrphanIdx = updated.findIndex(p => orphanIds.has(p.id));
    if (firstOrphanIdx >= 0) {
      updated.splice(firstOrphanIdx, 0, newRoot);
    } else {
      updated.unshift(newRoot);
    }

    setPreguntes(updated.map((p, idx) => ({ ...p, ordre: idx })));
  };

  const handleEliminarOrfenes = async () => {
    const confirmMsg = language === 'ca'
      ? `S'eliminaran les ${orphanQuestions.length} preguntes òrfenes. Voleu continuar?`
      : `Se eliminarán las ${orphanQuestions.length} preguntas huérfanas. ¿Desea continuar?`;
    if (!window.confirm(confirmMsg)) return;

    const orphanIds = orphanQuestions.map(o => o.id);
    const originalPreguntes = [...preguntes];
    setPreguntes(preguntes.filter(p => !orphanIds.includes(p.id)));

    try {
      for (const id of orphanIds) {
        const res = await eliminarPregunta(id);
        if (!res.success) throw new Error(res.error || `Error deleting ${id}`);
      }
    } catch (err) {
      setPreguntes(originalPreguntes);
      alert(language === 'ca' ? `Error esborrant les òrfenes: ${err}` : `Error al borrar las huérfanas: ${err}`);
    }
  };

  const handleAddNewsPost = () => {
    if (!newPostText.trim()) return;
    const nova: NoticiaXarxes = {
      id: 'not-' + Math.random().toString(36).substr(2, 9),
      xarxa: newPostXarxa,
      usuari: newPostUsuari.trim() || (newPostXarxa === 'instagram' ? '@eltastvng' : newPostXarxa === 'facebook' ? 'Associació Cultural El Tast' : 'Secretaria El Tast'),
      text: newPostText.trim(),
      imatgeUrl: newPostImatge.trim() || undefined,
      dataPublicacio: 'Just ara',
      enllacUrl: newPostEnllacUrl.trim() || undefined,
      likes: Number(newPostLikes) || 0,
      tipus: newPostTipus,
      titol: newPostTitol.trim() || undefined,
      videoUrl: newPostTipus === 'video' ? newPostVideoUrl.trim() : undefined,
      ressaltat: newPostRessaltat
    };
    const updatedNews = [nova, ...newsList];
    setNewsList(updatedNews);
    if (onSaveNoticies) {
      onSaveNoticies(updatedNews);
    }
    setNewPostText('');
    setNewPostImatge('');
    setNewPostLikes(0);
    setNewPostTitol('');
    setNewPostVideoUrl('');
    setNewPostEnllacUrl('');
    setNewPostRessaltat(false);
  };

  const handleRemoveNewsPost = (id: string) => {
    const updatedNews = newsList.filter(p => p.id !== id);
    setNewsList(updatedNews);
    if (onSaveNoticies) {
      onSaveNoticies(updatedNews);
    }
  };

  const handleAddLiniaUniforme = () => {
    const nova: LiniaUniforme = {
      id: 'lin-' + Math.random().toString(36).substr(2, 9),
      nom: 'Nova línia d\'equipament',
      nomES: 'Nueva línea de equipamiento',
      opcions: ['S', 'M', 'L', 'XL'],
      requeixQuantitat: false,
      preu: 0,
      preuLloguer: 0,
      fianca: 0
    };
    setLiniisUniforme([...liniisUniforme, nova]);
  };

  const handleRemoveLiniaUniforme = (id: string) => {
    setLiniisUniforme(liniisUniforme.filter(l => l.id !== id));
  };

  const handleUpdateLiniaUniforme = (id: string, updates: Partial<LiniaUniforme>) => {
    setLiniisUniforme(liniisUniforme.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const handleGuardarConfig = async () => {
    // Diagnòstic temporal obligatori abans de cada escriptura:
    if (isSupabaseConfigured && supabase) {
      const { data: { session }, error: sessionErr } = await supabase.auth.getSession();
      console.log('[AdminConfig Diagnostic Pre-Escriptura]:', {
        authUid: session?.user?.id || null,
        sessionExists: !!session,
        email: session?.user?.email || null,
        getSessionResult: session ? 'SUCCESS' : 'NO_SESSION',
        sessionError: sessionErr ? sessionErr.message : null,
        taula: 'preguntes, sistema_config, settings',
        operacio: 'Sincronització i guardat complet de configuració',
      });

      if (!session) {
        console.error('[AdminConfig Diagnostic] Intent de guardar sense sessió vàlida!');
        const errMsg = language === 'ca'
          ? "No s'ha trobat cap sessió d'administrador activa. Si us plau, inicieu sessió de nou abans de guardar."
          : "No se ha encontrado ninguna sesión de administrador activa. Por favor, inicie sesión de nuevo antes de guardar.";
        alert(errMsg);
        return;
      }
    }

    // Find rates in the array or fall back to single inputs
    const adultsVal = tarifesDinamiques.find(t => t.id === 'adults')?.valor ?? Number(preuAdult);
    const juvenilsVal = tarifesDinamiques.find(t => t.id === 'juvenils')?.valor ?? Number(preuJuvenil);
    const domasVal = tarifesDinamiques.find(t => t.id === 'domas')?.valor ?? Number(preuDomasBalco);
    const mocadorVal = tarifesDinamiques.find(t => t.id === 'mocador')?.valor ?? Number(preuMocadorExtra);

    const updated: SistemaConfig = {
      ...config,
      preuAdult: Number(adultsVal),
      preuJuvenil: Number(juvenilsVal),
      preuDomasBalco: Number(domasVal),
      preuMocadorExtra: Number(mocadorVal),
      titolSeccioTarifes: titolSeccioTarifes.trim(),
      tarifesDinamiques: tarifesDinamiques,
      titolFormulariDinamic: titolFormulariDinamic.trim(),
      preguntesFormulari: preguntes,
      logoText: logoText.trim(),
      titolPrincipal: titolPrincipal.trim(),
      titolSecundari: titolSecundari.trim(),
      subtitol: subtitol.trim(),
      logoColor: logoColor.trim(),
      logoImgUrl: logoImgUrl.trim(),
      logoUseImage: logoUseImage,
      nomUniforme: liniisUniforme[0]?.nom || nomUniforme,
      nomUniformeES: liniisUniforme[0]?.nomES || nomUniformeES,
      opcionsUniforme: liniisUniforme[0]?.opcions || (config.opcionsUniforme || ["XS", "S", "M", "L", "XL", "XXL", "3XL"]),
      liniisUniforme: liniisUniforme,
      textLegalAutoritzacioMenors: textLegalAutoritzacioMenors,
      textLegalAutoritzacioMenorsES: textLegalAutoritzacioMenorsES,
      estatInscripcions: estatInscripcions,
      estatInscripcionsAdult: config.estatInscripcionsAdult,
      estatInscripcionsJuvenil: config.estatInscripcionsJuvenil,
      googleSheetSyncUrl: googleSheetSyncUrl.trim(),
      googleSheetSyncActive: googleSheetSyncActive,
      cuestionariActiu: cuestionariActiu,
      armilla_opcional: armillaOpcional,
      categoriaAdultaNom: categoriaAdultaNom.trim(),
      categoriaAdultaNomES: categoriaAdultaNomES.trim(),
      categoriaJuvenilNom: categoriaJuvenilNom.trim(),
      categoriaJuvenilNomES: categoriaJuvenilNomES.trim(),
      categoriaAdultaDescCA: descripcioAdultaCA,
      categoriaAdultaDescES: descripcioAdultaES,
      categoriaJuvenilDescCA: descripcioJuvenilCA,
      categoriaJuvenilDescES: descripcioJuvenilES,
      categoriaAdultaActiva: categoriaAdultaActiva,
      categoriaJuvenilActiva: categoriaJuvenilActiva,
      requerirDni: requerirDni,
      instruccionsDniCA: instruccionsDniCA.trim(),
      instruccionsDniES: instruccionsDniES.trim(),
      textLegalRgpd: textLegalRgpd.trim(),
      textLegalRgpdES: textLegalRgpdES.trim(),
      titolConfirmacioCA: titolConfirmacioCA.trim(),
      titolConfirmacioES: titolConfirmacioES.trim(),
      missatgeConfirmacioCA: missatgeConfirmacioCA.trim(),
      missatgeConfirmacioES: missatgeConfirmacioES.trim(),
    };

    // Save parella descriptions and armilla_opcional to sistema_config
    try {
      await Promise.all([
        saveSistemaConfigItem('descripcio_parella_adulta_ca', { text: descripcioAdultaCA }),
        saveSistemaConfigItem('descripcio_parella_adulta_es', { text: descripcioAdultaES }),
        saveSistemaConfigItem('descripcio_parella_juvenil_ca', { text: descripcioJuvenilCA }),
        saveSistemaConfigItem('descripcio_parella_juvenil_es', { text: descripcioJuvenilES }),
        saveSistemaConfigItem('armilla_opcional', { opcional: armillaOpcional }),
      ]);
      localStorage.setItem('descripcio_parella_adulta_ca', descripcioAdultaCA);
      localStorage.setItem('descripcio_parella_adulta_es', descripcioAdultaES);
      localStorage.setItem('descripcio_parella_juvenil_ca', descripcioJuvenilCA);
      localStorage.setItem('descripcio_parella_juvenil_es', descripcioJuvenilES);
      localStorage.setItem('categoria_adulta_desc_ca', descripcioAdultaCA);
      localStorage.setItem('categoria_adulta_desc_es', descripcioAdultaES);
      localStorage.setItem('categoria_juvenil_desc_ca', descripcioJuvenilCA);
      localStorage.setItem('categoria_juvenil_desc_es', descripcioJuvenilES);
      localStorage.setItem('armilla_opcional', String(armillaOpcional));

      window.dispatchEvent(new Event('categoriaDescChanged'));
      window.dispatchEvent(new Event('sistemaConfigChanged'));
    } catch (err) {
      console.error("Error saving sistema_config descriptions:", err);
    }

    // Validation for dynamic questions
    if (detectAnyConditionCycle(preguntes)) {
      const msg = language === 'ca'
        ? "Error: S'ha detectat un cicle de dependències entre preguntes condicionals. Corregiu les condicions abans de desar."
        : "Error: Se ha detectado un ciclo de dependencias entre preguntas condicionales. Corrija las condiciones antes de guardar.";
      alert(msg);
      return;
    }

    for (const p of preguntes) {
      if (p.tipus === 'select') {
        const opts = (p.opcions || []).map(o => o.trim()).filter(Boolean);
        if (opts.length === 0) {
          const msg = language === 'ca'
            ? `Error a la pregunta «${p.titol}»: És de tipus desplegable però no té cap opció definida.`
            : `Error en la pregunta «${p.titol}»: Es de tipo desplegable pero no tiene ninguna opción definida.`;
          alert(msg);
          return;
        }
        if (new Set(opts).size !== opts.length) {
          const msg = language === 'ca'
            ? `Error a la pregunta «${p.titol}»: Té opcions duplicades o repetides.`
            : `Error en la pregunta «${p.titol}»: Tiene opciones duplicadas o repetidas.`;
          alert(msg);
          return;
        }
      }

      if (p.preus) {
        for (const [opt, pr] of Object.entries(p.preus)) {
          if (typeof pr !== 'number' || isNaN(pr) || pr < 0) {
            const msg = language === 'ca'
              ? `Error a la pregunta «${p.titol}»: El preu per a «${opt}» ha de ser un número vàlid i no pot ser negatiu.`
              : `Error en la pregunta «${p.titol}»: El precio para «${opt}» debe ser un número válido y no puede ser negativo.`;
            alert(msg);
            return;
          }
        }
      }

      if (p.condicio?.preguntaId) {
        const parent = preguntes.find(other => other.id === p.condicio!.preguntaId);
        if (parent && parent.tipus === 'select' && parent.opcions && !parent.opcions.includes(p.condicio.valor)) {
          const msg = language === 'ca'
            ? `Error a la pregunta «${p.titol}»: La condició depèn de l'opció «${p.condicio.valor}», que no existeix a la pregunta principal «${parent.titol}». Corregiu-la abans de desar.`
            : `Error en la pregunta «${p.titol}»: La condición depende de la opción «${p.condicio.valor}», que no existe en la pregunta principal «${parent.titol}». Corríjala antes de guardar.`;
          alert(msg);
          return;
        }
      }
    }

    // Persist questions inside the dedicated 'preguntes' table in Supabase
    try {
      const saveRes = await guardarPreguntes(preguntes);
      if (!saveRes.success) {
        console.error("[AdminConfig] Error desant preguntes a Supabase:", saveRes.error);
        const errMsg = language === 'ca'
          ? `Error desant el qüestionari a Supabase: ${saveRes.error || 'Error desconegut'}`
          : `Error guardando el cuestionario en Supabase: ${saveRes.error || 'Error desconocido'}`;
        alert(errMsg);
        return; // Do NOT show success or proceed!
      }
      console.log(`[AdminConfig] Resultat real de guardar a Supabase: Èxit (${preguntes.length} preguntes sincronitzades).`);
    } catch (err: any) {
      console.error("Error saving questions to Supabase table:", err);
      const errMsg = language === 'ca'
        ? `Error desant el qüestionari a Supabase: ${err?.message || String(err)}`
        : `Error guardando el cuestionario en Supabase: ${err?.message || String(err)}`;
      alert(errMsg);
      return;
    }

    // Dispatch events to update global state and PublicForm immediately
    window.dispatchEvent(new CustomEvent('preguntesConfigChanged', { detail: preguntes }));
    window.dispatchEvent(new CustomEvent('configUpdated', { detail: updated }));
    window.dispatchEvent(new CustomEvent('sistemaConfigChanged', { detail: updated }));

    onSave(updated);
    if (onSaveNoticies) {
      onSaveNoticies(newsList);
    }
    setNotifSuccess(true);
    setTimeout(() => {
      setNotifSuccess(false);
      onBack();
    }, 1500);
  };

  return (
    <div className="space-y-6" id="admin-config-container">
      {/* Configuration headers */}
      <div className="flex justify-between items-center bg-zinc-900 border border-zinc-800 rounded-3xl p-5 text-white shadow">
        <button 
          onClick={onBack}
          className="text-xs bg-zinc-800 hover:bg-zinc-700 font-bold px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          id="btn-nav-config-back"
        >
          <ArrowLeft size={14} /> {language === 'ca' ? "Tornar al taulell" : "Volver al panel"}
        </button>

        <h2 className="font-sans font-extrabold text-base tracking-tight text-white flex items-center gap-2">
          {language === 'ca' ? "Personalitza Canons i Cüestionaris" : "Personaliza Cánones y Cuestionarios"}
        </h2>

        {/* Authenticated Admin Diagnostic Badge */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-zinc-800/90 border border-zinc-700 rounded-xl text-xs font-mono text-zinc-300" id="admin-auth-diagnostic-badge">
          <span className={`w-2 h-2 rounded-full ${adminAuthInfo.sessionActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
          <span className="text-zinc-400">Admin:</span>
          <span className="text-white font-semibold">{adminAuthInfo.email || (adminAuthInfo.sessionActive ? 'Autenticat' : 'Verificant sessió...')}</span>
          {adminAuthInfo.uid && (
            <span className="text-[10px] text-zinc-500 font-mono hidden xl:inline" title={adminAuthInfo.uid}>
              ({adminAuthInfo.uid.substring(0, 8)}...)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button 
            type="button"
            onClick={() => setShowStaffModal(true)}
            className="text-xs bg-zinc-850 hover:bg-[#ff0090]/20 hover:text-white hover:border-[#ff0090] border border-zinc-750 font-bold px-3 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            id="btn-nav-config-staff"
            title={language === 'ca' ? "Gestió d'administradors i personal" : "Gestión de administradores y personal"}
          >
            <ShieldCheck size={14} className="text-[#ff0090]" /> 
            {language === 'ca' ? "Staff i Admins" : "Staff y Admins"}
          </button>

          {onResetConfig && (
            <button 
              type="button"
              onClick={() => setShowResetModal(true)}
              className="text-xs bg-zinc-850 hover:bg-zinc-800 border border-zinc-750 hover:text-red-400 hover:border-red-500/30 font-bold px-3 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              id="btn-nav-config-reset"
              title={language === 'ca' ? "Restablir configuració original de fàbrica" : "Restablecer configuración original de fábrica"}
            >
              <RefreshCw size={12} className="animate-spin-slow text-red-500" /> 
              {language === 'ca' ? "Restablir Fàbrica" : "Restablecer Fábrica"}
            </button>
          )}

          <button 
            onClick={handleGuardarConfig}
            className="text-xs bg-fuchsia-600 hover:bg-fuchsia-500 font-bold px-5 py-2.5 rounded-xl transition flex items-center gap-1.5 shadow animate-pulse cursor-pointer"
            id="btn-nav-config-save"
          >
            {notifSuccess 
              ? (language === 'ca' ? "S'ha guardat!" : "¡Guardado!") 
              : (language === 'ca' ? "Guardar Ajustos" : "Guardar Ajustes")} <Save size={14} />
          </button>
        </div>
      </div>

      {notifSuccess && (
        <div className="bg-green-150 border border-green-200 text-green-800 p-4 rounded-2xl font-bold flex items-center gap-2">
          <CheckCircle size={20} className="text-green-600 animate-bounce" />
          <span>
            {language === 'ca' 
              ? "Configuració del sistema i condicions del qüestionari actualitzades amb èxit!" 
              : "¡Configuración del sistema y condiciones del cuestionario guardadas con éxito!"}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column: Prices configurations */}
        <div className="lg:col-span-1 space-y-6 animate-fadeIn">

          {/* ESTAT DE LES INSCRIPCIONS */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-4 animate-fadeIn" id="config-estat-inscripcions-card">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                <span className="text-lg">🚦</span> {language === 'ca' ? "Estat de les Inscripcions" : "Estado de las Inscripciones"}
              </h3>
              <p className="text-[10px] text-zinc-400 mt-1">
                {language === 'ca' 
                  ? "Controla la disponibilitat pública del qüestionari i l'activació de llista d'espera." 
                  : "Controla la disponibilidad pública del cuestionario y la activación de lista de espera."}
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                { 
                  val: 'obertes' as const, 
                  icon: '🟢', 
                  titolCA: 'Inscripcions Obertes', 
                  titolES: 'Inscripciones Abiertas', 
                  descCA: 'El formulari està actiu i permet registrar noves parelles amb normalitat.',
                  descES: 'El formulario está activo y permite registrar nuevas parejas con normalidad.'
                },
                { 
                  val: 'espera' as const, 
                  icon: '🟡', 
                  titolCA: "Llista d'Espera Activa", 
                  titolES: 'Lista de Espera Activa', 
                  descCA: "Aforament complet. Les noves sol·licituds van directament a la llista d'espera oficial.",
                  descES: 'Aforo completo. Las nuevas solicitudes van directamente a la lista de espera oficial.'
                },
                { 
                  val: 'tancades' as const, 
                  icon: '🔴', 
                  titolCA: 'Inscripcions Tancades', 
                  titolES: 'Inscripciones Cerradas', 
                  descCA: "Formulari tancat. Es bloqueja l'enviament de qualsevol nova sol·licitud.",
                  descES: 'Formulario cerrado. Se bloquea el envío de cualquier nueva solicitud.'
                },
              ].map((opt) => (
                <div
                  key={opt.val}
                  onClick={() => setEstatInscripcions(opt.val)}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    estatInscripcions === opt.val
                      ? 'border-fuchsia-500 bg-fuchsia-50/50 shadow-sm'
                      : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span>{opt.icon}</span>
                      <span className="font-sans font-bold text-xs text-zinc-900">
                        {language === 'ca' ? opt.titolCA : opt.titolES}
                      </span>
                    </div>
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${estatInscripcions === opt.val ? 'border-fuchsia-500' : 'border-zinc-300'}`}>
                      {estatInscripcions === opt.val && <div className="w-2 h-2 rounded-full bg-fuchsia-500" />}
                    </div>
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-1 pl-6">
                    {language === 'ca' ? opt.descCA : opt.descES}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* CONFIGURACIÓ DE DNI I DOCUMENTACIÓ */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-4 animate-fadeIn" id="config-dni-card">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                <span className="text-lg">🪪</span> {language === 'ca' ? "Configuració de DNI" : "Configuración de DNI"}
              </h3>
              <p className="text-[10px] text-zinc-400 mt-1">
                {language === 'ca' 
                  ? "Defineix si la càrrega del DNI és obligatòria i les instruccions que veuran els usuaris." 
                  : "Define si la carga del DNI es obligatoria y las instrucciones que verán los usuarios."}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-zinc-50 border border-zinc-150 rounded-2xl">
                <div>
                  <span className="block font-sans font-bold text-xs text-zinc-800">
                    {language === 'ca' ? "DNI Obligatori per enviar" : "DNI Obligatorio para enviar"}
                  </span>
                  <span className="block text-[10px] text-zinc-400">
                    {requerirDni 
                      ? (language === 'ca' ? "Els usuaris no podran enviar sense pujar el DNI" : "Los usuarios no podrán enviar sin subir el DNI")
                      : (language === 'ca' ? "Pujar el DNI és opcional" : "Subir el DNI es opcional")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setRequerirDni(!requerirDni)}
                  className={`w-12 h-6 flex items-center rounded-full p-1 transition duration-300 cursor-pointer ${
                    requerirDni ? 'bg-fuchsia-600 justify-end' : 'bg-zinc-300 justify-start'
                  }`}
                >
                  <div className="bg-white w-4 h-4 rounded-full shadow-md transform transition" />
                </button>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase mb-1">
                    {language === 'ca' ? "Instruccions DNI (Català)" : "Instrucciones DNI (Castellán)"}
                  </label>
                  <textarea
                    rows={2}
                    value={instruccionsDniCA}
                    onChange={(e) => setInstruccionsDniCA(e.target.value)}
                    placeholder="Instruccions que es mostren sota la càrrega de DNI..."
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-fuchsia-500 focus:bg-white rounded-xl p-2 text-xs text-zinc-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase mb-1">
                    {language === 'ca' ? "Instruccions DNI (Castellà)" : "Instrucciones DNI (Castellano)"}
                  </label>
                  <textarea
                    rows={2}
                    value={instruccionsDniES}
                    onChange={(e) => setInstruccionsDniES(e.target.value)}
                    placeholder="Instrucciones que se muestran bajo la subida de DNI..."
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-fuchsia-500 focus:bg-white rounded-xl p-2 text-xs text-zinc-800 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* GOOGLE SHEETS REAL-TIME SYNC CONFIG */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-5 animate-fadeIn" id="config-googlesheets-card">
            <div className="border-b border-zinc-100 pb-3">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                <span className="text-xl">📊</span> {language === 'ca' ? "Sincronització Full de Google" : "Sincronización Hoja de Google"}
              </h3>
              <p className="text-[10px] text-zinc-400 mt-1">
                {language === 'ca' 
                  ? "Sincronitza i replica totes les dades en temps real en un full de Google Sheets de Google Drive de manera immediata." 
                  : "Sincroniza y replica todos los datos en tiempo real en una hoja de Google Sheets de Google Drive de manera inmediata."}
              </p>
            </div>

            <div className="space-y-4">
              {/* Toggle Switch */}
              <div className="flex items-center justify-between p-3.5 bg-zinc-50 border border-zinc-150 rounded-2xl">
                <div>
                  <span className="block font-sans font-bold text-xs text-zinc-800">
                    {language === 'ca' ? "Sincronització Activa" : "Sincronización Activa"}
                  </span>
                  <span className="block text-[10px] text-zinc-400 mt-0.5">
                    {language === 'ca' ? "Sincronitza cada canvi immediatament" : "Sincroniza cada cambio de inmediato"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGoogleSheetSyncActive(!googleSheetSyncActive)}
                  className={`w-11 h-6 flex items-center rounded-full p-0.5 transition-all duration-300 cursor-pointer ${
                    googleSheetSyncActive ? 'bg-emerald-500' : 'bg-zinc-300'
                  }`}
                >
                  <div className={`bg-white w-5 h-5 rounded-full shadow transition-all duration-300 transform ${
                    googleSheetSyncActive ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              {/* URL Input */}
              <div className="space-y-1">
                <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                  {language === 'ca' ? "URL d'Apps Script de Google" : "URL de Apps Script de Google"}
                </label>
                <input
                  type="url"
                  value={googleSheetSyncUrl}
                  onChange={(e) => setGoogleSheetSyncUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-900 focus:bg-white rounded-xl px-3 py-2.5 text-xs focus:outline-none font-mono"
                />
              </div>

              {/* Actions & Connection Test */}
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={testSyncConnection}
                  disabled={isTestingSync || !googleSheetSyncUrl}
                  className="flex-1 py-2 px-3 bg-zinc-900 hover:bg-zinc-800 text-white font-sans font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <RefreshCw size={12} className={isTestingSync ? 'animate-spin' : ''} />
                  {isTestingSync 
                    ? (language === 'ca' ? "Provant..." : "Probando...") 
                    : (language === 'ca' ? "Provar Connexió" : "Probar Conexión")}
                </button>
              </div>

              {/* Connection Test Response */}
              {testResult && (
                <div className={`p-3 rounded-2xl text-xs border ${
                  testResult.success 
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 shadow-sm animate-fadeIn' 
                    : 'bg-rose-50 text-rose-800 border-rose-200 animate-fadeIn'
                }`}>
                  <p className="font-bold mb-0.5">{testResult.success ? '✓ Sincronitzat' : '✗ El daltabaix'}</p>
                  <p className="text-[10px] leading-relaxed mb-0">{testResult.message}</p>
                </div>
              )}

              {/* Collapsed Instruction Drawer */}
              <div className="border border-zinc-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowSyncInstructions(!showSyncInstructions)}
                  className="w-full bg-zinc-50 hover:bg-zinc-100/80 px-4 py-3 text-left flex justify-between items-center transition cursor-pointer"
                >
                  <span className="font-sans font-bold text-xs text-zinc-700 flex items-center gap-1.5 mb-0">
                    <span>💡</span> {language === 'ca' ? "Com configurar-ho?" : "¿Cómo configurarlo?"}
                  </span>
                  <span className="text-[10px] text-zinc-400 uppercase font-mono tracking-widest font-bold">
                    {showSyncInstructions ? (language === 'ca' ? "Amagar" : "Ocultar") : (language === 'ca' ? "Veure" : "Ver")}
                  </span>
                </button>

                {showSyncInstructions && (
                  <div className="p-4 bg-white border-t border-zinc-100 text-[11px] text-zinc-650 leading-relaxed space-y-3.5 animate-fadeIn">
                    <p>
                      {language === 'ca' 
                        ? "Podeu sincronitzar totes les inscripcions en temps real en un full de Google Sheets de Google Drive de manera immediata seguint aquests passos ultra senzills:"
                        : "Puedes sincronizar todas las inscripciones en tiempo real en una hoja de Google Sheets de Google Drive de manera inmediata siguiendo estos pasos ultra sencillos:"}
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 pl-1">
                      <li>
                        {language === 'ca' 
                          ? "Creeu un full nou de Google Sheets al vostre Google Drive." 
                          : "Crea una hoja nueva de Google Sheets en tu Google Drive."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Aneu al menú superior i feu clic a Extensions > Apps Script." 
                          : "Ve al menú del superior y haz clic en Extensiones > Apps Script."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Esborreu el codi existent i pegueu-hi exactament el codi de sota:" 
                          : "Borra el código existente y pega exactamente el código de abajo:"}
                      </li>
                    </ol>

                    {/* Code copy block */}
                    <div className="relative">
                      <pre className="p-3 bg-zinc-950 text-emerald-400 rounded-xl overflow-x-auto text-[9px] font-mono leading-normal max-h-48 shadow-inner select-all">
{appsScriptCode}
                      </pre>
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(appsScriptCode).then(() => {
                              alert(language === 'ca' ? "Codi d'Apps Script copiat!" : "¡Código de Apps Script copiado!");
                            }).catch(() => {
                              alert(language === 'ca' ? "Seleccioneu i copieu el text manualment." : "Seleccione y copie el texto manualmente.");
                            });
                          } else {
                            alert(language === 'ca' ? "Seleccioneu i copieu el text manualment." : "Seleccione y copie el texto manualmente.");
                          }
                        }}
                        className="absolute right-2.5 top-2.5 bg-white/15 hover:bg-white/20 active:scale-95 text-white py-1 px-2 rounded-lg text-[9px] uppercase font-sans font-black transition cursor-pointer select-none"
                      >
                        {language === 'ca' ? "Copiar" : "Copiar"}
                      </button>
                    </div>

                    <ol className="list-decimal list-inside space-y-1.5 pl-1 font-sans" start={4}>
                      <li>
                        {language === 'ca' 
                          ? "Feu clic a 'Deploia' (a dalt a la dreta) i trieu 'Nova implementació' (New deployment)." 
                          : "Haz clic en 'Implementar' (arriba a la derecha) y elige 'Nueva implementación' (New deployment)."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Trieu el tipus canònic 'Aplicació web' (Web App)." 
                          : "Selecciona el tipo canónico 'Aplicación web' (Web App)."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Configura: Execute as: 'Me' (El vostre compte de Google) i Who has access: 'Anyone' (Tothom, per donar permisos de sincronia des de la web)." 
                          : "Configura: Execute as: 'Me' (Tu cuenta de Google) y Who has access: 'Anyone' (Cualquiera, para permitir sincronización desde la web)."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Autoritzeu l'accés si s'ho demana i copieu l'URL oficial resultant." 
                          : "Autoriza el acceso si lo solicita y copia la URL oficial resultante."}
                      </li>
                      <li>
                        {language === 'ca' 
                          ? "Pegueu l'URL copiat dalt i activeu la Sincronització." 
                          : "Pega la URL copiada arriba y activa la Sincronización."}
                      </li>
                    </ol>

                    {/* Bloc Script pestanya DESAYUNOS */}
                    <div className="pt-4 border-t border-zinc-200/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-sans font-bold text-xs text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                          <UtensilsCrossed size={14} className="text-amber-500" />
                          {language === 'ca' ? "Script de la pestanya DESAYUNOS" : "Script de la pestaña DESAYUNOS"}
                        </span>
                      </div>

                      <p className="text-[11px] text-zinc-600 leading-relaxed font-sans">
                        {language === 'ca'
                          ? "Perquè els esmorzars s'actualitzin automàticament a la pestanya DESAYUNOS de la mateixa fulla de càlcul:"
                          : "Para que los desayunos se actualicen automáticamente en la pestaña DESAYUNOS de la misma hoja de cálculo:"}
                      </p>

                      <ol className="list-decimal list-inside space-y-1.5 pl-1 text-[11px] text-zinc-700 font-sans">
                        <li>
                          {language === 'ca'
                            ? "Obre el teu Apps Script (Extensions → Apps Script)."
                            : "Abre tu Apps Script (Extensiones → Apps Script)."}
                        </li>
                        <li>
                          {language === 'ca'
                            ? "Enganxa aquest codi al final del fitxer, sense esborrar res."
                            : "Pega este código al final del archivo, sin borrar nada."}
                        </li>
                        <li>
                          {language === 'ca'
                            ? <>Dins del teu <code className="font-mono text-zinc-900 bg-zinc-100 px-1 py-0.5 rounded">doPost</code>, just després d'haver llegit payload i tenir ss, afegeix: <code className="font-mono text-fuchsia-600 bg-fuchsia-50 px-1 py-0.5 rounded">var avisEsm = syncEsmorzars_(ss, payload);</code></>
                            : <>Dentro de tu <code className="font-mono text-zinc-900 bg-zinc-100 px-1 py-0.5 rounded">doPost</code>, justo después de haber leído payload y tener ss, añade: <code className="font-mono text-fuchsia-600 bg-fuchsia-50 px-1 py-0.5 rounded">var avisEsm = syncEsmorzars_(ss, payload);</code></>}
                        </li>
                        <li>
                          {language === 'ca'
                            ? "Desplega una nova versió (Implementar → Gestionar desplegaments → Editar → Nova versió → Implementar). Sense això la fulla no rep res nou."
                            : "Despliega una nueva versión (Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar). Sin esto la hoja no recibe nada nuevo."}
                        </li>
                      </ol>

                      {/* Code copy block DESAYUNOS */}
                      <div className="relative">
                        <pre className="p-3 bg-zinc-950 text-amber-300 rounded-xl overflow-x-auto text-[9px] font-mono leading-normal max-h-56 shadow-inner select-all">
{appsScriptDesayunosCode}
                        </pre>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard && navigator.clipboard.writeText) {
                              navigator.clipboard.writeText(appsScriptDesayunosCode).then(() => {
                                alert(language === 'ca' ? "Codi d'Apps Script de DESAYUNOS copiat!" : "¡Código de Apps Script de DESAYUNOS copiado!");
                              }).catch(() => {
                                alert(language === 'ca' ? "Seleccioneu i copieu el text manualment." : "Seleccione y copie el texto manualmente.");
                              });
                            } else {
                              alert(language === 'ca' ? "Seleccioneu i copieu el text manualment." : "Seleccione y copie el texto manualmente.");
                            }
                          }}
                          className="absolute right-2.5 top-2.5 bg-white/15 hover:bg-white/20 active:scale-95 text-white py-1 px-2 rounded-lg text-[9px] uppercase font-sans font-black transition cursor-pointer select-none"
                          id="btn-copiar-apps-script-desayunos"
                        >
                          {language === 'ca' ? "Copiar" : "Copiar"}
                        </button>
                      </div>

                      {/* Nota d'ajuda */}
                      <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl text-[10px] text-zinc-600 leading-relaxed font-sans">
                        <strong className="font-bold text-zinc-800 block mb-1">
                          {language === 'ca' ? "Informació important:" : "Información importante:"}
                        </strong>
                        {language === 'ca'
                          ? "Només es toquen les columnes Nº, Comparsero, Comparsera, Desayunos, Bocadillo 1 i 2 i la taula de recompte de la dreta. El Comentari no es toca. Si un any canvies d'ingredients, edita la llista ABREVIATURES_ del principi del codi."
                          : "Solo se tocan las columnas Nº, Comparsero, Comparsera, Desayunos, Bocadillo 1 y 2 y la tabla de recuento de la derecha. El Comentario no se toca. Si un año cambias de ingredientes, edita la lista ABREVIATURES_ del principio del código."}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-6">
            <h3 className="font-sans font-black text-sm text-zinc-900 pb-3 border-b border-zinc-100 uppercase tracking-wider flex items-center gap-2">
              <Coins size={16} className="text-fuchsia-500" /> {titolSeccioTarifes}
            </h3>

            {/* Editable Card Title */}
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                {language === 'ca' ? "Títol de la Secció / Targeta" : "Título de la Sección / Tarjeta"}
              </label>
              <input 
                type="text" 
                value={titolSeccioTarifes} 
                onChange={(e) => setTitolSeccioTarifes(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 focus:border-fuchsia-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
                id="input-config-titol-tarifes"
                placeholder={language === 'ca' ? "Canvia el títol del canonical" : "Cambia el título del canónico"}
              />
            </div>

            {/* List of Dynamic Rate Lines */}
            <div className="space-y-4">
              <span className="block text-[10px] text-zinc-400 uppercase font-mono tracking-wider font-bold">
                {language === 'ca' ? "Línies de Tarifes i Preus" : "Líneas de Tarifas y Precios"}
              </span>
              {tarifesDinamiques.map((tf, idx) => (
                <div key={tf.id} className="p-3 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-2">
                  <div className="flex justify-between items-center gap-2">
                    {/* Rename name of the line */}
                    <input 
                      type="text" 
                      value={tf.nom} 
                      onChange={(e) => updateTarifaConcept(tf.id, { nom: e.target.value })}
                      className="bg-transparent border-0 hover:bg-zinc-100/50 focus:bg-white focus:border-fuchsia-400 rounded px-2 py-0.5 text-xs font-bold text-zinc-850 focus:outline-none flex-1 truncate"
                      placeholder={language === 'ca' ? "Nom de l'element" : "Nombre del elemento"}
                      title={language === 'ca' ? "Fes clic per canviar el nom de la línia" : "Haz clic para cambiar el nombre de la línea"}
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveTarifa(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-zinc-400 hover:text-zinc-700 disabled:opacity-20 transition cursor-pointer"
                        title={language === 'ca' ? "Pujar ordre" : "Subir orden"}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveTarifa(idx, 'down')}
                        disabled={idx === tarifesDinamiques.length - 1}
                        className="p-1 text-zinc-400 hover:text-zinc-700 disabled:opacity-20 transition cursor-pointer"
                        title={language === 'ca' ? "Baixar ordre" : "Bajar orden"}
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveTarifa(tf.id)}
                        className="p-1 text-zinc-400 hover:text-red-500 rounded transition shrink-0 ml-1 cursor-pointer"
                        title={language === 'ca' ? "Eliminar línia" : "Eliminar línea"}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Value/Amount Input */}
                    <div className="relative flex-1">
                      <input 
                        type="number" 
                        value={tf.valor} 
                        onChange={(e) => updateTarifaConcept(tf.id, { valor: Math.max(0, Number(e.target.value)) })}
                        className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl px-3 py-1.5 text-xs font-mono font-bold"
                      />
                      <span className="absolute inset-y-0 right-3 flex items-center text-[10px] text-zinc-400 font-bold">EUR</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const newActiu = !tf.actiu;
                        updateTarifaConcept(tf.id, { actiu: newActiu });
                        if (tf.id === 'adults' || tf.tipus === 'categoria_adult') setCategoriaAdultaActiva(newActiu);
                        if (tf.id === 'juvenils' || tf.tipus === 'categoria_juvenil') setCategoriaJuvenilActiva(newActiu);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-all shrink-0 cursor-pointer ${
                        tf.actiu 
                          ? 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-600' 
                          : 'bg-zinc-200/50 border-transparent text-zinc-400'
                      }`}
                    >
                      {tf.actiu 
                        ? (language === 'ca' ? 'Activa' : 'Activa') 
                        : (language === 'ca' ? 'Inactiva' : 'Inactiva')}
                    </button>
                  </div>

                  {/* Spanish Name & Descriptions for Parella Adulta */}
                  {(tf.tipus === 'categoria_adult' || tf.id === 'adults') && (
                    <div className="pt-2.5 border-t border-zinc-200/70 space-y-2 mt-2">
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Nom en Castellà" : "Nombre en Castellano"}
                        </label>
                        <input
                          type="text"
                          value={categoriaAdultaNomES}
                          onChange={(e) => setCategoriaAdultaNomES(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Pareja Adulta"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Descripció Parella Adulta (Català)" : "Descripción Pareja Adulta (Catalán)"}
                        </label>
                        <textarea
                          rows={2}
                          value={descripcioAdultaCA}
                          onChange={(e) => setDescripcioAdultaCA(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl p-2 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Descripció per a parella adulta en català..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Descripció Parella Adulta (Castellà)" : "Descripción Pareja Adulta (Castellano)"}
                        </label>
                        <textarea
                          rows={2}
                          value={descripcioAdultaES}
                          onChange={(e) => setDescripcioAdultaES(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl p-2 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Descripción para pareja adulta en castellano..."
                        />
                      </div>
                    </div>
                  )}

                  {/* Spanish Name & Descriptions for Parella Juvenil */}
                  {(tf.tipus === 'categoria_juvenil' || tf.id === 'juvenils') && (
                    <div className="pt-2.5 border-t border-zinc-200/70 space-y-2 mt-2">
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Nom en Castellà" : "Nombre en Castellano"}
                        </label>
                        <input
                          type="text"
                          value={categoriaJuvenilNomES}
                          onChange={(e) => setCategoriaJuvenilNomES(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Pareja Juvenil"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Descripció Parella Juvenil (Català)" : "Descripción Pareja Juvenil (Catalán)"}
                        </label>
                        <textarea
                          rows={2}
                          value={descripcioJuvenilCA}
                          onChange={(e) => setDescripcioJuvenilCA(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl p-2 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Descripció per a parella juvenil en català..."
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 font-mono font-bold uppercase">
                          {language === 'ca' ? "Descripció Parella Juvenil (Castellà)" : "Descripción Pareja Juvenil (Castellano)"}
                        </label>
                        <textarea
                          rows={2}
                          value={descripcioJuvenilES}
                          onChange={(e) => setDescripcioJuvenilES(e.target.value)}
                          className="w-full bg-white border border-zinc-250 focus:border-fuchsia-500 rounded-xl p-2 text-xs font-medium text-zinc-800 focus:outline-none"
                          placeholder="Descripción para pareja juvenil en castellano..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add Dynamic Rate Line */}
            <div className="p-3.5 bg-zinc-950 text-white rounded-2xl space-y-3">
              <span className="block text-[10px] text-fuchsia-400 uppercase font-mono font-bold flex items-center gap-1">
                <Plus size={12} /> {language === 'ca' ? "Afegir Nova Línia" : "Añadir Nueva Línea"}
              </span>
              <div className="space-y-2 text-xs">
                <div>
                  <input 
                    type="text" 
                    value={newTarifaNom}
                    onChange={(e) => setNewTarifaNom(e.target.value)}
                    placeholder={language === 'ca' ? "Nom de la línia (Ex: Sopar Oficial)" : "Nombre de la línea (Ej: Cena Oficial)"}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input 
                      type="number" 
                      value={newTarifaValor || ''}
                      onChange={(e) => setNewTarifaValor(Number(e.target.value))}
                      placeholder={language === 'ca' ? "Import (€)" : "Importe (€)"}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <span className="absolute inset-y-0 right-3 flex items-center text-[10px] text-zinc-400">EUR</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTarifa}
                    className="px-4 bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold rounded-xl transition"
                  >
                    {language === 'ca' ? "Afegir" : "Añadir"}
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-zinc-50 p-4 rounded-2xl border border-zinc-100 flex gap-2 text-zinc-500 text-[10px] leading-relaxed">
              <TrendingUp size={16} className="text-zinc-400 shrink-0 mt-0.5" />
              <span>
                {language === 'ca' 
                  ? "Les modificacions en els preus s'aplicaran en temps real sobre la tarjeta de liquidació de la zona pública. Els registres previs mantindran el preu calculat històric." 
                  : "Las modificaciones en los precios se aplicarán en tiempo real sobre la tarjeta de liquidación de la zona pública. Los registros previos mantendrán el precio calculado histórico."}
              </span>
            </div>
          </div>

          {/* Custom brand identity customization card */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-6">
            <h3 className="font-sans font-black text-sm text-zinc-900 pb-3 border-b border-zinc-100 uppercase tracking-wider flex items-center gap-2">
              <Palette size={16} className="text-[#ff0090]" /> {language === 'ca' ? "Personalització Visual i Identitat" : "Personalización Visual e Identidad"}
            </h3>

            {/* Micro demo preview of the header branding */}
            <div className="p-4 bg-zinc-950 border border-white/5 rounded-2xl space-y-2">
              <span className="block text-[8px] font-mono font-bold text-zinc-500 uppercase tracking-wider">
                {language === 'ca' ? "Vista Prèvia en Temps Real" : "Vista Previa en Tiempo Real"}
              </span>
              <div className="flex items-center gap-2.5 bg-black/40 p-2 rounded-xl">
                {logoUseImage && logoImgUrl ? (
                  <img 
                    src={logoImgUrl} 
                    alt="Logo El Tast" 
                    className="w-8 h-8 object-contain rounded-lg shadow-lg border border-white/10 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div 
                    className="w-7 h-7 rounded flex items-center justify-center font-bold text-black text-xs uppercase shrink-0 transition-all font-sans"
                    style={{ backgroundColor: logoColor, boxShadow: `0 2px 8px ${logoColor}30` }}
                  >
                    {logoText || '?'}
                  </div>
                )}
                <div>
                  <h4 className="font-sans font-black text-xs leading-none text-white tracking-tight">
                    {titolPrincipal || 'TEXT'} <span style={{ color: logoColor }}>{titolSecundari || 'CODI'}</span>
                  </h4>
                  <p className="font-mono text-[8px] text-zinc-500 tracking-wider truncate mt-0.5">{subtitol || 'SEU ELECTRÒNICA'}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4 text-xs font-sans text-zinc-700">
              {/* Type of Logo selector */}
              <div>
                <label className="block font-bold tracking-tight mb-2">
                  {language === 'ca' ? "Tipus de Logotip Corporatiu" : "Tipo de Logotipo Corporativo"}
                </label>
                <div className="grid grid-cols-2 gap-2 bg-zinc-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setLogoUseImage(false)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${
                      !logoUseImage 
                        ? 'bg-white text-zinc-900 shadow-sm' 
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    {language === 'ca' ? "Símbol de Text" : "Símbolo de Texto"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoUseImage(true)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${
                      logoUseImage 
                        ? 'bg-white text-zinc-900 shadow shadow-zinc-200 shadow-sm' 
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    {language === 'ca' ? "Imatge / GIF" : "Imagen / GIF"}
                  </button>
                </div>
              </div>

              {!logoUseImage ? (
                /* Logo symbol text */
                <div>
                  <label className="block font-bold tracking-tight mb-1">
                    {language === 'ca' ? "Símbol del Logotip (1-3 caràcters) *" : "Símbolo del Logotipo (1-3 caracteres) *"}
                  </label>
                  <input 
                    type="text" 
                    maxLength={3}
                    value={logoText} 
                    onChange={(e) => setLogoText(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2.5 focus:outline-none transition-all font-mono uppercase"
                    placeholder={language === 'ca' ? "Ex: T" : "Ej: T"}
                    id="input-config-logo-text"
                  />
                </div>
              ) : (
                /* Custom uploader and preset selector */
                <div className="space-y-3">
                  <label className="block font-bold tracking-tight">
                    {language === 'ca' ? "Imatge o GIF animat del Logotip" : "Imagen o GIF animado del Logotipo"}
                  </label>
                  
                  {/* File Upload Area supporting Drag-and-Drop and Click */}
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                      dragActive 
                        ? 'border-[#ff0090] bg-[#ff0090]/5 shadow-inner' 
                        : 'border-zinc-200 hover:border-[#ff0090]/50 bg-zinc-50'
                    }`}
                    onClick={() => document.getElementById('logo-file-input')?.click()}
                  >
                    <input
                      type="file"
                      id="logo-file-input"
                      className="hidden"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                    
                    {logoImgUrl ? (
                      <div className="flex flex-col items-center justify-center gap-2">
                        <img 
                          src={logoImgUrl} 
                          alt="Logo cargado" 
                          className="h-14 max-w-[120px] object-contain rounded-lg shadow-sm border border-zinc-200 bg-white p-1"
                        />
                        <span className="text-[10px] text-zinc-400 font-mono truncate max-w-full">
                          {language === 'ca' ? "Arxiu carregat correctament" : "Archivo cargado correctamente"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLogoImgUrl('');
                          }}
                          className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded text-[10px] font-bold transition mt-1"
                        >
                          {language === 'ca' ? "Eliminar Imatge" : "Eliminar Imagen"}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1 py-1">
                        <span className="block text-xs font-bold text-zinc-600">
                          {language === 'ca' ? "Arrossega o selecciona un arxiu" : "Arrastra o selecciona un archivo"}
                        </span>
                        <span className="block text-[10px] text-zinc-400">
                          {language === 'ca' ? "Suporta png, jpg, svg o gif animat (enllaç o base64)" : "Soporta png, jpg, svg o gif animado (enlace o base64)"}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Direct Input Field */}
                  <div>
                    <label className="block text-[10px] text-zinc-500 uppercase font-mono tracking-wider font-bold mb-1">
                      {language === 'ca' ? "O enganxa un enllaç de l'imatge / GIF extern" : "O pega un enlace de la imagen / GIF externo"}
                    </label>
                    <input 
                      type="text" 
                      value={logoImgUrl} 
                      onChange={(e) => setLogoImgUrl(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-2.5 text-xs focus:outline-none transition-all font-mono"
                      placeholder="https://exple.com/my-logo-or-gift.gif"
                      id="input-[#ff0090]-logo-url"
                    />
                  </div>

                  {/* Quick-select Carnaval GIF Presets */}
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-[9px] text-zinc-400 uppercase font-mono tracking-wider font-bold">
                      {language === 'ca' ? "Idees i presets de Carnaval (GIFs de festa!)" : "Ideas y presets de Carnaval (¡GIFs de fiesta!)"}
                    </span>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {[
                        { name: language === 'ca' ? '🎉 Confetti' : '🎉 Confeti', url: 'https://media.giphy.com/media/26tOZ42cXxdb76XyE/giphy.gif' },
                        { name: language === 'ca' ? '✨ Dansa Samba' : '✨ Danza Samba', url: 'https://media.giphy.com/media/l2Jhtx8S50VatYFsY/giphy.gif' },
                        { name: language === 'ca' ? '🎭 Antifaç' : '🎭 Antifaz', url: 'https://media.giphy.com/media/26AHG5K7upgLaI9Xy/giphy.gif' },
                        { name: language === 'ca' ? '🎷 Festa' : '🎷 Fiesta', url: 'https://media.giphy.com/media/l3q2zVr6cu95nF6O4/giphy.gif' }
                      ].map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => {
                            setLogoImgUrl(preset.url);
                          }}
                          className={`p-1.5 rounded-lg border text-left text-[9px] font-bold transition truncate flex flex-col gap-1 items-center justify-between hover:bg-zinc-50 hover:border-[#ff0090]/40 ${
                            logoImgUrl === preset.url ? 'border-[#ff0090] bg-[#ff0090]/5 text-[#ff0090]' : 'border-zinc-200 bg-white text-zinc-600'
                          }`}
                        >
                          <img 
                            src={preset.url} 
                            alt={preset.name} 
                            className="w-6 h-6 object-cover rounded"
                            referrerPolicy="no-referrer"
                          />
                          <span className="truncate w-full text-center text-[8px]">{preset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Title 1 */}
              <div>
                <label className="block font-bold tracking-tight mb-1">
                  {language === 'ca' ? "Títol Principal canònic (Text Blanc) *" : "Título Principal canónico (Texto Blanco) *"}
                </label>
                <input 
                  type="text" 
                  value={titolPrincipal} 
                  onChange={(e) => setTitolPrincipal(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2.5 focus:outline-none transition-all"
                  placeholder={language === 'ca' ? "Ex: EL TAST" : "Ej: EL TAST"}
                  id="input-config-title-principal"
                />
              </div>

              {/* Title 2 */}
              <div>
                <label className="block font-bold tracking-tight mb-1">
                  {language === 'ca' ? "Títol Secundari (Color Corporatiu) *" : "Título Secundario (Color Corporativo) *"}
                </label>
                <input 
                  type="text" 
                  value={titolSecundari} 
                  onChange={(e) => setTitolSecundari(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2.5 focus:outline-none transition-all"
                  placeholder={language === 'ca' ? "Ex: VILANOVA" : "Ej: VILANOVA"}
                  id="input-config-title-secundari"
                />
              </div>

              {/* Subtitle / Phrase */}
              <div>
                <label className="block font-bold tracking-tight mb-1">
                  {language === 'ca' ? "Lema / Subtítol inferior *" : "Lema / Subtítulo inferior *"}
                </label>
                <input 
                  type="text" 
                  value={subtitol} 
                  onChange={(e) => setSubtitol(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2.5 focus:outline-none transition-all"
                  placeholder={language === 'ca' ? `Ex: Vilanova i la Geltrú ${activeYear}` : `Ej: Vilanova i la Geltrú ${activeYear}`}
                  id="input-config-title-subtitle"
                />
              </div>

              {/* Corporation Accent color */}
              <div>
                <label className="block font-bold tracking-tight mb-1">
                  {language === 'ca' ? "Color Corporatiu (Hexadecimal o Selector) *" : "Color Corporativo (Hexadecimal o Selector) *"}
                </label>
                <div className="flex gap-2">
                  <input 
                    type="color" 
                    value={logoColor}
                    onChange={(e) => setLogoColor(e.target.value)}
                    className="w-10 h-10 bg-transparent border-0 rounded cursor-pointer shrink-0"
                    title={language === 'ca' ? "Tria color corporatiu" : "Elige color corporativo"}
                    id="input-config-logo-color-picker"
                  />
                  <input 
                    type="text" 
                    value={logoColor} 
                    onChange={(e) => setLogoColor(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2.5 focus:outline-none transition-all font-mono"
                    placeholder="#ff0090"
                    id="input-config-logo-color-hex"
                  />
                </div>
              </div>

              {/* Minor legal texts customization */}
              <div className="pt-4 border-t border-zinc-100 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="block text-[9px] text-zinc-400 uppercase font-mono tracking-wider font-bold">
                    {language === 'ca' ? "Autorització de Menors" : "Autorización de Menores"}
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[9px] text-zinc-400 select-none">
                    <input 
                      type="checkbox"
                      checked={autoTranslate && !isQuotaExceeded}
                      disabled={isQuotaExceeded}
                      onChange={(e) => setAutoTranslate(e.target.checked)}
                      className="rounded border-zinc-200 bg-white text-[#ff0090] focus:ring-0 accent-[#ff0090] w-2.5 h-2.5 cursor-pointer disabled:opacity-50"
                    />
                    <span className={autoTranslate && !isQuotaExceeded ? "text-[#ff0090] font-bold" : ""}>
                      {isQuotaExceeded 
                        ? (language === 'ca' ? "Sincro Límits (Text Directe) ⚠️" : "Sincro Límites (Texto Directo) ⚠️")
                        : "IA Sincro ✨"}
                    </span>
                  </label>
                </div>
                
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="block text-xs font-bold text-zinc-700">
                      {language === 'ca' ? "Text de l'Autorització *" : "Texto de la Autorización *"}
                    </label>
                    {translatingFields['minorLegal'] && <span className="text-[9px] text-[#ff0090] font-black animate-pulse">✨ Sincronitzant IA...</span>}
                  </div>
                  <textarea
                    value={language === 'ca' ? textLegalAutoritzacioMenors : textLegalAutoritzacioMenorsES}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (language === 'ca') {
                        setTextLegalAutoritzacioMenors(val);
                      } else {
                        setTextLegalAutoritzacioMenorsES(val);
                      }
                    }}
                    onBlur={async (e) => {
                      if (!autoTranslate) return;
                      const val = e.target.value;
                      try {
                        const { syncDetectAndTranslate } = await import('../translateService');
                        await syncDetectAndTranslate(
                          val,
                          (translated) => setTextLegalAutoritzacioMenors(translated),
                          (translated) => setTextLegalAutoritzacioMenorsES(translated),
                          (loading) => setTranslatingFields(prev => ({ ...prev, minorLegal: loading }))
                        );
                      } catch (err) {
                        console.error("Error in onBlur translation:", err);
                      }
                    }}
                    rows={4}
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2 text-xs focus:outline-none transition-all font-sans leading-relaxed shadow-inner"
                    placeholder={language === 'ca' ? "Text legal de l'autorització..." : "Texto legal de la autorización..."}
                    id="input-config-minor-legal-unified"
                  />
                </div>
              </div>

              {/* RGPD Data Protection legal texts */}
              <div className="pt-4 border-t border-zinc-100 space-y-3">
                <span className="block text-[9px] text-zinc-400 uppercase font-mono tracking-wider font-bold">
                  {language === 'ca' ? "Protecció de Dades / RGPD" : "Protección de Datos / RGPD"}
                </span>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-zinc-700">
                    {language === 'ca' ? "Clàusula Legal del Formulari *" : "Cláusula Legal del Formulario *"}
                  </label>
                  <textarea
                    value={language === 'ca' ? textLegalRgpd : textLegalRgpdES}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (language === 'ca') setTextLegalRgpd(val);
                      else setTextLegalRgpdES(val);
                    }}
                    rows={3}
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-4 py-2 text-xs focus:outline-none transition-all font-sans leading-relaxed shadow-inner"
                    placeholder={language === 'ca' ? "Text de la política de protecció de dades..." : "Texto de la política de protección de datos..."}
                    id="input-config-rgpd-legal-unified"
                  />
                </div>
              </div>

              {/* Confirmation Texts Customization */}
              <div className="pt-4 border-t border-zinc-100 space-y-3">
                <span className="block text-[9px] text-zinc-400 uppercase font-mono tracking-wider font-bold">
                  {language === 'ca' ? "Missatges de Confirmació" : "Mensajes de Confirmación"}
                </span>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                      {language === 'ca' ? "Títol de Confirmació" : "Título de Confirmación"}
                    </label>
                    <input
                      type="text"
                      value={language === 'ca' ? titolConfirmacioCA : titolConfirmacioES}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (language === 'ca') setTitolConfirmacioCA(val);
                        else setTitolConfirmacioES(val);
                      }}
                      className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none"
                      placeholder={language === 'ca' ? "Ex: Inscripció Completada amb Èxit!" : "Ej: ¡Inscripción Completada con Éxito!"}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                      {language === 'ca' ? "Missatge de Confirmació" : "Mensaje de Confirmación"}
                    </label>
                    <textarea
                      rows={2}
                      value={language === 'ca' ? missatgeConfirmacioCA : missatgeConfirmacioES}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (language === 'ca') setMissatgeConfirmacioCA(val);
                        else setMissatgeConfirmacioES(val);
                      }}
                      className="w-full bg-zinc-50 border border-zinc-200 focus:border-[#ff0090] rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                      placeholder={language === 'ca' ? "Missatge d'agraïment o instruccions posteriors..." : "Mensaje de agradecimiento o instrucciones posteriores..."}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right columns: Questionnaire form builder */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-zinc-100 gap-3">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                <LayoutList size={16} className="text-fuchsia-500" /> {titolFormulariDinamic}
              </h3>
              <button
                type="button"
                onClick={handleAfegirPlantillaEsmorzar}
                className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer self-start sm:self-auto"
                id="btn-afegir-plantilla-esmorzar"
              >
                <UtensilsCrossed size={14} />
                {language === 'ca' ? "Afegir plantilla Esmorzar" : "Añadir plantilla Almuerzo"}
              </button>
            </div>

            {/* Breakfast Notice Banner */}
            {avisPlantillaEsmorzar && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex items-start justify-between gap-3 text-amber-950 text-xs animate-fade-in shadow-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle size={18} className="text-amber-600 shrink-0" />
                  <span className="font-bold">
                    {language === 'ca'
                      ? "Recorda posar el preu de l'esmorzar a la pregunta «Voleu esmorzar?»"
                      : "Recuerda poner el precio del almuerzo en la pregunta «Voleu esmorzar?»"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAvisPlantillaEsmorzar(false)}
                  className="text-amber-700 hover:text-amber-900 text-xs font-bold px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Editable Card Title */}
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                {language === 'ca' ? "Títol de la Secció de Preguntes" : "Título de la Sección de Preguntas"}
              </label>
              <input 
                type="text" 
                value={titolFormulariDinamic} 
                onChange={(e) => setTitolFormulariDinamic(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-200 focus:border-fuchsia-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
                id="input-config-titol-formulari-dinamic"
                placeholder={language === 'ca' ? "Ex: Preguntes del Qüestionari d'El Tast" : "Ej: Preguntas del Cuestionario de El Tast"}
              />
            </div>

            {/* Targeta de Preguntes Òrfenes si n'hi ha */}
            {orphanQuestions.length > 0 && (
              <div className="bg-red-500/10 border-2 border-red-500/30 rounded-3xl p-5 space-y-4 shadow-sm" id="admin-orfenes-card">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-red-500/20">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle size={20} className="text-red-400 shrink-0" />
                    <div>
                      <h4 className="text-sm font-bold text-red-300">
                        {language === 'ca' ? "Preguntes òrfenes (la pregunta principal no existeix)" : "Preguntas huérfanas (la pregunta principal no existe)"}
                      </h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {language === 'ca'
                          ? `${orphanQuestions.length} preguntes tenen una condició que apunta a una pregunta inexistent.`
                          : `${orphanQuestions.length} preguntas tienen una condición que apunta a una pregunta inexistente.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleRepararOrfenes}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-zinc-950 shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                      id="btn-reparar-orfenes"
                    >
                      <Sparkles size={14} />
                      {language === 'ca' ? "Crear la pregunta principal i reenllaçar" : "Crear la pregunta principal y reenlazar"}
                    </button>
                    <button
                      type="button"
                      onClick={handleEliminarOrfenes}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                      id="btn-eliminar-orfenes"
                    >
                      <Trash2 size={14} />
                      {language === 'ca' ? "Eliminar les òrfenes" : "Eliminar las huérfanas"}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {orphanQuestions.map(oq => (
                    <div key={oq.id} className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-zinc-200 block truncate">{oq.titol}</span>
                        <span className="text-[10px] font-mono text-zinc-400">
                          ID: <code className="text-zinc-300">{oq.id}</code> • {language === 'ca' ? "Condició perduda" : "Condición perdida"}: <code>{oq.condicio?.preguntaId}</code> = «{oq.condicio?.valor}»
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePregunta(oq.id)}
                        className="p-1.5 text-zinc-400 hover:text-red-400 rounded-lg transition cursor-pointer shrink-0"
                        title={language === 'ca' ? "Eliminar" : "Eliminar"}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* List existing items: Blocks or Single questions */}
            <div className="space-y-4">
              {displayItems.map((item, itemIndex) => {
                if (item.type === 'block') {
                  return (
                    <BlocPreguntaCard
                      key={item.root.id}
                      root={item.root}
                      children={item.children}
                      language={language}
                      canMoveUp={itemIndex > 0}
                      canMoveDown={itemIndex < displayItems.length - 1}
                      onMoveBlock={(dir) => handleMoveDisplayItem(itemIndex, dir)}
                      onToggleActiveBlock={() => handleToggleActiveBlock(item.root.id)}
                      onToggleRequeritRoot={() => handleToggleRequeritRoot(item.root.id)}
                      onDuplicateBlock={() => handleDuplicateBlock(item.root.id)}
                      onDeleteBlock={() => handleDeleteBlock(item.root.id)}
                      onUpdateRootTitol={(val) => updatePreguntaTitol(item.root.id, val)}
                      onUpdateBlockAmbit={(val) => handleUpdateBlockAmbit(item.root.id, val)}
                      onUpdateBlockPresentacio={(val) => handleUpdateBlockPresentacio(item.root.id, val)}
                      onUpdateRootOptions={(opts) => updatePreguntaOpcions(item.root.id, opts.join(', '))}
                      onUpdateRootTriggerOption={(opt) => handleUpdateRootTriggerOption(item.root.id, opt)}
                      onUpdateRootPrice={(opt, valStr) => updatePreguntaPreu(item.root.id, opt, valStr)}
                      onUpdateRootConcepte={(val) => updatePreguntaConcepte(item.root.id, val)}
                      onUpdateRootConcepteES={(val) => updatePreguntaConcepteES(item.root.id, val)}
                      onUpdateChild={(childId, updates) => {
                        setPreguntes(preguntes.map(p => p.id === childId ? { ...p, ...updates } : p));
                      }}
                      onUpdateChildOptions={(childId, opts) => {
                        updatePreguntaOpcions(childId, opts.join(', '));
                      }}
                      onMoveChild={(childIdx, dir) => handleMoveChildInBlock(item.root.id, childIdx, dir)}
                      onDeleteChild={(childId) => handleRemovePregunta(childId)}
                      onAddChild={(titol, opcions) => handleAddChildToBlock(item.root.id, titol, opcions)}
                    />
                  );
                }

                // Standalone question
                const preg = item.pregunta;
                const isOrphan = isOrphanCondition(preg, preguntes);
                const isEsmorzarRoot = /esmorz|almuerz/i.test(preg.titol) && (!preg.condicio || !preg.condicio.preguntaId);
                const isMissingPrice = isEsmorzarRoot && (!preg.preus || Object.keys(preg.preus).length === 0 || Object.values(preg.preus).every(v => !v));

                // Eligible parents for condition
                const candidateParents = preguntes.filter(other => 
                  other.id !== preg.id && !hasConditionCycle(preg.id, other.id, preguntes)
                );
                const selectedParent = preguntes.find(p => p.id === preg.condicio?.preguntaId);

                return (
                  <div key={preg.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl flex flex-col gap-3.5 transition-all shadow-xs" id={`admin-pregunta-row-${preg.id}`}>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      {/* Reordering buttons */}
                      <div className="flex flex-row sm:flex-col gap-1 items-center self-start sm:self-center">
                        <button
                          type="button"
                          disabled={itemIndex === 0}
                          onClick={() => handleMoveDisplayItem(itemIndex, 'up')}
                          className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-20 disabled:hover:text-zinc-400 rounded transition cursor-pointer"
                          title={language === 'ca' ? "Pujar ordre" : "Subir orden"}
                          id={`btn-config-order-up-${preg.id}`}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={itemIndex === displayItems.length - 1}
                          onClick={() => handleMoveDisplayItem(itemIndex, 'down')}
                          className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-20 disabled:hover:text-zinc-400 rounded transition cursor-pointer"
                          title={language === 'ca' ? "Baixar ordre" : "Bajar orden"}
                          id={`btn-config-order-down-${preg.id}`}
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>

                      <div className="space-y-1.5 flex-1 w-full">
                        <div className="flex items-center gap-2 flex-wrap">
                          <input 
                            type="text" 
                            value={preg.titol} 
                            onChange={(e) => updatePreguntaTitol(preg.id, e.target.value)}
                            className="bg-transparent border-b border-transparent hover:border-zinc-300 focus:border-fuchsia-400 focus:bg-zinc-900 rounded px-1.5 py-1 text-xs font-bold text-zinc-100 focus:outline-none flex-1 min-w-[200px]"
                            placeholder={language === 'ca' ? "Títol de la pregunta / línia..." : "Título de la pregunta / línea..."}
                            title={language === 'ca' ? "Fes clic per canviar el nom de la pregunta" : "Haz clic para cambiar el nombre de la pregunta"}
                            id={`input-admin-pregunta-titol-${preg.id}`}
                          />
                          {isMissingPrice && (
                            <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full shrink-0">
                              {language === 'ca' ? "Sense preu" : "Sin precio"}
                            </span>
                          )}
                          {isOrphan && (
                            <span className="text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/40 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                              <AlertCircle size={11} /> {language === 'ca' ? "Condició orfe: revisa-la" : "Condición huérfana: revísala"}
                            </span>
                          )}
                        </div>

                        {/* Optional description input */}
                        <input
                          type="text"
                          value={preg.descripcio || ''}
                          onChange={(e) => updatePreguntaDescripcio(preg.id, e.target.value)}
                          placeholder={language === 'ca' ? "Descripció o text d'ajuda (opcional)..." : "Descripción o texto de ayuda (opcional)..."}
                          className="bg-transparent border-b border-zinc-800 hover:border-zinc-700 focus:border-fuchsia-400 focus:bg-zinc-900 rounded px-1.5 py-0.5 text-[11px] text-zinc-300 focus:outline-none w-full italic"
                          id={`input-admin-pregunta-descripcio-${preg.id}`}
                        />

                        <div className="flex flex-wrap gap-2 items-center text-[10px] text-zinc-400 font-mono uppercase pl-1.5 pt-0.5">
                          <span>{language === 'ca' ? "Tipus" : "Tipo"}: {preg.tipus}</span>
                          <span>• Ordre: {itemIndex + 1}</span>
                        </div>

                        {preg.tipus === 'select' && (
                          <div className="flex items-center gap-2 pl-1.5 pt-1">
                            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider whitespace-nowrap">
                              {language === 'ca' ? "Opcions (CSV):" : "Opciones (CSV):"}
                            </span>
                            <input
                              type="text"
                              value={(preg.opcions || []).join(', ')}
                              onChange={(e) => updatePreguntaOpcions(preg.id, e.target.value)}
                              className="bg-zinc-50 border border-zinc-200 focus:border-fuchsia-400 focus:bg-zinc-900 rounded px-2 py-0.5 text-[11px] font-medium text-zinc-100 focus:outline-none flex-1 w-full"
                              placeholder={language === 'ca' ? "Opció 1, Opció 2, Opció 3" : "Opción 1, Opción 2, Opción 3"}
                              title={language === 'ca' ? "Modifica les opcions separades per comes" : "Modifica las opciones separadas por comas"}
                              id={`input-admin-pregunta-opcions-${preg.id}`}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto font-sans text-[11px] font-bold">
                        {/* Active toggle check */}
                        <button
                          type="button"
                          onClick={() => togglePreguntaActiva(preg.id)}
                          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                            preg.activa 
                              ? 'bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-200' 
                              : 'bg-zinc-200/60 text-zinc-400 border border-transparent'
                          }`}
                          id={`btn-config-toggle-active-${preg.id}`}
                        >
                          {preg.activa 
                            ? (language === 'ca' ? "Activa" : "Activa") 
                            : (language === 'ca' ? "Inactiva" : "Inactiva")}
                        </button>

                        {/* Requerida toggle check */}
                        <button
                          type="button"
                          onClick={() => togglePreguntaRequerida(preg.id)}
                          className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                            preg.requerit 
                              ? 'bg-red-50 text-red-600 border border-red-200' 
                              : 'bg-zinc-200/60 text-zinc-400 border border-transparent'
                          }`}
                          id={`btn-config-toggle-req-${preg.id}`}
                        >
                          {preg.requerit 
                            ? (language === 'ca' ? "Requerida" : "Requerida") 
                            : (language === 'ca' ? "Opcional" : "Opcional")}
                        </button>

                        {/* Duplicate question button */}
                        <button
                          type="button"
                          onClick={() => handleDuplicatePregunta(preg.id)}
                          className="p-1.5 bg-zinc-150 hover:bg-zinc-200 text-zinc-600 rounded-lg transition cursor-pointer"
                          title={language === 'ca' ? "Duplicar pregunta" : "Duplicar pregunta"}
                          id={`btn-config-duplicate-${preg.id}`}
                        >
                          <Copy size={13} className="text-zinc-500" />
                        </button>

                        {/* Delete question */}
                        <button
                          type="button"
                          onClick={() => handleRemovePregunta(preg.id)}
                          className="p-1.5 bg-zinc-150 hover:bg-zinc-200 text-zinc-600 rounded-lg transition cursor-pointer"
                          title={language === 'ca' ? "Eliminar pregunta" : "Eliminar pregunta"}
                          id={`btn-config-delete-${preg.id}`}
                        >
                          <Trash2 size={13} className="text-zinc-500" />
                        </button>
                      </div>
                    </div>

                    {/* Secondary row: Àmbit, Presentació, and Conditional Rule */}
                    <div className="pt-2 border-t border-zinc-200/60 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-white/60 p-3 rounded-xl border">
                      {/* Àmbit selector */}
                      <div>
                        <label className="block text-[10px] font-mono uppercase font-bold text-zinc-400 mb-1">
                          {language === 'ca' ? "Àmbit de resposta" : "Ámbito de respuesta"}
                        </label>
                        <select
                          value={preg.ambit || 'parella'}
                          onChange={(e) => updatePreguntaAmbit(preg.id, e.target.value as any)}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-semibold focus:outline-none focus:border-fuchsia-400 cursor-pointer"
                          id={`select-admin-pregunta-ambit-${preg.id}`}
                        >
                          <option value="parella">{language === 'ca' ? "Una per parella" : "Una por pareja"}</option>
                          <option value="comparser">{language === 'ca' ? "Una per cada comparser" : "Una por cada comparser"}</option>
                        </select>
                      </div>

                      {/* Presentació selector (select only) */}
                      <div>
                        <label className="block text-[10px] font-mono uppercase font-bold text-zinc-400 mb-1">
                          {language === 'ca' ? "Presentació" : "Presentación"}
                        </label>
                        {preg.tipus === 'select' ? (
                          <select
                            value={preg.presentacio || 'desplegable'}
                            onChange={(e) => updatePreguntaPresentacio(preg.id, e.target.value as any)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-semibold focus:outline-none focus:border-fuchsia-400 cursor-pointer"
                            id={`select-admin-pregunta-presentacio-${preg.id}`}
                          >
                            <option value="desplegable">{language === 'ca' ? "Desplegable" : "Desplegable"}</option>
                            <option value="botons">{language === 'ca' ? "Botons" : "Botones"}</option>
                          </select>
                        ) : (
                          <span className="text-[11px] text-zinc-400 italic block py-1.5">
                            {language === 'ca' ? "Estàndard" : "Estándar"}
                          </span>
                        )}
                      </div>

                      {/* Mostrar només si... (Condicional) - only on standalone questions! */}
                      <div>
                        <label className="block text-[10px] font-mono uppercase font-bold text-zinc-400 mb-1">
                          {language === 'ca' ? "Mostrar només si…" : "Mostrar solo si…"}
                        </label>
                        <div className="flex gap-1.5">
                          <select
                            value={preg.condicio?.preguntaId || ''}
                            onChange={(e) => {
                              const parentId = e.target.value;
                              if (!parentId) {
                                updatePreguntaCondicio(preg.id, null);
                              } else {
                                const parent = preguntes.find(p => p.id === parentId);
                                const defaultVal = parent?.tipus === 'boolean'
                                  ? 'Sí'
                                  : (parent?.opcions?.[0] || '');
                                updatePreguntaCondicio(preg.id, { preguntaId: parentId, valor: defaultVal });
                              }
                            }}
                            className="w-1/2 bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 font-semibold focus:outline-none focus:border-fuchsia-400 cursor-pointer"
                            id={`select-admin-pregunta-parent-${preg.id}`}
                          >
                            <option value="">{language === 'ca' ? "Sempre visible" : "Siempre visible"}</option>
                            {candidateParents.map(other => (
                              <option key={other.id} value={other.id}>
                                {other.titol.length > 25 ? other.titol.slice(0, 25) + '…' : other.titol}
                              </option>
                            ))}
                          </select>

                          {preg.condicio?.preguntaId && selectedParent && (
                            <select
                              value={preg.condicio?.valor || ''}
                              onChange={(e) => {
                                updatePreguntaCondicio(preg.id, {
                                  preguntaId: preg.condicio!.preguntaId,
                                  valor: e.target.value
                                });
                              }}
                              className="w-1/2 bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 font-semibold focus:outline-none focus:border-fuchsia-400 cursor-pointer"
                              id={`select-admin-pregunta-parent-val-${preg.id}`}
                            >
                              {selectedParent.tipus === 'boolean' ? (
                                <>
                                  <option value="Sí">Sí</option>
                                  <option value="No">No</option>
                                </>
                              ) : (
                                (selectedParent.opcions || []).map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))
                              )}
                            </select>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Preus & Concept Names (Only for select questions) */}
                    {preg.tipus === 'select' && (preg.opcions || []).length > 0 && (
                      <div className="pt-2 border-t border-zinc-200/60 bg-amber-50/40 p-3 rounded-xl border border-amber-200/60 space-y-2.5">
                        <span className="block text-[10px] font-mono uppercase font-bold text-amber-400 tracking-wider">
                          {language === 'ca' ? "Tarifes i Preus per opció (€) — Opcional" : "Tarifas y Precios por opción (€) — Opcional"}
                        </span>
                        
                        {/* Price per option grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {(preg.opcions || []).map(opt => {
                            const val = preg.preus?.[opt];
                            return (
                              <div key={opt} className="bg-zinc-900 border border-zinc-200 rounded-lg p-2 space-y-1">
                                <span className="block text-[11px] font-bold text-zinc-200 truncate" title={opt}>
                                  {opt}
                                </span>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={val !== undefined ? val : ''}
                                    onChange={(e) => updatePreguntaPreu(preg.id, opt, e.target.value)}
                                    placeholder="0"
                                    className="w-full bg-zinc-950 border border-zinc-200 focus:border-amber-500 rounded px-2 py-0.5 text-xs font-mono font-bold text-zinc-100 focus:outline-none"
                                    id={`input-admin-preu-${preg.id}-${opt}`}
                                  />
                                  <span className="text-xs text-zinc-400 font-bold">€</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Concept labels in CA and ES */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-[9px] font-mono uppercase font-bold text-zinc-400 mb-0.5">
                              {language === 'ca' ? "Nom del concepte (CA)" : "Nombre del concepto (CA)"}
                            </label>
                            <input
                              type="text"
                              value={preg.concepte || ''}
                              onChange={(e) => updatePreguntaConcepte(preg.id, e.target.value)}
                              placeholder={language === 'ca' ? "Ex: Esmorzar" : "Ej: Almuerzo"}
                              className="w-full bg-zinc-900 border border-zinc-200 focus:border-amber-500 rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-100 focus:outline-none"
                              id={`input-admin-concepte-ca-${preg.id}`}
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-mono uppercase font-bold text-zinc-400 mb-0.5">
                              {language === 'ca' ? "Nom del concepte (ES)" : "Nombre del concepto (ES)"}
                            </label>
                            <input
                              type="text"
                              value={preg.concepteES || ''}
                              onChange={(e) => updatePreguntaConcepteES(preg.id, e.target.value)}
                              placeholder={language === 'ca' ? "Ex: Almuerzo" : "Ej: Almuerzo"}
                              className="w-full bg-zinc-900 border border-zinc-200 focus:border-amber-500 rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-100 focus:outline-none"
                              id={`input-admin-concepte-es-${preg.id}`}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Build new custom question drawer item */}
            <div className="p-5 bg-zinc-900 text-white rounded-2xl border border-zinc-800 space-y-4">
              <span className="block font-sans font-bold text-xs text-fuchsia-400 uppercase tracking-wider flex items-center gap-1">
                <Plus size={14} /> {language === 'ca' ? "Afegir nova pregunta dinàmica" : "Añadir nueva pregunta dinámica"}
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                    {language === 'ca' ? "Enunciat de la pregunta *" : "Enunciado de la pregunta *"}
                  </label>
                  <input 
                    type="text"
                    value={newTitol}
                    onChange={(e) => setNewTitol(e.target.value)}
                    placeholder={language === 'ca' ? "Ex. Digueu la colla de castells a la qual pertanyeu:" : "Ej. Indique el grupo de castells al que pertenece:"}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-fuchsia-500 text-white placeholder-zinc-600"
                    id="input-config-new-question-title"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                    {language === 'ca' ? "Descripció o ajuda (opcional)" : "Descripción o ayuda (opcional)"}
                  </label>
                  <input 
                    type="text"
                    value={newDescripcio}
                    onChange={(e) => setNewDescripcio(e.target.value)}
                    placeholder={language === 'ca' ? "Informació addicional per a qui respongui..." : "Información adicional para quien responda..."}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-fuchsia-500 text-white placeholder-zinc-600 italic"
                    id="input-config-new-question-descripcio"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                    {language === 'ca' ? "Tipus de resposta *" : "Tipo de respuesta *"}
                  </label>
                  <select
                    value={newTipus}
                    onChange={(e) => setNewTipus(e.target.value as any)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                    id="select-config-new-question-type"
                  >
                    <option value="text">{language === 'ca' ? "Camp de Text sencer" : "Campo de Texto completo"}</option>
                    <option value="boolean">{language === 'ca' ? "Binaris (Sí / No)" : "Binarios (Sí / No)"}</option>
                    <option value="select">{language === 'ca' ? "Opcions Múltiples (Dropdown / Botons)" : "Opciones Múltiples (Dropdown / Botones)"}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                    {language === 'ca' ? "Àmbit de resposta *" : "Ámbito de respuesta *"}
                  </label>
                  <select
                    value={newAmbit}
                    onChange={(e) => setNewAmbit(e.target.value as any)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                    id="select-config-new-question-ambit"
                  >
                    <option value="parella">{language === 'ca' ? "Una per parella" : "Una por pareja"}</option>
                    <option value="comparser">{language === 'ca' ? "Una per cada comparser" : "Una por cada comparser"}</option>
                  </select>
                </div>

                {newTipus === 'select' && (
                  <div>
                    <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                      {language === 'ca' ? "Presentació" : "Presentación"}
                    </label>
                    <select
                      value={newPresentacio}
                      onChange={(e) => setNewPresentacio(e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                      id="select-config-new-question-presentacio"
                    >
                      <option value="desplegable">{language === 'ca' ? "Desplegable" : "Desplegable"}</option>
                      <option value="botons">{language === 'ca' ? "Botons" : "Botones"}</option>
                    </select>
                  </div>
                )}

                {newTipus === 'select' && (
                  <div>
                    <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                      {language === 'ca' ? "Opcions (Separades per comes) *" : "Opciones (Separadas por comas) *"}
                    </label>
                    <input 
                      type="text"
                      value={newOpcionsCsv}
                      onChange={(e) => setNewOpcionsCsv(e.target.value)}
                      placeholder={language === 'ca' ? "Opció 1, Opció 2, Opció 3" : "Opción 1, Opción 2, Opción 3"}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:border-fuchsia-500 text-white placeholder-zinc-600"
                      id="input-config-new-question-options"
                    />
                  </div>
                )}

                {/* Condition setup */}
                <div className="md:col-span-2">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono mb-1">
                    {language === 'ca' ? "Mostrar només si… (Opcional)" : "Mostrar solo si… (Opcional)"}
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={newCondicioPreguntaId}
                      onChange={(e) => {
                        const parentId = e.target.value;
                        setNewCondicioPreguntaId(parentId);
                        if (!parentId) {
                          setNewCondicioValor('');
                        } else {
                          const parent = preguntes.find(p => p.id === parentId);
                          const defaultVal = parent?.tipus === 'boolean'
                            ? 'Sí'
                            : (parent?.opcions?.[0] || '');
                          setNewCondicioValor(defaultVal);
                        }
                      }}
                      className="w-1/2 bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                      id="select-config-new-question-parent"
                    >
                      <option value="">{language === 'ca' ? "Sempre visible" : "Siempre visible"}</option>
                      {preguntes.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.titol.length > 30 ? p.titol.slice(0, 30) + '…' : p.titol}
                        </option>
                      ))}
                    </select>

                    {newCondicioPreguntaId && (
                      <select
                        value={newCondicioValor}
                        onChange={(e) => setNewCondicioValor(e.target.value)}
                        className="w-1/2 bg-zinc-950 border border-zinc-850 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none cursor-pointer"
                        id="select-config-new-question-parent-val"
                      >
                        {(() => {
                          const parent = preguntes.find(p => p.id === newCondicioPreguntaId);
                          if (parent?.tipus === 'boolean') {
                            return (
                              <>
                                <option value="Sí">Sí</option>
                                <option value="No">No</option>
                              </>
                            );
                          }
                          return (parent?.opcions || []).map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                          ));
                        })()}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <button
                  type="button"
                  onClick={handleAddPregunta}
                  className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
                  id="btn-config-add-question-submit"
                >
                  {language === 'ca' ? "Afegir Pregunta" : "Añadir Pregunta"}
                </button>
              </div>
            </div>
          </div>

          {/* SEC_UNIFORMS: Gestor de Línies de Talles i Equipament Personalitzat */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-6" id="uniform-lines-config-card">
            <div className="border-b border-zinc-100 pb-3 flex justify-between items-center flex-wrap gap-2">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                <Shirt size={16} className="text-[#ff0090]" /> {language === 'ca' ? "Gestió de Línies de Talles i Productes" : "Gestor de Líneas de Tallas y Productos"}
              </h3>
              <span className="text-[10px] bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-200 rounded-full px-2 py-0.5 font-bold uppercase font-mono">
                {language === 'ca' ? "Configuració lliure" : "Configuración libre"}
              </span>
            </div>

            <p className="text-zinc-500 text-xs">
              {language === 'ca' 
                ? "Configureu les diferents línies de material, talles o marxandatge disponibles per als participants de la parella. Cada línia pot rebre opcions de selecció i la possibilitat d'afegir-hi quantitats."
                : "Configure las diferentes líneas de material, tallas o merchandising disponibles para los participantes de la pareja. Cada línea puede tener opciones de selección y la posibilidad de añadir cantidades."}
            </p>

            <div className="space-y-4">
              {liniisUniforme.map((linia, index) => (
                <div key={linia.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3 relative group">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] bg-zinc-200 text-zinc-700 font-bold px-2 py-0.5 rounded font-mono">
                      {language === 'ca' ? `LÍNIA ${index + 1}` : `LÍNEA ${index + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLiniaUniforme(linia.id)}
                      className="text-zinc-400 hover:text-red-500 transition-colors p-1"
                      title={language === 'ca' ? "Eliminar línia" : "Eliminar línea"}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold">
                        {language === 'ca' ? "Nom de la línia *" : "Nombre de la línea *"}
                      </label>
                      {translatingFields[`line-nom-${linia.id}`] && <span className="text-[8px] text-[#ff0090] font-black animate-pulse">✨ Sincronitzant IA...</span>}
                    </div>
                    <input 
                      type="text"
                      value={language === 'ca' ? linia.nom : linia.nomES}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (language === 'ca') {
                          handleUpdateLiniaUniforme(linia.id, { nom: val });
                        } else {
                          handleUpdateLiniaUniforme(linia.id, { nomES: val });
                        }
                      }}
                      onBlur={async () => {
                        const val = language === 'ca' ? linia.nom : linia.nomES;
                        if (!autoTranslate || !val.trim()) return;
                        const targetKey = `line-nom-${linia.id}`;
                        setTranslatingFields(prev => ({ ...prev, [targetKey]: true }));
                        try {
                          const { syncDetectAndTranslate } = await import('../translateService');
                          await syncDetectAndTranslate(
                            val,
                            (translated) => handleUpdateLiniaUniforme(linia.id, { nom: translated }),
                            (translated) => handleUpdateLiniaUniforme(linia.id, { nomES: translated }),
                            () => {}
                          );
                        } catch (e) {
                          console.error(e);
                        } finally {
                          setTranslatingFields(prev => ({ ...prev, [targetKey]: false }));
                        }
                      }}
                      className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
                      placeholder={language === 'ca' ? "Ex: Talla d'Armilla" : "Ex: Talla de Chaleco"}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-zinc-500 uppercase font-mono font-bold mb-1">
                      {language === 'ca' ? "Opcions de selecció (Separades per comes) *" : "Opciones de selección (Separadas por comas) *"}
                    </label>
                    <input 
                      type="text"
                      value={linia.opcions.join(', ')}
                      onChange={(e) => {
                        const vals = e.target.value.split(',').map(s => s.trim());
                        handleUpdateLiniaUniforme(linia.id, { opcions: vals });
                      }}
                      className="w-full bg-white border border-zinc-250 focus:border-[#ff0090] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none"
                      placeholder="XS, S, M, L, XL, XXL..."
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-zinc-100 mt-2">
                    <div className="flex items-center gap-2">
                      <input 
                        type="checkbox"
                        id={`check-qty-${linia.id}`}
                        checked={!!linia.requeixQuantitat}
                        onChange={(e) => handleUpdateLiniaUniforme(linia.id, { requeixQuantitat: e.target.checked })}
                        className="rounded text-fuchsia-600 focus:ring-fuchsia-500 h-4 w-4 border-zinc-300 cursor-pointer"
                      />
                      <label htmlFor={`check-qty-${linia.id}`} className="text-zinc-700 text-xs font-bold select-none cursor-pointer">
                        {language === 'ca' 
                          ? "Permet escollir quantitat de marxandatge/material" 
                          : "Permitir elegir cantidad de merchandising/material"}
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <input 
                        type="checkbox"
                        id={`check-opcional-${linia.id}`}
                        checked={linia.opcional !== undefined ? !!linia.opcional : (linia.armilla_opcional !== undefined ? !!linia.armilla_opcional : !!armillaOpcional)}
                        onChange={(e) => {
                          const isChecked = e.target.checked;
                          handleUpdateLiniaUniforme(linia.id, { opcional: isChecked, armilla_opcional: isChecked });
                          setArmillaOpcional(isChecked);
                        }}
                        className="rounded text-fuchsia-600 focus:ring-fuchsia-500 h-4 w-4 border-zinc-300 cursor-pointer"
                      />
                      <label htmlFor={`check-opcional-${linia.id}`} className="text-zinc-700 text-xs font-bold select-none cursor-pointer">
                        {language === 'ca' 
                          ? "¿Permetre que l'usuari triï si vol aquest producte?" 
                          : "¿Permitir que el usuario elija si quiere este producto?"}
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <label className="text-zinc-700 text-xs font-bold select-none whitespace-nowrap">
                          {language === 'ca' ? "Preu Venda:" : "Precio Venta:"}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={linia.preu || 0}
                            onChange={(e) => handleUpdateLiniaUniforme(linia.id, { preu: parseFloat(e.target.value) || 0 })}
                            className="w-20 bg-white border border-zinc-250 focus:border-[#ff0090] rounded-lg px-2 py-1 text-xs font-mono font-bold text-right"
                          />
                          <span className="absolute right-2 top-1.5 text-[10px] font-bold text-zinc-400">€</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <label className="text-zinc-700 text-xs font-bold select-none whitespace-nowrap">
                          {language === 'ca' ? "Preu Lloguer:" : "Precio Alquiler:"}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={linia.preuLloguer || 0}
                            onChange={(e) => handleUpdateLiniaUniforme(linia.id, { preuLloguer: parseFloat(e.target.value) || 0 })}
                            className="w-20 bg-white border border-zinc-250 focus:border-sky-500 rounded-lg px-2 py-1 text-xs font-mono font-bold text-right"
                          />
                          <span className="absolute right-2 top-1.5 text-[10px] font-bold text-zinc-400">€</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-zinc-700 text-xs font-bold select-none whitespace-nowrap">
                          {language === 'ca' ? "Fiança:" : "Fianza:"}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={linia.fianca || 0}
                            onChange={(e) => handleUpdateLiniaUniforme(linia.id, { fianca: parseFloat(e.target.value) || 0 })}
                            className="w-20 bg-white border border-zinc-250 focus:border-amber-500 rounded-lg px-2 py-1 text-xs font-mono font-bold text-right"
                          />
                          <span className="absolute right-2 top-1.5 text-[10px] font-bold text-zinc-400">€</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {liniisUniforme.length === 0 && (
                <div className="text-center py-6 border-2 border-dashed border-zinc-200 rounded-2xl bg-zinc-50/50">
                  <p className="text-xs text-zinc-400 italic">
                    {language === 'ca' ? "No hi ha cap línia de talles/productes configurada." : "No hay ninguna línea de tallas/productos configurada."}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleAddLiniaUniforme}
                className="w-full py-3 border-2 border-dashed border-zinc-200 hover:border-[#ff0090] text-zinc-500 hover:text-[#ff0090] text-xs font-bold rounded-2xl transition flex items-center justify-center gap-1.5 cursor-pointer bg-white"
              >
                <Plus size={14} /> {language === 'ca' ? "Afegir línia de productes/talles" : "Añadir línea de productos/tallas"}
              </button>
            </div>
          </div>

          {/* Gestor d'Avisos i Xarxes Card - Enhanced Multi-resource Communicator */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-sm space-y-6">
            <div className="border-b border-zinc-100 pb-3 flex justify-between items-center flex-wrap gap-2">
              <h3 className="font-sans font-black text-sm text-zinc-900 uppercase tracking-wider flex items-center gap-2 mb-0">
                <Megaphone size={16} className="text-[#ff0090]" /> {language === 'ca' ? "Gestor de Comunicacions, Vídeos i Notes Oficials" : "Gestor de Comunicaciones, Vídeos y Notas Oficiales"}
              </h3>
              <span className="text-[10px] bg-[#ff0090]/10 text-[#ff0090] border border-[#ff0090]/20 rounded-full px-2 py-0.5 font-bold uppercase font-mono">
                {language === 'ca' ? "Multidifusió Activa" : "Multidifusión Activa"}
              </span>
            </div>

            {/* List and delete existing posts */}
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {newsList.map((post) => (
                <div 
                  key={post.id} 
                  className={`p-4 rounded-2xl border transition-all flex justify-between items-start gap-4 ${
                    post.ressaltat || post.tipus === 'alerta'
                      ? 'bg-fuchsia-50/50 border-fuchsia-350 shadow-sm'
                      : 'bg-zinc-50 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  <div className="space-y-1 overflow-hidden min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-zinc-900">{post.usuari}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-650 uppercase font-bold tracking-tight">
                        {post.tipus || 'normal'}
                      </span>
                      {(post.ressaltat || post.tipus === 'alerta') && (
                        <span className="text-[8px] font-mono bg-red-600 text-white font-extrabold px-1.5 rounded animate-pulse">
                          {language === 'ca' ? "ALT RESSALTAT" : "ALTO DESTACADO"}
                        </span>
                      )}
                    </div>
                    {post.titol && <p className="font-sans font-bold text-xs text-zinc-800 uppercase tracking-tight mb-0.5 mt-1">{post.titol}</p>}
                    <p className="text-zinc-650 text-xs truncate max-w-lg mb-0 leading-normal">{post.text}</p>
                    {post.videoUrl && <p className="text-[9px] text-[#ff0090] font-mono truncate mb-0 mt-0.5">🎥 {post.videoUrl}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveNewsPost(post.id)}
                    className="p-1.5 bg-zinc-200/60 hover:bg-zinc-250 text-zinc-700 hover:text-red-600 rounded-lg transition shrink-0 self-center cursor-pointer"
                    title={language === 'ca' ? "Eliminar publicació" : "Eliminar publicación"}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {newsList.length === 0 && (
                <p className="text-zinc-400 text-xs italic text-center py-4 mb-0">
                  {language === 'ca' ? "No hi ha publicacions ni avisos públics editats." : "No hay publicaciones ni avisos públicos editados."}
                </p>
              )}
            </div>

            {/* Add new post form */}
            <div className="p-5 bg-zinc-900 text-white rounded-2xl border border-zinc-800 space-y-4">
              <span className="block font-sans font-black text-xs text-[#ff0090] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-zinc-800">
                <Plus size={14} /> {language === 'ca' ? "Redactar nou Recurs, Comunicat o Vídeo" : "Redactar nuevo Recurso, Comunicado o Vídeo"}
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs font-sans text-black">
                {/* 1. Origin / Channel type */}
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Canal o Signatura" : "Canal o Firma"}
                  </label>
                  <select
                    value={newPostXarxa}
                    onChange={(e) => {
                      const val = e.target.value as 'instagram' | 'facebook' | 'entitat';
                      setNewPostXarxa(val);
                      if (val === 'entitat') {
                        setNewPostUsuari(language === 'ca' ? 'Associació Cultural El Tast' : 'Asociación Cultural El Tast');
                      } else if (val === 'instagram') {
                        setNewPostUsuari('@eltastvng');
                      } else {
                        setNewPostUsuari('El Tast Facebook');
                      }
                    }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none cursor-pointer focus:border-[#ff0090]"
                  >
                    <option value="entitat">{language === 'ca' ? "📢 Comunicat Ofic. d'Entitat" : "📢 Comunicado Ofic. de Entidad"}</option>
                    <option value="instagram">📸 Instagram Post</option>
                    <option value="facebook">👥 Facebook Post</option>
                  </select>
                </div>

                {/* 2. Sender name */}
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Signatura de l'Emissor" : "Firma del Emisor"}
                  </label>
                  <input
                    type="text"
                    value={newPostUsuari}
                    onChange={(e) => setNewPostUsuari(e.target.value)}
                    placeholder={language === 'ca' ? "Ex: Junta Directiva El Tast" : "Ej: Junta Directiva El Tast"}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white"
                  />
                </div>

                {/* 3. Resource Type */}
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Tipus de Contingut / Mitjà" : "Tipo de Contenido / Medio"}
                  </label>
                  <select
                    value={newPostTipus}
                    onChange={(e) => setNewPostTipus(e.target.value as 'normal' | 'video' | 'nota' | 'alerta')}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none cursor-pointer focus:border-[#ff0090]"
                  >
                    <option value="normal">{language === 'ca' ? "Publicació Estàndard (Imatge)" : "Publicación Estándar (Imagen)"}</option>
                    <option value="video">{language === 'ca' ? "🎬 Vídeo Interactiu" : "🎬 Vídeo Interactivo"}</option>
                    <option value="nota">{language === 'ca' ? "📝 Nota Informativa / Recurs" : "📝 Nota Informativa / Recurso"}</option>
                    <option value="alerta">{language === 'ca' ? "🚨 Advertència / Alerta Urgent" : "🚨 Advertencia / Alerta Urgente"}</option>
                  </select>
                </div>

                {/* 4. Title / Subject of notice */}
                <div className="sm:col-span-2 text-black">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Títol o Assumpte destacat (Opcional)" : "Título o Asunto destacado (Opcional)"}
                  </label>
                  <input
                    type="text"
                    value={newPostTitol}
                    onChange={(e) => setNewPostTitol(e.target.value)}
                    placeholder={language === 'ca' ? "Ex: RECOLLIDA DE MATERIAL" : "Ej: RECOGIDA DE MATERIAL"}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white"
                  />
                </div>

                {/* 5. Sim Likes */}
                <div>
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Reaccions Simulades (Likes)" : "Reacciones Simuladas (Likes)"}
                  </label>
                  <input
                    type="number"
                    value={newPostLikes}
                    onChange={(e) => setNewPostLikes(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white"
                  />
                </div>

                {/* 6. Video Integration URL - Conditional */}
                {newPostTipus === 'video' && (
                  <div className="sm:col-span-3 bg-zinc-950 p-4 rounded-xl border border-zinc-850 space-y-2">
                    <label className="block text-[10px] text-amber-400 uppercase font-mono font-bold tracking-wider mb-1">
                      {language === 'ca' ? "Enllaç de Vídeo (YouTube, Vimeo, o MP4 complet)" : "Enlace de Vídeo (YouTube, Vimeo, o MP4 completo)"}
                    </label>
                    <input
                      type="text"
                      value={newPostVideoUrl}
                      onChange={(e) => setNewPostVideoUrl(e.target.value)}
                      placeholder={language === 'ca' ? "Ex: https://www.youtube.com/watch?v=dQw4w9WgXcQ" : "Ej: https://www.youtube.com/watch?v=dQw4w9WgXcQ"}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 placeholder-zinc-650"
                    />
                    <p className="text-[10px] text-zinc-500 font-sans italic mb-0">
                      {language === 'ca' ? "La plataforma transformarà enllaços de YouTube en reproductors dinàmics integrats." : "La plataforma transformará enlaces de YouTube en reproductores dinámicos integrados."}
                    </p>
                  </div>
                )}

                {/* 7. Image attachment URL - Conditional for non-video */}
                {newPostTipus !== 'video' && (
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                      {language === 'ca' ? "URL de la foto o infografia adjunta (Opcional)" : "URL de la foto o infografía adjunta (Opcional)"}
                    </label>
                    <input
                      type="text"
                      value={newPostImatge}
                      onChange={(e) => setNewPostImatge(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white placeholder-zinc-750"
                    />
                  </div>
                )}

                {/* 8. Text content body */}
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Cos del Text del Comunicat *" : "Cuerpo del Texto del Comunicado *"}
                  </label>
                  <textarea
                    value={newPostText}
                    onChange={(e) => setNewPostText(e.target.value)}
                    placeholder={language === 'ca' ? "Escriu les directrius, explicacions de les notes o canvis que veurà l'usuari..." : "Escribe las directrices, explicaciones de las notas o cambios que verá el usuario..."}
                    rows={3}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white placeholder-zinc-600 font-sans"
                  />
                </div>

                {/* 9. Action action extern link url */}
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-zinc-400 uppercase font-mono font-bold tracking-wider mb-1">
                    {language === 'ca' ? "Enllaç d'Acció Extern (Opcional, documents, PDFs o webs)" : "Enlace de Acción Externo (Opcional, documentos, PDFs o webs)"}
                  </label>
                  <input
                    type="text"
                    value={newPostEnllacUrl}
                    onChange={(e) => setNewPostEnllacUrl(e.target.value)}
                    placeholder="https://web-entitat.com/normativa-pdf"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#ff0090] text-white placeholder-zinc-750"
                  />
                </div>

                {/* 10. Eye-catching Urgent Highlight Blinker Switch! */}
                <div className="flex items-center justify-between p-3.5 bg-zinc-950/60 rounded-xl border border-zinc-800 sm:col-span-1 self-end">
                  <div className="space-y-0.5">
                    <span className="block text-[9px] text-fuchsia-450 uppercase font-mono font-black tracking-widest">
                      {language === 'ca' ? "CRIDAR L'ATENCIÓ?" : "¿LLAMAR LA ATENCIÓN?"}
                    </span>
                    <span className="block text-[8px] text-zinc-500 font-sans leading-none">
                      {language === 'ca' ? "Ressaltat amb ràfega de colors" : "Destacado con ráfaga de colores"}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={newPostRessaltat}
                    onChange={(e) => setNewPostRessaltat(e.target.checked)}
                    className="w-4 h-4 rounded text-[#ff0090] focus:ring-0 accent-[#ff0090] bg-zinc-950 border-zinc-800 cursor-pointer text-xs"
                  />
                </div>
              </div>

              <div className="text-right pt-2">
                <button
                  type="button"
                  onClick={handleAddNewsPost}
                  className="bg-[#ff0090] hover:bg-[#ff0090]/90 text-black font-extrabold text-xs px-5 py-2.5 rounded-xl transition shadow-lg shadow-[#ff0090]/25 uppercase tracking-wide cursor-pointer"
                >
                  {language === 'ca' ? "Publicar Avis a la Web" : "Publicar Aviso en la Web"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showResetModal && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 backdrop-blur-md font-sans">
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-md w-full p-6 space-y-6 text-zinc-900 animate-in fade-in zoom-in-95 duration-200">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto text-xl">
                ⚠️
              </div>
              <h3 className="font-sans font-black text-lg text-zinc-900 uppercase tracking-wide">
                {language === 'ca' ? "Restablir de fàbrica?" : "¿Restablecer de fábrica?"}
              </h3>
              <p className="text-xs text-zinc-500 leading-relaxed font-semibold">
                {language === 'ca' 
                  ? "Esteu segurs que voleu restablir TOTS els preus, condicions, preguntes del qüestionari i personalització de la web a l'estat original? Això esborrarà qualsevol configuració feta i reiniciarà el servei." 
                  : "¿Está seguro de que desea restablecer TODOS los precios, condiciones, preguntas del cuestionario y personalización del sitio a su estado original? Esto borrará cualquier configuración realizada e iniciará de nuevo."}
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="flex-1 py-2.5 px-4 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                {language === 'ca' ? "Cancel·lar" : "Cancelar"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetModal(false);
                  if (onResetConfig) {
                    onResetConfig();
                  }
                }}
                className="flex-1 py-2.5 px-4 bg-red-600 text-white hover:bg-red-700 font-bold text-xs rounded-xl transition shadow cursor-pointer"
              >
                {language === 'ca' ? "Sí, restablir-ho tot" : "Sí, restablecer todo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSyncTestModal && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 backdrop-blur-md font-sans">
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-md w-full p-6 space-y-6 text-zinc-900 animate-in fade-in zoom-in-95 duration-200">
            <div className="text-center space-y-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto text-xl ${
                syncTestModalSuccess ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
              }`}>
                {syncTestModalSuccess ? '⚡' : '⚠️'}
              </div>
              <h3 className="font-sans font-black text-base text-zinc-900 uppercase tracking-wide">
                {language === 'ca' 
                  ? (syncTestModalSuccess ? "Petició enviada" : "Error de Connexió")
                  : (syncTestModalSuccess ? "Petición enviada" : "Error de Conexión")}
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed font-semibold text-left bg-zinc-50 border border-zinc-150 p-4 rounded-2xl whitespace-pre-wrap">
                {syncTestModalMessage}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowSyncTestModal(false)}
                className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-xl transition cursor-pointer text-center"
              >
                {language === 'ca' ? "Entès, ho comprovaré" : "Entendido, lo comprobaré"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showStaffModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <AdminStaffManagement
            onClose={() => setShowStaffModal(false)}
          />
        </div>
      )}
    </div>
  );
}
