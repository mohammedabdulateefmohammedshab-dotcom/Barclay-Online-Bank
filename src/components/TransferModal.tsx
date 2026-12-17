import React, { useState } from 'react';
import {
  X,
  Globe,
  Building2,
  User,
  Hash,
  KeyRound,
  ShieldAlert,
  DollarSign,
  Info,
  ArrowRight,
  ChevronDown,
  Mail,
  CheckCircle2,
  ArrowLeft
} from 'lucide-react';
import { UserProfile, FinancialSettings, BankTransaction } from '../types';
import { SUPPORTED_COUNTRIES } from '../lib/banksData';
import { store, formatFriendlyAppError } from '../lib/store';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
  onTransferSuccess: (transaction: BankTransaction) => void;
  onRequestSwiftCode?: () => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings,
  onTransferSuccess,
  onRequestSwiftCode
}) => {
  const { t } = useI18n();
  const [selectedCountryName, setSelectedCountryName] = useState('United Kingdom');
  const [recipientBank, setRecipientBank] = useState('HSBC UK');
  const [recipientName, setRecipientName] = useState('');
  const [recipientAccountNumber, setRecipientAccountNumber] = useState('');
  const [swiftCode, setSwiftCode] = useState('HBUKGB41');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [verificationCode, setVerificationCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [needsSwiftClearanceCta, setNeedsSwiftClearanceCta] = useState(false);
  const [showCodeHelp, setShowCodeHelp] = useState(false);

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

  const selectedCountryObj = SUPPORTED_COUNTRIES.find((c) => c.name === selectedCountryName) || SUPPORTED_COUNTRIES[0];
  const availableBanks = selectedCountryObj.banks;

  const handleCountryChange = (countryName: string) => {
    setSelectedCountryName(countryName);
    const found = SUPPORTED_COUNTRIES.find((c) => c.name === countryName);
    if (found && found.banks.length > 0) {
      setRecipientBank(found.banks[0]);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setNeedsSwiftClearanceCta(false);

    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a valid transfer amount.');
      return;
    }

    if (!recipientName.trim()) {
      setErrorMessage('Please specify the recipient full legal name.');
      return;
    }

    if (!recipientAccountNumber.trim()) {
      setErrorMessage('Please specify the recipient account number or IBAN.');
      return;
    }

    if (!swiftCode.trim()) {
      setErrorMessage('Please specify the destination SWIFT / BIC Code.');
      return;
    }

    if (settings.requireSwiftCode) {
      const entered = verificationCode.trim();
      const clearedByPin = Boolean(currentUser.swiftVerified && currentUser.pin && entered === currentUser.pin);
      const clearedByLegacy = Boolean(
        currentUser.swiftVerificationCode && entered === currentUser.swiftVerificationCode
      );
      if (!currentUser.swiftVerified && !currentUser.swiftVerificationCode) {
        setErrorMessage('SWIFT clearance required. Kindly request for your Swift Code.');
        setNeedsSwiftClearanceCta(true);
        return;
      }
      if (!clearedByPin && !clearedByLegacy) {
        setErrorMessage('Invalid 4-digit security PIN or SWIFT clearance code.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await store.initiateTransfer({
        userId: currentUser.uid,
        amount: numAmount,
        recipientName,
        recipientAccountNumber,
        recipientBank,
        recipientCountry: selectedCountryName,
        swiftCode,
        verificationCode,
        description
      });

      if (result.error || !result.transaction) {
        const msg = result.error || 'Unable to submit transfer. Please try again.';
        setErrorMessage(msg);
        if (!currentUser.swiftVerified && !currentUser.swiftVerificationCode && /swift/i.test(msg)) {
          setNeedsSwiftClearanceCta(true);
        }
      } else {
        onTransferSuccess(result.transaction);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(formatFriendlyAppError(err, 'Transfer failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const dailyLimit =
    currentUser.tier === 'Tier 1'
      ? settings.tier1DailyLimit
      : currentUser.tier === 'Tier 2'
      ? settings.tier2DailyLimit
      : settings.tier3DailyLimit;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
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
                {t('intlDomesticWire')}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('transferFunds')}</h3>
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

        {/* Balance & Limit Info Bar */}
        <div className="px-6 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs gap-2">
          <div>
            <span className="text-[#64748B]">{t('availableBalanceColon')}</span>
            <span dir="ltr" className="ms-1.5 font-bold font-mono tabular-nums text-[#047857]">
              ${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
            </span>
          </div>
          <div>
            <span className="text-[#64748B]">{t('dailyLimitColon', { tier: currentUser.tier })}</span>
            <span dir="ltr" className="ms-1.5 font-bold font-mono tabular-nums text-[#0A2540]">
              ${dailyLimit.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        <form onSubmit={handleTransferSubmit} className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-col gap-2">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('verificationNotice')}</p>
                  <p className="text-[11px] mt-0.5 leading-relaxed">{errorMessage}</p>
                </div>
              </div>

              {needsSwiftClearanceCta && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestSwiftCode?.();
                  }}
                  className="mt-1 w-full py-2 px-3 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>{t('requestSwiftClearanceFee')}</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#0052CC]" />
                <span>{t('destinationCountry')} <span className="text-[#0052CC]">*</span></span>
              </span>
              <span className="text-[11px] text-[#64748B]">{t('countriesSupported')}</span>
            </label>
            <div className="relative">
              <select
                value={selectedCountryName}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] appearance-none cursor-pointer focus:outline-none focus:border-[#0052CC] pe-9"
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
            <label className="block text-xs font-semibold text-[#1E293B] mb-1 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#0052CC]" />
              <span>{t('supportedBankIn', { country: selectedCountryName })} <span className="text-[#0052CC]">*</span></span>
            </label>
            <div className="relative">
              <select
                value={recipientBank}
                onChange={(e) => setRecipientBank(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] appearance-none cursor-pointer focus:outline-none focus:border-[#0052CC] pe-9"
              >
                {availableBanks.map((bank) => (
                  <option key={bank} value={bank} className="bg-white text-[#1E293B]">
                    {bank}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute end-3 top-3 w-4 h-4 text-[#64748B] pointer-events-none" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {t('recipientFullName')}
              </label>
              <div className="relative">
                <User className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Jean Dupont"
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                {t('swiftBicRequired')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={swiftCode}
                onChange={(e) => setSwiftCode(e.target.value.toUpperCase())}
                placeholder="e.g. BARCGB22"
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] font-mono uppercase focus:outline-none focus:border-[#0052CC]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1">
              {t('recipientAccOrIban')}
            </label>
            <div className="relative">
              <Hash className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
              <input
                type="text"
                dir="ltr"
                value={recipientAccountNumber}
                onChange={(e) => setRecipientAccountNumber(e.target.value)}
                placeholder="e.g. GB29 BARC 2000 0084 9201 84"
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] font-mono focus:outline-none focus:border-[#0052CC]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1">
              {t('transferAmountUsd')}
            </label>
            <div className="relative">
              <DollarSign className="absolute start-3 top-2.5 w-4 h-4 text-[#047857]" />
              <input
                type="number"
                dir="ltr"
                step="0.01"
                min="1"
                max={dailyLimit}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-sm font-bold font-mono tabular-nums text-[#0A2540] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
                required
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0A2540] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#0052CC]" />
                <span>
                  {currentUser.swiftVerified
                    ? t('fourDigitPinSwift')
                    : t('fourDigitSwiftCode')}
                </span>
              </label>
              <button
                type="button"
                onClick={() => setShowCodeHelp(!showCodeHelp)}
                className="text-[11px] font-medium text-[#0052CC] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                <Info className="w-3 h-3" />
                <span>{t('whatIsThis')}</span>
              </button>
            </div>

            <input
              type="password"
              dir="ltr"
              maxLength={4}
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
              placeholder={currentUser.swiftVerified ? t('enter4DigitPinPlaceholder') : t('enter4DigitCodePlaceholder')}
              className="w-full bg-white border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm text-[#0A2540] placeholder-[#94A3B8] font-mono tracking-widest text-center font-bold focus:outline-none focus:border-[#0052CC]"
              required
            />

            {currentUser.swiftVerified || currentUser.swiftVerificationCode ? (
              <p className="text-[11px] text-[#047857] flex items-center gap-1 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] shrink-0" />
                <span>{t('swiftClearanceActiveDesc')}</span>
              </p>
            ) : (
              <div className="flex items-center justify-between text-[11px] text-[#475569] gap-2">
                <span>{t('swiftClearanceNotActive')}</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestSwiftCode?.();
                  }}
                  className="text-[#0052CC] hover:underline font-semibold cursor-pointer shrink-0"
                >
                  {t('requestSwiftCodeFee')}
                </button>
              </div>
            )}

            {showCodeHelp && (
              <p className="text-[11px] text-[#475569] bg-white p-2.5 rounded border border-[#E2E8F0] leading-relaxed">
                {t('swiftHelpText')}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1">
              {t('paymentRemarksOptional')}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('paymentRemarksPlaceholder')}
              className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[#475569]">
              <span>{t('transferSubtotal')}</span>
              <span dir="ltr" className="font-mono tabular-nums font-semibold text-[#0A2540]">
                ${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
              </span>
            </div>
            <div className="flex items-center justify-between text-[#475569]">
              <span>{t('wireClearingFee')}</span>
              <span className="font-mono text-[#047857] font-semibold">{t('noPlatformFee')}</span>
            </div>
            <div className="border-t border-[#E2E8F0] pt-1.5 flex items-center justify-between text-xs font-bold">
              <span className="text-[#0A2540]">{t('totalAmountToDebit')}</span>
              <span dir="ltr" className="font-mono tabular-nums text-[#0A2540] text-sm">
                ${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span>{isSubmitting ? t('submittingTransferRequest') : t('dispatchTransferReceipt')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </form>
      </div>
    </div>
  );
};
