import React, { useState, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  Upload,
  ArrowRight,
  Building2,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import QRCode from 'qrcode';
import { UserProfile, FinancialSettings } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { uploadMediaFile } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
}

export const DepositModal: React.FC<DepositModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'crypto' | 'wire'>('crypto');
  const [selectedCrypto, setSelectedCrypto] = useState<'BTC' | 'USDT'>('BTC');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const [showProofModal, setShowProofModal] = useState(false);
  const [proofAmount, setProofAmount] = useState('');
  const [proofTxHash, setProofTxHash] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [proofImage, setProofImage] = useState<string>('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const activeAddress = selectedCrypto === 'BTC' ? settings.btcAddress : settings.usdtAddress;

  useEffect(() => {
    if (!isOpen || !activeAddress) return;
    let cancelled = false;
    QRCode.toDataURL(activeAddress, { width: 180, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeAddress]);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2500);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('File exceeds 5MB maximum limit.');
      return;
    }

    setUploadingProof(true);
    setSubmitError('');
    try {
      const res = await uploadMediaFile(file, `deposit_proofs/${currentUser.uid}`);
      setProofImage(res.url);
    } catch (err: unknown) {
      setSubmitError(formatFriendlyAppError(err, 'Unable to upload deposit proof. Please try again.'));
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const numAmount = parseFloat(proofAmount);
    if (!numAmount || numAmount <= 0) {
      setSubmitError('Please enter a valid deposit amount.');
      return;
    }

    if (!proofTxHash.trim()) {
      setSubmitError('Please enter the transaction hash, reference, or sending wallet ID.');
      return;
    }

    setIsSubmitting(true);
    try {
      const method = selectedCrypto === 'BTC' ? 'BTC' : 'USDT_ERC20';
      const result = await store.submitPaymentProof({
        userId: currentUser.uid,
        method: activeTab === 'wire' ? 'Bank_Wire' : method,
        amount: numAmount,
        txHashOrRef: proofTxHash,
        proofImageUrl: proofImage || '',
        notes: proofNotes
      });

      if (result.error) {
        setSubmitError(result.error);
      } else {
        setSubmitSuccess(true);
        setTimeout(() => {
          setShowProofModal(false);
          setSubmitSuccess(false);
          setProofAmount('');
          setProofTxHash('');
          setProofImage('');
          setProofNotes('');
          onClose();
        }, 2200);
      }
    } catch (err: unknown) {
      setSubmitError(formatFriendlyAppError(err, 'Unable to submit deposit request. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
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
            <BrandLogo variant="emblem" size="sm" theme="dark" />
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300 block">
                {t('fundingSettlementChannels')}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('depositFundAccount')}</h3>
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

        {/* Tabs */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => setActiveTab('crypto')}
            className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'crypto'
                ? 'text-[#0A2540] border-[#0A2540] bg-white'
                : 'text-[#64748B] border-transparent hover:text-[#0A2540]'
            }`}
          >
            {t('digitalAssetSettlement')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wire')}
            className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'wire'
                ? 'text-[#0A2540] border-[#0A2540] bg-white'
                : 'text-[#64748B] border-transparent hover:text-[#0A2540]'
            }`}
          >
            {t('intlWireBankTransfer')}
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {activeTab === 'crypto' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCrypto('BTC')}
                  className={`p-3 rounded-lg border flex items-center gap-3 text-start transition-colors cursor-pointer ${
                    selectedCrypto === 'BTC'
                      ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                      : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-[#F7931A] text-white flex items-center justify-center font-bold text-base shrink-0">
                    ₿
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0A2540]">Bitcoin</p>
                    <p dir="ltr" className="text-[11px] text-[#64748B] font-mono">{t('btcNetworkSub')}</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCrypto('USDT')}
                  className={`p-3 rounded-lg border flex items-center gap-3 text-start transition-colors cursor-pointer ${
                    selectedCrypto === 'USDT'
                      ? 'bg-[#F8FAFC] border-[#0A2540] ring-1 ring-[#0A2540]'
                      : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-[#26A17B] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    ₮
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0A2540]">Tether USD</p>
                    <p dir="ltr" className="text-[11px] text-[#64748B] font-mono">
                      {settings.networkLabel?.includes('TRC') && !settings.networkLabel?.includes('ERC')
                        ? 'USDT (TRC-20)'
                        : 'USDT Stablecoin'}
                    </p>
                  </div>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0A2540]">
                    {selectedCrypto === 'BTC' ? t('btcSettlementAddress') : t('usdtSettlementAddress')}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] font-semibold border border-[#A7F3D0]">
                    {t('active')}
                  </span>
                </div>

                <div className="bg-white p-3 rounded-lg border border-[#CBD5E1] flex flex-col gap-2">
                  <p dir="ltr" className="font-mono text-xs text-[#0A2540] break-all select-all font-semibold">
                    {activeAddress}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] gap-2">
                    <span className="text-[11px] text-[#64748B] truncate">
                      {t('networkLabelPrefix')}{' '}
                      <strong dir="ltr" className="text-[#0A2540]">
                        {settings.networkLabel ||
                          (selectedCrypto === 'BTC' ? 'Bitcoin Native (SegWit)' : 'Ethereum ERC-20')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(activeAddress, selectedCrypto)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#0A2540] hover:bg-[#13385D] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                    >
                      {copiedText === selectedCrypto ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedText === selectedCrypto ? t('copied') : t('copyAddress')}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-white p-3 rounded-lg border border-[#E2E8F0]">
                  <div className="w-20 h-20 bg-white p-1 rounded border border-[#E2E8F0] flex items-center justify-center shrink-0">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`${selectedCrypto} deposit QR code`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Loader2 className="w-5 h-5 text-[#64748B] animate-spin" />
                    )}
                  </div>
                  <div className="text-xs text-[#475569] space-y-1">
                    <p className="font-semibold text-[#0A2540]">{t('depositVerificationFlow')}</p>
                    <p className="text-[11px]">{t('minDepositNote')}</p>
                    <p className="text-[11px]">{t('depositPendingNote')}</p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowProofModal(true)}
                className="w-full py-3 px-6 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('completedPaymentBtn')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {(() => {
                const hasCustomWire = Boolean(
                  settings.clearingBankName &&
                  settings.clearingBankAccountNumber &&
                  settings.clearingSwiftCode &&
                  settings.clearingSwiftCode.toUpperCase() !== 'AEGSGB2L' &&
                  settings.clearingSwiftCode.toUpperCase() !== 'BRCLGB2L' &&
                  !settings.clearingBankAccountNumber.startsWith('GB82 AEGS') &&
                  !settings.clearingBankAccountNumber.startsWith('GB82 BRCL')
                );
                return (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#0A2540] uppercase tracking-wide">
                      <Building2 className="w-4 h-4 text-[#0052CC]" />
                      <span>{t('wireFundingCoordinates')}</span>
                    </div>

                    {hasCustomWire ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('beneficiaryBank')}</span>
                          <span className="font-semibold text-[#0A2540]">{settings.clearingBankName}</span>
                        </div>
                        {settings.clearingBankAccountName && (
                          <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                            <span className="text-[#64748B]">{t('beneficiaryName')}</span>
                            <span className="font-semibold text-[#0A2540]">{settings.clearingBankAccountName}</span>
                          </div>
                        )}
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('bankAccountIban')}</span>
                          <span dir="ltr" className="font-mono font-semibold text-[#0052CC]">{settings.clearingBankAccountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('swiftBicCodeLabel')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#0A2540]">{settings.clearingSwiftCode}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('targetAccountNumber')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#0A2540]">{currentUser.accountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-[#64748B]">{t('paymentReference')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#B45309]">AEG-{currentUser.accountNumber}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('targetAccountNumber')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#0A2540]">{currentUser.accountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                          <span className="text-[#64748B]">{t('mandatoryPaymentRef')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#B45309]">AEG-{currentUser.accountNumber}</span>
                        </div>
                        <p className="text-[11px] text-[#475569] leading-relaxed pt-1">
                          {t('wireSupportInstruction', { email: 'barclaysbanking47@gmail.com' })}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => setShowProofModal(true)}
                className="w-full py-3 px-6 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('submitWirePaymentReceipt')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {showProofModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
            <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowProofModal(false)}
                  className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
                  aria-label="Back"
                  title="Back"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                </button>
                <div>
                  <span className="text-[10px] font-semibold text-sky-300 uppercase tracking-wider block">
                    {t('depositVerificationTitle')}
                  </span>
                  <h4 className="text-sm font-bold text-white">{t('submitProofOfPayment')}</h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProofModal(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              {submitSuccess ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center border border-[#A7F3D0]">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <h5 className="text-base font-bold text-[#0A2540]">{t('depositRequestSubmitted')}</h5>
                  <p className="text-xs text-[#475569]">
                    {t('depositPendingAlertDesc')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitProof} className="space-y-3.5">
                  {submitError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('amountDepositedLabel')}
                    </label>
                    <div className="relative">
                      <DollarSign className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                      <input
                        type="number"
                        dir="ltr"
                        step="any"
                        min="1"
                        value={proofAmount}
                        onChange={(e) => setProofAmount(e.target.value)}
                        placeholder="e.g. 5000.00"
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('txHashRefLabel')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={proofTxHash}
                      onChange={(e) => setProofTxHash(e.target.value)}
                      placeholder={t('txHashPlaceholder')}
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono focus:outline-none focus:border-[#0052CC]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('uploadProofLabel')}
                    </label>
                    <div className="border-2 border-dashed border-[#CBD5E1] rounded-lg p-3 text-center bg-[#F8FAFC] hover:border-[#0052CC] transition-colors">
                      {uploadingProof ? (
                        <div className="py-4 flex flex-col items-center gap-2 text-[#0052CC]">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span className="text-xs font-medium">{t('uploadingProof')}</span>
                        </div>
                      ) : proofImage ? (
                        <div className="relative">
                          <img
                            src={proofImage}
                            alt="Proof preview"
                            className="max-h-28 mx-auto rounded object-contain border border-[#E2E8F0]"
                          />
                          <button
                            type="button"
                            onClick={() => setProofImage('')}
                            className="absolute top-1 end-1 p-1 rounded-full bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer block">
                          <Upload className="w-5 h-5 text-[#0052CC] mx-auto mb-1" />
                          <span className="text-xs text-[#1E293B] font-medium">{t('clickUploadScreenshot')}</span>
                          <p className="text-[11px] text-[#64748B]">{t('pngJpgLimit')}</p>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {t('additionalNotesOptional')}
                    </label>
                    <input
                      type="text"
                      value={proofNotes}
                      onChange={(e) => setProofNotes(e.target.value)}
                      placeholder={t('originatingBankPlaceholder')}
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || uploadingProof}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isSubmitting ? t('savingDepositRequest') : t('submitDepositForReview')}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
