import React, { useState } from 'react';
import {
  X,
  Lock,
  User,
  Mail,
  Globe,
  KeyRound,
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ArrowLeft,
  ChevronDown,
  AtSign,
  Gift
} from 'lucide-react';
import { SUPPORTED_COUNTRIES } from '../lib/banksData';
import { store } from '../lib/store';
import { UserProfile, AdminRoleRecord, AuthRole } from '../types';
import { BrandLogo } from './BrandLogo';
import confetti from 'canvas-confetti';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register' | 'forgot';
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
  onSuccess
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMessage('');
      setInfoMessage('');
    }
  }, [isOpen, initialMode]);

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
  const [referralCode, setReferralCode] = useState('');

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState(''); // Email, Username, or 10-digit Account Number
  const [loginSecret, setLoginSecret] = useState(''); // Account Password

  // Forgot Password State
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');

  // Welcome Modal state upon successful registration (Do NOT auto-login; show permanent 10-digit account number)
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
        password,
        referralCode: referralCode.trim() || undefined
      });

      if (result.error || !result.user) {
        setErrorMessage(result.error || 'Registration failed');
      } else {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
        setRegisteredUser(result.user);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred during registration.');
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

    if (!loginSecret.trim()) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setLoading(true);
    try {
      const result = await store.loginUser(loginIdentifier, loginSecret);
      if (result.error || (!result.user && !result.adminRecord)) {
        setErrorMessage(result.error || 'Authentication failed');
      } else {
        onSuccess(result.user, result.adminRecord || null, result.role);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Login failed');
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
      const res = await store.recoverPassword(recoveryIdentifier);
      if (res.error || !res.success) {
        setErrorMessage(res.error || 'Unable to locate account for recovery.');
      } else {
        setInfoMessage(res.message || 'Password recovery email dispatched.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Password recovery failed.');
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
        setErrorMessage(result.error || 'Google sign-in failed.');
      } else {
        onSuccess(result.user, result.adminRecord || null, result.role);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Google authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  if (registeredUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
        <div className="relative w-full max-w-lg bg-[#131620] border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 text-white text-center">
          <div className="flex justify-center mb-3">
            <BrandLogo variant="stacked" size="md" showTagline={false} />
          </div>

          <div className="w-12 h-12 rounded-full bg-blue-500/20 text-blue-400 mx-auto flex items-center justify-center mb-3 border border-blue-400/40">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>

          <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-950 text-blue-300 border border-blue-800">
            Permanent Account Created
          </span>

          <h3 className="text-2xl font-black text-white mt-3">
            Welcome to Aegis Online Bank!
          </h3>

          <p className="text-sm text-slate-300 mt-2">
            Welcome, <strong className="text-white">{registeredUser.fullName} {registeredUser.surname}</strong>. Your profile has been permanently saved in Cloud Firestore. Take note of your unique 10-digit account number to sign in.
          </p>

          <div className="my-6 p-4 rounded-2xl bg-[#0F223D] border border-blue-500/30 shadow-inner text-left">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>YOUR PERMANENT 10-DIGIT ACCOUNT NUMBER</span>
              <span className="text-emerald-400 font-semibold">• Active & Synced</span>
            </div>

            <div className="flex items-center justify-between bg-[#0A192F] px-4 py-3 rounded-xl border border-blue-500/40">
              <span className="font-mono text-2xl font-black tracking-widest text-blue-400">
                {registeredUser.accountNumber}
              </span>
              <button
                type="button"
                onClick={() => copyAccountNumber(registeredUser.accountNumber)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
              >
                {copiedAcc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAcc ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-300">
              <div>
                <span className="text-slate-400">Account Tier: </span>
                <span className="font-semibold text-blue-300">{registeredUser.tier}</span>
              </div>
              <div>
                <span className="text-slate-400">Opening Balance: </span>
                <span className="font-semibold text-slate-200">$0.00 USD</span>
              </div>
              <div>
                <span className="text-slate-400">Username: </span>
                <span className="font-mono font-medium text-white">@{registeredUser.username}</span>
              </div>
              <div>
                <span className="text-slate-400">Referral Code: </span>
                <span className="font-mono font-bold text-amber-300">{registeredUser.referralCode}</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              const acc = registeredUser.accountNumber;
              setRegisteredUser(null);
              setMode('login');
              setLoginIdentifier(acc);
              setInfoMessage(`Account ${acc} registered in Firestore! Sign in with your account password to continue.`);
            }}
            className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#2176ff] via-[#4f46e5] to-[#7c3aed] hover:opacity-95 text-white font-bold text-sm tracking-wide shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>Proceed to Login Page</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#131620] border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-white">
        {/* Header with Brand Logo */}
        <div className="px-6 pt-5 pb-4 border-b border-white/[0.08] flex items-center justify-between bg-[#0d0f17]">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="md" />
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch buttons */}
        <div className="flex border-b border-white/[0.08] bg-[#0b0d13]">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMessage(''); setInfoMessage(''); }}
            className={`flex-1 py-3 text-xs font-bold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'login'
                ? 'text-blue-400 border-blue-500 bg-[#131620]'
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMessage(''); setInfoMessage(''); }}
            className={`flex-1 py-3 text-xs font-bold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'register'
                ? 'text-blue-400 border-blue-500 bg-[#131620]'
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => { setMode('forgot'); setErrorMessage(''); setInfoMessage(''); }}
            className={`py-3 px-3 text-xs font-semibold text-center tracking-wide transition-all border-b-2 cursor-pointer ${
              mode === 'forgot'
                ? 'text-blue-400 border-blue-500 bg-[#131620]'
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Recovery
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 p-3 rounded-xl bg-blue-950/70 border border-blue-700 text-blue-200 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email, Username, or 10-Digit Account Number
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="e.g. name@example.com, username, or 4829103847"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Account Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setErrorMessage(''); setInfoMessage(''); }}
                    className="text-[11px] text-blue-400 hover:text-blue-300 hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginSecret}
                    onChange={(e) => setLoginSecret(e.target.value)}
                    placeholder="Enter your account password"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-10 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-full bg-gradient-to-r from-[#2176ff] via-[#4f46e5] to-[#7c3aed] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Authenticating...' : 'Sign In to My Account'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="shrink mx-3 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Or Instant Firebase SSO
                </span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs shadow flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>Continue with Google</span>
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    First Name <span className="text-blue-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Robert"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Surname <span className="text-blue-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    placeholder="e.g. Jenkins"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Username
                  </label>
                  <div className="relative">
                    <AtSign className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''))}
                      placeholder="r.jenkins"
                      className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Referral Code (Optional)
                  </label>
                  <div className="relative">
                    <Gift className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="AEG-123456"
                      className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address <span className="text-blue-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>Country <span className="text-blue-400">*</span></span>
                  </span>
                  <span className="text-[10px] text-slate-400">30+ Countries Supported</span>
                </label>
                <div className="relative">
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl px-3.5 py-2.5 text-xs text-white appearance-none cursor-pointer focus:outline-none focus:border-blue-500 pr-9"
                    required
                  >
                    {SUPPORTED_COUNTRIES.map(c => (
                      <option key={c.code} value={c.name} className="bg-[#0A192F] text-white">
                        {c.flag} {c.name} ({c.currency})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Secure Transaction PIN (4 Digits) <span className="text-blue-400">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 4819"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 font-mono tracking-widest focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Used to authorize withdrawals and card controls.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Password <span className="text-blue-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Letters, numbers, and special character"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-10 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-2 p-2.5 rounded-xl bg-[#071324] border border-[#1E293B] space-y-1 text-[10px]">
                  <p className="font-semibold text-slate-400">Password Requirements:</p>
                  <div className="grid grid-cols-2 gap-1">
                    <span className={`flex items-center gap-1 ${hasLetters ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <CheckCircle2 className="w-3 h-3" /> Letters (a-z, A-Z)
                    </span>
                    <span className={`flex items-center gap-1 ${hasNumbers ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <CheckCircle2 className="w-3 h-3" /> Numbers (0-9)
                    </span>
                    <span className={`flex items-center gap-1 ${hasSpecial ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <CheckCircle2 className="w-3 h-3" /> Special character
                    </span>
                    <span className={`flex items-center gap-1 ${password.length >= 8 ? 'text-emerald-400' : 'text-slate-400'}`}>
                      <CheckCircle2 className="w-3 h-3" /> At least 8 characters
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isPasswordValid || pin.length !== 4}
                className="w-full mt-3 py-3 px-4 rounded-full bg-gradient-to-r from-[#2176ff] via-[#4f46e5] to-[#7c3aed] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-40 cursor-pointer"
              >
                {loading ? 'Creating Permanent Account...' : 'Complete Registration'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/10" />
                <span className="shrink mx-3 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Or Quick Setup
                </span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs shadow flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>Register / Continue with Google</span>
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="text-xs text-slate-300">
                <p>Enter your registered email address, username, or 10-digit account number. We will dispatch a Firebase password reset link to your registered email.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email, Username, or 10-Digit Account Number
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={recoveryIdentifier}
                    onChange={(e) => setRecoveryIdentifier(e.target.value)}
                    placeholder="e.g. 4829103847 or user@example.com"
                    className="w-full bg-[#0F223D] border border-[#1E293B] rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {loading ? 'Sending Reset Link...' : 'Send Password Reset Email'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs text-blue-400 hover:text-blue-300 hover:underline flex items-center justify-center gap-1 mx-auto"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
