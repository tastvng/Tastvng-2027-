/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Smartphone,
  CheckCircle,
  Camera,
  RotateCw,
  AlertTriangle,
  ArrowLeft,
  Zap,
  Check,
  Send,
  Keyboard,
  ShieldCheck,
  Square,
  X
} from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { supabase } from '../supabaseClient';
import { safeFetchJson } from '../utils/scannerSync';
import QrScanner from 'qr-scanner';

interface MobileRemoteScannerProps {
  syncKey: string;
  sessionId: string;
  mobileId?: string;
  mobileName?: string;
  onBack: () => void;
}

export default function MobileRemoteScanner({ 
  syncKey, 
  sessionId,
  mobileId = 'mob_1',
  mobileName = 'Mòbil 1',
  onBack 
}: MobileRemoteScannerProps) {
  const { language } = useLanguage();
  
  // Independent localStorage key per mobile session
  const STORAGE_KEY = `remote_scanner_session_${sessionId}`;

  // Connection states: 'connecting' | 'connected' | 'reconnecting' | 'expired' | 'disconnected' | 'error'
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'expired' | 'disconnected' | 'error'>('connecting');
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // HTTPS check (mandatory for getUserMedia on iOS and modern Android)
  const isHttps = typeof window !== 'undefined' && (
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );

  // Camera states (strictly user-gesture driven - never auto-initiated on mount)
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [isRequestingCamera, setIsRequestingCamera] = useState<boolean>(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState(false);
  const [isScanning, setIsScanning] = useState(true);
  const [hasFlash, setHasFlash] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [cameras, setCameras] = useState<QrScanner.Camera[]>([]);
  const [activeCameraIndex, setActiveCameraIndex] = useState(0);
  const [showScanTip, setShowScanTip] = useState(false);

  // Transmission states: 'ready' | 'transmitting' | 'success' | 'error'
  const [transmitStatus, setTransmitStatus] = useState<'ready' | 'transmitting' | 'success' | 'error'>('ready');
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scannedCount, setScannedCount] = useState(0);
  const [scanErrorMessage, setScanErrorMessage] = useState<string | null>(null);
  const [scanResultBanner, setScanResultBanner] = useState<{
    found: boolean;
    nombre: string | null;
    code: string;
  } | null>(null);

  // Cooldown tracker to avoid re-scanning the exact same code repeatedly
  const lastScannedCodeRef = useRef<string | null>(null);
  const lastScannedTimeRef = useRef<number>(0);

  // Manual fallback input
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const isComponentMounted = useRef(true);
  const realtimeChannelRef = useRef<any>(null);
  const realtimeSubscribedRef = useRef<boolean>(false);
  const isScanningRef = useRef<boolean>(true);
  const cameraActiveRef = useRef<boolean>(false);
  const languageRef = useRef(language);
  const pendingAckScanIdRef = useRef<string | null>(null);
  const ackReceivedScanIdsRef = useRef<Set<string>>(new Set());
  const ackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDecodedRef = useRef<(data: string) => void>(() => {});

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    isScanningRef.current = isScanning;
  }, [isScanning]);

  useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  // Show positioning/lighting tip if camera stays active & analyzing for 10s with no QR detected
  useEffect(() => {
    setShowScanTip(false);
    if (!cameraActive || !isScanning || transmitStatus !== 'ready') {
      return;
    }
    const tipTimer = setTimeout(() => {
      if (isComponentMounted.current && cameraActiveRef.current && isScanningRef.current) {
        setShowScanTip(true);
      }
    }, 10000);
    return () => clearTimeout(tipTimer);
  }, [cameraActive, isScanning, transmitStatus, scannedCount]);

  const scheduleResumeScanning = (delayMs: number) => {
    if (resumeTimeoutRef.current) {
      clearTimeout(resumeTimeoutRef.current);
    }
    resumeTimeoutRef.current = setTimeout(() => {
      if (!isComponentMounted.current) return;
      setScanResultBanner(null);
      setScanErrorMessage(null);
      setTransmitStatus('ready');
      setIsScanning(true);
      isScanningRef.current = true;
      if (cameraActiveRef.current && scannerRef.current) {
        scannerRef.current.start().catch(() => {});
      }
    }, delayMs);
  };

  // Save mobile session metadata in independent localStorage key
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        sessionId,
        syncKey,
        mobileId,
        mobileName,
        lastActive: Date.now()
      }));
    } catch (e) {}
  }, [STORAGE_KEY, sessionId, syncKey, mobileId, mobileName]);

  // 1. Establish session connection with Supabase Realtime (primary) and /api/scanner (fallback)
  useEffect(() => {
    isComponentMounted.current = true;
    realtimeSubscribedRef.current = false;
    let heartbeatInterval: ReturnType<typeof setInterval> | null = null;

    console.log('[MOBILE SCANNER] session received', { sessionId, syncKey, mobileId, mobileName });

    // Best-effort serverless registration fallback (never overrides an active Realtime connection)
    async function initSessionFallback() {
      try {
        await safeFetchJson<any>('/api/scanner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'mobile_connect',
            sessionId,
            syncKey,
            mobileId,
            mobileName
          })
        });
      } catch {
        // silent fallback
      }
    }

    setConnectionStatus('connecting');
    initSessionFallback();

    // Setup Supabase Realtime Channel (source of truth for connection, heartbeat, ack & result)
    if (supabase) {
      try {
        const channel = supabase.channel(`remote-scanner:${sessionId}`, {
          config: { broadcast: { self: false } }
        });
        realtimeChannelRef.current = channel;

        channel
          .on('broadcast', { event: 'disconnect_mobile' }, (msg: any) => {
            if (!isComponentMounted.current) return;
            const targetSession = msg?.payload?.sessionId;
            const targetMobile = msg?.payload?.mobileId;
            if (!targetSession || targetSession === sessionId || targetMobile === mobileId) {
              console.log('[MOBILE SCANNER] Received disconnect from PC');
              if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
                heartbeatInterval = null;
              }
              realtimeSubscribedRef.current = false;
              setConnectionStatus('disconnected');
              stopCamera();
            }
          })
          .on('broadcast', { event: 'scan_ack' }, (msg: any) => {
            if (!isComponentMounted.current) return;
            const payload = msg?.payload;
            const ackScanId = payload?.scanId;
            if (!ackScanId || !payload?.received) return;

            ackReceivedScanIdsRef.current.add(ackScanId);
            if (ackReceivedScanIdsRef.current.size > 200) {
              const first = Array.from(ackReceivedScanIdsRef.current).slice(0, 50);
              first.forEach(id => ackReceivedScanIdsRef.current.delete(id));
            }

            if (pendingAckScanIdRef.current === ackScanId) {
              if (ackTimeoutRef.current) {
                clearTimeout(ackTimeoutRef.current);
                ackTimeoutRef.current = null;
              }
              pendingAckScanIdRef.current = null;
              setScanErrorMessage(null);
              setTransmitStatus('success');
              setScannedCount(prev => prev + 1);
              // Safety resume in case scan_result is delayed; scan_result resets this to 2s
              scheduleResumeScanning(2500);
            }
          })
          .on('broadcast', { event: 'scan_result' }, (msg: any) => {
            if (!isComponentMounted.current) return;
            const payload = msg?.payload;
            if (!payload) return;
            const resScanId = payload.scanId;

            if (resScanId && pendingAckScanIdRef.current === resScanId) {
              if (ackTimeoutRef.current) {
                clearTimeout(ackTimeoutRef.current);
                ackTimeoutRef.current = null;
              }
              pendingAckScanIdRef.current = null;
              if (!ackReceivedScanIdsRef.current.has(resScanId)) {
                ackReceivedScanIdsRef.current.add(resScanId);
                setScannedCount(prev => prev + 1);
              }
            }

            setScanErrorMessage(null);
            setScanResultBanner({
              found: Boolean(payload.found),
              nombre: payload.nombre || null,
              code: String(payload.code || '')
            });
            setTransmitStatus(payload.found ? 'success' : 'error');
            scheduleResumeScanning(2000);
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              realtimeSubscribedRef.current = true;
              channel.send({
                type: 'broadcast',
                event: 'mobile_status',
                payload: { 
                  status: 'movil_conectado', 
                  syncKey, 
                  sessionId, 
                  mobileId,
                  mobileName,
                  timestamp: Date.now() 
                }
              }).catch(() => {});

              // Send Realtime heartbeat every 15 seconds while subscribed
              if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
              }
              heartbeatInterval = setInterval(() => {
                if (!isComponentMounted.current || !realtimeSubscribedRef.current) return;
                channel.send({
                  type: 'broadcast',
                  event: 'heartbeat',
                  payload: {
                    sessionId,
                    syncKey,
                    mobileId,
                    mobileName,
                    timestamp: Date.now()
                  }
                }).catch(() => {});
              }, 15000);

              console.log('[MOBILE SCANNER] mobile connected (Realtime)', { sessionId, syncKey, mobileId });
              if (isComponentMounted.current) {
                setConnectionStatus('connected');
                setConnectionError(null);
              }
            } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
              realtimeSubscribedRef.current = false;
              if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
                heartbeatInterval = null;
              }
              if (isComponentMounted.current) {
                setConnectionStatus(prev => (prev === 'disconnected' ? 'disconnected' : 'reconnecting'));
              }
            }
          });
      } catch (e) {
        console.warn('Realtime channel subscription error:', e);
      }
    }

    return () => {
      isComponentMounted.current = false;
      realtimeSubscribedRef.current = false;
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (ackTimeoutRef.current) clearTimeout(ackTimeoutRef.current);
      if (resumeTimeoutRef.current) clearTimeout(resumeTimeoutRef.current);
      stopCamera();
      const channel = realtimeChannelRef.current;
      if (channel && supabase) {
        try {
          if (channel.state === 'joined') {
            channel.send({
              type: 'broadcast',
              event: 'mobile_status',
              payload: { 
                status: 'movil_desconectado', 
                syncKey, 
                sessionId,
                mobileId,
                timestamp: Date.now() 
              }
            }).catch(() => {});
          }
          supabase.removeChannel(channel);
        } catch (e) {
          // silent cleanup
        } finally {
          realtimeChannelRef.current = null;
        }
      }
    };
  }, [sessionId, syncKey, mobileId, mobileName]);

  // 2. Camera Handling via Nimiq QrScanner (Exclusively initiated via explicit user click/tap)
  const startCamera = async () => {
    if (connectionStatus !== 'connected') {
      return;
    }

    setCameraError(null);
    setIsPermissionDenied(false);
    setShowScanTip(false);
    setIsRequestingCamera(true);

    // Stop & destroy any existing scanner instance
    stopCamera();

    try {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        throw new Error(
          language === 'ca'
            ? "La càmera requereix una connexió HTTPS segura."
            : "La cámara requiere una conexión HTTPS segura."
        );
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          language === 'ca'
            ? "Aquest navegador no permet càmera. Obre l'aplicació a Chrome o Safari utilitzant HTTPS."
            : "Este navegador no permite cámara. Abre la aplicación en Chrome o Safari usando HTTPS."
        );
      }

      if (!videoRef.current) {
        throw new Error(
          language === 'ca'
            ? "No s'ha pogut inicialitzar el vídeo de la càmera."
            : "No se ha podido inicializar el vídeo de la cámara."
        );
      }

      const scanner = new QrScanner(
        videoRef.current,
        (result) => {
          onDecodedRef.current(result.data);
        },
        {
          preferredCamera: 'environment',
          highlightScanRegion: true,
          highlightCodeOutline: true,
          maxScansPerSecond: 8,
          returnDetailedScanResult: true,
        }
      );
      scanner.setInversionMode('both');
      scannerRef.current = scanner;

      await scanner.start();

      if (!isComponentMounted.current) {
        scanner.stop();
        scanner.destroy();
        scannerRef.current = null;
        return;
      }

      cameraActiveRef.current = true;
      isScanningRef.current = true;
      setHasCameraPermission(true);
      setCameraActive(true);
      setIsScanning(true);

      // Detect flash capability
      try {
        const flashSupported = await scanner.hasFlash();
        if (isComponentMounted.current) {
          setHasFlash(flashSupported);
          setFlashOn(flashSupported ? scanner.isFlashOn() : false);
        }
      } catch {
        if (isComponentMounted.current) {
          setHasFlash(false);
          setFlashOn(false);
        }
      }

      // Detect multiple cameras for quick switching
      try {
        const availableCameras = await QrScanner.listCameras(true);
        if (isComponentMounted.current) {
          setCameras(availableCameras);
          const videoTrack = (videoRef.current?.srcObject as MediaStream | null)?.getVideoTracks?.()[0];
          const activeDeviceId = videoTrack?.getSettings?.()?.deviceId;
          const foundIdx = activeDeviceId
            ? availableCameras.findIndex((c) => c.id === activeDeviceId)
            : availableCameras.findIndex((c) => /back|rear|environment|trasera/i.test(c.label));
          setActiveCameraIndex(foundIdx >= 0 ? foundIdx : 0);
        }
      } catch {
        if (isComponentMounted.current) {
          setCameras([]);
        }
      }
    } catch (err: any) {
      console.error('Camera activation error:', err);
      if (scannerRef.current) {
        try { scannerRef.current.stop(); } catch (e) {}
        try { scannerRef.current.destroy(); } catch (e) {}
        scannerRef.current = null;
      }
      cameraActiveRef.current = false;
      setCameraActive(false);
      setHasCameraPermission(false);
      setHasFlash(false);
      setFlashOn(false);

      const errName = typeof err === 'string' ? err : err?.name || '';
      const errMsgStr = typeof err === 'string' ? err : err?.message || '';

      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        /permission|denied|not allowed/i.test(errMsgStr)
      ) {
        setIsPermissionDenied(true);
        setCameraError(
          language === 'ca'
            ? "Permís de càmera denegat. Activa'l a la configuració del navegador."
            : "Permiso de cámara denegado. Actívalo en los ajustes del navegador."
        );
      } else if (
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError' ||
        /camera not found|no camera/i.test(errMsgStr)
      ) {
        setIsPermissionDenied(false);
        setCameraError(
          language === 'ca'
            ? "No s'ha trobat cap càmera."
            : "No se ha encontrado ninguna cámara."
        );
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setIsPermissionDenied(false);
        setCameraError(
          language === 'ca'
            ? "La càmera està ocupada per una altra aplicació o bloquejada pel sistema."
            : "La cámara está ocupada por otra aplicación o bloqueada por el sistema."
        );
      } else if (errName === 'SecurityError' || /https|secure/i.test(errMsgStr)) {
        setIsPermissionDenied(false);
        setCameraError(
          language === 'ca'
            ? "La càmera requereix una connexió HTTPS segura."
            : "La cámara requiere una conexión HTTPS segura."
        );
      } else if (errName === 'AbortError') {
        setIsPermissionDenied(false);
        setCameraError(
          language === 'ca'
            ? "Inicialització de la càmera interrompuda. Torna-ho a provar."
            : "Inicialización de la cámara interrumpida. Vuelve a intentarlo."
        );
      } else {
        setIsPermissionDenied(false);
        setCameraError(
          errMsgStr || (language === 'ca' 
            ? "No s'ha pogut iniciar la càmera." 
            : "No se ha podido iniciar la cámara.")
        );
      }
    } finally {
      setIsRequestingCamera(false);
    }
  };

  const stopCamera = () => {
    if (scannerRef.current) {
      try { scannerRef.current.stop(); } catch (e) {}
      try { scannerRef.current.destroy(); } catch (e) {}
      scannerRef.current = null;
    }
    cameraActiveRef.current = false;
    setCameraActive(false);
    setHasFlash(false);
    setFlashOn(false);
    setShowScanTip(false);
  };

  const handleToggleFlash = async () => {
    const scanner = scannerRef.current;
    if (!scanner || !hasFlash) return;
    try {
      await scanner.toggleFlash();
      setFlashOn(scanner.isFlashOn());
    } catch (e) {
      console.warn('Flash toggle error:', e);
    }
  };

  const handleSwitchCamera = async () => {
    const scanner = scannerRef.current;
    if (!scanner || cameras.length < 2) return;
    const nextIdx = (activeCameraIndex + 1) % cameras.length;
    const nextCam = cameras[nextIdx];
    if (!nextCam) return;
    try {
      await scanner.setCamera(nextCam.id);
      setActiveCameraIndex(nextIdx);
      const flashSupported = await scanner.hasFlash().catch(() => false);
      if (isComponentMounted.current) {
        setHasFlash(flashSupported);
        setFlashOn(flashSupported ? scanner.isFlashOn() : false);
      }
    } catch (e) {
      console.warn('Switch camera error:', e);
    }
  };

  // 3. Clean decoded QR payload (URL or plain tracking code)
  const onDecoded = (data: string) => {
    if (!data || !data.trim() || !isScanningRef.current) return;
    let cleanCode = data.trim();

    // Extract tracking code or ID if formatted as URL query string
    if (cleanCode.includes('://') || cleanCode.includes('?')) {
      try {
        const urlObj = new URL(cleanCode);
        const extracted = urlObj.searchParams.get('codi') || 
          urlObj.searchParams.get('code') || 
          urlObj.searchParams.get('id');
        if (extracted) {
          cleanCode = extracted;
        } else {
          const parts = urlObj.pathname.split('/').filter(Boolean);
          if (parts.length > 0) cleanCode = parts[parts.length - 1];
        }
      } catch (e) {}
    }

    if (cleanCode) {
      setShowScanTip(false);
      handleCodeScanned(cleanCode, false);
    }
  };

  onDecodedRef.current = onDecoded;

  // 4. Send scanned code to Desktop PC
  const handleCodeScanned = async (codeToTransmit: string, isManual: boolean = false) => {
    if (!codeToTransmit) return;
    if (!isManual && !isScanningRef.current) return;

    // Fast anti-double-scan debounce for identical QR within 1.5s
    const now = Date.now();
    if (!isManual && lastScannedCodeRef.current === codeToTransmit && (now - lastScannedTimeRef.current < 1500)) {
      return;
    }
    lastScannedCodeRef.current = codeToTransmit;
    lastScannedTimeRef.current = now;

    // Generate unique scanId for reliable deduplication & ack on PC
    const scanId = `scan_${now}_${Math.random().toString(36).substring(2, 7)}`;

    if (ackTimeoutRef.current) {
      clearTimeout(ackTimeoutRef.current);
      ackTimeoutRef.current = null;
    }
    if (resumeTimeoutRef.current) {
      clearTimeout(resumeTimeoutRef.current);
      resumeTimeoutRef.current = null;
    }

    // Pause scanner without stopping the camera stream while transmitting
    if (scannerRef.current && cameraActiveRef.current) {
      try {
        scannerRef.current.pause().catch(() => {});
      } catch (e) {}
    }

    setShowScanTip(false);
    setScanResultBanner(null);
    setScanErrorMessage(null);
    setIsScanning(false);
    isScanningRef.current = false;
    setTransmitStatus('transmitting');
    setLastScannedCode(codeToTransmit);
    pendingAckScanIdRef.current = scanId;

    // Haptic feedback if available on smartphone
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([80, 40, 80]);
      } catch (e) {}
    }

    // Audio beep
    playBeepSound();

    // 4-second timeout waiting for Realtime scan_ack from PC
    ackTimeoutRef.current = setTimeout(() => {
      if (!isComponentMounted.current) return;
      if (pendingAckScanIdRef.current === scanId && !ackReceivedScanIdsRef.current.has(scanId)) {
        pendingAckScanIdRef.current = null;
        setScanResultBanner(null);
        setScanErrorMessage(
          languageRef.current === 'ca'
            ? "L'ordinador no ha rebut el codi. Torna a escanejar."
            : "El ordenador no ha recibido el código. Vuelve a escanear."
        );
        setTransmitStatus('error');
        scheduleResumeScanning(2500);
      }
    }, 4000);

    console.log('[MOBILE SCANNER] QR code sent', { codeToTransmit, mobileId, scanId });

    // a) Broadcast via Supabase Realtime for instant zero-latency delivery
    if (realtimeChannelRef.current) {
      realtimeChannelRef.current.send({
        type: 'broadcast',
        event: 'scanned_code',
        payload: {
          code: codeToTransmit,
          syncKey,
          sessionId,
          mobileId,
          mobileName,
          scanId,
          timestamp: now
        }
      }).catch(() => {});
    }

    // b) Send via Serverless Session API strictly as silent fallback (its error never overrides scan_ack)
    safeFetchJson<any>('/api/scanner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'mobile_scan',
        sessionId,
        syncKey,
        mobileId,
        mobileName,
        scanId,
        code: codeToTransmit
      })
    }).catch(() => {});
  };

  const handleDisconnectMobile = async () => {
    stopCamera();
    try {
      if (realtimeChannelRef.current) {
        realtimeChannelRef.current.send({
          type: 'broadcast',
          event: 'mobile_status',
          payload: { 
            status: 'movil_desconectado', 
            syncKey, 
            sessionId,
            mobileId,
            timestamp: Date.now() 
          }
        }).catch(() => {});
      }
      await safeFetchJson<any>('/api/scanner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mobile_disconnect',
          sessionId,
          syncKey,
          mobileId
        })
      });
    } catch (e) {}
    onBack();
  };

  const playBeepSound = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) {}
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.replace(/\s+/g, '').toUpperCase();
    if (!cleaned) return;
    setManualCode('');
    setShowManualInput(false);
    handleCodeScanned(cleaned, true);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col justify-between font-sans selection:bg-[#ff0090] select-none" id="mobile-remote-scanner-root">
      {/* Top Navigation Bar */}
      <header className="bg-zinc-900 border-b border-zinc-800 p-3.5 flex items-center justify-between sticky top-0 z-30 shadow-md">
        <button 
          onClick={handleDisconnectMobile}
          className="py-1.5 px-2.5 text-zinc-400 hover:text-white flex items-center gap-1.5 font-bold text-xs bg-zinc-800/80 rounded-xl transition"
          id="btn-mobile-exit"
        >
          <ArrowLeft size={15} /> {language === 'ca' ? 'Tancar' : 'Cerrar'}
        </button>

        <div className="text-center flex-1 px-2">
          <div className="flex items-center justify-center gap-1.5">
            <span className="font-mono text-[9px] text-[#ff0090] tracking-widest uppercase font-bold">
              {mobileName}
            </span>
            <span className="text-zinc-600 text-[9px]">•</span>
            <span className="font-mono text-[9px] text-zinc-400 font-bold">
              {syncKey}
            </span>
          </div>
          <h1 className="text-xs font-black tracking-tight text-white uppercase flex items-center justify-center gap-1 mt-0.5">
            {language === 'ca' ? "Escàner QR mòbil" : "Escáner QR móvil"}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleDisconnectMobile}
          className="py-1.5 px-2.5 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/40 rounded-xl text-[11px] font-bold transition flex items-center gap-1"
          id="btn-disconnect-mobile-top"
          title={language === 'ca' ? "Desconnectar mòbil" : "Desconectar móvil"}
        >
          <X size={13} />
          <span className="hidden sm:inline">{language === 'ca' ? 'Desconnectar' : 'Desconectar'}</span>
        </button>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-md mx-auto w-full p-4 flex flex-col justify-between space-y-4">
        
        {/* HTTPS check warning if accessed over insecure HTTP */}
        {!isHttps && (
          <div className="bg-amber-950/70 border border-amber-500/40 p-3 rounded-2xl text-amber-200 text-xs flex items-start gap-2.5">
            <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                {language === 'ca' ? "Connexió no segura (HTTP)" : "Conexión no segura (HTTP)"}
              </p>
              <p className="text-[11px] opacity-90 mt-0.5">
                {language === 'ca' 
                  ? "iOS Safari i Google Chrome requereixen connexió HTTPS per permetre l'ús de la càmera." 
                  : "iOS Safari y Google Chrome requieren conexión HTTPS para permitir el uso de la cámara."}
              </p>
            </div>
          </div>
        )}

        {/* Connection status banner */}
        <div className={`rounded-2xl border p-3.5 flex items-center gap-3 transition-colors ${
          connectionStatus === 'connected' ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300' :
          connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? 'bg-amber-950/30 border-amber-500/30 text-amber-300' :
          'bg-rose-950/30 border-rose-500/30 text-rose-300'
        }`} id="mobile-connection-status-card">
          <div className={`p-2.5 rounded-xl ${
            connectionStatus === 'connected' ? 'bg-emerald-500/20 text-emerald-400' :
            connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? 'bg-amber-500/20 text-amber-400' :
            'bg-rose-500/20 text-rose-400'
          }`}>
            <Smartphone size={22} className={connectionStatus === 'connected' ? '' : 'animate-pulse'} />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-[11px] uppercase tracking-wide opacity-80 flex items-center justify-between">
              <span>{language === 'ca' ? "Estat de connexió amb el PC" : "Estado de conexión con el PC"}</span>
              <span className="font-mono text-[10px] text-zinc-400 lowercase">{mobileName}</span>
            </h3>
            <p className="text-xs font-black mt-0.5 flex items-center gap-1.5 font-sans">
              {connectionStatus === 'connected' && (
                <>
                  <Check size={14} className="stroke-[3] text-emerald-400" />
                  {language === 'ca' ? "Mòbil connectat a l'ordinador" : "Móvil conectado al ordenador"}
                </>
              )}
              {connectionStatus === 'connecting' && (
                <>
                  <RotateCw size={14} className="animate-spin text-amber-400" />
                  {language === 'ca' ? "Connectant a la sessió..." : "Conectando a la sesión..."}
                </>
              )}
              {connectionStatus === 'reconnecting' && (
                <>
                  <RotateCw size={14} className="animate-spin text-amber-400" />
                  {language === 'ca' ? "Reconnectant amb el PC..." : "Reconectando con el PC..."}
                </>
              )}
              {connectionStatus === 'disconnected' && (
                <>
                  <AlertTriangle size={14} className="text-rose-400" />
                  {language === 'ca' ? "Mòbil desconnectat" : "Móvil desconectado"}
                </>
              )}
              {connectionStatus === 'expired' && (
                <>
                  <AlertTriangle size={14} className="text-rose-400" />
                  {language === 'ca' ? "Sessió caducada" : "Sesión caducada"}
                </>
              )}
              {connectionStatus === 'error' && (
                <>
                  <AlertTriangle size={14} className="text-rose-400" />
                  {connectionError || (language === 'ca' ? "Error de connexió" : "Error de conexión")}
                </>
              )}
            </p>
          </div>
        </div>

        {/* Viewport & Camera Workflow States */}
        {connectionStatus === 'disconnected' ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center space-y-4 shadow-xl my-auto">
            <div className="w-16 h-16 rounded-full bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">
              <Smartphone size={32} />
            </div>
            <div>
              <h3 className="text-base font-black text-white uppercase tracking-tight">
                {language === 'ca' ? "Mòbil desconnectat" : "Móvil desconectado"}
              </h3>
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed max-w-xs mx-auto font-sans">
                {language === 'ca'
                  ? "Aquest terminal mòbil s'ha desconnectat. Podeu tornar-lo a connectar escanejant el codi QR del PC."
                  : "Este terminal móvil ha sido desconectado. Puede volver a conectarlo escaneando el código QR del PC."}
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-3 px-4 bg-[#ff0090] hover:bg-[#e0007e] text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow cursor-pointer"
              id="btn-reconnect-disconnected"
            >
              <Camera size={16} />
              {language === 'ca' ? "Tornar a començar" : "Volver a empezar"}
            </button>
          </div>
        ) : connectionStatus === 'expired' ? (
          <div className="bg-zinc-900 border border-rose-500/40 rounded-3xl p-6 text-center space-y-4 shadow-xl my-auto">
            <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle size={36} />
            </div>
            <div>
              <h3 className="text-base font-black text-white uppercase tracking-tight">
                {language === 'ca' ? "Sessió caducada" : "Sesión caducada"}
              </h3>
              <p className="text-xs text-zinc-400 mt-2 leading-relaxed max-w-xs mx-auto font-sans">
                {language === 'ca'
                  ? "Aquesta sessió ha caducat per seguretat o el codi QR ja no és vàlid. Demaneu a l'administrador del PC que generi un nou QR."
                  : "Esta sesión ha caducado por seguridad o el código QR ya no es válido. Pida al administrador del PC que genere un nuevo QR."}
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-3 px-4 bg-[#ff0090] hover:bg-[#e0007e] text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 shadow cursor-pointer"
              id="btn-scan-new-qr"
            >
              <Camera size={16} />
              {language === 'ca' ? "Tornar a escanear un QR nou" : "Volver a escanear un QR nuevo"}
            </button>
          </div>
        ) : (
          /* Live Camera Scanner Viewport */
          <div className="flex-1 flex flex-col justify-center items-center">
            {/* Scanner Box Container */}
            <div className="relative w-full max-w-[340px] aspect-square bg-zinc-900 rounded-3xl overflow-hidden border-2 border-zinc-800 shadow-2xl flex flex-col items-center justify-center">
              
              {/* Mandatory <video> element - always mounted in DOM */}
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                id="mobile-video-stream"
              />

              {/* Flash & Camera Switcher overlay buttons when camera is active */}
              {cameraActive && (hasFlash || cameras.length > 1) && (
                <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                  {hasFlash && (
                    <button
                      type="button"
                      onClick={handleToggleFlash}
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-base border shadow-lg transition cursor-pointer ${
                        flashOn
                          ? 'bg-amber-400 text-zinc-950 border-amber-300'
                          : 'bg-zinc-950/75 text-white border-zinc-700 hover:bg-zinc-900'
                      }`}
                      id="btn-toggle-flash"
                      title={language === 'ca' ? "Llanterna" : "Flash"}
                    >
                      🔦
                    </button>
                  )}
                  {cameras.length > 1 && (
                    <button
                      type="button"
                      onClick={handleSwitchCamera}
                      className="w-10 h-10 rounded-full bg-zinc-950/75 hover:bg-zinc-900 text-white border border-zinc-700 shadow-lg flex items-center justify-center transition cursor-pointer"
                      id="btn-switch-camera"
                      title={language === 'ca' ? "Canviar de càmera" : "Cambiar de cámara"}
                    >
                      <RotateCw size={16} />
                    </button>
                  )}
                </div>
              )}

              {/* Inactive, Requesting or Error Overlay directly INSIDE the scanner box */}
              {!cameraActive && (
                <div className="absolute inset-0 bg-zinc-950/92 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10 space-y-3 animate-in fade-in duration-150">
                  {isRequestingCamera ? (
                    <>
                      <div className="w-16 h-16 rounded-2xl bg-[#ff0090]/20 text-[#ff0090] flex items-center justify-center shadow-lg">
                        <RotateCw size={32} className="animate-spin" />
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-white uppercase tracking-tight">
                          {language === 'ca' ? "Sol·licitant permís de càmera..." : "Solicitando permiso de cámara..."}
                        </h4>
                        <p className="text-[11px] text-zinc-400 mt-1 font-sans">
                          {language === 'ca' ? "Premeu 'Permetre' a la finestra del navegador." : "Pulsa 'Permitir' en la ventana del navegador."}
                        </p>
                      </div>
                    </>
                  ) : cameraError ? (
                    <>
                      <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shadow">
                        <AlertTriangle size={30} className="animate-pulse" />
                      </div>
                      <div className="px-2">
                        <h4 className="font-black text-xs text-rose-300 uppercase tracking-wide">
                          {language === 'ca' ? "Error de càmera" : "Error de cámara"}
                        </h4>
                        <p className="text-xs text-zinc-300 mt-1 leading-snug font-sans max-w-[260px]">
                          {cameraError}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={startCamera}
                        className="mt-1 py-3 px-6 bg-[#ff0090] hover:bg-[#e0007e] active:scale-95 text-white font-black text-xs rounded-xl transition flex items-center gap-2 shadow-lg shadow-[#ff0090]/30 cursor-pointer uppercase tracking-wider"
                        id="btn-retry-camera"
                      >
                        <RotateCw size={14} />
                        {language === 'ca' ? "Reintentar càmera" : "Reintentar cámara"}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="w-16 h-16 rounded-2xl bg-[#ff0090]/15 text-[#ff0090] flex items-center justify-center shadow">
                        <Camera size={34} />
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-white uppercase tracking-tight">
                          {language === 'ca' ? "Prem Activar càmera" : "Pulsa Activar cámara"}
                        </h4>
                        <p className="text-xs text-zinc-400 mt-1 max-w-[230px] font-sans leading-relaxed">
                          {language === 'ca'
                            ? "Activa la càmera posterior per començar a escanejar comprovants QR."
                            : "Activa la cámara trasera para empezar a escanear comprobantes QR."}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={startCamera}
                        className="w-full py-3.5 px-5 bg-[#ff0090] hover:bg-[#e0007e] active:scale-[0.98] text-white font-black text-sm rounded-2xl transition flex items-center justify-center gap-2 shadow-lg shadow-[#ff0090]/30 cursor-pointer uppercase tracking-wider"
                        id="btn-activate-camera"
                      >
                        <Camera size={18} />
                        {language === 'ca' ? "Activar càmera" : "Activar cámara"}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Instant HUD Status Banner when Code is Transmitted / Result Received */}
              {scanResultBanner ? (
                <div className={`absolute inset-0 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 space-y-3 z-20 animate-in zoom-in-95 duration-150 ${
                  scanResultBanner.found ? 'bg-emerald-950/92' : 'bg-rose-950/92'
                }`}>
                  {scanResultBanner.found ? (
                    <>
                      <div className="w-16 h-16 rounded-full bg-emerald-500/25 text-emerald-300 flex items-center justify-center shadow-lg border border-emerald-400/50">
                        <CheckCircle size={38} />
                      </div>
                      <h4 className="font-black text-xl text-emerald-300 leading-tight px-2">
                        ✓ {scanResultBanner.nombre}
                      </h4>
                      {scanResultBanner.code && (
                        <p className="text-xs font-mono text-emerald-200/90 font-bold bg-emerald-900/60 px-3 py-1 rounded-lg border border-emerald-500/30">
                          {scanResultBanner.code}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="w-16 h-16 rounded-full bg-rose-500/25 text-rose-300 flex items-center justify-center shadow-lg border border-rose-400/50">
                        <AlertTriangle size={38} />
                      </div>
                      <h4 className="font-black text-lg text-rose-200 leading-tight px-2">
                        {language === 'ca'
                          ? `Codi no trobat: ${scanResultBanner.code}`
                          : `Código no encontrado: ${scanResultBanner.code}`}
                      </h4>
                    </>
                  )}
                </div>
              ) : transmitStatus === 'transmitting' ? (
                <div className="absolute inset-0 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 space-y-2 z-20 animate-in fade-in duration-100">
                  <RotateCw size={40} className="animate-spin text-[#ff0090]" />
                  <h4 className="font-bold text-sm text-white">
                    {language === 'ca' ? "Enviant a l'ordinador..." : "Enviando al ordenador..."}
                  </h4>
                  <p className="text-xs font-mono text-[#ff0090] font-bold bg-[#ff0090]/10 px-3 py-1 rounded-lg">
                    {lastScannedCode}
                  </p>
                </div>
              ) : transmitStatus === 'success' ? (
                <div className="absolute inset-0 bg-black/90 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 space-y-3 z-20 animate-in zoom-in-95 duration-150">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-lg border border-emerald-500/40">
                    <CheckCircle size={36} className="animate-bounce" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-white uppercase tracking-wide">
                      {language === 'ca' ? "Codi rebut per l'ordinador" : "Código recibido por el ordenador"}
                    </h4>
                    <p className="text-xs font-mono text-emerald-400 font-bold mt-1 bg-emerald-950/60 px-3 py-1 rounded-lg inline-block border border-emerald-500/30">
                      {lastScannedCode}
                    </p>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-sans">
                    {language === 'ca' ? "Cercant inscripció..." : "Buscando inscripción..."}
                  </p>
                </div>
              ) : transmitStatus === 'error' ? (
                <div className="absolute inset-0 bg-rose-950/92 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 space-y-3 z-20 animate-in zoom-in-95 duration-150">
                  <div className="w-14 h-14 rounded-full bg-rose-500/25 text-rose-300 flex items-center justify-center border border-rose-400/40">
                    <AlertTriangle size={32} />
                  </div>
                  <h4 className="font-black text-sm text-rose-200 leading-snug px-2">
                    {scanErrorMessage || (language === 'ca' ? "L'ordinador no ha rebut el codi. Torna a escanejar." : "El ordenador no ha recibido el código. Vuelve a escanear.")}
                  </h4>
                </div>
              ) : null}
            </div>

            {/* Live diagnostic line underneath the video */}
            {cameraActive && (
              <p className="mt-2 text-xs text-zinc-400 font-sans text-center" id="mobile-scanner-diagnostic">
                {isScanning && transmitStatus === 'ready'
                  ? (language === 'ca' ? 'Càmera activa · analitzant…' : 'Cámara activa · analizando…')
                  : 'En pausa'}
              </p>
            )}

            {/* 10-second scanning tip */}
            {cameraActive && showScanTip && (
              <div className="mt-2 w-full max-w-[340px] px-3 py-2 bg-amber-950/50 border border-amber-500/30 rounded-xl text-center">
                <p className="text-[11px] text-amber-200 leading-snug font-sans">
                  {language === 'ca'
                    ? "Consell: allunya una mica el mòbil, evita reflexos i puja la brillantor de la pantalla on hi ha el QR."
                    : "Consejo: aleja un poco el móvil, evita reflejos y sube el brillo de la pantalla donde está el QR."}
                </p>
              </div>
            )}

            {/* Always show last scanned QR text underneath in small monospace */}
            {lastScannedCode && (
              <div className="mt-2.5 w-full max-w-[340px] px-3 py-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl text-center">
                <span className="text-[11px] font-mono text-zinc-400 break-all">
                  {language === 'ca' ? 'Últim QR llegit: ' : 'Último QR leído: '}
                  <strong className="text-zinc-200">{lastScannedCode}</strong>
                </span>
              </div>
            )}

            {/* Camera Controls Bar: Status badge + Detener/Reintentar */}
            <div className="flex items-center justify-between gap-2 mt-3 w-full max-w-[340px]">
              {cameraActive ? (
                <>
                  <div className="flex items-center gap-1.5 py-2 px-3 bg-zinc-900 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{language === 'ca' ? "Càmera activa" : "Cámara activa"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={startCamera}
                      className="py-2 px-3 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-zinc-700 cursor-pointer"
                      id="btn-reintentar-camara"
                    >
                      <RotateCw size={13} />
                      {language === 'ca' ? "Reintentar" : "Reintentar"}
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="py-2 px-3 bg-zinc-800 hover:bg-zinc-750 text-rose-400 hover:text-rose-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-zinc-700 cursor-pointer"
                      id="btn-stop-camera"
                    >
                      <Square size={12} className="fill-current" />
                      {language === 'ca' ? "Detenir càmera" : "Detener cámara"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-500 font-sans">
                    {language === 'ca' ? "Càmera aturada" : "Cámara detenida"}
                  </span>
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={isRequestingCamera}
                    className="py-2 px-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-zinc-800 cursor-pointer"
                    id="btn-reintentar-camara-bottom"
                  >
                    <RotateCw size={13} className={isRequestingCamera ? "animate-spin" : ""} />
                    {language === 'ca' ? "Reintentar càmera" : "Reintentar cámara"}
                  </button>
                </div>
              )}
            </div>

            {/* Permission troubleshooting guide if blocked */}
            {isPermissionDenied && (
              <div className="bg-zinc-900 border border-rose-500/40 rounded-3xl p-5 text-left space-y-3 shadow-xl w-full max-w-[340px] mt-3 animate-in fade-in duration-200">
                <div className="flex items-center gap-2 text-rose-400">
                  <AlertTriangle size={18} />
                  <h4 className="font-bold text-xs text-white uppercase tracking-wide">
                    {language === 'ca' ? "Com reactivar el permís de càmera" : "Cómo reactivar el permiso de cámara"}
                  </h4>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-zinc-300 pl-1 font-sans">
                  <li>{language === 'ca' ? "Chrome / Android: Toca el cadenat a la barra d'adreces > Permisos > Càmera > Permetre." : "Chrome / Android: Toca el candado en la barra de direcciones > Permisos > Cámara > Permitir."}</li>
                  <li>{language === 'ca' ? "iOS Safari: Obre Ajustes a l'iPhone > Safari > Cámara > Selecciona 'Permetre'." : "iOS Safari: Abre Ajustes en el iPhone > Safari > Cámara > Selecciona 'Permitir'."}</li>
                  <li>{language === 'ca' ? "O toca la icona 'aA' a la barra de Safari > Configuració del lloc web > Càmera." : "O toca el icono 'aA' en la barra de Safari > Configuración del sitio web > Cámara."}</li>
                </ol>
                <button
                  type="button"
                  onClick={startCamera}
                  className="w-full mt-2 py-2 px-3 bg-zinc-800 hover:bg-zinc-750 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 border border-zinc-700 cursor-pointer"
                  id="btn-retry-camera-permission"
                >
                  <RotateCw size={13} />
                  {language === 'ca' ? "Reintentar" : "Reintentar"}
                </button>
              </div>
            )}

            <p className="text-xs text-zinc-400 text-center mt-3 max-w-xs leading-relaxed font-sans">
              {language === 'ca'
                ? "Apunta la càmera cap al codi QR del comprovant o email de la inscripció."
                : "Apunta la cámara hacia el código QR del comprobante o email de la inscripción."}
            </p>

            {/* Scanned counter badge */}
            {scannedCount > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-full text-[11px] text-zinc-400 font-mono">
                <Check size={12} className="text-emerald-400 stroke-[3]" />
                <span>{language === 'ca' ? `Codis enviats: ${scannedCount}` : `Códigos enviados: ${scannedCount}`}</span>
              </div>
            )}
          </div>
        )}

        {/* Manual Keyboard Input Option (Fallback) */}
        <div className="border-t border-zinc-900 pt-3">
          {!showManualInput ? (
            <button
              type="button"
              onClick={() => setShowManualInput(true)}
              className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 hover:text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 border border-zinc-800 cursor-pointer"
              id="btn-toggle-manual-input"
            >
              <span>{language === 'ca' ? "⌨️ Introduir codi a mà" : "⌨️ Introducir código a mano"}</span>
            </button>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-2 bg-zinc-900/80 p-3 rounded-2xl border border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wide">
                  {language === 'ca' ? "Codi d'inscripció" : "Código de inscripción"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowManualInput(false)}
                  className="text-zinc-500 hover:text-white p-1"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="A0045"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="flex-1 bg-zinc-950 border border-zinc-750 rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase text-white focus:outline-none focus:border-[#ff0090]"
                  id="mobile-manual-code-input"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={!manualCode.trim() || transmitStatus === 'transmitting'}
                  className="px-4 py-2 bg-[#ff0090] hover:bg-[#e0007e] disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow"
                  id="btn-submit-manual-code"
                >
                  <Send size={13} />
                  Enviar
                </button>
              </div>
            </form>
          )}
        </div>

      </main>

      {/* Footer */}
      <footer className="bg-zinc-950 p-3 border-t border-zinc-900 text-center">
        <p className="text-[10px] text-zinc-400 font-mono flex items-center justify-center gap-1.5 uppercase">
          <ShieldCheck size={12} className="text-emerald-400" />
          {language === 'ca' ? "Connexió segura encriptada amb PC de Secretaria" : "Conexión segura encriptada con PC de Secretaría"}
        </p>
      </footer>
    </div>
  );
}
