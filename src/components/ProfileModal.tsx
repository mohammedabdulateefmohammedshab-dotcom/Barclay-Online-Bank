import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  ShieldCheck,
  CheckCircle2,
  Camera,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Save,
  ArrowLeft
} from 'lucide-react';
import { UserProfile, VerificationRequest } from '../types';
import { SUPPORTED_COUNTRIES } from '../lib/banksData';
import { store, formatFriendlyAppError } from '../lib/store';
import { uploadMediaFile } from '../lib/firebase';
import { useI18n } from '../lib/i18nContext';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  verificationRequests?: VerificationRequest[];
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  verificationRequests = []
}) => {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(currentUser.username || '');
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [surname, setSurname] = useState(currentUser.surname);
  const [country, setCountry] = useState(currentUser.country);
  const [phoneNumber, setPhoneNumber] = useState(currentUser.phoneNumber || '');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUsername(currentUser.username || '');
      setFullName(currentUser.fullName);
      setSurname(currentUser.surname);
      setCountry(currentUser.country);
      setPhoneNumber(currentUser.phoneNumber || '');
      setFeedback(null);
      setEditing(false);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const userVerifs = verificationRequests.filter((v) => v.userId === currentUser.uid);
  const isKycVerified =
    userVerifs.some((v) => v.status === 'Approved') || currentUser.tier !== 'Tier 1';
  const isKycPending =
    !isKycVerified && userVerifs.some((v) => v.status === 'Pending Review');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Profile image must be under 5MB.' });
      return;
    }

    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const uploaded = await uploadMediaFile(file, `profile_pictures/${currentUser.uid}`);
      const res = await store.updateUserProfile(currentUser.uid, { photoUrl: uploaded.url });
      if (res.success) {
        setFeedback({ type: 'success', text: 'Profile updated successfully.' });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Unable to save profile photo.' });
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: formatFriendlyAppError(err, 'Unable to upload profile photo. Please try again.')
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await store.updateUserProfile(currentUser.uid, {
        username,
        fullName,
        surname,
        country,
        phoneNumber
      });
      if (res.success) {
        setFeedback({ type: 'success', text: 'Profile updated successfully.' });
        setEditing(false);
      } else {
        setFeedback({ type: 'error', text: res.error || 'Unable to complete your request.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const refCode = currentUser.referralCode || `AEG-${currentUser.accountNumber.slice(-6)}`;
  const memberSince = currentUser.createdAt
    ? new Date(currentUser.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    : 'Active Member';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (editing ? setEditing(false) : onClose())}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('clientProfileIdentity')}</h3>
              <p className="text-[11px] text-slate-300">{t('verifiedAccountProfile')}</p>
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

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Avatar Upload & Verification Badge */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <label className="relative cursor-pointer group shrink-0">
                {currentUser.photoUrl ? (
                  <img
                    src={currentUser.photoUrl}
                    alt={currentUser.fullName}
                    className="w-14 h-14 rounded-lg object-cover border border-[#CBD5E1]"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-[#0A2540] text-white flex items-center justify-center text-lg font-bold">
                    {currentUser.fullName.charAt(0)}{currentUser.surname.charAt(0)}
                  </div>
                )}
                <div className="absolute -bottom-1 -end-1 w-6 h-6 rounded-full bg-[#0052CC] text-white flex items-center justify-center shadow border border-white">
                  {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <div className="min-w-0">
                <h4 className="font-bold text-[#0A2540] text-sm sm:text-base truncate">
                  {currentUser.fullName} {currentUser.surname}
                </h4>
                <p dir="ltr" className="text-xs text-[#64748B] font-mono truncate">{currentUser.email}</p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                  currentUser.status === 'suspended'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{currentUser.status === 'suspended' ? t('restricted') : t('active')}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1 ${
                  isKycVerified
                    ? 'bg-[#E6F0FA] text-[#0052CC] border-[#BFDBFE]'
                    : isKycPending
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-[#475569] border-[#CBD5E1]'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>
                  {isKycVerified ? t('kycVerified') : isKycPending ? t('kycPending') : t('standardTier')}
                </span>
              </span>
            </div>
          </div>

          {editing ? (
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">{t('firstName')}</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">{t('surname')}</label>
                  <input
                    type="text"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">{t('userIdLabel')}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''))}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">{t('countryLabel')}</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                  >
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name} className="bg-white">
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">{t('registeredPhoneLabel')}</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+44 7700 900000"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono"
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="w-1/2 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569] font-semibold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-1/2 py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? t('saving') : t('saveChanges')}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('fullLegalNameLabel')}</span>
                <span className="font-bold text-[#0A2540] text-sm mt-0.5 block">
                  {currentUser.fullName} {currentUser.surname}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('tenDigitAccountLabel')}</span>
                <span dir="ltr" className="font-mono font-bold text-[#0A2540] text-sm mt-0.5 block tabular-nums">
                  {currentUser.accountNumber}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('accountStatusLabel')}</span>
                <span className={`font-semibold text-xs mt-0.5 block ${currentUser.status === 'suspended' ? 'text-rose-700' : 'text-[#047857]'}`}>
                  {currentUser.status === 'suspended' ? t('restricted') : t('activeAndVerified')}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('accountTierOpenedLabel')}</span>
                <span dir="ltr" className="font-medium text-[#0A2540] text-xs mt-0.5 block">
                  {currentUser.tier} &middot; {memberSince}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('registeredEmailLabel')}</span>
                <span dir="ltr" className="font-mono text-[#0A2540] font-medium text-xs mt-0.5 block truncate">
                  {currentUser.email}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('registeredPhoneShort')}</span>
                <span dir="ltr" className="font-mono text-[#0A2540] text-xs mt-0.5 block">
                  {currentUser.phoneNumber?.trim() || t('notProvided')}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('countryOfResidence')}</span>
                <span className="font-medium text-[#0A2540] text-xs mt-0.5 block">{currentUser.country}</span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('userIdLabel')}</span>
                <span dir="ltr" className="font-mono font-semibold text-[#0A2540] text-xs mt-0.5 block">
                  {currentUser.username || 'client'}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between sm:col-span-2">
                <div>
                  <span className="text-[10px] text-[#64748B] block uppercase font-semibold">{t('clientInvitationCodeLabel')}</span>
                  <span dir="ltr" className="font-mono font-bold text-[#0A2540] text-xs mt-0.5 block">{refCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(refCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="p-2 rounded-md bg-white border border-[#CBD5E1] text-[#0A2540] hover:bg-[#EEF2F6] cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2.5">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="w-1/2 py-2.5 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                {t('editProfile')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`${editing ? 'w-full' : 'w-1/2'} py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer`}
            >
              {t('close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
