import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  ShieldAlert,
} from 'lucide-react';
import { store, formatFriendlyAuthError } from '../lib/store';
import { AdminRoleRecord, UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface AdminLoginPageProps {
  initialView?: 'login' | 'setup';
  onSuccess: (adminRecord?: AdminRoleRecord | null, adminUser?: UserProfile | null) => void;
  onBackToSite: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  initialView = 'login',
  onSuccess,
  onBackToSite,
}) => {
  const { t } = useI18n();
  const [view, setView] = useState<'login' | 'setup' | 'recovery'>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [recoveryChallengeToken, setRecoveryChallengeToken] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryResetToken, setRecoveryResetToken] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showResetPrompt, setShowResetPrompt] = useState(false);

  useEffect(() => {
    setView(initialView);
    setErrorMessage('');
    setInfoMessage('');
    setShowResetPrompt(false);
    setRecoveryChallengeToken('');
    setRecoveryCode('');
    setRecoveryResetToken('');
  }, [initialView]);

  const hasLetters = /[a-zA-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSpecial = /[!?. :/$&@#^*_\-+=]/.test(password);
  const isPasswordStrong = hasLetters && hasNumbers && hasSpecial && password.length >= 8;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your administrator email address and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await store.verifyAdminLogin(email.trim(), password);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        onSuccess(res.adminRecord || null, res.adminUser || null);
      }
    } catch (err: any) {
      setErrorMessage(formatFriendlyAuthError(err, 'Administrator authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleOneTimeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setShowResetPrompt(false);

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter your authorized administrator email address.');
      return;
    }
    if (!isPasswordStrong) {
      setErrorMessage(
        'Password must be at least 8 characters and include letters, numbers, and a special character.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter to confirm.');
      return;
    }

    setLoading(true);
    try {
      const res = await store.setupOwnerAdminAccount({
        email: email.trim(),
        password,
      });

      if (res.code === 'EMAIL_EXISTS') {
        setShowResetPrompt(true);
        setErrorMessage(
          'This email already has an active administrator account. Sign in on the Admin Login page with its existing password, or send a password reset email below.'
        );
      } else if (res.error) {
        setErrorMessage(res.error);
      } else if (res.adminRecord) {
        onSuccess(res.adminRecord, null);
      }
    } catch (err: any) {
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to complete one-time password setup.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetEmail = async () => {
    setErrorMessage('');
    setInfoMessage('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter your administrator email address first.');
      return;
    }
    setLoading(true);
    try {
      const res = await store.requestRecoveryCode(email.trim());
      if (res.error || !res.success || !res.challengeToken) {
        setErrorMessage(res.error || 'Could not dispatch verification code.');
      } else {
        setRecoveryChallengeToken(res.challengeToken);
        setRecoveryCode('');
        setRecoveryResetToken('');
        setPassword('');
        setConfirmPassword('');
        setView('recovery');
        setInfoMessage(
          res.message ||
            'A 6-digit verification code has been sent via Barclay Online Bank email. Enter it below.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAdminRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    const cleanCode = recoveryCode.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode) || !recoveryChallengeToken) {
      setErrorMessage('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setLoading(true);
    try {
      const res = await store.verifyRecoveryCode(recoveryChallengeToken, cleanCode);
      if (!res.success || !res.resetToken) {
        setErrorMessage(res.error || 'Invalid or expired verification code.');
        return;
      }
      setRecoveryResetToken(res.resetToken);
      setInfoMessage('Code verified. Enter your new administrator password below.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    if (!isPasswordStrong) {
      setErrorMessage(
        'Password must be at least 8 characters and include letters, numbers, and a special character.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter to confirm.');
      return;
    }
    setLoading(true);
    try {
      const res = await store.completePasswordResetWithToken(recoveryResetToken, password);
      if (!res.success || !res.email) {
        console.error('[Auth] Admin password reset failed:', res.errorCode || res.error || 'UNKNOWN');
        setErrorMessage(res.error || 'Unable to update administrator password.');
        return;
      }

      try {
        const loginRes = await store.verifyAdminLogin(res.email, password);
        if (!loginRes.error) {
          onSuccess(loginRes.adminRecord || null, loginRes.adminUser || null);
          return;
        }
        console.warn('[Auth] Admin password updated, but auto-login failed:', loginRes.error);
      } catch (signInErr) {
        console.warn('[Auth] Admin password updated, but auto-login threw:', signInErr);
      }

      setEmail(res.email);
      setPassword('');
      setConfirmPassword('');
      setRecoveryChallengeToken('');
      setRecoveryResetToken('');
      setView('login');
      setInfoMessage(`Password updated for ${res.email}. You may now sign in.`);
    } catch (err: unknown) {
      console.error('[Auth] Unexpected error during admin password reset:', err);
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to update administrator password.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await store.loginWithGoogleAdmin();
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        onSuccess(res.adminRecord || null, res.adminUser || null);
      }
    } catch (err: any) {
      setErrorMessage(formatFriendlyAuthError(err, 'Google administrator authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050811] text-white flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -end-40 w-96 h-96 rounded-full bg-blue-600/10 blur-3xl" />
        <div className="absolute -bottom-40 -start-40 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      {/* Top Navigation Bar */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo variant="horizontal" size="md" theme="dark" />
        </div>
        <button
          type="button"
          onClick={onBackToSite}
          className="px-4 py-2 rounded-xl bg-[#0e1526] hover:bg-[#15203a] border border-white/10 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
          <span>{t('returnToMainSite')}</span>
        </button>
      </div>

      {/* Centered Clean Administrator Authentication Card */}
      <div className="relative z-10 max-w-md w-full mx-auto my-8">
        <div className="bg-[#0b1120] border border-cyan-500/25 rounded-3xl shadow-2xl shadow-black/70 overflow-hidden">
          <div className="px-6 pt-6 pb-5 bg-[#070b15] border-b border-white/[0.08]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-[10px] font-black uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t('adminPortalTitle')}</span>
              </div>
              {view !== 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setView('login');
                    setErrorMessage('');
                    setInfoMessage('');
                    setShowResetPrompt(false);
                    setRecoveryChallengeToken('');
                    setRecoveryResetToken('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0e1526] hover:bg-[#15203a] border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>Back</span>
                </button>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              {view === 'login'
                ? t('adminLoginTitle')
                : view === 'recovery'
                ? 'Administrator Password Recovery'
                : t('adminSetupTitle')}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {view === 'login'
                ? t('adminLoginSub')
                : view === 'recovery'
                ? 'Verify your 6-digit Barclay Online Bank security code to set a new password.'
                : t('adminSetupSub')}
            </p>
          </div>

          <div className="p-6 space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {infoMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            {view === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    {t('adminEmailLabel')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute start-3 top-3 w-4 h-4 text-slate-400" />
                    <input
                      id="admin-email"
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('enterAdminEmailPlaceholder')}
                      className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    {t('adminPasswordLabel')}
                  </label>
                  <div className="relative">
                    <Lock className="absolute start-3 top-3 w-4 h-4 text-slate-400" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('enterAdminPasswordPlaceholder')}
                      className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute end-3 top-3 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:opacity-95 text-white font-black text-sm tracking-wider uppercase shadow-lg shadow-cyan-500/20 flex items-center justify-center transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? t('authenticating') : t('adminLoginBtn')}
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-white/10" />
                  <span className="shrink mx-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    {t('orAuthorizedGoogleSso')}
                  </span>
                  <div className="flex-grow border-t border-white/10" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleAdminLogin}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs shadow flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>{t('signInGoogleAdmin')}</span>
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setView('setup');
                      setErrorMessage('');
                      setInfoMessage('');
                      setShowResetPrompt(false);
                    }}
                    className="text-[11px] text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {t('needPasswordResetSetup')}
                  </button>
                </div>
              </form>
            ) : view === 'recovery' ? (
              !recoveryResetToken ? (
                <form onSubmit={handleVerifyAdminRecoveryCode} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      {t('sixDigitVerificationCode')}
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute start-3 top-2.5 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        maxLength={6}
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="••••••"
                        className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-3 py-2.5 font-mono text-base tracking-[0.35em] text-white focus:outline-none focus:border-cyan-400"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading || recoveryCode.length !== 6}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:opacity-95 text-white font-black text-xs uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer"
                  >
                    {loading ? t('verifyingCode') : t('verify6DigitCode')}
                  </button>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSendResetEmail}
                      className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                    >
                      {t('resendCode')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setView('login');
                        setErrorMessage('');
                        setInfoMessage('');
                      }}
                      className="text-slate-400 hover:text-white font-semibold cursor-pointer"
                    >
                      {t('backToAdminLogin')}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleCompleteAdminPasswordReset} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      {t('newAdminPasswordLabel')}
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute start-3 top-2.5 w-4 h-4 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('newAdminPasswordPlaceholder')}
                        className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-10 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute end-3 top-2.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      {t('confirmAdminPasswordLabel')}
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t('reenterAdminPasswordPlaceholder')}
                      className="w-full bg-[#071122] border border-[#1a2944] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading || !isPasswordStrong || password !== confirmPassword}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 text-slate-950 font-black text-xs uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer"
                  >
                    {loading ? t('processing') : t('saveNewPasswordAndSignIn')}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleOneTimeSetup} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('adminEmailLabel')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute start-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t('enterAuthorizedOwnerEmailPlaceholder')}
                      className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('newAdminPasswordLabel')}
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute start-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('newAdminPasswordPlaceholder')}
                      className="w-full bg-[#071122] border border-[#1a2944] rounded-xl ps-9 pe-10 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute end-3 top-2.5 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('confirmAdminPasswordLabel')}
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('reenterAdminPasswordPlaceholder')}
                    className="w-full bg-[#071122] border border-[#1a2944] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-[#071324] border border-[#1E293B] grid grid-cols-2 gap-1 text-[10px]">
                  <span className={`flex items-center gap-1 ${hasLetters ? 'text-emerald-400' : 'text-slate-400'}`}>
                    <CheckCircle2 className="w-3 h-3" /> {t('reqLetters')}
                  </span>
                  <span className={`flex items-center gap-1 ${hasNumbers ? 'text-emerald-400' : 'text-slate-400'}`}>
                    <CheckCircle2 className="w-3 h-3" /> {t('reqNumbers')}
                  </span>
                  <span className={`flex items-center gap-1 ${hasSpecial ? 'text-emerald-400' : 'text-slate-400'}`}>
                    <CheckCircle2 className="w-3 h-3" /> {t('reqSpecial')}
                  </span>
                  <span className={`flex items-center gap-1 ${password.length >= 8 ? 'text-emerald-400' : 'text-slate-400'}`}>
                    <CheckCircle2 className="w-3 h-3" /> {t('minimum8Chars')}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={loading || !isPasswordStrong || password !== confirmPassword}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 text-slate-950 font-black text-xs uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer"
                >
                  {loading ? t('processing') : t('completeOneTimeSetup')}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSendResetEmail}
                  className={`w-full py-2.5 px-4 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    showResetPrompt
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/30'
                      : 'bg-[#0e172a] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {t('sendPasswordResetEmailInstead')}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setView('login');
                      setErrorMessage('');
                      setInfoMessage('');
                      setShowResetPrompt(false);
                    }}
                    className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                  >
                    {t('backToAdminLogin')}
                  </button>
                </div>
              </form>
            )}

            <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldAlert className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{t('protectedEncryptedAuth')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="relative z-10 text-center text-[11px] text-slate-500 font-mono">
        {t('barclayAdminFooter')}
      </div>
    </div>
  );
};
