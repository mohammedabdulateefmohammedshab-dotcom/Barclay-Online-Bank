import React, { useState } from 'react';
import { X, Lock, KeyRound, ShieldCheck, CheckCircle2, AlertCircle, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { UserProfile } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { useI18n } from '../lib/i18nContext';

interface SecuritySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
}

export const SecuritySettingsModal: React.FC<SecuritySettingsModalProps> = ({
  isOpen,
  onClose,
  currentUser
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'pin' | 'password'>('pin');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (currentPin !== currentUser.pin) {
      setErrorMsg('Current PIN is incorrect.');
      return;
    }

    if (!/^\d{4}$/.test(newPin)) {
      setErrorMsg('New PIN must be exactly 4 numeric digits.');
      return;
    }

    if (newPin !== confirmPin) {
      setErrorMsg('New PIN and Confirm PIN do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await store.updateUserProfile(currentUser.uid, { pin: newPin });
      if (!res.success) {
        setErrorMsg(res.error || 'Unable to update your security PIN.');
        return;
      }
      await store.sendDirectNotification({
        accountNumber: currentUser.accountNumber,
        title: 'Security PIN Updated',
        message: 'Your 4-digit transaction authorization PIN has been permanently updated.',
        type: 'security'
      });
      setSuccessMsg('Account security PIN updated successfully.');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyAppError(err, 'Unable to update your security PIN.'));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const hasLetters = /[a-zA-Z]/.test(newPass);
    const hasNumbers = /[0-9]/.test(newPass);
    const hasSpecial = /[!?. :/$&@#^*_\-+=]/.test(newPass);
    if (!hasLetters || !hasNumbers || !hasSpecial || newPass.length < 8) {
      setErrorMsg('New password must be at least 8 characters and include letters, numbers, and a special character.');
      return;
    }

    if (newPass !== confirmPass) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    if (!auth.currentUser || !auth.currentUser.email) {
      setErrorMsg('Please sign in again before changing your password.');
      return;
    }

    setLoading(true);
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPass);
      await reauthenticateWithCredential(auth.currentUser, credential);
      const res = await store.updateUserPassword(newPass);
      if (!res.success) {
        setErrorMsg(res.error || 'Password update failed.');
        return;
      }
      setSuccessMsg('Account password updated successfully.');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err: unknown) {
      const authCode = (err as { code?: string } | null)?.code;
      if (authCode === 'auth/wrong-password' || authCode === 'auth/invalid-credential') {
        setErrorMsg('Current password is incorrect.');
      } else {
        setErrorMsg(formatFriendlyAppError(err, 'Unable to change password. Please try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('securitySettingsTitle')}</h3>
              <p className="text-[11px] text-slate-300">{t('securitySettingsSub')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => { setActiveTab('pin'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`flex-1 py-3 text-xs font-semibold transition-colors border-b-2 flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'pin'
                ? 'border-[#0A2540] text-[#0A2540] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{t('tab4DigitPin')}</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('password'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`flex-1 py-3 text-xs font-semibold transition-colors border-b-2 flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'password'
                ? 'border-[#0A2540] text-[#0A2540] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t('tabChangePassword')}</span>
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {successMsg && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeTab === 'pin' ? (
            <form onSubmit={handleUpdatePin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('current4DigitPin')}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  maxLength={4}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-center font-mono text-sm tracking-widest text-[#0A2540] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('new4DigitPin')}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-center font-mono text-sm tracking-widest text-[#0A2540] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('confirmNewPin')}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-center font-mono text-sm tracking-widest text-[#0A2540] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? t('savingNewPin') : t('saveNewPin')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('currentAccPassword')}
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder={t('enterPasswordPlaceholder')}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('newPasswordRequired')}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder={t('passwordPlaceholder')}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-3.5 pe-10 py-2.5 text-xs text-[#1E293B] focus:outline-none focus:border-[#0052CC]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-2.5 text-[#64748B] hover:text-[#0A2540] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('confirmNewPasswordRequired')}
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder={t('confirmNewPasswordRequired')}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? t('updatingPassword') : t('saveNewPassword')}
              </button>
            </form>
          )}

          <div className="pt-3 text-[11px] text-[#64748B] flex items-center justify-between border-t border-[#E2E8F0]">
            <span className="flex items-center gap-1.5 text-[#047857] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t('protectedAccountSecurity')}</span>
            </span>
            <span className="font-mono text-[10px]">{t('activeSessionBadge')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
