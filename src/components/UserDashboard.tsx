import React, { useState } from 'react';
import {
  CreditCard,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowDownRight,
  Send,
  Copy,
  Check,
  Eye,
  EyeOff,
  FileText,
  Clock,
  Search,
  TrendingUp,
  AlertCircle,
  Snowflake,
  ShieldAlert,
  CheckCircle,
  SlidersHorizontal,
  Lock,
  Landmark,
  Menu,
  X,
  ChevronRight
} from 'lucide-react';
import {
  UserProfile,
  BankTransaction,
  FinancialSettings,
  CardDetails,
  DepositRecord,
  WithdrawalRecord,
  InvestmentPlan,
  UserInvestment,
  ReferralRecord,
  VerificationRequest
} from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { useI18n } from '../lib/i18nContext';
import { CustomerNavDrawer } from './CustomerNavDrawer';
import { ProfileModal } from './ProfileModal';
import { AccountInfoModal } from './AccountInfoModal';
import { SecuritySettingsModal } from './SecuritySettingsModal';
import { HistoryModal } from './HistoryModal';
import { PaymentMethodsModal } from './PaymentMethodsModal';
import { AccountSettingsModal } from './AccountSettingsModal';
import { InvestmentsModal } from './InvestmentsModal';
import { ReferralsModal } from './ReferralsModal';
import { BankingFooter } from './BankingFooter';

const CREDIT_TYPES = new Set(['deposit', 'crypto_payment', 'investment_payout', 'referral_bonus']);

