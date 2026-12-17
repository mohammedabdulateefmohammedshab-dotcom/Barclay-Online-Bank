import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  AlertCircle,
  DollarSign,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Mail,
  ArrowLeft
} from 'lucide-react';
import { UserProfile, FinancialSettings, BankTransaction } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface WithdrawalModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
  onWithdrawalSubmitted: (transaction: BankTransaction) => void;
}

export const WithdrawalModal: React.FC<WithdrawalModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onWithdrawalSubmitted
}) => {
  const { t } = useI18n();
  const [method, setMethod] = useState<'bank' | 'crypto'>('bank');
  const [amount, setAmount] = useState('');
  const [destination, setDestination] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [bankName, setBankName] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [pin, setPin] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const saved = store.getBankingInfo(currentUser.uid);
    if (saved) {
      if (method === 'bank') {
        if (!beneficiaryName && saved.bankAccountName) setBeneficiaryName(saved.bankAccountName);
        if (!destination && saved.bankAccountNumber) setDestination(saved.bankAccountNumber);
        if (
          !bankName &&
          saved.bankName &&
          saved.bankName !== 'Aegis Online Bank' &&
          saved.bankName !== 'Barclay Online Bank'
        ) {
          setBankName(saved.bankName);
        }
        if (
          !swiftCode &&
          saved.swiftBicCode &&
          saved.swiftBicCode.toUpperCase() !== 'AEGSGB2L' &&
          saved.swiftBicCode.toUpperCase() !== 'BRCLGB2L'
        ) {
          setSwiftCode(saved.swiftBicCode);
        }
      } else {
        const savedWallet = saved.btcPayoutAddress || saved.usdtPayoutAddress || '';
        if (savedWallet) setDestination(savedWallet);
      }
    }
  }, [isOpen, method, currentUser.uid]);

  if (!isOpen) return null;

  if (currentUser.status === 'suspended') {
    const supportEmail = 'barclaysbanking47@gmail.com';
    const mailtoSubject = encodeURIComponent(
      `Account Restriction Inquiry - ${currentUser.fullName} ${currentUser.surname} (${currentUser.accountNumber})`
    );
    const mailtoBody = encodeURIComponent(
      `Hello, I am ${currentUser.fullName} ${currentUser.surname}. I am writing regarding my account (${currentUser.accountNumber}) which has been restricted.`
    );
    const mailtoUrl = `mailto:${supportEmail}?subject=${mailtoSubject}&body=${mailtoBody}`;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
        <div className="relative w-full max-w-md bg-white border border-rose-200 rounded-xl shadow-2xl p-6 sm:p-7 text-[#1E293B] text-center space-y-5">
          <button
            type="button"
            onClick={onClose}
            className="absolute start-4 top-4 p-1.5 rounded-md text-[#64748B] hover:text-[#0A2540] cursor-pointer flex items-center gap-1 text-xs font-semibold"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="absolute end-4 top-4 p-1.5 rounded-md text-[#64748B] hover:text-[#0A2540] cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-14 h-14 mx-auto rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
            <ShieldAlert className="w-7 h-7" />
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 block">
              {t('securityComplianceAlert')}
            </span>
            <h3 className="text-lg font-bold text-[#0A2540] mt-1">{t('accountSuspensionActive')}</h3>
          </div>

          <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed font-medium">
            {t('accountSuspendedDesc')}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-1/2 py-2.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-xs font-semibold text-[#475569] cursor-pointer"
            >
              {t('close')}
            </button>
            <a
              href={mailtoUrl}
              className="w-full sm:w-1/2 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>{t('contactSupport')}</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a valid withdrawal amount.');
      return;
    }

    if (numAmount > currentUser.balance) {
      setErrorMessage(
        `Insufficient funds. Available balance: $${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`
      );
      return;
    }

    if (pin !== currentUser.pin) {
      setErrorMessage('Invalid 4-digit Secure PIN entered.');
      return;
    }

    setLoading(true);
    try {
      const result = await store.submitWithdrawal({
        userId: currentUser.uid,
        method,
        amount: numAmount,
        beneficiaryName: beneficiaryName.trim() || `${currentUser.fullName} ${currentUser.surname}`,
        destination: destination.trim(),
        bankName: method === 'bank' ? bankName.trim() || 'External Financial Institution' : 'External Digital Custody',
        swiftCode: method === 'bank' ? swiftCode.trim() : '',
        country: currentUser.country,
        pin
      });

      if (result.error || !result.transaction) {
        setErrorMessage(result.error || 'Failed to submit withdrawal.');
      } else {
        setSuccess(true);
        setTimeout(() => {
          setSuccess(false);
          setAmount('');
          setPin('');
          onWithdrawalSubmitted(result.transaction!);
          onClose();
        }, 2000);
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, 'Unable to submit withdrawal request. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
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
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300 block">
                {t('onlineDisbursements')}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('requestWithdrawalTitle')}</h3>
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

        {/* Balance Preview */}
        <div className="px-6 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">{t('availableBalanceColon')}</span>
          <span dir="ltr" className="font-bold text-[#047857] font-mono tabular-nums">
            ${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
          </span>
        </div>

        {success ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center border border-[#A7F3D0]">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-[#0A2540]">{t('withdrawalSubmittedTitle')}</h4>
            <p className="text-xs text-[#475569] leading-relaxed">
              {t('withdrawalPendingDesc')}
            </p>
          </div>
        ) : (
          <form onSubmit={handleWithdrawalSubmit} className="p-6 space-y-3.5 max-h-[78vh] overflow-y-auto">
            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 bg-[#F8FAFC] p-1 rounded-lg border border-[#CBD5E1]">
              <button
                type="button"
                onClick={() => setMethod('bank')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  method === 'bank' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('bankAccountAchWire')}
              </button>
              <button
                type="button"
                onClick={() => setMethod('crypto')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  method === 'crypto' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('externalAddressCrypto')}
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {t('beneficiaryFullNameRequired')}
              </label>
              <input
                type="text"
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder={`${currentUser.fullName} ${currentUser.surname}`}
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                required
              />
            </div>

            {method === 'bank' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">
                    {t('destBankNameLabel')}
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. HSBC UK"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">
                    {t('swiftBicOptional')}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value.toUpperCase())}
                    placeholder="e.g. MIDLGB22"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono focus:outline-none focus:border-[#0052CC]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {method === 'bank' ? t('destAccountIbanRequired') : t('destSettlementAddrRequired')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={method === 'bank' ? 'e.g. GB29 ...' : 'e.g. bc1q... or 0x...'}
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono focus:outline-none focus:border-[#0052CC]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {t('withdrawalAmountUsd')}
              </label>
              <div className="relative">
                <DollarSign className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                <input
                  type="number"
                  dir="ltr"
                  step="any"
                  min="1"
                  max={currentUser.balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#0A2540] placeholder-[#94A3B8] font-semibold tabular-nums focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {t('enter4DigitSecurePin')}
              </label>
              <div className="relative">
                <KeyRound className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                <input
                  type="password"
                  dir="ltr"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#0A2540] font-mono tracking-widest text-center focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#475569]">
                <span>{t('withdrawalAmountColon')}</span>
                <span dir="ltr" className="font-mono tabular-nums font-semibold text-[#0A2540]">
                  ${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                </span>
              </div>
              <div className="flex items-center justify-between text-[#475569]">
                <span>{t('disbursementFeeColon')}</span>
                <span className="font-mono text-[#047857] font-semibold">{t('feeStandardFree')}</span>
              </div>
              <div className="border-t border-[#E2E8F0] pt-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-[#0A2540]">{t('netPayoutBeneficiary')}</span>
                <span dir="ltr" className="font-mono tabular-nums text-[#0A2540] text-sm">
                  ${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? t('reservingFundsSubmitting') : t('submitWithdrawalRequest')}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
