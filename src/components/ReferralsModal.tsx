import React, { useState } from 'react';
import { X, Gift, Copy, Check, Users, CheckCircle2, Clock, ArrowLeft } from 'lucide-react';
import { UserProfile, ReferralRecord, FinancialSettings } from '../types';
import { useI18n } from '../lib/i18nContext';

interface ReferralsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  referrals: ReferralRecord[];
  settings: FinancialSettings;
}

export const ReferralsModal: React.FC<ReferralsModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  referrals,
  settings
}) => {
  const { t, tStatus } = useI18n();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const refCode = currentUser.referralCode || `AEG-${currentUser.accountNumber.slice(-6)}`;
  const bonusAmount = settings.referralBonusAmount ?? 100;

  const handleCopy = () => {
    navigator.clipboard.writeText(refCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalEarned = referrals
    .filter((r) => r.status === 'Credited')
    .reduce((sum, r) => sum + Number(r.rewardAmount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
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
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('clientInvitationProgram')}</h3>
              <p className="text-[11px] text-slate-300">
                {t('introduceClientsEarn', { amount: bonusAmount.toLocaleString() })}
              </p>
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

        <div className="p-6 overflow-y-auto space-y-5 bg-white">
          {/* Invitation Code Card */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-[#64748B] font-semibold uppercase tracking-wider">{t('yourInvitationCode')}</span>
              <span className="text-[#047857] font-mono font-bold tabular-nums">
                {t('totalCreditedColon')} <span dir="ltr">${totalEarned.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </span>
            </div>

            <div className="flex items-center justify-between bg-white px-4 py-3 rounded-lg border border-[#CBD5E1] gap-2">
              <span dir="ltr" className="font-mono text-lg sm:text-xl font-bold tracking-widest text-[#0A2540]">{refCode}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('copied') : t('copyCode')}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              {t('invitationHelp', { code: refCode })}
            </p>
          </div>

          {/* Referral History */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#475569] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#0052CC]" />
              <span>{t('invitedAccountsCount', { count: referrals.length })}</span>
            </h4>

            {referrals.length === 0 ? (
              <div className="py-10 text-center text-[#64748B] text-xs bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                {t('noInvitationsYet')}
              </div>
            ) : (
              referrals.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0A2540]">{r.referredName}</p>
                    <p dir="ltr" className="text-[11px] text-[#64748B] font-mono">
                      {r.referredAccountNumber} &middot; {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-end">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase inline-flex items-center gap-1 ${
                        r.status === 'Credited'
                          ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                          : r.status === 'Pending'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {r.status === 'Credited' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{tStatus(r.status)}</span>
                    </span>
                    <p dir="ltr" className="font-mono font-bold text-[#047857] tabular-nums mt-1">
                      +${Number(r.rewardAmount || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