interface UserDashboardProps {
  currentUser: UserProfile;
  transactions: BankTransaction[];
  deposits: DepositRecord[];
  withdrawals: WithdrawalRecord[];
  investmentPlans: InvestmentPlan[];
  investments: UserInvestment[];
  referrals: ReferralRecord[];
  verificationRequests?: VerificationRequest[];
  settings: FinancialSettings;
  drawerOpen?: boolean;
  onCloseDrawer?: () => void;
  onOpenDeposit: () => void;
  onOpenTransfer: () => void;
  onOpenWithdrawal: () => void;
  onOpenTierUpgrade: () => void;
  onOpenReceipt: (tx: BankTransaction) => void;
  onOpenNotifications: () => void;
  onOpenSupport: () => void;
  onLogout?: () => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  currentUser,
  transactions,
  deposits,
  withdrawals,
  investmentPlans,
  investments,
  referrals,
  verificationRequests = [],
  settings,
  drawerOpen: controlledDrawerOpen,
  onCloseDrawer,
  onOpenDeposit,
  onOpenTransfer,
  onOpenWithdrawal,
  onOpenTierUpgrade,
  onOpenReceipt,
  onOpenNotifications: _onOpenNotifications,
  onOpenSupport,
  onLogout = () => {}
}) => {
  const { t, tStatus, tMethod, dir, currentLang } = useI18n();
  const [showBalance, setShowBalance] = useState(true);
  const [showCardNumber, setShowCardNumber] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedSwift, setCopiedSwift] = useState(false);

  // Modals state triggered via header menu or dashboard quick actions
  const [localDrawerOpen, setLocalDrawerOpen] = useState(false);
  const isDrawerOpen = controlledDrawerOpen !== undefined ? controlledDrawerOpen : localDrawerOpen;
  const closeDrawer = () => {
    if (onCloseDrawer) onCloseDrawer();
    else setLocalDrawerOpen(false);
  };
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [accountInfoModalOpen, setAccountInfoModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyInitialFilter, setHistoryInitialFilter] = useState<'all' | 'withdrawals'>('all');
  const [paymentMethodsModalOpen, setPaymentMethodsModalOpen] = useState(false);
  const [accountSettingsModalOpen, setAccountSettingsModalOpen] = useState(false);
  const [investmentsModalOpen, setInvestmentsModalOpen] = useState(false);
  const [referralsModalOpen, setReferralsModalOpen] = useState(false);

  // Card Controls Modal & state
  const [activationModalOpen, setActivationModalOpen] = useState(false);
  const [pinLimitsModalOpen, setPinLimitsModalOpen] = useState(false);
  const [activationCodeInput, setActivationCodeInput] = useState('');
  const [cardActionLoading, setCardActionLoading] = useState(false);
  const [cardActionMsg, setCardActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Transaction Search & Filter in recent ledger
  const [txFilter, setTxFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isCardIssued = !!currentUser.card;
  const swiftCode =
    settings.clearingSwiftCode && settings.clearingSwiftCode.toUpperCase() !== 'AEGSGB2L'
      ? settings.clearingSwiftCode
      : 'BRCLGB2L';
  const clearingBank = settings.clearingBankName || 'Barclay Clearing Bank (UK)';

  const card: CardDetails = currentUser.card || {
    id: `card_pending_${currentUser.uid}`,
    cardNumber: `4552${currentUser.accountNumber.slice(0, 4)}00000000`.slice(0, 16),
    cardHolder: `${currentUser.fullName} ${currentUser.surname}`.toUpperCase(),
    expiryDate: '12/30',
    cvv: '•••',
    cardType: 'Barclay Platinum Digital Debit',
    brand: 'barclay',
    status: 'inactive',
    activationCode: currentUser.pin || '1234',
    issuerName: 'Barclay Card Services',
    dailyLimit: 2500,
    monthlyLimit: 25000,
    issuedAt: currentUser.createdAt,
    limits: {
      onlinePayments: true,
      internationalUsage: true,
      atmWithdrawals: true,
      contactless: true
    }
  };

  const onlinePaymentsEnabled = card.limits?.onlinePayments ?? true;
  const internationalEnabled = card.limits?.internationalUsage ?? true;
  const atmEnabled = card.limits?.atmWithdrawals ?? true;
  const contactlessEnabled = card.limits?.contactless ?? true;

  const copyAccountNumber = () => {
    navigator.clipboard.writeText(currentUser.accountNumber);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const copySwiftCode = () => {
    navigator.clipboard.writeText(swiftCode);
    setCopiedSwift(true);
    setTimeout(() => setCopiedSwift(false), 2000);
  };

  const handleIssueCard = async () => {
    setCardActionMsg(null);
    setCardActionLoading(true);
    try {
      const res = await store.issueVirtualCard(currentUser.uid);
      if (!res.success) {
        setCardActionMsg({ type: 'error', text: res.error || 'Failed to issue card.' });
      } else {
        setCardActionMsg({
          type: 'success',
          text: t('cardIssuedSuccess')
        });
      }
    } catch (err: unknown) {
      setCardActionMsg({ type: 'error', text: formatFriendlyAppError(err, 'Card issuance failed.') });
    } finally {
      setCardActionLoading(false);
    }
  };

  const handleActivateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setCardActionMsg(null);
    setCardActionLoading(true);

    try {
      const res = await store.activateCard(currentUser.uid, activationCodeInput);
      if (!res.success) {
        setCardActionMsg({ type: 'error', text: res.error || 'Failed to activate card.' });
      } else {
        setCardActionMsg({ type: 'success', text: t('cardActivatedSuccess') });
        setActivationModalOpen(false);
        setActivationCodeInput('');
      }
    } catch (err: unknown) {
      setCardActionMsg({ type: 'error', text: formatFriendlyAppError(err, 'Card activation failed.') });
    } finally {
      setCardActionLoading(false);
    }
  };

  const handleToggleFreeze = async () => {
    setCardActionMsg(null);
    setCardActionLoading(true);
    try {
      const res = await store.toggleCardFreeze(currentUser.uid);
      if (!res.success) {
        setCardActionMsg({ type: 'error', text: res.error || 'Unable to update card status.' });
      } else {
        setCardActionMsg({
          type: 'success',
          text:
            res.newStatus === 'frozen'
              ? t('cardFrozenSuccess')
              : t('cardUnfrozenSuccess')
        });
      }
    } catch (err: unknown) {
      setCardActionMsg({ type: 'error', text: formatFriendlyAppError(err, 'Unable to update card status.') });
    } finally {
      setCardActionLoading(false);
    }
  };

  const handleUpdateCardSetting = async (
    key: 'onlinePayments' | 'internationalUsage' | 'atmWithdrawals' | 'contactless',
    nextValue: boolean,
    label: string
  ) => {
    if (!isCardIssued) return;
    setCardActionMsg(null);
    setCardActionLoading(true);
    try {
      const res = await store.updateCardSettings(currentUser.uid, { [key]: nextValue });
      if (!res.success) {
        setCardActionMsg({ type: 'error', text: res.error || `Unable to update ${label}.` });
      } else {
        setCardActionMsg({
          type: 'success',
          text: nextValue ? t('cardSettingEnabled', { label }) : t('cardSettingDisabled', { label })
        });
      }
    } catch (err: unknown) {
      setCardActionMsg({
        type: 'error',
        text: formatFriendlyAppError(err, `Unable to update ${label}.`)
      });
    } finally {
      setCardActionLoading(false);
    }
  };

  const formatCardNumber = (num: string, reveal: boolean) => {
    const clean = num.replace(/\s/g, '');
    if (reveal) {
      return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 12)} ${clean.slice(12, 16)}`;
    }
    return `•••• •••• •••• ${clean.slice(-4)}`;
  };

  const formatAccountNumber = (acc: string) => {
    if (acc.length === 10) {
      return `${acc.slice(0, 4)} ${acc.slice(4, 8)} ${acc.slice(8, 10)}`;
    }
    return acc;
  };

  const filteredTransactions = transactions.filter((tx) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchRef = tx.reference.toLowerCase().includes(q);
      const matchDesc = tx.description.toLowerCase().includes(q);
      const matchSender = (tx.senderName || '').toLowerCase().includes(q);
      const matchRecip = (tx.recipientName || '').toLowerCase().includes(q);
      if (!matchRef && !matchDesc && !matchSender && !matchRecip) return false;
    }

    if (txFilter === 'credit') return CREDIT_TYPES.has(tx.type);
    if (txFilter === 'debit') return !CREDIT_TYPES.has(tx.type);
    return true;
  });

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F6F9] text-[#1E293B] font-sans flex flex-col">
      {/* Institutional Welcome Bar */}
      <div className="bg-white border-b border-[#E2E8F0] py-4 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="w-11 h-11 rounded-lg bg-[#0A2540] text-white flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden cursor-pointer border border-[#163859]"
              title={t('openProfileTooltip')}
            >
              {currentUser.photoUrl ? (
                <img src={currentUser.photoUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
              ) : (
                `${currentUser.fullName.charAt(0)}${currentUser.surname.charAt(0)}`
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-base sm:text-xl font-bold text-[#0A2540] truncate">
                  {t('welcomeBack', { name: `${currentUser.fullName} ${currentUser.surname}` })}
                </h1>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] shrink-0">
                  {t('accountActive')}
                </span>
              </div>
              <p className="text-xs text-[#64748B] truncate mt-0.5">
                {t('accountNoPrefix')} <strong dir="ltr" className="font-mono text-[#1E293B] font-semibold inline-block">{currentUser.accountNumber}</strong> &middot; {currentUser.country} &middot; {currentUser.tier}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenTierUpgrade}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0A2540] text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>{t('upgradeAccountLimits')}</span>
            </button>
            <button
              type="button"
              onClick={() => setLocalDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('accountMenu')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Account Suspended Alert Banner */}
      {currentUser.status === 'suspended' && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0" />
              <div className="text-xs">
                <strong className="text-rose-950 block font-bold text-sm">{t('accountTempRestricted')}</strong>
                <span>{t('accountTempRestrictedDesc')}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSupport}
              className="px-4 py-2 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shrink-0 transition-colors cursor-pointer"
            >
              {t('contactSupport')}
            </button>
          </div>
        </div>
      )}

      {/* Main Portal Body */}
      <div className="max-w-7xl w-full min-w-0 mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 flex-1">
        {cardActionMsg && (
          <div
            className={`p-3.5 rounded-lg flex items-center justify-between text-xs font-medium border ${
              cardActionMsg.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {cardActionMsg.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-[#047857] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{cardActionMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setCardActionMsg(null)}
              className="text-[#64748B] hover:text-[#0A2540] cursor-pointer px-1"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* PRIMARY ROW: ACCOUNT SUMMARY & VIRTUAL PLATINUM CARD */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Account Summary Panel */}
          <div className="lg:col-span-7 min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-7 shadow-xs space-y-6">
            {/* Account Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0A2540] text-white flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#0A2540]">
                    {t('premierCheckingTitle')}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {t('primarySettlementSubtitle')} &middot; {currentUser.currency || 'USD'} &middot; {currentUser.tier}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountInfoModalOpen(true)}
                className="self-start sm:self-auto text-xs font-semibold text-[#0052CC] hover:text-[#0A2540] hover:underline cursor-pointer"
              >
                {t('fullAccountDetails')} {dir === 'rtl' ? '←' : '→'}
              </button>
            </div>

            {/* Available Balance Display */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  {t('availableBalanceLabel')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowBalance(!showBalance)}
                  className="text-xs font-semibold text-[#0052CC] hover:text-[#0A2540] flex items-center gap-1.5 cursor-pointer"
                >
                  {showBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showBalance ? t('hideBalance') : t('showBalance')}</span>
                </button>
              </div>
              <div className="flex items-baseline gap-2.5 flex-wrap min-w-0">
                <span dir="ltr" className="text-2xl sm:text-4xl font-bold text-[#0A2540] tabular-nums tracking-tight break-all max-w-full inline-block">
                  {showBalance
                    ? `$${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : '••••••••'}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  {currentUser.currency || 'USD'}
                </span>
              </div>
            </div>

            {/* Account Number & Routing / SWIFT Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                  {t('tenDigitAccountNumber')}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-sm sm:text-base font-bold text-[#0A2540] tabular-nums inline-block">
                    {formatAccountNumber(currentUser.accountNumber)}
                  </span>
                  <button
                    type="button"
                    onClick={copyAccountNumber}
                    className="px-2 py-1 rounded bg-white hover:bg-[#EEF2F6] text-[#0A2540] border border-[#CBD5E1] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    {copiedAcc ? <Check className="w-3 h-3 text-[#047857]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAcc ? t('copied') : t('copy')}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                  {t('routingSwiftBic')}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span dir="ltr" className="font-mono text-sm sm:text-base font-bold text-[#0A2540] block">
                      {swiftCode}
                    </span>
                    <span dir="ltr" className="text-[11px] text-[#64748B] truncate block">
                      {clearingBank}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={copySwiftCode}
                    className="px-2 py-1 rounded bg-white hover:bg-[#EEF2F6] text-[#0A2540] border border-[#CBD5E1] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    {copiedSwift ? <Check className="w-3 h-3 text-[#047857]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSwift ? t('copied') : t('copy')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Account Holder Meta */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs border-t border-[#E2E8F0]">
              <div>
                <span className="text-[#64748B] block text-[11px]">{t('accountHolder')}</span>
                <span className="font-semibold text-[#0A2540]">
                  {currentUser.fullName} {currentUser.surname}
                </span>
              </div>
              <div className="sm:text-end">
                <span className="text-[#64748B] block text-[11px]">{t('kycVerificationStatus')}</span>
                {(() => {
                  const userVerifs = verificationRequests.filter((v) => v.userId === currentUser.uid);
                  const isKycVerified = userVerifs.some((v) => v.status === 'Approved') || currentUser.tier !== 'Tier 1';
                  const isKycPending = !isKycVerified && userVerifs.some((v) => v.status === 'Pending Review');
                  return (
                    <span
                      className={`font-semibold ${
                        isKycVerified
                          ? 'text-[#047857]'
                          : isKycPending
                          ? 'text-amber-700'
                          : 'text-[#0A2540]'
                      }`}
                    >
                      {isKycVerified ? t('verified') : isKycPending ? t('pendingReview') : t('standardTier')}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Clean Horizontal Banking Action Bar */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenTransfer}
                  className="py-2.5 px-3 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('transferFunds')}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDeposit}
                  className="py-2.5 px-3 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('deposit')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHistoryInitialFilter('all');
                    setHistoryModalOpen(true);
                  }}
                  className="py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0A2540] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0 text-[#475569]" />
                  <span>{t('accountStatements')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethodsModalOpen(true)}
                  className="py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0A2540] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0 text-[#475569]" />
                  <span>{t('manageCard')}</span>
                </button>
              </div>

              {/* Additional Institutional Services Links */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-[#E2E8F0] text-xs font-semibold text-[#0052CC]">
                <button
                  type="button"
                  onClick={onOpenWithdrawal}
                  className="inline-flex items-center gap-1 hover:text-[#0A2540] hover:underline cursor-pointer"
                >
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  <span>{t('withdrawFunds')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvestmentsModalOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-[#0A2540] hover:underline cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{t('investmentPortfolio')}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenTierUpgrade}
                  className="inline-flex items-center gap-1 hover:text-[#0A2540] hover:underline cursor-pointer"
                >
                  <span>{t('upgradeTierLimits')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-[#0A2540] hover:underline cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t('securityAndPin')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Realistic Virtual Platinum Debit Card Panel */}
          <div className="lg:col-span-5 min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CreditCard className="w-4 h-4 text-[#0A2540] shrink-0" />
                <h3 className="text-sm font-bold text-[#0A2540] truncate">
                  {t('virtualPlatinumCard')}
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide border shrink-0 ${
                  !isCardIssued
                    ? 'bg-slate-100 text-[#475569] border-[#CBD5E1]'
                    : card.status === 'active'
                    ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                    : card.status === 'frozen'
                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {!isCardIssued ? t('unissued') : tStatus(card.status)}
              </span>
            </div>

            {/* Physical Metallic Card Mockup (Standard 1.586:1 Ratio) */}
            <div dir="ltr" className="relative w-full aspect-[1.586/1] rounded-2xl bg-gradient-to-br from-[#2B3648] via-[#172235] to-[#0A192F] border border-[#334155] p-5 text-white shadow-lg overflow-hidden flex flex-col justify-between text-left">
              {/* Subtle Brushed Metallic Micro-Texture Overlay */}
              <svg
                className="absolute inset-0 w-full h-full opacity-10 pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <pattern id="brushed-metal" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                    <line x1="0" y1="0" x2="0" y2="16" stroke="#FFFFFF" strokeWidth="0.6" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#brushed-metal)" />
              </svg>
              <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-white/5 pointer-events-none" />

              {/* Card Top Row: Bank Title & Tier Label */}
              <div className="flex items-start justify-between relative z-10">
                <div>
                  <span className="text-xs font-bold tracking-wider uppercase text-white block leading-none">
                    {t('barclayBankCardHeader')}
                  </span>
                  <span className="text-[9px] text-slate-300 tracking-wide uppercase mt-1 block">
                    {t('privateCorporateCardSub')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {isCardIssued && card.status === 'frozen' && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-300/40 text-[9px] font-semibold uppercase text-sky-200">
                      {t('frozen')}
                    </span>
                  )}
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-200">
                    {t('platinumDebit')}
                  </span>
                </div>
              </div>

              {/* Card Hardware Row: Metallic EMV Chip + Contactless NFC + Reveal Toggle */}
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 46 34" className="w-10 h-7.5 drop-shadow-sm" aria-hidden="true">
                    <defs>
                      <linearGradient id="emv-chip-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F3E5AB" />
                        <stop offset="50%" stopColor="#D4AF37" />
                        <stop offset="100%" stopColor="#AA8220" />
                      </linearGradient>
                    </defs>
                    <rect x="1" y="1" width="44" height="32" rx="5" fill="url(#emv-chip-grad)" stroke="#FDE68A" strokeWidth="0.9" />
                    <path
                      d="M1 12h15M30 12h15M1 22h15M30 22h15M16 1v32M30 1v32M16 12c4 0 14 0 14 0"
                      stroke="#6B4F0F"
                      strokeOpacity="0.55"
                      strokeWidth="1"
                      fill="none"
                    />
                  </svg>

                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-slate-300/80" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M8.5 14.5a3.5 3.5 0 0 0 0-5" />
                    <path d="M11.5 16.5a6.5 6.5 0 0 0 0-9" />
                    <path d="M14.5 18.5a9.5 9.5 0 0 0 0-13" />
                  </svg>
                </div>

                {isCardIssued && (
                  <button
                    type="button"
                    onClick={() => setShowCardNumber(!showCardNumber)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-medium text-white transition-colors cursor-pointer"
                  >
                    {showCardNumber ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showCardNumber ? t('hideDetails') : t('showDetails')}</span>
                  </button>
                )}
              </div>

              {/* Card Number */}
              <div className="relative z-10">
                <p className="font-mono tabular-nums text-[15px] sm:text-lg font-semibold tracking-[0.16em] text-white">
                  {!isCardIssued
                    ? '•••• •••• •••• 0000'
                    : formatCardNumber(card.cardNumber, showCardNumber)}
                </p>
              </div>

              {/* Card Bottom Row */}
              <div className="flex items-end justify-between gap-3 relative z-10">
                <div className="min-w-0">
                  <span className="text-[8px] uppercase tracking-widest text-slate-400 block">
                    {t('cardholderLabel')}
                  </span>
                  <span className="font-mono text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-100 truncate block max-w-[165px]">
                    {card.cardHolder}
                  </span>
                </div>

                <div className="flex items-end gap-4 shrink-0">
                  <div>
                    <span className="text-[8px] uppercase tracking-widest text-slate-400 block">
                      {t('validThru')}
                    </span>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums">
                      {!isCardIssued ? '••/••' : showCardNumber ? card.expiryDate : '••/••'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[8px] uppercase tracking-widest text-slate-400 block">
                      {t('cvvLabel')}
                    </span>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums">
                      {showCardNumber ? (card.cvv || '•••') : '•••'}
                    </span>
                  </div>

                  <svg viewBox="0 0 38 24" className="w-9 h-6 shrink-0" aria-hidden="true">
                    <circle cx="13" cy="12" r="10" fill="#EB001B" fillOpacity="0.92" />
                    <circle cx="25" cy="12" r="10" fill="#F79E1B" fillOpacity="0.9" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Card Controls */}
            {!isCardIssued ? (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleIssueCard}
                  disabled={cardActionLoading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{cardActionLoading ? t('issuingPlatinumCard') : t('issuePlatinumCard')}</span>
                </button>
                <p className="text-[11px] text-[#64748B] text-center">
                  {t('issueCardHelp')}
                </p>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {card.status === 'inactive' ? (
                    <button
                      type="button"
                      onClick={() => setActivationModalOpen(true)}
                      className="py-2.5 px-3 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-center transition-colors cursor-pointer"
                    >
                      {t('activateCard')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleToggleFreeze}
                      disabled={cardActionLoading}
                      className={`py-2.5 px-3 rounded-lg border font-semibold text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        card.status === 'frozen'
                          ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                          : 'bg-white hover:bg-[#F8FAFC] border-[#CBD5E1] text-[#0A2540]'
                      }`}
                    >
                      <Snowflake className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span>{card.status === 'frozen' ? t('unfreezeCard') : t('freezeCard')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPinLimitsModalOpen(true)}
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0A2540] font-semibold text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#475569]" />
                    <span>{t('cardPinLimits')}</span>
                  </button>
                </div>

                {/* Online Payments Toggle Switch */}
                <div className="px-3.5 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#0A2540] block">
                      {t('onlinePayments')}
                    </span>
                    <span className="text-[11px] text-[#64748B] block truncate">
                      {onlinePaymentsEnabled ? t('onlinePaymentsEnabledDesc') : t('onlinePaymentsBlockedDesc')}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={onlinePaymentsEnabled}
                    aria-label={t('onlinePayments')}
                    disabled={cardActionLoading}
                    onClick={() =>
                      handleUpdateCardSetting('onlinePayments', !onlinePaymentsEnabled, t('onlinePayments'))
                    }
                    dir="ltr"
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-50 ${
                      onlinePaymentsEnabled ? 'bg-[#0A2540]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        onlinePaymentsEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* DEPOSIT & WITHDRAWAL REQUESTS TRACKER */}
        {(deposits.length > 0 || withdrawals.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="min-w-0 p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A2540]">
                  {t('depositRequestsTitle', { count: deposits.length })}
                </h4>
                <button
                  type="button"
                  onClick={onOpenDeposit}
                  className="text-xs font-semibold text-[#0052CC] hover:underline cursor-pointer"
                >
                  {t('newDepositBtn')}
                </button>
              </div>
              {deposits.length === 0 ? (
                <p className="text-xs text-[#64748B] py-3">{t('noDepositRequests')}</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pe-1">
                  {deposits.slice(0, 5).map((dep) => (
                    <div
                      key={dep.id}
                      className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A2540] truncate">
                          {tMethod(dep.method)} &middot;{' '}
                          <span dir="ltr" className="tabular-nums inline-block">
                            ${dep.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#64748B] font-mono truncate mt-0.5">
                          {t('refPrefix')} <span dir="ltr">{dep.txHashOrRef}</span> &middot; <span dir="ltr">{new Date(dep.createdAt).toLocaleDateString(currentLang)}</span>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border shrink-0 ${
                          dep.status === 'Approved'
                            ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                            : dep.status === 'Pending'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {tStatus(dep.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A2540]">
                  {t('withdrawalRequestsTitle', { count: withdrawals.length })}
                </h4>
                <button
                  type="button"
                  onClick={onOpenWithdrawal}
                  className="text-xs font-semibold text-[#0052CC] hover:underline cursor-pointer"
                >
                  {t('requestWithdrawalBtn')}
                </button>
              </div>
              {withdrawals.length === 0 ? (
                <p className="text-xs text-[#64748B] py-3">{t('noWithdrawalRequests')}</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pe-1">
                  {withdrawals.slice(0, 5).map((wd) => (
                    <div
                      key={wd.id}
                      className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A2540] truncate">
                          {wd.method === 'bank' ? t('bankPayout') : t('externalPayout')} &middot;{' '}
                          <span dir="ltr" className="tabular-nums inline-block">
                            ${wd.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#64748B] font-mono truncate mt-0.5">
                          <span dir="ltr">{wd.destination}</span> &middot; <span dir="ltr">{new Date(wd.createdAt).toLocaleDateString(currentLang)}</span>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border shrink-0 ${
                          wd.status === 'Approved'
                            ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                            : wd.status === 'Pending'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {wd.status === 'Cancelled' ? t('cancelledRefunded') : tStatus(wd.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* RECENT TRANSACTIONS LEDGER TABLE */}
        <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0A2540]" />
                <h3 className="text-base font-bold text-[#0A2540]">{t('recentTransactions')}</h3>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {t('recentTransactionsDesc')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setHistoryInitialFilter('all');
                setHistoryModalOpen(true);
              }}
              className="self-start sm:self-auto px-3 py-1.5 rounded-md bg-[#F8FAFC] hover:bg-[#EEF2F6] text-[#0A2540] text-xs font-semibold border border-[#CBD5E1] transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t('fullStatementHistory')}</span>
              <ChevronRight className={`w-3.5 h-3.5 ${dir === 'rtl' ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Filter Bar */}
          <div className="px-5 sm:px-6 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchTxPlaceholder')}
                className="w-full bg-white border border-[#CBD5E1] rounded-md ps-9 pe-3 py-1.5 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC]"
              />
            </div>

            <div className="inline-flex rounded-md border border-[#CBD5E1] bg-white p-0.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setTxFilter('all')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  txFilter === 'all' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('all')}
              </button>
              <button
                type="button"
                onClick={() => setTxFilter('credit')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  txFilter === 'credit' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('credits')}
              </button>
              <button
                type="button"
                onClick={() => setTxFilter('debit')}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  txFilter === 'debit' ? 'bg-[#0A2540] text-white' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('debits')}
              </button>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-12 px-4 text-center text-[#64748B] text-xs">
              {t('noMatchingTx')}
            </div>
          ) : (
            <>
              {/* Desktop Institutional Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <th className="py-3 px-6 text-start">{t('thDate')}</th>
                      <th className="py-3 px-4 text-start">{t('thDescMerchant')}</th>
                      <th className="py-3 px-4 text-start">{t('thReferenceId')}</th>
                      <th className="py-3 px-4 text-start">{t('thStatus')}</th>
                      <th className="py-3 px-4 text-end">{t('thAmount')}</th>
                      <th className="py-3 px-6 text-end">{t('thReceipt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-xs">
                    {filteredTransactions.slice(0, 8).map((tx) => {
                      const isCredit = CREDIT_TYPES.has(tx.type);
                      return (
                        <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td dir="ltr" className="py-3.5 px-6 whitespace-nowrap text-[#475569] tabular-nums">
                            {new Date(tx.createdAt).toLocaleDateString(currentLang, {
                              month: 'short',
                              day: '2-digit',
                              year: 'numeric'
                            })}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                  isCredit
                                    ? 'bg-[#ECFDF5] text-[#047857]'
                                    : 'bg-slate-100 text-[#475569]'
                                }`}
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0A2540] truncate max-w-[260px]">
                                  {isCredit
                                    ? tx.senderName || tx.description || t('accountCredit')
                                    : tx.recipientName || tx.description || t('outboundTransfer')}
                                </p>
                                {tx.description && (
                                  <p className="text-[11px] text-[#64748B] truncate max-w-[260px]">
                                    {tx.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td dir="ltr" className="py-3.5 px-4 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                            {tx.reference}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                tx.status === 'Completed'
                                  ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                  : tx.status === 'Pending'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {tStatus(tx.status)}
                            </span>
                          </td>
                          <td
                            dir="ltr"
                            className={`py-3.5 px-4 text-end font-mono tabular-nums font-bold whitespace-nowrap ${
                              isCredit ? 'text-[#047857]' : 'text-[#0A2540]'
                            }`}
                          >
                            {isCredit ? '+' : '-'}$
                            {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-6 text-end whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(tx)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052CC] hover:text-[#0A2540] hover:underline cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{t('receipt')}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Transaction Rows */}
              <div className="md:hidden divide-y divide-[#E2E8F0]">
                {filteredTransactions.slice(0, 6).map((tx) => {
                  const isCredit = CREDIT_TYPES.has(tx.type);
                  return (
                    <div key={tx.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isCredit ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-slate-100 text-[#475569]'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-[#0A2540] truncate">
                            {isCredit
                              ? tx.senderName || tx.description || t('accountCredit')
                              : tx.recipientName || tx.description || t('outboundTransfer')}
                          </p>
                          <p dir="ltr" className="text-[11px] text-[#64748B] font-mono truncate mt-0.5">
                            {tx.reference} &middot; {new Date(tx.createdAt).toLocaleDateString(currentLang)}
                          </p>
                          <span
                            className={`inline-flex mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                              tx.status === 'Completed'
                                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                : tx.status === 'Pending'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {tStatus(tx.status)}
                          </span>
                        </div>
                      </div>

                      <div className="text-end shrink-0">
                        <p
                          dir="ltr"
                          className={`font-mono tabular-nums font-bold text-xs ${
                            isCredit ? 'text-[#047857]' : 'text-[#0A2540]'
                          }`}
                        >
                          {isCredit ? '+' : '-'}$
                          {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(tx)}
                          className="text-[11px] font-semibold text-[#0052CC] hover:underline inline-flex items-center gap-1 mt-1 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{t('receipt')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {filteredTransactions.length > 6 && (
            <div className="py-3 px-6 text-center bg-[#F8FAFC] border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  setHistoryInitialFilter('all');
                  setHistoryModalOpen(true);
                }}
                className="text-xs font-semibold text-[#0052CC] hover:text-[#0A2540] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t('viewAllTransactions', { count: filteredTransactions.length })}</span>
                <ChevronRight className={`w-3.5 h-3.5 ${dir === 'rtl' ? 'rotate-180' : ''}`} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Institutional Banking Footer */}
      <BankingFooter settings={settings} onOpenSupport={onOpenSupport} />

      {/* Navigation Drawer & Modals */}
      <CustomerNavDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        currentUser={currentUser}
        onOpenProfile={() => setProfileModalOpen(true)}
        onOpenAccountSettings={() => setAccountSettingsModalOpen(true)}
        onOpenTransactionHistory={() => {
          setHistoryInitialFilter('all');
          setHistoryModalOpen(true);
        }}
        onOpenAccountInfo={() => setAccountInfoModalOpen(true)}
        onOpenTier2Upgrade={onOpenTierUpgrade}
        onOpenTier3Upgrade={onOpenTierUpgrade}
        onOpenDeposit={onOpenDeposit}
        onOpenWithdrawalHistory={() => {
          setHistoryInitialFilter('withdrawals');
          setHistoryModalOpen(true);
        }}
        onOpenPaymentMethods={() => setPaymentMethodsModalOpen(true)}
        onOpenInvestments={() => setInvestmentsModalOpen(true)}
        onOpenReferrals={() => setReferralsModalOpen(true)}
        onOpenSupportCenter={onOpenSupport}
        onOpenSecuritySettings={() => setSecurityModalOpen(true)}
        onLogout={onLogout}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        currentUser={currentUser}
        verificationRequests={verificationRequests}
      />

      <AccountInfoModal
        isOpen={accountInfoModalOpen}
        onClose={() => setAccountInfoModalOpen(false)}
        currentUser={currentUser}
        settings={settings}
      />

      <SecuritySettingsModal
        isOpen={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        currentUser={currentUser}
      />

      <HistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        transactions={transactions}
        initialFilter={historyInitialFilter}
        onViewReceipt={onOpenReceipt}
      />

      <PaymentMethodsModal
        isOpen={paymentMethodsModalOpen}
        onClose={() => setPaymentMethodsModalOpen(false)}
        currentUser={currentUser}
        settings={settings}
        onOpenDeposit={onOpenDeposit}
      />

      <AccountSettingsModal
        isOpen={accountSettingsModalOpen}
        onClose={() => setAccountSettingsModalOpen(false)}
        currentUser={currentUser}
      />

      <InvestmentsModal
        isOpen={investmentsModalOpen}
        onClose={() => setInvestmentsModalOpen(false)}
        currentUser={currentUser}
        plans={investmentPlans}
        investments={investments}
      />

      <ReferralsModal
        isOpen={referralsModalOpen}
        onClose={() => setReferralsModalOpen(false)}
        currentUser={currentUser}
        referrals={referrals}
        settings={settings}
      />

      {/* Card Activation Modal */}
      {activationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white border border-[#E2E8F0] rounded-xl overflow-hidden text-[#1E293B] shadow-2xl">
            <div className="px-5 py-4 bg-[#0A2540] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{t('activateCardModalTitle')}</h3>
              <button
                type="button"
                onClick={() => setActivationModalOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleActivateCard} className="p-5 space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                {t('activateCardModalDesc')}
              </p>
              <input
                dir="ltr"
                type="password"
                maxLength={4}
                value={activationCodeInput}
                onChange={(e) => setActivationCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder={t('fourDigitCodePlaceholder')}
                className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3 py-2.5 text-center font-mono text-sm tracking-widest text-[#0A2540] focus:outline-none focus:border-[#0052CC]"
                required
              />
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setActivationModalOpen(false)}
                  className="w-1/2 py-2.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-xs font-semibold text-[#475569] cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={cardActionLoading}
                  className="w-1/2 py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {cardActionLoading ? t('activatingCard') : t('activateCard')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Card PIN & Limits Modal */}
      {pinLimitsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl overflow-hidden text-[#1E293B] shadow-2xl">
            <div className="px-5 py-4 bg-[#0A2540] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-300" />
                <h3 className="font-bold text-sm">{t('cardPinLimitsModalTitle')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPinLimitsModalOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                    {t('dailyLimitLabel')}
                  </span>
                  <span dir="ltr" className="text-base font-bold text-[#0A2540] tabular-nums inline-block">
                    ${(card.dailyLimit || 2500).toLocaleString('en-US')}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                    {t('monthlyLimitLabel')}
                  </span>
                  <span dir="ltr" className="text-base font-bold text-[#0A2540] tabular-nums inline-block">
                    ${(card.monthlyLimit || 25000).toLocaleString('en-US')}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    key: 'onlinePayments' as const,
                    label: t('onlineEcommerceTitle'),
                    desc: t('onlineEcommerceDesc'),
                    enabled: onlinePaymentsEnabled
                  },
                  {
                    key: 'internationalUsage' as const,
                    label: t('intlTransactionsTitle'),
                    desc: t('intlTransactionsDesc'),
                    enabled: internationalEnabled
                  },
                  {
                    key: 'atmWithdrawals' as const,
                    label: t('atmWithdrawalsTitle'),
                    desc: t('atmWithdrawalsDesc'),
                    enabled: atmEnabled
                  },
                  {
                    key: 'contactless' as const,
                    label: t('contactlessWalletTitle'),
                    desc: t('contactlessWalletDesc'),
                    enabled: contactlessEnabled
                  }
                ].map((item) => (
                  <div
                    key={item.key}
                    className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#0A2540] block">{item.label}</span>
                      <span className="text-[11px] text-[#64748B] block">{item.desc}</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      disabled={cardActionLoading}
                      onClick={() => handleUpdateCardSetting(item.key, !item.enabled, item.label)}
                      dir="ltr"
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                        item.enabled ? 'bg-[#0A2540]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                          item.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPinLimitsModalOpen(false);
                    setSecurityModalOpen(true);
                  }}
                  className="py-2.5 px-4 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t('change4DigitPin')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPinLimitsModalOpen(false)}
                  className="py-2.5 px-4 rounded-lg bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] text-xs font-semibold cursor-pointer"
                >
                  {t('done')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
