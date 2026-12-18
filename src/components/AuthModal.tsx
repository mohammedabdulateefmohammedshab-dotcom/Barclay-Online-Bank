import React, { useState } from 'react';
import {
  X,
  Lock,
  User,
  Mail,
  Globe,
  KeyRound,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ArrowLeft,
  ChevronDown,
  AtSign
} from 'lucide-react';
import { SUPPORTED_COUNTRIES } from '../lib/banksData';
import { store, formatFriendlyAuthError } from '../lib/store';
import { UserProfile, AdminRoleRecord, AuthRole } from '../types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';
import confetti from 'canvas-confetti';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register' | 'forgot';
  resetOobCode?: string | null;
  prefillEmail?: string | null;
  prefillInfoMessage?: string | null;
  onSuccess: (
    user: UserProfile | null,
    adminRecord?: AdminRoleRecord | null,
    role?: AuthRole
  ) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  resetOobCode = null,
  prefillEmail = null,
  prefillInfoMessage = null,
  onSuccess
}) => {
  const { t } = useI18n();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [activeOobCode, setActiveOobCode] = useState<string | null>(resetOobCode);
  const [oobEmail, setOobEmail] = useState('');
  const [oobNewPassword, setOobNewPassword] = useState('');
  const [oobConfirmPassword, setOobConfirmPassword] = useState('');
  const [oobValidating, setOobValidating] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setMode(resetOobCode ? 'forgot' : initialMode);
      setErrorMessage('');
      setInfoMessage(prefillInfoMessage || '');
      setRecoveryStep(resetOobCode ? 'resetOob' : 'request');
      setRecoveryChallengeToken('');
      setRecoveryMaskedEmail('');
      setRecoveryCode('');
      setRecoveryResetToken('');
      setRecoveryVerifiedEmail('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setActiveOobCode(resetOobCode);
      setOobNewPassword('');
      setOobConfirmPassword('');
      if (prefillEmail) {
        setLoginIdentifier(prefillEmail);
      }

      if (resetOobCode) {
        setOobValidating(true);
        store
          .verifyInAppPasswordResetCode(resetOobCode)
          .then((res) => {
            if (res.success && res.email) {
              setOobEmail(res.email);
            } else {
              setErrorMessage(
                res.error || 'This password reset link is invalid or has expired. Please request a new verification code.'
              );
              setRecoveryStep('request');
              setActiveOobCode(null);
            }
          })
          .finally(() => {
            setOobValidating(false);
          });
      } else {
        setOobEmail('');
      }
    }
  }, [isOpen, initialMode, resetOobCode, prefillEmail, prefillInfoMessage]);

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Registration Form State
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United Kingdom');
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginSecret, setLoginSecret] = useState('');

  // Forgot Password State (6-digit Gmail SMTP OTP + Direct Server-Side Password Update)
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'verify' | 'setPassword' | 'resetOob' | 'completed'>('request');
  const [recoveryChallengeToken, setRecoveryChallengeToken] = useState('');
  const [recoveryMaskedEmail, setRecoveryMaskedEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryResetToken, setRecoveryResetToken] = useState('');
  const [recoveryVerifiedEmail, setRecoveryVerifiedEmail] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  // Welcome Modal state upon successful registration
  const [registeredUser, setRegisteredUser] = useState<UserProfile | null>(null);
  const [copiedAcc, setCopiedAcc] = useState(false);

  if (!isOpen) return null;

  const hasLetters = /[a-zA-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSpecial = /[!?. :/$&@#^*_\-+=]/.test(password);
  const isPasswordValid = hasLetters && hasNumbers && hasSpecial && password.length >= 8;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!fullName.trim() || !surname.trim()) {
      setErrorMessage('Please provide both your First Name and Surname.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    if (!/^\d{4}$/.test(pin)) {
      setErrorMessage('Secure PIN must be exactly 4 numeric digits.');
      return;
    }

    if (!isPasswordValid) {
      setErrorMessage('Password must contain at least 8 characters, letters, numbers, and at least one special character.');
      return;
    }

    setLoading(true);
    try {
      const result = await store.registerUser({
        username: username.trim() || undefined,
        fullName,
        surname,
        email,
        country,
        pin,
        password
      });

      if (result.error || !result.user) {
        setErrorMessage(
          result.error
            ? formatFriendlyAuthError({ message: result.error }, 'Unable to complete registration. Please check your details and try again.')
            : 'Unable to complete registration. Please check your details and try again.'
        );
      } else {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 }
        });
        setRegisteredUser(result.user);
      }
    } catch (err: unknown) {
      setErrorMessage(
        formatFriendlyAuthError(err, 'An unexpected error occurred during registration. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!loginIdentifier.trim()) {
      setErrorMessage('Please enter your Email, Username, or 10-Digit Account Number.');
      return;
    }

    if (!loginSecret) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setLoading(true);
    try {
      const result = await store.loginUser(loginIdentifier, loginSecret);
      if (result.error || (!result.user && !result.adminRecord)) {
        setErrorMessage(
          result.error || 'We couldn’t verify your sign-in details. Please check your credentials and try again.'
        );
      } else {
        onSuccess(result.user, result.adminRecord || null, result.role);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to sign in. Please verify your credentials and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!recoveryIdentifier.trim()) {
      setErrorMessage('Please enter your registered email address, username, or 10-digit account number.');
      return;
    }

    setLoading(true);
    try {
      const res = await store.requestRecoveryCode(recoveryIdentifier);
      if (res.error || !res.success || !res.challengeToken) {
        setErrorMessage(
          res.error
            ? formatFriendlyAuthError({ message: res.error }, 'Unable to send verification code.')
            : 'Unable to send verification code.'
        );
      } else {
        setRecoveryChallengeToken(res.challengeToken);
        setRecoveryMaskedEmail(res.maskedEmail || '');
        setRecoveryCode('');
        setRecoveryStep('verify');
        setInfoMessage(
          res.message || 'A 6-digit verification code has been sent to your registered email (expires in 10 minutes).'
        );
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to dispatch verification code. Please try again later.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const cleanCode = recoveryCode.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const verifyRes = await store.verifyRecoveryCode(recoveryChallengeToken, cleanCode);
      if (!verifyRes.success || !verifyRes.verifiedEmail || !verifyRes.resetToken) {
        setErrorMessage(verifyRes.error || 'Invalid or expired verification code.');
        return;
      }

      setRecoveryResetToken(verifyRes.resetToken);
      setRecoveryVerifiedEmail(verifyRes.verifiedEmail);
      setResetNewPassword('');
      setResetConfirmPassword('');
      setRecoveryStep('setPassword');
      setInfoMessage(
        verifyRes.message ||
          `Code verified for ${recoveryMaskedEmail || verifyRes.verifiedEmail}. Enter your new password below.`
      );
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAuthError(err, 'Verification failed. Please request a new code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const hasResetLetters = /[a-zA-Z]/.test(resetNewPassword);
    const hasResetNumbers = /[0-9]/.test(resetNewPassword);
    const hasResetSpecial = /[!?. :/$&@#^*_\-+=]/.test(resetNewPassword);
    if (!hasResetLetters || !hasResetNumbers || !hasResetSpecial || resetNewPassword.length < 8) {
      setErrorMessage('Password must contain at least 8 characters, letters, numbers, and at least one special character.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter both fields identically.');
      return;
    }
    if (!recoveryResetToken) {
      setErrorMessage('Your verification session expired. Please request a new 6-digit code.');
      setRecoveryStep('request');
      return;
    }

    setLoading(true);
    try {
      const resetRes = await store.completePasswordResetWithToken(recoveryResetToken, resetNewPassword);
      if (!resetRes.success || !resetRes.email) {
        console.error('[Auth] Complete password reset failed:', resetRes.errorCode || resetRes.error || 'UNKNOWN');
        setErrorMessage(resetRes.error || 'Unable to update your password right now. Please try again.');
        return;
      }

      // Password has been updated; attempt automatic sign-in cleanly in its own guard
      try {
        const signInRes = await store.loginUser(resetRes.email, resetNewPassword);
        if (!signInRes.error && (signInRes.user || signInRes.adminRecord)) {
          onSuccess(signInRes.user, signInRes.adminRecord || null, signInRes.role);
          onClose();
          return;
        }
        if (signInRes.error) {
          console.warn('[Auth] Password updated, but post-reset automatic sign-in returned an error:', signInRes.error);
        }
      } catch (signInErr) {
        console.warn('[Auth] Password updated, but post-reset automatic sign-in threw:', signInErr);
      }

      setLoginIdentifier(resetRes.email);
      setLoginSecret('');
      setRecoveryVerifiedEmail(resetRes.email);
      setRecoveryResetToken('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setRecoveryStep('completed');
      setInfoMessage(`Password updated for ${resetRes.email}. You can now sign in with your new password.`);
    } catch (err: unknown) {
      console.error('[Auth] Unexpected error during password reset submission:', err);
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to update your password right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmInAppReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const hasResetLetters = /[a-zA-Z]/.test(oobNewPassword);
    const hasResetNumbers = /[0-9]/.test(oobNewPassword);
    const hasResetSpecial = /[!?. :/$&@#^*_\-+=]/.test(oobNewPassword);
    if (!hasResetLetters || !hasResetNumbers || !hasResetSpecial || oobNewPassword.length < 8) {
      setErrorMessage('Password must contain at least 8 characters, letters, numbers, and at least one special character.');
      return;
    }
    if (oobNewPassword !== oobConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter both fields identically.');
      return;
    }
    if (!activeOobCode) {
      setErrorMessage('Password reset session expired. Please request a new verification code.');
      setRecoveryStep('request');
      return;
    }

    setLoading(true);
    try {
      const confirmRes = await store.confirmInAppPasswordReset(activeOobCode, oobNewPassword);
      if (!confirmRes.success || !confirmRes.email) {
        setErrorMessage(confirmRes.error || 'Unable to set your new password. Please request a new reset code.');
        return;
      }

      // Immediately verify & sign in with the newly set password using the exact same Firebase Auth instance
      const signInRes = await store.loginUser(confirmRes.email, oobNewPassword);
      if (!signInRes.error && (signInRes.user || signInRes.adminRecord)) {
        onSuccess(signInRes.user, signInRes.adminRecord || null, signInRes.role);
        onClose();
        return;
      }

      setLoginIdentifier(confirmRes.email);
      setLoginSecret('');
      setActiveOobCode(null);
      setMode('login');
      setInfoMessage(`Password updated for ${confirmRes.email}. You may now sign in with your new password.`);
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to reset your password right now.'));
    } finally {
      setLoading(false);
    }
  };

  const copyAccountNumber = (acc: string) => {
    navigator.clipboard.writeText(acc);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setLoading(true);
    try {
      const result = await store.loginWithGoogleUnified();
      if (result.error || (!result.user && !result.adminRecord)) {
        setErrorMessage(
          result.error
            ? formatFriendlyAuthError({ message: result.error }, 'Unable to complete Google sign-in right now.')
            : 'Unable to complete Google sign-in right now.'
        );
      } else {
        onSuccess(result.user, result.adminRecord || null, result.role);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAuthError(err, 'Unable to complete Google sign-in right now.'));
    } finally {
      setLoading(false);
    }
  };

  if (registeredUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
        <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] text-center">
          <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
            <button
              type="button"
              onClick={() => setRegisteredUser(null)}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              <span>Back</span>
            </button>
            <BrandLogo variant="horizontal" size="md" theme="dark" />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 sm:p-8">
            <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center mb-3 border border-[#A7F3D0]">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <span className="px-3 py-1 rounded text-[11px] font-semibold uppercase tracking-wider bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
              {t('accountIssued')}
            </span>

            <h3 className="text-2xl font-bold text-[#0A2540] mt-3">
              {t('welcomeToBarclay')}
            </h3>

            <p className="text-sm text-[#475569] mt-2 leading-relaxed">
              {t('welcomeDescBefore')} <strong className="text-[#0A2540]">{registeredUser.fullName} {registeredUser.surname}</strong>{t('welcomeDescAfter')}
            </p>

            <div className="my-6 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-start">
              <div className="flex items-center justify-between text-[11px] text-[#64748B] font-semibold uppercase tracking-wider mb-1.5">
                <span>{t('tenDigitAccountLabel')}</span>
                <span className="text-[#047857]">{t('active')}</span>
              </div>

              <div className="flex items-center justify-between bg-white px-3.5 py-3 rounded-lg border border-[#CBD5E1] gap-2">
                <span dir="ltr" className="font-mono text-xl sm:text-2xl font-bold tracking-widest text-[#0A2540] tabular-nums">
                  {registeredUser.accountNumber}
                </span>
                <button
                  type="button"
                  onClick={() => copyAccountNumber(registeredUser.accountNumber)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                >
                  {copiedAcc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAcc ? t('copied') : t('copy')}</span>
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs text-[#475569]">
                <div>
                  <span className="text-[#64748B] block text-[11px]">{t('tier')}</span>
                  <span dir="ltr" className="font-semibold text-[#0A2540]">{registeredUser.tier}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block text-[11px]">{t('openingBalance')}</span>
                  <span dir="ltr" className="font-semibold text-[#0A2540] tabular-nums">$0.00 USD</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[#64748B] block text-[11px]">{t('userIdLabel')}</span>
                  <span dir="ltr" className="font-mono font-medium text-[#0A2540]">
                    {registeredUser.username || registeredUser.email.split('@')[0]}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const acc = registeredUser.accountNumber;
                setRegisteredUser(null);
                setMode('login');
                setLoginIdentifier(acc);
                setInfoMessage(`${acc}`);
              }}
              className="w-full py-3 px-6 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{t('proceedToSignIn')}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Corporate Navy Header */}
        <div className="px-6 py-4 flex items-center justify-between bg-[#0A2540] text-white">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (mode === 'forgot' && (recoveryStep === 'verify' || recoveryStep === 'setPassword')) {
                  setRecoveryStep('request');
                  setErrorMessage('');
                  setInfoMessage('');
                } else if (mode === 'forgot' || mode === 'register') {
                  setMode('login');
                  setRecoveryStep('request');
                  setErrorMessage('');
                  setInfoMessage('');
                } else {
                  onClose();
                }
              }}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <BrandLogo variant="horizontal" size="md" theme="dark" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switch Bar */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMessage(''); setInfoMessage(''); }}
            className={`flex-1 py-3 text-xs font-semibold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'login'
                ? 'text-[#0A2540] border-[#0A2540] bg-white'
                : 'text-[#64748B] border-transparent hover:text-[#0A2540]'
            }`}
          >
            {t('signInTab')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMessage(''); setInfoMessage(''); }}
            className={`flex-1 py-3 text-xs font-semibold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'register'
                ? 'text-[#0A2540] border-[#0A2540] bg-white'
                : 'text-[#64748B] border-transparent hover:text-[#0A2540]'
            }`}
          >
            {t('createAccountTab')}
          </button>
          <button
            type="button"
            onClick={() => { setMode('forgot'); setErrorMessage(''); setInfoMessage(''); }}
            className={`py-3 px-4 text-xs font-semibold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'forgot'
                ? 'text-[#0A2540] border-[#0A2540] bg-white'
                : 'text-[#64748B] border-transparent hover:text-[#0A2540]'
            }`}
          >
            {t('recoveryTab')}
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-[#0A2540] text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0052CC] shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('identifierLabel')}
                </label>
                <div className="relative">
                  <User className="absolute start-3 top-3 w-4 h-4 text-[#64748B]" />
                  <input
                    type="text"
                    dir="ltr"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder={t('identifierPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2.5 text-sm text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#1E293B]">
                    {t('accountPassword')}
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setErrorMessage(''); setInfoMessage(''); }}
                    className="text-[11px] font-medium text-[#0052CC] hover:underline cursor-pointer"
                  >
                    {t('forgotPassword')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute start-3 top-3 w-4 h-4 text-[#64748B]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={loginSecret}
                    onChange={(e) => setLoginSecret(e.target.value)}
                    placeholder={t('enterPasswordPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-10 py-2.5 text-sm text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-3 text-[#64748B] hover:text-[#0A2540] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? t('authenticating') : t('signInToMyAccount')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E2E8F0]" />
                <span className="shrink mx-3 text-[10px] uppercase tracking-wider text-[#64748B] font-semibold">
                  {t('orSingleSignOn')}
                </span>
                <div className="flex-grow border-t border-[#E2E8F0]" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#1E293B] font-semibold text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>{t('continueWithGoogle')}</span>
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    {t('firstName')} <span className="text-[#0052CC]">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Robert"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    {t('surname')} <span className="text-[#0052CC]">*</span>
                  </label>
                  <input
                    type="text"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    placeholder="e.g. Jenkins"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('username')}
                </label>
                <div className="relative">
                  <AtSign className="absolute start-3 top-2.5 w-3.5 h-3.5 text-[#64748B]" />
                  <input
                    type="text"
                    dir="ltr"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''))}
                    placeholder="e.g. username"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-8 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('emailAddress')} <span className="text-[#0052CC]">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#0052CC]" />
                    <span>{t('countryLabel')} <span className="text-[#0052CC]">*</span></span>
                  </span>
                  <span className="text-[10px] text-[#64748B]">{t('countriesSupported')}</span>
                </label>
                <div className="relative">
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] appearance-none cursor-pointer focus:outline-none focus:border-[#0052CC] focus:bg-white pe-9"
                    required
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name} className="bg-white text-[#1E293B]">
                        {c.flag} {c.name} ({c.currency})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute end-3 top-3 w-4 h-4 text-[#64748B] pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('securePinLabel')} <span className="text-[#0052CC]">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                  <input
                    type="password"
                    dir="ltr"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 4819"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono tracking-widest focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                </div>
                <p className="text-[10px] text-[#64748B] mt-0.5">{t('securePinHelp')}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('passwordLabel')} <span className="text-[#0052CC]">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('passwordPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-10 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-2.5 text-[#64748B] hover:text-[#0A2540] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-2 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-[10px]">
                  <p className="font-semibold text-[#475569]">{t('passwordRequirements')}</p>
                  <div className="grid grid-cols-2 gap-1">
                    <span className={`flex items-center gap-1 ${hasLetters ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqLetters')}
                    </span>
                    <span className={`flex items-center gap-1 ${hasNumbers ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqNumbers')}
                    </span>
                    <span className={`flex items-center gap-1 ${hasSpecial ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqSpecial')}
                    </span>
                    <span className={`flex items-center gap-1 ${password.length >= 8 ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqLength')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isPasswordValid || pin.length !== 4}
                className="w-full mt-3 py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <span>{loading ? t('creatingPermanentAccount') : t('completeRegistration')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </form>
          )}

          {mode === 'forgot' && recoveryStep === 'request' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                {t('recoveryIntro')}
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('identifierLabel')}
                </label>
                <div className="relative">
                  <Mail className="absolute start-3 top-3 w-4 h-4 text-[#64748B]" />
                  <input
                    type="text"
                    dir="ltr"
                    value={recoveryIdentifier}
                    onChange={(e) => setRecoveryIdentifier(e.target.value)}
                    placeholder="e.g. 4829103847 or user@example.com"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2.5 text-sm text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? t('sendingVerificationCode') : t('send6DigitCode')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs font-medium text-[#0052CC] hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>{t('backToSignIn')}</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && recoveryStep === 'verify' && (
            <form onSubmit={handleVerifyRecoveryCode} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                {t('verifyCodeIntroBefore')}{' '}
                <strong dir="ltr" className="text-[#0A2540]">{recoveryMaskedEmail || t('yourRegisteredEmail')}</strong>{t('verifyCodeIntroAfter')}
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('sixDigitVerificationCode')}
                </label>
                <div className="relative">
                  <KeyRound className="absolute start-3 top-3 w-4 h-4 text-[#64748B]" />
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={6}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2.5 font-mono text-base tracking-[0.35em] text-[#0A2540] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || recoveryCode.length !== 6}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? t('verifyingCode') : t('verifyCodeResetPassword')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleForgotPassword}
                  className="font-medium text-[#0052CC] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {t('resendCode')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryStep('request');
                    setErrorMessage('');
                    setInfoMessage('');
                  }}
                  className="font-medium text-[#64748B] hover:text-[#0A2540] flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>{t('changeAccount')}</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && recoveryStep === 'setPassword' && (
            <form onSubmit={handleCompletePasswordReset} className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                {t('setNewPasswordIntroBefore')}{' '}
                <strong dir="ltr" className="text-[#0A2540]">
                  {recoveryMaskedEmail || recoveryVerifiedEmail || t('yourRegisteredEmail')}
                </strong>
                {t('setNewPasswordIntroAfter')}
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('newPasswordLabel')} <span className="text-[#0052CC]">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder={t('passwordPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-10 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-2.5 text-[#64748B] hover:text-[#0A2540] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-2 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-[10px]">
                  <p className="font-semibold text-[#475569]">{t('passwordRequirements')}</p>
                  <div className="grid grid-cols-2 gap-1">
                    <span className={`flex items-center gap-1 ${/[a-zA-Z]/.test(resetNewPassword) ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqLetters')}
                    </span>
                    <span className={`flex items-center gap-1 ${/[0-9]/.test(resetNewPassword) ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqNumbers')}
                    </span>
                    <span className={`flex items-center gap-1 ${/[!?. :/$&@#^*_\-+=]/.test(resetNewPassword) ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqSpecial')}
                    </span>
                    <span className={`flex items-center gap-1 ${resetNewPassword.length >= 8 ? 'text-[#047857] font-medium' : 'text-[#64748B]'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {t('reqLength')}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('confirmNewPasswordLabel')} <span className="text-[#0052CC]">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder={t('reenterNewPasswordPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || resetNewPassword.length < 8 || resetNewPassword !== resetConfirmPassword}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? t('processing') : t('saveNewPasswordAndSignIn')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryStep('request');
                    setErrorMessage('');
                    setInfoMessage('');
                  }}
                  className="text-xs font-medium text-[#64748B] hover:text-[#0A2540] flex items-center justify-center gap-1 mx-auto cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                  <span>{t('changeAccount')}</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'forgot' && recoveryStep === 'resetOob' && (
            <form onSubmit={handleConfirmInAppReset} className="space-y-4">
              {oobValidating ? (
                <div className="py-6 text-center text-xs text-[#475569]">
                  {t('verifyingResetSession')}
                </div>
              ) : (
                <>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {t('setNewPasswordIntroBefore')}{' '}
                    <strong dir="ltr" className="text-[#0A2540]">{oobEmail || t('yourRegisteredEmail')}</strong>
                    {t('setNewPasswordIntroAfter')}
                  </p>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('newPasswordLabel')}
                    </label>
                    <div className="relative">
                      <Lock className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={oobNewPassword}
                        onChange={(e) => setOobNewPassword(e.target.value)}
                        placeholder={t('passwordPlaceholder')}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-10 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute end-3 top-2.5 text-[#64748B] hover:text-[#0A2540] cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('confirmNewPasswordLabel')}
                    </label>
                    <div className="relative">
                      <Lock className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={oobConfirmPassword}
                        onChange={(e) => setOobConfirmPassword(e.target.value)}
                        placeholder={t('reenterNewPasswordPlaceholder')}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] focus:bg-white"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span>{loading ? t('processing') : t('saveNewPasswordAndSignIn')}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOobCode(null);
                        setRecoveryStep('request');
                        setMode('login');
                        setErrorMessage('');
                      }}
                      className="text-xs font-medium text-[#0052CC] hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                      <span>{t('backToSignIn')}</span>
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {mode === 'forgot' && recoveryStep === 'completed' && (
            <div className="space-y-4 text-center py-2">
              <div className="w-11 h-11 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#0A2540]">{t('passwordUpdatedTitle')}</h4>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {t('passwordUpdatedDescBefore')}{' '}
                  <strong dir="ltr" className="text-[#0A2540]">
                    {recoveryVerifiedEmail || recoveryMaskedEmail || t('yourRegisteredEmail')}
                  </strong>{' '}
                  {t('passwordUpdatedDescAfter')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                <span>{t('returnToSignIn')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
