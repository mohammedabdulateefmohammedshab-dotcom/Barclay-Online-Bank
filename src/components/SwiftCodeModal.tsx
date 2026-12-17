import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  Upload,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import QRCode from 'qrcode';
import { UserProfile, FinancialSettings, PaymentMethod } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { uploadMediaFile } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface SwiftCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
}

export const SwiftCodeModal: React.FC<SwiftCodeModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings
}) => {
  const { t } = useI18n();
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('BTC');
  const [txHash, setTxHash] = useState('');
  const [notes] = useState('');
  const [proofImage, setProofImage] = useState<string>('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const currentAddress = selectedMethod === 'BTC' ? settings.btcAddress : settings.usdtAddress;

  useEffect(() => {
    if (!isOpen || !currentAddress) return;
    let cancelled = false;
    QRCode.toDataURL(currentAddress, { width: 180, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentAddress]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentAddress);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(t('fileSizeUnder5Mb'));
      return;
    }

    setUploadingProof(true);
    setErrorMessage('');
    try {
      const uploaded = await uploadMediaFile(file, `swift_proofs/${currentUser.uid}`);
      setProofImage(uploaded.url);
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, t('unableSubmitSwift')));
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!txHash.trim()) {
      setErrorMessage(t('provideTxHashRequired'));
      return;
    }

    setIsSubmitting(true);
    try {
      await store.submitSwiftRequest({
        userId: currentUser.uid,
        paymentMethod: selectedMethod,
        txHashOrRef: txHash.trim(),
        proofImageUrl: proofImage || undefined,
        adminNotes: notes.trim() || undefined
      });

      setSuccess(true);
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, t('unableSubmitSwift')));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] max-h-[92vh] flex flex-col">
        {/* Header Bar */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <BrandLogo variant="emblem" size="sm" theme="dark" />
            <div className="border-s border-white/20 ps-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300 block">
                {t('intlWireClearance')}
              </span>
              <h3 className="text-sm font-bold text-white">{t('swiftCodeVerificationTitle')}</h3>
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

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {success ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#047857]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-[#0A2540]">{t('swiftVerificationSubmitted')}</h3>
              <p className="text-xs text-[#475569] leading-relaxed max-w-md mx-auto">
                {t('swiftVerificationDesc', { email: 'barclaysbanking47@gmail.com' })}
              </p>
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-start text-xs space-y-2">
                <div className="flex justify-between text-[#64748B]">
                  <span>{t('customerAccountColon')}</span>
                  <span dir="ltr" className="font-mono text-[#0A2540] font-bold">{currentUser.accountNumber}</span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>{t('paymentGatewayColon')}</span>
                  <span className="font-semibold text-[#0A2540]">
                    {selectedMethod === 'BTC'
                      ? t('bitcoinNetworkNative')
                      : settings.networkLabel || t('usdtStablecoin')}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>{t('verificationStatusColon')}</span>
                  <span className="text-amber-700 font-semibold">{t('pendingBarclayReview')}</span>
                </div>
              </div>
              <p className="text-[11px] text-[#64748B]">{t('swiftApprovalActivationNote')}</p>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                {t('returnToDashboard')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Fee Notice Banner */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0052CC] block">
                    {t('intlWireClearance')}
                  </span>
                  <h4 className="text-sm font-bold text-[#0A2540] mt-0.5">{t('swiftAuthFeeTitle')}</h4>
                  <p className="text-[11px] text-[#475569] mt-0.5">{t('swiftAuthFeeDesc')}</p>
                </div>
                <div className="text-end shrink-0">
                  <span dir="ltr" className="text-xl font-bold font-mono tabular-nums text-[#0A2540]">$2,500</span>
                  <span className="text-[10px] block text-[#64748B]">{t('usdOneTime')}</span>
                </div>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-2">
                  {t('selectClearingMethod')}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMethod('BTC')}
                    className={`p-3 rounded-lg border text-start flex items-center gap-3 transition-colors cursor-pointer ${
                      selectedMethod === 'BTC'
                        ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                        : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#F7931A] text-white flex items-center justify-center shrink-0 font-bold">
                      ₿
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#0A2540] leading-tight">{t('bitcoinLabel')}</p>
                      <p className="text-[10px] text-[#64748B]">{t('btcNative')}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMethod('USDT_ERC20')}
                    className={`p-3 rounded-lg border text-start flex items-center gap-3 transition-colors cursor-pointer ${
                      selectedMethod === 'USDT_ERC20'
                        ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                        : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#26A17B] text-white flex items-center justify-center shrink-0 font-bold text-sm">
                      ₮
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#0A2540] leading-tight">{t('tetherUsd')}</p>
                      <p className="text-[10px] text-[#64748B]">
                        {settings.networkLabel || t('ethereumErc20')}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B] font-medium">{t('designatedSettlementAddr')}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] font-semibold">
                    {t('activeAddressBadge')}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-20 h-20 p-1.5 rounded-lg bg-white border border-[#E2E8F0] shrink-0 flex items-center justify-center">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="Deposit QR" className="w-full h-full object-contain" />
                    ) : (
                      <Loader2 className="w-5 h-5 text-[#64748B] animate-spin" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div dir="ltr" className="p-2.5 rounded-lg bg-white border border-[#CBD5E1] font-mono text-xs text-[#0A2540] break-all select-all leading-relaxed text-left">
                      {currentAddress}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="mt-2 text-xs font-semibold text-[#0052CC] hover:underline flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedAddress ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedAddress ? t('addressCopied') : t('copySettlementAddress')}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('txHashPaymentRefLabel')} <span className="text-[#0052CC]">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder={t('txHashPlaceholder')}
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                  {t('uploadProofReceiptOptional')}
                </label>
                <div className="relative border-2 border-dashed border-[#CBD5E1] hover:border-[#0052CC] rounded-lg p-3 text-center bg-[#F8FAFC] transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  {uploadingProof ? (
                    <div className="flex items-center justify-center gap-2 text-xs text-[#0052CC] py-1">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t('uploadingProofScreenshot')}</span>
                    </div>
                  ) : proofImage ? (
                    <div className="flex items-center justify-center gap-3">
                      <img src={proofImage} alt={t('proofAttached')} className="w-12 h-12 object-cover rounded border border-[#CBD5E1]" />
                      <div className="text-start">
                        <p className="text-xs font-semibold text-[#047857]">{t('proofAttached')}</p>
                        <p className="text-[10px] text-[#64748B]">{t('clickReplaceImage')}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 text-xs text-[#475569]">
                      <Upload className="w-4 h-4 text-[#0052CC]" />
                      <span>{t('attachScreenshotPrompt')}</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || uploadingProof || !txHash.trim()}
                className="w-full py-3 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span>{isSubmitting ? t('submittingForReview') : t('confirmClearingDeposit')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>

              <p className="text-[11px] text-center text-[#64748B]">{t('swiftFeeNotice')}</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
