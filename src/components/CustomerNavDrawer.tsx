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
  Gift
} from 'lucide-react';
import { UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';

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

  if (!isOpen) return null;

  const copyAcc = () => {
    navigator.clipboard.writeText(currentUser.accountNumber);
    setCopiedAcc(true);
    setTimeout(() => setCopiedAcc(false), 2000);
  };

  const menuSections: MenuSection[] = [
    {
      title: 'Account & Identity',
      items: [
        {
          id: 'profile',
          label: 'Client Profile',
          description: 'Photo, personal details & verification status',
          icon: User,
          color: 'text-[#0052CC]',
          onClick: onOpenProfile
        },
        {
          id: 'account_info',
          label: 'Account Information',
          description: '10-digit account number, tier & SWIFT details',
          icon: Building2,
          color: 'text-[#0A2540]',
          onClick: onOpenAccountInfo
        },
        {
          id: 'account_settings',
          label: 'Account Preferences',
          description: 'Settlement currency and notification preferences',
          icon: Settings,
          color: 'text-[#475569]',
          onClick: onOpenAccountSettings
        }
      ]
    },
    {
      title: 'Transfers, Banking & Growth',
      items: [
        {
          id: 'deposit',
          label: 'Deposit Funds',
          description: 'Bank wire and settlement proof submissions',
          icon: ArrowDownLeft,
          color: 'text-[#047857]',
          onClick: onOpenDeposit
        },
        {
          id: 'payment_methods',
          label: 'Manage Cards & Linked Accounts',
          description: 'Saved payout banks, wallets & debit card controls',
          icon: CreditCard,
          color: 'text-[#0052CC]',
          onClick: onOpenPaymentMethods
        },
        {
          id: 'investments',
          label: 'Investment Portfolio',
          description: 'Fixed-term yield plans & active positions',
          icon: TrendingUp,
          color: 'text-[#047857]',
          onClick: onOpenInvestments
        },
        {
          id: 'referrals',
          label: 'Client Referrals',
          description: 'Referral rewards & invitation tracking',
          icon: Gift,
          color: 'text-[#B45309]',
          onClick: onOpenReferrals
        },
        {
          id: 'tx_history',
          label: 'Account Statements',
          description: 'All posted credits, transfers & receipts',
          icon: Clock,
          color: 'text-[#0A2540]',
          onClick: onOpenTransactionHistory
        },
        {
          id: 'withdrawal_history',
          label: 'Withdrawal History',
          description: 'Outbound settlements & status tracking',
          icon: ArrowDownRight,
          color: 'text-[#B45309]',
          onClick: onOpenWithdrawalHistory
        }
      ]
    },
    {
      title: 'Account Limits & Upgrades',
      items: [
        {
          id: 'tier2',
          label: 'Tier 2 Account Limits',
          description: 'Increase daily limit to $50,000',
          icon: ShieldCheck,
          color: 'text-[#0052CC]',
          badge: currentUser.tier === 'Tier 1' ? 'Upgrade' : 'Active',
          onClick: onOpenTier2Upgrade
        },
        {
          id: 'tier3',
          label: 'Tier 3 Corporate Limits',
          description: 'Higher daily limits & full verification',
          icon: Zap,
          color: 'text-[#0A2540]',
          badge: currentUser.tier === 'Tier 3' ? 'Active' : 'High Volume',
          onClick: onOpenTier3Upgrade
        }
      ]
    },
    {
      title: 'Security & Assistance',
      items: [
        {
          id: 'security',
          label: 'Security & PIN Settings',
          description: '4-digit transaction PIN & account password',
          icon: Lock,
          color: 'text-[#047857]',
          onClick: onOpenSecuritySettings
        },
        {
          id: 'support',
          label: 'Client Support Desk',
          description: '24/7 specialist chat & email assistance',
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

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-[#E2E8F0] shadow-2xl flex flex-col text-[#1E293B]">
          {/* Corporate Navy Header */}
          <div className="p-5 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
            <BrandLogo variant="horizontal" size="sm" theme="dark" />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close menu"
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
                <p className="text-xs text-[#64748B] truncate">{currentUser.email}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-semibold block">
                  Account Number
                </span>
                <span className="font-mono font-bold text-[#0A2540] tracking-wider tabular-nums">
                  {currentUser.accountNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={copyAcc}
                className="px-2.5 py-1 rounded bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] font-semibold flex items-center gap-1 transition-colors text-[11px] cursor-pointer"
              >
                {copiedAcc ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAcc ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Navigation Items */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {menuSections.map((section) => (
              <div key={section.title} className="space-y-1.5">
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
                        className="w-full p-2.5 rounded-lg hover:bg-[#F8FAFC] text-left transition-colors flex items-center justify-between group border border-transparent hover:border-[#E2E8F0] cursor-pointer"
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

                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {item.badge && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#E6F0FA] text-[#0052CC] border border-[#BFDBFE]">
                              {item.badge}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0A2540]" />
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
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
