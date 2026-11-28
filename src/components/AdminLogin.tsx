/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Lock, User, AlertCircle, ArrowLeft, Eye, EyeOff, Sparkle } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { supabase, isSupabaseConfigured, getCurrentUserRole } from '../supabaseClient';

interface AdminLoginProps {
  onLoginSuccess: (role?: 'admin' | 'staff') => void;
  onBackToPublic: () => void;
}

export default function AdminLogin({ onLoginSuccess, onBackToPublic }: AdminLoginProps) {
  const { language } = useLanguage();
  
  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem('tast_remember_me_enabled') === 'true';
  });

  const [username, setUsername] = useState(() => {
    const r = localStorage.getItem('tast_remember_me_enabled') === 'true';
    return r ? (localStorage.getItem('tast_saved_username') || '') : '';
  });
  const [password, setPassword] = useState('');

  const [errorError, setErrorError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Security cleanup: Remove any legacy plaintext passwords stored in localStorage
  useEffect(() => {
    localStorage.removeItem('tast_saved_password');
    localStorage.removeItem('tast_admin_session_2026');
    sessionStorage.removeItem('tast_admin_session_2026');

    const isEnabled = localStorage.getItem('tast_remember_me_enabled') === 'true';
    if (isEnabled) {
      const savedUser = localStorage.getItem('tast_saved_username') || '';
      if (savedUser && !username) setUsername(savedUser);
    }

    // Auto-detect existing active admin or staff session
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session?.user) {
          console.log('[AdminLogin Diagnostic] Sessió prèvia detectada:', {
            uid: session.user.id,
            email: session.user.email,
            sessionExists: true
          });
          const role = await getCurrentUserRole(session.user.id);
          if (role === 'admin' || role === 'staff') {
            console.log(`[AdminLogin Diagnostic] Usuari reconegut amb rol '${role}'. Accés concedit.`);
            onLoginSuccess(role);
          }
        }
      }).catch(err => console.warn('[AdminLogin Diagnostic] Error verificant sessió prèvia:', err));
    }
  }, [onLoginSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorError(language === 'ca' 
        ? "Si us plau, introduïu l'adreça de correu i la contrasenya." 
        : "Por favor, introduzca el correo y la contraseña.");
      return;
    }

    setIsVerifying(true);
    setErrorError(null);

    try {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: username.trim(),
          password: password,
        });

        if (error) {
          console.error('[AdminLogin Diagnostic] Error en signInWithPassword:', error);
          setIsVerifying(false);
          setErrorError(language === 'ca'
            ? `Error d'autenticació: ${error.message === 'Invalid login credentials' ? 'Credencials no vàlides' : error.message}`
            : `Error de autenticación: ${error.message === 'Invalid login credentials' ? 'Credenciales no válidas' : error.message}`);
          return;
        }

        if (data.session) {
          console.log('[AdminLogin Diagnostic] Login completat amb èxit a Supabase:', {
            authUid: data.user?.id,
            email: data.user?.email,
            sessionExists: !!data.session
          });

          const role = await getCurrentUserRole(data.user?.id);
          if (!role) {
            console.warn('[AdminLogin Diagnostic] L\'usuari no té rol admin ni staff a public.profiles:', data.user?.email);
            await supabase.auth.signOut();
            setIsVerifying(false);
            setErrorError(language === 'ca'
              ? "Accés denegat: el teu compte no té permís per entrar a Secretaria. Demana a un administrador que et doni accés."
              : "Acceso denegado: tu cuenta no tiene permiso para entrar en Secretaría. Pide a un administrador que te dé acceso.");
            return;
          }

          if (rememberMe) {
            localStorage.setItem('tast_remember_me_enabled', 'true');
            localStorage.setItem('tast_saved_username', username.trim());
          } else {
            localStorage.removeItem('tast_remember_me_enabled');
            localStorage.removeItem('tast_saved_username');
          }
          // Explicitly ensure no password is ever saved
          localStorage.removeItem('tast_saved_password');

          setIsVerifying(false);
          onLoginSuccess(role);
        }
      } else {
        setIsVerifying(false);
        setErrorError(language === 'ca'
          ? "Supabase Auth no està configurat en aquest entorn."
          : "Supabase Auth no está configurado en este entorno.");
      }
    } catch (err: any) {
      setIsVerifying(false);
      setErrorError(err?.message || String(err));
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <div className="text-center mb-8">
        <span className="text-[10px] bg-zinc-900 text-fuchsia-400 font-bold px-2.5 py-1 rounded-full uppercase tracking-wider font-mono border border-zinc-800">
          {language === 'ca' ? 'Àrea Administrativa Protegida' : 'Área Administrativa Protegida'}
        </span>
        <h1 className="font-sans font-black text-3xl text-zinc-900 tracking-tight mt-3">
          {language === 'ca' ? 'Entrada Secretaria' : 'Entrada Secretaría'}
        </h1>
        <p className="text-zinc-500 text-xs mt-1">
          {language === 'ca'
            ? 'Inicieu sessió per validar DNIs, comprovar cobraments i lliurar material.'
            : 'Inicie sesión para validar DNIs, comprobar cobros y entregar material.'}
        </p>
      </div>

      <motion.div 
         initial={{ y: 15, opacity: 0 }}
         animate={{ y: 0, opacity: 1 }}
         className="bg-zinc-950 border border-zinc-800 rounded-3xl p-8 shadow-2xl text-white relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-8 text-zinc-900 pointer-events-none -mr-4 -mt-4">
          <Sparkle size={100} className="stroke-[0.5]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {errorError && (
            <motion.div 
               initial={{ scale: 0.95, opacity: 0 }} 
               animate={{ scale: 1, opacity: 1 }}
               className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3.5 rounded-xl flex gap-1.5 items-start font-sans leading-relaxed"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorError}</span>
            </motion.div>
          )}

          <div>
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono mb-1.5">
              {language === 'ca' ? 'Usuari o Correu *' : 'Usuario o Correo *'}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-500 pointer-events-none">
                <User size={16} />
              </span>
              <input 
                type="email" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="email"
                className="w-full bg-zinc-900/60 border border-zinc-800 focus:border-fuchsia-500 focus:bg-zinc-900 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none transition-all placeholder-zinc-600 font-sans text-white text-left"
                placeholder={language === 'ca' ? "secretaria@eltast.cat" : "secretaria@eltast.cat"}
                id="input-login-username"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono mb-1.5">
              {language === 'ca' ? 'Contrasenya *' : 'Contraseña *'}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-500 pointer-events-none">
                <Lock size={16} />
              </span>
              <input 
                type={showPassword ? 'text' : 'password'} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full bg-zinc-900/60 border border-zinc-800 focus:border-fuchsia-500 focus:bg-zinc-900 rounded-xl pl-10 pr-10 py-3 text-sm focus:outline-none transition-all placeholder-zinc-600 font-sans text-white text-left"
                placeholder={language === 'ca' ? "Introduïu la contrasenya" : "Introduzca la contraseña"}
                id="input-login-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Remember email toggle */}
          <div className="flex items-center">
            <label className="flex items-center gap-2.5 text-xs text-zinc-400 select-none cursor-pointer group">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-zinc-800 bg-zinc-900 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-fuchsia-600 w-4 h-4"
                id="remember_me_checkbox"
              />
              <span className="group-hover:text-zinc-200 transition-colors">
                {language === 'ca' ? "Recorda el meu correu en aquest dispositiu" : "Recordar mi correo en este dispositivo"}
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isVerifying}
            className="w-full py-3.5 bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold rounded-xl shadow-lg shadow-fuchsia-600/25 transition-all text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            id="btn-login-submit"
          >
            {isVerifying ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                {language === 'ca' ? 'Verificant credencials...' : 'Verificando credenciales...'}
              </span>
            ) : (
              language === 'ca' ? "Inicia Sessió" : "Iniciar Sesión"
            )}
          </button>
        </form>
      </motion.div>

      <div className="text-center mt-6">
        <button 
          onClick={onBackToPublic}
          className="text-xs text-zinc-500 hover:text-zinc-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          id="btn-back-to-form"
        >
          <ArrowLeft size={12} /> {language === 'ca' ? 'Tornar al Formulari de Parella' : 'Volver al Formulario de Pareja'}
        </button>
      </div>
    </div>
  );
}
