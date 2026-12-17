import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Coins,
  Copy,
  Check,
  Building2,
  ArrowDownLeft,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowLeft
} from 'lucide-react';
import {
  UserProfile,
  FinancialSettings,
  PaymentMethod,
  CardTokenSummary
} from '../types';
import { store } from '../lib/store';
import { useI18n } from '../lib/i18nContext';

interface PaymentMethodsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
  onOpenDeposit: () => void;
}

export const PaymentMethodsModal: React.FC<PaymentMethodsModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings,
  onOpenDeposit
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'banking' | 'cards' | 'gateways'>('banking');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [bankAccountName, setBankAccountName] = useState(`${currentUser.fullName} ${currentUser.surname}`);
  const [bankAccountNumber, setBankAccountNumber] = useState(currentUser.accountNumber);
  const [bankName, setBankName] = useState('');
  const [swiftBicCode, setSwiftBicCode] = useState('');
  const [bankCountry, setBankCountry] = useState(currentUser.country);
  const [preferredMethod, setPreferredMethod] = useState<PaymentMethod>('Bank_Wire');
  const [btcPayoutAddress, setBtcPayoutAddress] = useState('');
  const [usdtPayoutAddress, setUsdtPayoutAddress] = useState('');
  const [tokenizedCards, setTokenizedCards] = useState<CardTokenSummary[]>([]);

  const [cardBrand, setCardBrand] = useState<'Visa' | 'Mastercard' | 'Amex' | 'Other'>('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('11');
  const [expiryYear, setExpiryYear] = useState('2029');
  const [cardHolderName, setCardHolderName] = useState(`${currentUser.fullName} ${currentUser.surname}`);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const saved = store.getBankingInfo(currentUser.uid);
    if (saved) {
      setBankAccountName(saved.bankAccountName || `${currentUser.fullName} ${currentUser.surname}`);
      setBankAccountNumber(saved.bankAccountNumber || currentUser.accountNumber);
      setBankName(
        saved.bankName &&
          saved.bankName !== 'Aegis Online Bank' &&
          saved.bankName !== 'Barclay Online Bank'
          ? saved.bankName
          : ''
      );
      setSwiftBicCode(
        saved.swiftBicCode &&
          saved.swiftBicCode.toUpperCase() !== 'AEGSGB2L' &&
          saved.swiftBicCode.toUpperCase() !== 'BRCLGB2L'
          ? saved.swiftBicCode
          : ''
      );
      setBankCountry(saved.bankCountry || currentUser.country);
      setPreferredMethod(saved.preferredMethod || 'Bank_Wire');
      setBtcPayoutAddress(saved.btcPayoutAddress || '');
      setUsdtPayoutAddress(saved.usdtPayoutAddress || '');
      setTokenizedCards(saved.tokenizedCards || []);
    } else {
      setBankAccountName(`${currentUser.fullName} ${currentUser.surname}`);
      setBankAccountNumber(currentUser.accountNumber);
      setBankCountry(currentUser.country);
    }
    setFeedback(null);
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const persistBankingProfile = async (cardsOverride?: CardTokenSummary[]) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await store.saveBankingPaymentInfo({
        uid: currentUser.uid,
        accountNumber: currentUser.accountNumber,
        bankAccountName,
        bankAccountNumber,
        bankName,
        swiftBicCode,
        bankCountry,
        preferredMethod,
        btcPayoutAddress,
        usdtPayoutAddress,
        tokenizedCards: cardsOverride ?? tokenizedCards
      });
      if (res.success) {
        setFeedback({ type: 'success', text: t('bankingUpdatedSuccess') });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Unable to complete your request.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddTokenizedCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLast4 = cardLast4.replace(/\D/g, '');
    if (cleanLast4.length !== 4) {
      setFeedback({ type: 'error', text: 'Enter exactly the last 4 digits of your card.' });
      return;
    }

    const newCard: CardTokenSummary = {
      id: `tok_card_${Date.now()}`,
      brand: cardBrand,
      last4: cleanLast4,
      expiryMonth,
      expiryYear,
      holderName: cardHolderName.trim() || `${currentUser.fullName} ${currentUser.surname}`,
      tokenRef: `tok_aegis_${Math.random().toString(36).substring(2, 10)}`,
      createdAt: new Date().toISOString()
    };

    const nextCards = [newCard, ...tokenizedCards];
    setTokenizedCards(nextCards);
    setCardLast4('');
    await persistBankingProfile(nextCards);
  };

  const handleRemoveCard = async (id: string) => {
    const nextCards = tokenizedCards.filter((c) => c.id !== id);
    setTokenizedCards(nextCards);
    await persistBankingProfile(nextCards);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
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
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('bankingPaymentInfoTitle')}</h3>
              <p className="text-[11px] text-slate-300">{t('bankingPaymentInfoSub')}</p>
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

        {/* Subtabs */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => { setActiveTab('banking'); setFeedback(null); }}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'banking' ? 'border-[#0A2540] text-[#0A2540] bg-white' : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            {t('tabBankWallets')}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('cards'); setFeedback(null); }}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'cards' ? 'border-[#0A2540] text-[#0A2540] bg-white' : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            {t('tabSavedCardsCount', { count: tokenizedCards.length })}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('gateways'); setFeedback(null); }}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'gateways' ? 'border-[#0A2540] text-[#0A2540] bg-white' : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            {t('tabDepositChannels')}
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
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

          {activeTab === 'banking' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                persistBankingProfile();
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('bankHolderNameLabel')}</label>
                  <input
                    type="text"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('beneficiaryBankNameLabel')}</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. Barclays Bank"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] placeholder-[#94A3B8]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('bankAccIbanLabel')}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('swiftBicCodeLabel')}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={swiftBicCode}
                    onChange={(e) => setSwiftBicCode(e.target.value.toUpperCase())}
                    placeholder="e.g. BARCGB22"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono placeholder-[#94A3B8]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('bankCountryLabel')}</label>
                  <input
                    type="text"
                    value={bankCountry}
                    onChange={(e) => setBankCountry(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('preferredMethodLabel')}</label>
                  <select
                    value={preferredMethod}
                    onChange={(e) => setPreferredMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B]"
                  >
                    <option value="Bank_Wire">{t('methodBankWire')}</option>
                    <option value="BTC">Bitcoin (BTC)</option>
                    <option value="USDT_ERC20">Tether USDT (ERC-20)</option>
                    <option value="Card_Token">{t('methodSavedCard')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('personalBtcWalletOptional')}</label>
                <input
                  type="text"
                  dir="ltr"
                  value={btcPayoutAddress}
                  onChange={(e) => setBtcPayoutAddress(e.target.value)}
                  placeholder="bc1q..."
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#1E293B] mb-1">{t('personalUsdtWalletOptional')}</label>
                <input
                  type="text"
                  dir="ltr"
                  value={usdtPayoutAddress}
                  onChange={(e) => setUsdtPayoutAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2 text-[#1E293B] font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? t('savingChanges') : t('saveBankingPayoutDetails')}</span>
              </button>
            </form>
          )}

          {activeTab === 'cards' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-[#E6F0FA] border border-[#BFDBFE] text-[11px] text-[#0A2540] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0052CC] shrink-0 mt-0.5" />
                <span>
                  {t('cardSummaryStorageNotice')}
                </span>
              </div>

              <form onSubmit={handleAddTokenizedCard} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 text-xs">
                <h4 className="font-bold text-[#0A2540] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#0052CC]" />
                  <span>{t('addCardSummary')}</span>
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#475569] font-medium mb-1">{t('cardNetwork')}</label>
                    <select
                      value={cardBrand}
                      onChange={(e) => setCardBrand(e.target.value as 'Visa' | 'Mastercard' | 'Amex' | 'Other')}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[#1E293B]"
                    >
                      <option value="Visa">Visa</option>
                      <option value="Mastercard">Mastercard</option>
                      <option value="Amex">American Express</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#475569] font-medium mb-1">{t('last4DigitsRequired')}</label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                      placeholder="4242"
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[#1E293B] font-mono"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#475569] font-medium mb-1">{t('expMonth')}</label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={2}
                      value={expiryMonth}
                      onChange={(e) => setExpiryMonth(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[#1E293B] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#475569] font-medium mb-1">{t('expYear')}</label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={4}
                      value={expiryYear}
                      onChange={(e) => setExpiryYear(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[#1E293B] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#475569] font-medium mb-1">{t('holderNameShort')}</label>
                    <input
                      type="text"
                      value={cardHolderName}
                      onChange={(e) => setCardHolderName(e.target.value)}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1.5 text-[#1E293B]"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs cursor-pointer"
                >
                  {t('saveCardSummary')}
                </button>
              </form>

              <div className="space-y-2">
                {tokenizedCards.length === 0 ? (
                  <p className="text-center text-xs text-[#64748B] py-4">{t('noSavedCards')}</p>
                ) : (
                  tokenizedCards.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs"
                    >
                      <div>
                        <p dir="ltr" className="font-bold text-[#0A2540]">
                          {c.brand} &bull;&bull;&bull;&bull; {c.last4}
                        </p>
                        <p dir="ltr" className="text-[11px] text-[#64748B] font-mono">
                          Exp: {c.expiryMonth}/{c.expiryYear} &middot; {c.holderName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCard(c.id)}
                        className="p-1.5 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'gateways' && (
            <div className="space-y-4">
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[#0052CC]" />
                  <span>{t('settlementAddressesTitle')}</span>
                </h4>

                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0A2540]">{t('bitcoinNetworkTitle')}</span>
                    <span className="text-[10px] text-[#047857] font-semibold">{t('active')}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p dir="ltr" className="font-mono text-xs text-[#1E293B] truncate bg-white p-2 rounded flex-1 border border-[#CBD5E1]">
                      {settings.btcAddress}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(settings.btcAddress, 'btc')}
                      className="p-2 rounded bg-white hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] cursor-pointer"
                    >
                      {copiedKey === 'btc' ? <Check className="w-4 h-4 text-[#047857]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0A2540]">Tether USDT</span>
                    <span dir="ltr" className="text-[10px] text-[#047857] font-semibold">
                      {settings.networkLabel || 'Ethereum (ERC-20)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p dir="ltr" className="font-mono text-xs text-[#1E293B] truncate bg-white p-2 rounded flex-1 border border-[#CBD5E1]">
                      {settings.usdtAddress}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(settings.usdtAddress, 'usdt')}
                      className="p-2 rounded bg-white hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] cursor-pointer"
                    >
                      {copiedKey === 'usdt' ? <Check className="w-4 h-4 text-[#047857]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {settings.clearingBankName &&
                settings.clearingBankAccountNumber &&
                settings.clearingSwiftCode &&
                settings.clearingSwiftCode.toUpperCase() !== 'AEGSGB2L' &&
                settings.clearingSwiftCode.toUpperCase() !== 'BRCLGB2L' &&
                !settings.clearingBankAccountNumber.startsWith('GB82 AEGS') &&
                !settings.clearingBankAccountNumber.startsWith('GB82 BRCL') ? (
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#0A2540]">
                      <Building2 className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span>{settings.clearingBankName}</span>
                    </div>
                    <p dir="ltr" className="text-[#475569] font-mono">IBAN: {settings.clearingBankAccountNumber}</p>
                    <p dir="ltr" className="text-[#475569] font-mono">SWIFT: {settings.clearingSwiftCode}</p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#0A2540]">
                      <Building2 className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span>{t('bankWireDepositsTitle')}</span>
                    </div>
                    <p className="text-[#475569] text-[11px] leading-relaxed">
                      {t('bankWireDepositsHelp', { ref: `AEG-${currentUser.accountNumber}` })}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeposit();
                }}
                className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>{t('proceedToDeposit')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
