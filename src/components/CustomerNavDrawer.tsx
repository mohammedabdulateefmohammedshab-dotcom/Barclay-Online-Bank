import React from 'react';
import {
  X,
  User,
  Settings,
  Clock,
  Building2,
  ShieldCheck,
  Zap,
  ArrowDownLeft,
  ArrowDownRight,
  CreditCard,
  Headphones,
  Lock,
  LogOut,
  ChevronRight,
  Copy,
  Check,
  TrendingUp,
  Gift,
  ArrowLeft
} from 'lucide-react';
import { UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface CustomerNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  onOpenProfile: () => void;
  onOpenAccountSettings: () => void;
  onOpenTransactionHistory: () => void;
  onOpenAccountInfo: () => void;
  onOpenTier2Upgrade: () => void;
  onOpenTier3Upgrade: () => void;
  onOpenDeposit: () => void;
  onOpenWithdrawalHistory: () => void;
  onOpenPaymentMethods: () => void;
  onOpenInvestments: () => void;
  onOpenReferrals: () => void;
  onOpenSupportCenter: () => void;
  onOpenSecuritySettings: () => void;
  onLogout: () => void;
}

interface MenuItem {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge?: string;
  onClick: () => void;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

export const CustomerNavDrawer: React.FC<CustomerNavDrawerProps> = ({
  isOpen,
  onClose,
  currentUser,
  onOpenProfile,
  onOpenAccountSettings,
  onOpenTransactionHistory,
  onOpenAccountInfo,
  onOpenTier2Upgrade,
  onOpenTier3Upgrade,
  onOpenDeposit,
  onOpenWithdrawalHistory,
  onOpenPaymentMethods,
  onOpenInvestments,
  onOpenReferrals,
  onOpenSupportCenter,
  onOpenSecuritySettings,
  onLogout
}) => {
  const [copiedAcc, setCopiedAcc] = React.useState(false);
  const { t, dir } = useI18n();

  if (!isOpen) return null;

  const copyAcc = () => {
    navigator.clipboard.writeText(currentUser.accountNumber);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const menuSections: MenuSection[] = [
    {
      title: t('secAccountIdentity'),
      items: [
        {
          id: 'profile',
          label: t('navClientProfile'),
          description: t('navClientProfileDesc'),
          icon: User,
          color: 'text-[#0052CC]',
          onClick: onOpenProfile
        },
        {
          id: 'account_info',
          label: t('navAccountInfo'),
          description: t('navAccountInfoDesc'),
          icon: Building2,
          color: 'text-[#0A2540]',
          onClick: onOpenAccountInfo
        },
        {
          id: 'account_settings',
          label: t('navAccountPrefs'),
          description: t('navAccountPrefsDesc'),
          icon: Settings,
          color: 'text-[#475569]',
          onClick: onOpenAccountSettings
        }
      ]
    },
    {
      title: t('secTransfersGrowth'),
      items: [
        {
          id: 'deposit',
          label: t('navDepositFunds'),
          description: t('navDepositFundsDesc'),
          icon: ArrowDownLeft,
          color: 'text-[#047857]',
          onClick: onOpenDeposit
        },
        {
          id: 'payment_methods',
          label: t('navManageCards'),
          description: t('navManageCardsDesc'),
          icon: CreditCard,
          color: 'text-[#0052CC]',
          onClick: onOpenPaymentMethods
        },
        {
          id: 'investments',
          label: t('navInvestments'),
          description: t('navInvestmentsDesc'),
          icon: TrendingUp,
          color: 'text-[#047857]',
          onClick: onOpenInvestments
        },
        {
          id: 'referrals',
          label: t('navReferrals'),
          description: t('navReferralsDesc'),
          icon: Gift,
          color: 'text-[#B45309]',
          onClick: onOpenReferrals
        },
        {
          id: 'tx_history',
          label: t('navStatements'),
          description: t('navStatementsDesc'),
          icon: Clock,
          color: 'text-[#0A2540]',
          onClick: onOpenTransactionHistory
        },
        {
          id: 'withdrawal_history',
          label: t('navWithdrawals'),
          description: t('navWithdrawalsDesc'),
          icon: ArrowDownRight,
          color: 'text-[#B45309]',
          onClick: onOpenWithdrawalHistory
        }
      ]
    },
    {
      title: t('secLimitsUpgrades'),
      items: [
        {
          id: 'tier2',
          label: t('navTier2'),
          description: t('navTier2Desc'),
          icon: ShieldCheck,
          color: 'text-[#0052CC]',
          badge: currentUser.tier === 'Tier 1' ? t('badgeUpgrade') : t('active'),
          onClick: onOpenTier2Upgrade
        },
        {
          id: 'tier3',
          label: t('navTier3'),
          description: t('navTier3Desc'),
          icon: Zap,
          color: 'text-[#0A2540]',
          badge: currentUser.tier === 'Tier 3' ? t('active') : t('badgeHighVolume'),
          onClick: onOpenTier3Upgrade
        }
      ]
    },
    {
      title: t('secSecurityHelp'),
      items: [
        {
          id: 'security',
          label: t('navSecurity'),
          description: t('navSecurityDesc'),
          icon: Lock,
          color: 'text-[#047857]',
          onClick: onOpenSecuritySettings
        },
        {
          id: 'support',
          label: t('clientSupportDesk'),
          description: t('navSupportDesc'),
          icon: Headphones,
          color: 'text-[#0052CC]',
          onClick: onOpenSupportCenter
        }
      ]
    }
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-xs transition-opacity"
      />

      <div className="absolute inset-y-0 end-0 max-w-full flex ps-10">
        <div className="w-screen max-w-md bg-white border-s border-[#E2E8F0] shadow-2xl flex flex-col text-[#1E293B]">
          {/* Corporate Navy Header */}
          <div className="p-5 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
                aria-label="Back"
                title="Back"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </button>
              <BrandLogo variant="horizontal" size="sm" theme="dark" />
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

          {/* Account Summary Strip */}
          <div className="p-5 bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0 space-y-3.5">
            <div className="flex items-center gap-3">
              {currentUser.photoUrl ? (
                <img
                  src={currentUser.photoUrl}
                  alt={currentUser.fullName}
                  className="w-11 h-11 rounded-lg object-cover border border-[#CBD5E1]"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-[#0A2540] text-white flex items-center justify-center font-bold text-sm">
                  {currentUser.fullName.charAt(0)}{currentUser.surname.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#0A2540] truncate">
                    {currentUser.fullName} {currentUser.surname}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#E6F0FA] text-[#0052CC] border border-[#BFDBFE]">
                    {currentUser.tier}
                  </span>
                </div>
                <p dir="ltr" className="text-xs text-[#64748B] truncate">{currentUser.email}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-semibold block">
                  {t('accountNumber')}
                </span>
                <span dir="ltr" className="font-mono font-bold text-[#0A2540] tracking-wider tabular-nums inline-block">
                  {currentUser.accountNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={copyAcc}
                className="px-2.5 py-1 rounded bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] font-semibold flex items-center gap-1 transition-colors text-[11px] cursor-pointer"
              >
                {copiedAcc ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAcc ? t('copied') : t('copy')}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Navigation Items */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {menuSections.map((section, idx) => (
              <div key={idx} className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#64748B] px-3 block">
                  {section.title}
                </span>

                <div className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          item.onClick();
                        }}
                        className="w-full p-2.5 rounded-lg hover:bg-[#F8FAFC] text-start transition-colors flex items-center justify-between group border border-transparent hover:border-[#E2E8F0] cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-md bg-[#F8FAFC] group-hover:bg-white flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                            <Icon className={`w-4 h-4 ${item.color}`} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0A2540] truncate">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#64748B] truncate">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ms-2">
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#E6F0FA] text-[#0052CC] border border-[#BFDBFE]">
                              {item.badge}
                            </span>
                          )}
                          <ChevronRight className={`w-4 h-4 text-[#94A3B8] group-hover:text-[#0A2540] ${dir === 'rtl' ? 'rotate-180' : ''}`} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Logout Area */}
          <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E8F0] shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t('signOut')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
