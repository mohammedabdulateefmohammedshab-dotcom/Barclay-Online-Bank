import React, { useState, useEffect } from 'react';
import { X, Clock, Search, ArrowUpRight, ArrowDownLeft, FileText, ArrowLeft } from 'lucide-react';
import { BankTransaction } from '../types';
import { useI18n } from '../lib/i18nContext';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: BankTransaction[];
  initialFilter?: 'all' | 'withdrawals';
  onViewReceipt: (tx: BankTransaction) => void;
}

const CREDIT_TYPES = new Set(['deposit', 'crypto_payment', 'investment_payout', 'referral_bonus']);

export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  transactions,
  initialFilter = 'all',
  onViewReceipt
}) => {
  const { t, tStatus } = useI18n();
  const [filterType, setFilterType] = useState<'all' | 'credits' | 'debits' | 'withdrawals'>(
    initialFilter === 'withdrawals' ? 'withdrawals' : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFilterType(initialFilter === 'withdrawals' ? 'withdrawals' : 'all');
    }
  }, [isOpen, initialFilter]);

  if (!isOpen) return null;

  const filtered = transactions.filter((tx) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchRef = tx.reference.toLowerCase().includes(q);
      const matchDesc = tx.description.toLowerCase().includes(q);
      const matchSender = (tx.senderName || '').toLowerCase().includes(q);
      const matchRecip = (tx.recipientName || '').toLowerCase().includes(q);
      if (!matchRef && !matchDesc && !matchSender && !matchRecip) return false;
    }

    if (filterType === 'withdrawals') return tx.type === 'withdrawal';
    if (filterType === 'credits') return CREDIT_TYPES.has(tx.type);
    if (filterType === 'debits') return !CREDIT_TYPES.has(tx.type);
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B] flex flex-col max-h-[85vh]">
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
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                {filterType === 'withdrawals' ? t('withdrawalHistoryTitle') : t('statementsLedgerTitle')}
              </h3>
              <p className="text-[11px] text-slate-300">{t('verifiedTxLedgerSub')}</p>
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

        {/* Filter Bar */}
        <div className="p-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row items-center gap-3 shrink-0">
          <div className="relative flex-1 w-full">
            <Search className="absolute start-3 top-2.5 w-4 h-4 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchHistoryPlaceholder')}
              className="w-full bg-white border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 text-xs text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0052CC] font-mono"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto scrollbar-none text-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                filterType === 'all'
                  ? 'bg-[#0A2540] border-[#0A2540] text-white'
                  : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#EEF2F6]'
              }`}
            >
              {t('allRecords')}
            </button>
            <button
              type="button"
              onClick={() => setFilterType('withdrawals')}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                filterType === 'withdrawals'
                  ? 'bg-[#0A2540] border-[#0A2540] text-white'
                  : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#EEF2F6]'
              }`}
            >
              {t('withdrawalsFilter')}
            </button>
            <button
              type="button"
              onClick={() => setFilterType('credits')}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                filterType === 'credits'
                  ? 'bg-[#047857] border-[#047857] text-white'
                  : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#EEF2F6]'
              }`}
            >
              {t('credits')}
            </button>
            <button
              type="button"
              onClick={() => setFilterType('debits')}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                filterType === 'debits'
                  ? 'bg-rose-700 border-rose-700 text-white'
                  : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#EEF2F6]'
              }`}
            >
              {t('debits')}
            </button>
          </div>
        </div>

        {/* Transactions List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-white">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-[#64748B] space-y-2">
              <Clock className="w-9 h-9 mx-auto text-[#CBD5E1]" />
              <p className="text-sm font-bold text-[#0A2540]">{t('noTxFound')}</p>
              <p className="text-xs text-[#64748B]">{t('noTxFoundSub')}</p>
            </div>
          ) : (
            filtered.map((tx) => {
              const isCredit = CREDIT_TYPES.has(tx.type);
              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        isCredit
                          ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-xs text-[#0A2540] truncate">
                          {isCredit ? (tx.senderName || t('inboundCredit')) : (tx.recipientName || t('outboundDebit'))}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide ${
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
                      <p dir="ltr" className="text-[11px] text-[#64748B] font-mono truncate mt-0.5">
                        {t('refPrefix')} {tx.reference} &middot; {new Date(tx.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      dir="ltr"
                      className={`font-mono font-bold tabular-nums text-xs sm:text-sm ${
                        isCredit ? 'text-[#047857]' : 'text-[#0A2540]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}${tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onViewReceipt(tx);
                      }}
                      className="text-[11px] font-semibold text-[#0052CC] hover:underline flex items-center gap-1 justify-end mt-0.5 ms-auto cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>{t('receipt')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
