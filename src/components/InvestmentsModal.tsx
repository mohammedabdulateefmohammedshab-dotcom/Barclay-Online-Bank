import React, { useState } from 'react';
import {
  X,
  TrendingUp,
  Landmark,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  Calendar,
  ArrowRight,
  ArrowLeft
} from 'lucide-react';
import { UserProfile, InvestmentPlan, UserInvestment } from '../types';
import { store } from '../lib/store';
import { useI18n } from '../lib/i18nContext';

interface InvestmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  plans: InvestmentPlan[];
  investments: UserInvestment[];
}

export const InvestmentsModal: React.FC<InvestmentsModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  plans,
  investments
}) => {
  const { t, tStatus } = useI18n();
  const [activeTab, setActiveTab] = useState<'plans' | 'portfolio'>('plans');
  const [selectedPlan, setSelectedPlan] = useState<InvestmentPlan | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  const activePlans = plans.filter((p) => p.active);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setFeedback(null);

    const num = parseFloat(amountInput);
    if (!num || num <= 0) {
      setFeedback({ type: 'error', text: 'Please enter a valid investment amount.' });
      return;
    }

    setLoading(true);
    try {
      const res = await store.subscribeToInvestmentPlan(currentUser.uid, selectedPlan.id, num);
      if (res.error) {
        setFeedback({ type: 'error', text: res.error });
      } else {
        setFeedback({
          type: 'success',
          text: `Successfully allocated $${num.toLocaleString('en-US', { minimumFractionDigits: 2 })} to ${selectedPlan.name}.`
        });
        setAmountInput('');
        setSelectedPlan(null);
        setActiveTab('portfolio');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (selectedPlan ? setSelectedPlan(null) : onClose())}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('treasuryPortfolioTitle')}</h3>
              <p className="text-[11px] text-slate-300">
                {t('availableBalanceColon')}{' '}
                <strong dir="ltr" className="text-white font-mono tabular-nums">
                  ${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </strong>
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

        {/* Subtabs */}
        <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            className={`flex-1 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'plans'
                ? 'border-[#0052CC] text-[#0A2540] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            {t('availablePlansCount', { count: activePlans.length })}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('portfolio')}
            className={`flex-1 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'portfolio'
                ? 'border-[#0052CC] text-[#0A2540] bg-white'
                : 'border-transparent text-[#64748B] hover:text-[#0A2540]'
            }`}
          >
            {t('activeAllocationsCount', { count: investments.length })}
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 bg-white">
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

          {activeTab === 'plans' ? (
            <>
              {activePlans.length === 0 ? (
                <div className="py-12 text-center text-[#64748B] space-y-2">
                  <Landmark className="w-8 h-8 mx-auto text-[#CBD5E1]" />
                  <p className="text-sm font-bold text-[#0A2540]">{t('noActivePlansTitle')}</p>
                  <p className="text-xs text-[#64748B]">
                    {t('noActivePlansSub')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePlans.map((plan) => (
                    <div
                      key={plan.id}
                      className={`p-4 rounded-xl border transition-colors space-y-3 ${
                        selectedPlan?.id === plan.id
                          ? 'bg-[#F0F7FF] border-[#0052CC]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-[#0A2540]">{plan.name}</h4>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-white text-[#0052CC] border border-[#BFDBFE] font-semibold inline-block mt-1">
                            {t('riskSuffix', { risk: plan.riskLevel })}
                          </span>
                        </div>
                        <div className="text-end">
                          <span dir="ltr" className="text-lg font-bold text-[#047857] font-mono tabular-nums">{plan.roiPercent}%</span>
                          <span className="text-[10px] text-[#64748B] block">{t('targetYield')}</span>
                        </div>
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">{plan.description}</p>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded-lg border border-[#E2E8F0]">
                        <div>
                          <span className="text-[#64748B] block">{t('allocationRange')}</span>
                          <span dir="ltr" className="font-mono font-bold text-[#0A2540] tabular-nums">
                            ${plan.minAmount.toLocaleString()} &ndash; ${plan.maxAmount.toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#64748B] block">{t('maturityTerm')}</span>
                          <span className="font-mono font-bold text-[#0052CC] tabular-nums">{t('daysSuffix', { days: plan.durationDays })}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlan(plan);
                          setAmountInput(String(plan.minAmount));
                          setFeedback(null);
                        }}
                        className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer"
                      >
                        {t('allocateFundsPlan')}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {selectedPlan && (
                <form
                  onSubmit={handleSubscribe}
                  className="p-4 rounded-xl bg-[#F8FAFC] border border-[#0052CC] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A2540]">
                      {t('confirmAllocationTitle', { name: selectedPlan.name })}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan(null)}
                      className="text-xs text-[#64748B] hover:text-[#0A2540] font-semibold cursor-pointer"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                  <div className="relative">
                    <DollarSign className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
                    <input
                      type="number"
                      dir="ltr"
                      step="any"
                      min={selectedPlan.minAmount}
                      max={Math.min(selectedPlan.maxAmount, currentUser.balance)}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder={`Min $${selectedPlan.minAmount}`}
                      className="w-full bg-white border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] font-mono tabular-nums focus:outline-none focus:border-[#0052CC]"
                      required
                    />
                  </div>
                  {parseFloat(amountInput) > 0 && (
                    <p className="text-xs text-[#047857] font-mono tabular-nums">
                      {t('projectedPayoutMaturity', { days: selectedPlan.durationDays })}{' '}
                      <strong dir="ltr">
                        ${(parseFloat(amountInput) * (1 + selectedPlan.roiPercent / 100)).toLocaleString('en-US', {
                          minimumFractionDigits: 2
                        })}
                      </strong>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{loading ? t('processingAllocation') : t('confirmLockAllocation')}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {investments.length === 0 ? (
                <div className="py-12 text-center text-[#64748B] text-xs">
                  {t('noAllocationsYet')}
                </div>
              ) : (
                investments.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-[#0A2540]">{inv.planName}</h4>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                            inv.status === 'Completed'
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                              : inv.status === 'Active'
                              ? 'bg-[#E6F0FA] text-[#0052CC] border-[#BFDBFE]'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {tStatus(inv.status)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] font-mono mt-1 flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" />
                        <span>
                          {t('startedColon')} <span dir="ltr">{new Date(inv.startDate).toLocaleDateString()}</span> &middot; {t('maturityColon')}{' '}
                          <span dir="ltr">{new Date(inv.maturityDate).toLocaleDateString()}</span>
                        </span>
                      </p>
                    </div>
                    <div className="text-end font-mono tabular-nums">
                      <p className="text-xs text-[#64748B]">
                        {t('principalColon')}{' '}
                        <strong dir="ltr" className="text-[#0A2540]">
                          ${inv.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </strong>
                      </p>
                      <p className="text-sm font-bold text-[#047857]">
                        {t('expectedColon')} <span dir="ltr">${inv.expectedReturn.toLocaleString('en-US', { minimumFractionDigits: 2 })} (+{inv.roiPercent}%)</span>
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
