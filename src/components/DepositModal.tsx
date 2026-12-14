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
  Loader2
} from 'lucide-react';
import QRCode from 'qrcode';
import { UserProfile, FinancialSettings } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { uploadMediaFile } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';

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
    } catch (err: any) {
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
    } catch (err: any) {
      setSubmitError(formatFriendlyAppError(err, 'Unable to submit deposit request. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#00172e] border border-[#003866] rounded-2xl shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#002b52] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="sm" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Funding & Crypto Options
              </span>
              <h3 className="text-base font-extrabold text-white">Deposit & Fund Account</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#002850] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch: Crypto vs Wire */}
        <div className="flex border-b border-[#002b52] bg-[#001224]">
          <button
            onClick={() => setActiveTab('crypto')}
            className={`flex-1 py-3 text-xs font-bold text-center tracking-wide border-b-2 transition-all ${
              activeTab === 'crypto'
                ? 'text-cyan-400 border-cyan-400 bg-[#001c38]'
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            Cryptocurrency (Instant Gateways)
          </button>
          <button
            onClick={() => setActiveTab('wire')}
            className={`flex-1 py-3 text-xs font-bold text-center tracking-wide border-b-2 transition-all ${
              activeTab === 'wire'
                ? 'text-cyan-400 border-cyan-400 bg-[#001c38]'
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            International Wire / Bank Transfer
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {activeTab === 'crypto' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCrypto('BTC')}
                  className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-all ${
                    selectedCrypto === 'BTC'
                      ? 'bg-[#00264d] border-amber-500 shadow-md shadow-amber-500/10'
                      : 'bg-[#001c38] border-[#003366] hover:border-slate-500'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#F7931A] text-white flex items-center justify-center font-bold text-lg shadow shrink-0">
                    ₿
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Bitcoin</p>
                    <p className="text-[10px] text-amber-400 font-mono">BTC Network</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCrypto('USDT')}
                  className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-all ${
                    selectedCrypto === 'USDT'
                      ? 'bg-[#00264d] border-emerald-500 shadow-md shadow-emerald-500/10'
                      : 'bg-[#001c38] border-[#003366] hover:border-slate-500'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-[#26A17B] text-white flex items-center justify-center font-black text-sm shadow shrink-0">
                    ₮
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Tether USD</p>
                    <p className="text-[10px] text-emerald-400 font-mono">
                      {settings.networkLabel?.includes('TRC') && !settings.networkLabel?.includes('ERC')
                        ? 'USDT (TRC-20)'
                        : 'USDT Stablecoin'}
                    </p>
                  </div>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#001f3d] border border-[#003866] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    {selectedCrypto === 'BTC' ? 'Official Bitcoin Deposit Address' : 'Official Tether (USDT) Address'}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 font-mono border border-cyan-800">
                    Active Address
                  </span>
                </div>

                <div className="bg-[#001326] p-3 rounded-lg border border-[#002d57] flex flex-col gap-2">
                  <p className="font-mono text-xs text-cyan-300 break-all select-all font-semibold">
                    {activeAddress}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-[#002447] gap-2">
                    <span className="text-[10px] text-slate-400 truncate">
                      Network:{' '}
                      <strong className="text-white">
                        {settings.networkLabel ||
                          (selectedCrypto === 'BTC' ? 'Bitcoin Native (SegWit)' : 'Ethereum ERC-20')}
                      </strong>
                    </span>
                    <button
                      onClick={() => copyToClipboard(activeAddress, selectedCrypto)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#003366] hover:bg-[#004080] text-cyan-300 text-xs font-medium transition-colors shrink-0"
                    >
                      {copiedText === selectedCrypto ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedText === selectedCrypto ? 'Copied!' : 'Copy Address'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-[#001830] p-3 rounded-lg border border-[#00284d]">
                  <div className="w-20 h-20 bg-white p-1.5 rounded-lg flex items-center justify-center shrink-0">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`${selectedCrypto} deposit QR code`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Loader2 className="w-5 h-5 text-slate-700 animate-spin" />
                    )}
                  </div>
                  <div className="text-xs text-slate-300 space-y-0.5">
                    <p className="font-semibold text-white">Deposit Verification Flow</p>
                    <p className="text-[11px] text-slate-400">Minimum deposit: 50 USD equivalent.</p>
                    <p className="text-[11px] text-slate-400">Deposits remain <strong>Pending</strong> during verification review; your balance is credited once per approved deposit.</p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowProofModal(true)}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                >
                  <CheckCircle2 className="w-5 h-5 text-slate-950" />
                  <span>I Have Made the Payment</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {(() => {
                const hasCustomWire = Boolean(
                  settings.clearingBankName &&
                  settings.clearingBankAccountNumber &&
                  settings.clearingSwiftCode &&
                  settings.clearingSwiftCode !== 'AEGSGB2L' &&
                  !settings.clearingBankAccountNumber.startsWith('GB82 AEGS')
                );
                return (
                  <div className="p-4 rounded-xl bg-[#001f3d] border border-[#003866] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wide">
                      <Building2 className="w-4 h-4" />
                      <span>Wire Funding Details</span>
                    </div>

                    {hasCustomWire ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">Beneficiary Bank:</span>
                          <span className="font-semibold text-white">{settings.clearingBankName}</span>
                        </div>
                        {settings.clearingBankAccountName && (
                          <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                            <span className="text-slate-400">Beneficiary Name:</span>
                            <span className="font-semibold text-white">{settings.clearingBankAccountName}</span>
                          </div>
                        )}
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">Bank Account / IBAN:</span>
                          <span className="font-mono font-semibold text-cyan-300">{settings.clearingBankAccountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">SWIFT / BIC Code:</span>
                          <span className="font-mono font-bold text-cyan-300">{settings.clearingSwiftCode}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">Your Target Account Number:</span>
                          <span className="font-mono font-bold text-cyan-400">{currentUser.accountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-400">Mandatory Payment Reference:</span>
                          <span className="font-mono font-bold text-amber-300">AEG-{currentUser.accountNumber}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">Your Target Account Number:</span>
                          <span className="font-mono font-bold text-cyan-400">{currentUser.accountNumber}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-[#002d57]">
                          <span className="text-slate-400">Mandatory Payment Reference:</span>
                          <span className="font-mono font-bold text-amber-300">AEG-{currentUser.accountNumber}</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                          Contact Customer Support through Live Chat or the Support page to receive verified wire settlement coordinates for your region before submitting your receipt below.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => setShowProofModal(true)}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition-all"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>I Have Made the Wire Payment (Submit Receipt)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {showProofModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-[#001933] border border-cyan-500/50 rounded-2xl shadow-2xl p-6 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-[#002c59]">
              <div>
                <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">
                  Deposit Verification
                </span>
                <h4 className="text-base font-extrabold text-white">Submit Proof of Payment</h4>
              </div>
              <button
                onClick={() => setShowProofModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitSuccess ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-400/40">
                  <CheckCircle2 className="w-8 h-8 animate-bounce" />
                </div>
                <h5 className="text-lg font-bold text-white">Deposit Request Submitted</h5>
                <p className="text-xs text-slate-300">
                  Your deposit is now marked <strong>Pending</strong>. You will be notified as soon as our verification team completes review.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitProof} className="mt-4 space-y-3.5">
                {submitError && (
                  <div className="p-2.5 rounded bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Amount Deposited (USD Equivalent) *
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={proofAmount}
                      onChange={(e) => setProofAmount(e.target.value)}
                      placeholder="e.g. 5000.00"
                      className="w-full bg-[#002244] border border-[#003866] rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Transaction Hash / Reference Number *
                  </label>
                  <input
                    type="text"
                    value={proofTxHash}
                    onChange={(e) => setProofTxHash(e.target.value)}
                    placeholder="e.g. 0x8f2a... or bank wire ref"
                    className="w-full bg-[#002244] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Upload Proof of Payment
                  </label>
                  <div className="border-2 border-dashed border-[#003866] rounded-xl p-3 text-center bg-[#001326] hover:border-cyan-400 transition-colors">
                    {uploadingProof ? (
                      <div className="py-4 flex flex-col items-center gap-2 text-cyan-400">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span className="text-xs font-medium">Uploading payment proof...</span>
                      </div>
                    ) : proofImage ? (
                      <div className="relative">
                        <img
                          src={proofImage}
                          alt="Proof preview"
                          className="max-h-28 mx-auto rounded object-contain border border-[#002b52]"
                        />
                        <button
                          type="button"
                          onClick={() => setProofImage('')}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-900/80 text-rose-200 hover:bg-rose-800 text-xs"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="cursor-pointer block">
                        <Upload className="w-6 h-6 text-cyan-400 mx-auto mb-1" />
                        <span className="text-xs text-slate-300 font-medium">Click to upload transfer screenshot</span>
                        <p className="text-[10px] text-slate-400">PNG or JPG up to 5MB</p>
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
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Additional Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={proofNotes}
                    onChange={(e) => setProofNotes(e.target.value)}
                    placeholder="e.g. Deposited from Coinbase wallet"
                    className="w-full bg-[#002244] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || uploadingProof}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs tracking-wide shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving Deposit Request...' : 'Submit Deposit for Review'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
