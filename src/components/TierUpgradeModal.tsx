import React, { useState, useRef } from 'react';
import {
  X,
  Camera,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowRight,
  UserCheck,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import { UserProfile, FinancialSettings } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { uploadMediaFile } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface TierUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
}

export const TierUpgradeModal: React.FC<TierUpgradeModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings
}) => {
  const { t } = useI18n();
  const [selectedTargetTier, setSelectedTargetTier] = useState<'Tier 2' | 'Tier 3'>(
    currentUser.tier === 'Tier 1' ? 'Tier 2' : 'Tier 3'
  );
  const [mediaData, setMediaData] = useState<string>('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [documentType, setDocumentType] = useState('Passport');
  const [documentNumber, setDocumentNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [useCamera, setUseCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState(false);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(t('fileSizeUnder5Mb'));
      return;
    }

    setUploadingMedia(true);
    setErrorMessage('');
    try {
      const res = await uploadMediaFile(file, `kyc_docs/${currentUser.uid}`);
      setMediaData(res.url);
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, t('verificationSubmitFailed')));
    } finally {
      setUploadingMedia(false);
    }
  };

  const startWebcam = async () => {
    setUseCamera(true);
    setErrorMessage('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setErrorMessage(t('cameraUnavailableUpload'));
      setUseCamera(false);
    }
  };

  const captureWebcamSnapshot = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          async (blob) => {
            if (blob) {
              const file = new File([blob], `biometric_${Date.now()}.jpg`, { type: 'image/jpeg' });
              setUploadingMedia(true);
              try {
                const res = await uploadMediaFile(file, `kyc_docs/${currentUser.uid}`);
                setMediaData(res.url);
              } catch {
                setMediaData(canvas.toDataURL('image/jpeg', 0.8));
              } finally {
                setUploadingMedia(false);
              }
            }
          },
          'image/jpeg',
          0.82
        );
      }
      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
      setUseCamera(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!mediaData) {
      setErrorMessage(
        selectedTargetTier === 'Tier 2'
          ? t('uploadBiometricFaceRequired')
          : t('uploadGovIdRequired')
      );
      return;
    }

    setLoading(true);
    try {
      const result = await store.submitTierUpgrade({
        userId: currentUser.uid,
        targetTier: selectedTargetTier,
        verificationType: selectedTargetTier === 'Tier 2' ? 'facial' : 'government_id',
        mediaUrl: mediaData,
        documentType: selectedTargetTier === 'Tier 2' ? 'Biometric Facial Photo' : documentType,
        documentNumber: documentNumber || `DOC-${Date.now().toString(36).toUpperCase()}`,
        notes
      });

      if (result.error) {
        setErrorMessage(result.error);
      } else {
        setSuccessMessage(true);
        setTimeout(() => {
          setSuccessMessage(false);
          onClose();
        }, 2500);
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, t('verificationSubmitFailed')));
    } finally {
      setLoading(false);
    }
  };

  const currentFee =
    selectedTargetTier === 'Tier 2' ? settings.tier2UpgradeFee : settings.tier3UpgradeFee;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (useCamera ? setUseCamera(false) : onClose())}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <BrandLogo variant="emblem" size="sm" theme="dark" />
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300 block">
                {t('accountVerificationKyc')}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('upgradeLimitsTitle')}</h3>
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

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedTargetTier('Tier 2')}
              className={`p-3.5 rounded-lg border text-start transition-colors cursor-pointer ${
                selectedTargetTier === 'Tier 2'
                  ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                  : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 gap-1">
                <span className="text-xs font-bold text-[#0A2540]">{t('tier2PremierLabel')}</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E6F0FA] text-[#0052CC] border border-[#BFDBFE]">
                  {t('feeBadge', { fee: settings.tier2UpgradeFee })}
                </span>
              </div>
              <p className="text-[11px] text-[#475569]">
                <strong>{t('requiresPrefix')}</strong> {t('facialVerification')}
              </p>
              <div className="mt-2 text-[11px] text-[#64748B] space-y-0.5">
                <p>
                  {t('dailyLimitColonLabel')}{' '}
                  <strong dir="ltr" className="text-[#0A2540] tabular-nums">
                    ${settings.tier2DailyLimit.toLocaleString('en-US')}
                  </strong>
                </p>
                <p>
                  {t('monthlyLimitColonLabel')}{' '}
                  <strong dir="ltr" className="text-[#0A2540] tabular-nums">
                    ${settings.tier2MonthlyLimit.toLocaleString('en-US')}
                  </strong>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTargetTier('Tier 3')}
              className={`p-3.5 rounded-lg border text-start transition-colors cursor-pointer ${
                selectedTargetTier === 'Tier 3'
                  ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                  : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 gap-1">
                <span className="text-xs font-bold text-[#0A2540]">{t('tier3PrivateLabel')}</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  {t('feeBadge', { fee: settings.tier3UpgradeFee })}
                </span>
              </div>
              <p className="text-[11px] text-[#475569]">
                <strong>{t('requiresPrefix')}</strong> {t('governmentIssuedId')}
              </p>
              <div className="mt-2 text-[11px] text-[#64748B] space-y-0.5">
                <p>
                  {t('dailyLimitColonLabel')}{' '}
                  <strong dir="ltr" className="text-[#0A2540] tabular-nums">
                    ${settings.tier3DailyLimit.toLocaleString('en-US')}
                  </strong>
                </p>
                <p>
                  {t('monthlyLimitColonLabel')}{' '}
                  <strong dir="ltr" className="text-[#0A2540] tabular-nums">
                    ${settings.tier3MonthlyLimit.toLocaleString('en-US')}
                  </strong>
                </p>
              </div>
            </button>
          </div>

          {successMessage ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center border border-[#A7F3D0]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h5 className="text-base font-bold text-[#0A2540]">{t('verificationSubmitted')}</h5>
              <p className="text-xs text-[#475569]">{t('verificationPendingReviewDesc')}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {selectedTargetTier === 'Tier 2' ? (
                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0A2540]">
                    <UserCheck className="w-4 h-4 text-[#0052CC]" />
                    <span>{t('facialPhotoCaptureTitle')}</span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {t('facialPhotoCaptureDesc')}
                  </p>

                  {useCamera ? (
                    <div className="space-y-2">
                      <div className="rounded-lg overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={captureWebcamSnapshot}
                          className="flex-1 py-2 bg-[#047857] hover:bg-[#065F46] text-white rounded-md text-xs font-semibold cursor-pointer"
                        >
                          {t('snapPhoto')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setUseCamera(false)}
                          className="px-3 py-2 bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#1E293B] rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                          <span>Back</span>
                        </button>
                      </div>
                    </div>
                  ) : uploadingMedia ? (
                    <div className="p-6 text-center text-[#0052CC] flex flex-col items-center gap-2 bg-white rounded-lg border border-[#CBD5E1]">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span className="text-xs font-medium">{t('uploadingVerificationImg')}</span>
                    </div>
                  ) : mediaData ? (
                    <div className="relative p-2 bg-white rounded-lg border border-[#CBD5E1]">
                      <img src={mediaData} alt={t('facialVerification')} className="max-h-40 mx-auto rounded object-cover" />
                      <button
                        type="button"
                        onClick={() => setMediaData('')}
                        className="absolute top-3 end-3 p-1 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200 cursor-pointer"
                        aria-label={t('close')}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={startWebcam}
                        className="p-4 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#0052CC] bg-white flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Camera className="w-5 h-5 text-[#0052CC]" />
                        <span className="text-xs font-semibold text-[#0A2540]">{t('useWebcam')}</span>
                        <span className="text-[11px] text-[#64748B]">{t('liveSnap')}</span>
                      </button>

                      <label className="cursor-pointer p-4 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#0052CC] bg-white flex flex-col items-center justify-center gap-1.5 transition-colors">
                        <Upload className="w-5 h-5 text-[#0052CC]" />
                        <span className="text-xs font-semibold text-[#0A2540]">{t('uploadPhoto')}</span>
                        <span className="text-[11px] text-[#64748B]">PNG / JPG</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0A2540]">
                    <FileText className="w-4 h-4 text-[#0052CC]" />
                    <span>{t('govIdTitle')}</span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {t('govIdDesc')}
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">
                        {t('documentTypeLabel')}
                      </label>
                      <select
                        value={documentType}
                        onChange={(e) => setDocumentType(e.target.value)}
                        className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs text-[#1E293B]"
                      >
                        <option value="Passport">{t('docPassport')}</option>
                        <option value="National ID">{t('docNationalId')}</option>
                        <option value="Driver's License">{t('docDriversLicense')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">
                        {t('documentNumberLabel')}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={documentNumber}
                        onChange={(e) => setDocumentNumber(e.target.value)}
                        placeholder="e.g. A9281034"
                        className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-xs text-[#1E293B] font-mono"
                      />
                    </div>
                  </div>

                  {uploadingMedia ? (
                    <div className="p-6 text-center text-[#0052CC] flex flex-col items-center gap-2 bg-white rounded-lg border border-[#CBD5E1]">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span className="text-xs font-medium">{t('uploadingVerificationDoc')}</span>
                    </div>
                  ) : mediaData ? (
                    <div className="relative p-2 bg-white rounded-lg border border-[#CBD5E1]">
                      <img src={mediaData} alt={t('governmentIssuedId')} className="max-h-40 mx-auto rounded object-contain" />
                      <button
                        type="button"
                        onClick={() => setMediaData('')}
                        className="absolute top-3 end-3 p-1 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200 cursor-pointer"
                        aria-label={t('close')}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block border-2 border-dashed border-[#CBD5E1] rounded-lg p-4 text-center bg-white hover:border-[#0052CC] transition-colors">
                      <Upload className="w-5 h-5 text-[#0052CC] mx-auto mb-1" />
                      <span className="text-xs text-[#0A2540] font-semibold">{t('clickUploadDocScan')}</span>
                      <p className="text-[11px] text-[#64748B]">{t('highResLimit')}</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">
                  {t('complianceNotesOptional')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('optionalVerificationNotes')}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B]"
                />
              </div>

              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
                <span className="text-[#475569]">{t('configuredUpgradeFee')}</span>
                <span dir="ltr" className="font-bold text-[#0A2540] tabular-nums">
                  ${currentFee.toLocaleString('en-US')} {t('usdUnit')}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || uploadingMedia || !mediaData}
                className="w-full py-3 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <span>
                  {loading
                    ? t('submittingComplianceQueue')
                    : t('submitForTierReview', { tier: selectedTargetTier })}
                </span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
