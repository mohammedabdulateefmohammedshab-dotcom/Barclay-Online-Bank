import React, { useState } from 'react';
import { 
  X, 
  Printer, 
  CheckCircle2, 
  Clock, 
  RotateCcw, 
  ShieldCheck, 
  FileText,
  Copy,
  Check,
  Building2,
  Calendar,
  Layers,
  ArrowRight,
  ArrowLeft
} from 'lucide-react';
import { BankTransaction } from '../types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface TransactionReceiptModalProps {
  transaction: BankTransaction | null;
  onClose: () => void;
}

export const TransactionReceiptModal: React.FC<TransactionReceiptModalProps> = ({
  transaction,
  onClose
}) => {
  const { t, tStatus } = useI18n();
  const [copiedRef, setCopiedRef] = useState(false);

  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const copyReference = () => {
    navigator.clipboard.writeText(transaction.reference);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  // Sanitize sender and description text
  const cleanSenderName = (transaction.senderName || 'Barclay Online Bank')
    .replace(/\(Welcome Credit\)/gi, '')
    .trim();

  let cleanDescription = transaction.description || 'Account Transaction Settlement';
  if (cleanDescription.toLowerCase().includes('welcome credit') || cleanDescription.toLowerCase().includes('opening welcome')) {
    cleanDescription = 'Direct Account Deposit Settlement';
  }

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'Completed':
        return {
          label: t('completed').toUpperCase(),
          bg: 'bg-emerald-50 border-emerald-500 text-emerald-950',
          badgeBg: 'bg-emerald-600 text-white',
          desc: t('receiptCompletedDesc'),
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
        };
      case 'Pending':
        return {
          label: t('pendingBarclayReview').toUpperCase(),
          bg: 'bg-amber-50 border-amber-500 text-amber-950',
          badgeBg: 'bg-amber-600 text-white',
          desc: t('receiptPendingDesc'),
          icon: <Clock className="w-5 h-5 text-amber-600 shrink-0" />
        };
      case 'Reversed':
        return {
          label: t('reversed').toUpperCase(),
          bg: 'bg-rose-50 border-rose-500 text-rose-950',
          badgeBg: 'bg-rose-600 text-white',
          desc: t('receiptReversedDesc'),
          icon: <RotateCcw className="w-5 h-5 text-rose-600 shrink-0" />
        };
      default:
        return {
          label: tStatus(status).toUpperCase(),
          bg: 'bg-slate-50 border-slate-400 text-slate-900',
          badgeBg: 'bg-slate-700 text-white',
          desc: t('receiptDefaultDesc'),
          icon: <FileText className="w-5 h-5 text-slate-600 shrink-0" />
        };
    }
  };

  const statusInfo = getStatusDisplay(transaction.status);
  const formattedDate = new Date(transaction.createdAt).toLocaleString('en-GB', {
    dateStyle: 'long',
    timeStyle: 'medium'
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white text-slate-900 rounded-xl shadow-2xl overflow-hidden my-auto print:m-0 print:p-0 print:max-w-none print:shadow-none print:rounded-none">
        
        {/* Top Control Bar (Hidden when printing) */}
        <div className="px-5 py-3 bg-[#0A2540] text-white flex items-center justify-between border-b border-[#163859] print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <FileText className="w-4 h-4 text-sky-300" />
            <span className="text-xs font-bold uppercase tracking-wider">
              {t('officialElectronicAdvice')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold transition-colors cursor-pointer"
              title={t('printPdf')}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('printPdf')}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t('close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Banking Advice Document */}
        <div className="p-6 sm:p-8 font-sans relative bg-[#fcfcfd]">
          {/* Subtle Security Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.025] select-none">
            <span className="font-extrabold text-7xl uppercase tracking-widest text-slate-900 rotate-[-30deg]">
              BARCLAY BANK
            </span>
          </div>

          {/* ================= HEADER: PROPERLY ALIGNED & UNCOMPRESSED ================= */}
          <div className="border-b-2 border-slate-900 pb-5 space-y-4">
            
            {/* Top Row: Brand Logo & Document Identification */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <BrandLogo variant="horizontal" size="md" theme="light" />

              <div className="sm:text-end">
                <div className="flex items-center sm:justify-end gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    {t('electronicTransferAdvice')}
                  </span>
                </div>
                <div className="flex items-center sm:justify-end gap-1.5 mt-0.5">
                  <span dir="ltr" className="font-mono text-xs font-bold text-slate-700">
                    {t('refPrefix')} <strong className="text-slate-950 font-black">{transaction.reference}</strong>
                  </span>
                  <button
                    onClick={copyReference}
                    className="p-1 text-slate-400 hover:text-slate-700 transition-colors print:hidden cursor-pointer"
                    title={t('copyRef')}
                  >
                    {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Institution Header */}
            <div className="pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <p className="font-bold text-slate-900">
                  {t('barclayAdviceHeader')}
                </p>
                <span className="text-[11px] font-mono text-slate-500">
                  {t('dateColon')} <span dir="ltr">{formattedDate}</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                {t('adviceSubheader')}
              </p>
            </div>
          </div>

          {/* ================= 6 CLEARLY SEPARATED SECTIONS ================= */}
          <div className="divide-y divide-slate-200 my-4 space-y-4 text-xs">

            {/* 1. TRANSACTION INFORMATION */}
            <div className="pt-4 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec1TxInfo')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('categoryType')}</span>
                  <span className="font-bold text-slate-900 text-xs uppercase mt-0.5 block">
                    {transaction.type.replace('_', ' ')}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('settlementCurrency')}</span>
                  <span dir="ltr" className="font-bold text-slate-900 text-xs mt-0.5 block">
                    {transaction.currency || 'USD'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('transferChannel')}</span>
                  <span className="font-bold text-slate-900 text-xs mt-0.5 block truncate">
                    {t('electronicTransfer')}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. REMITTER / SENDER DETAILS */}
            <div className="pt-4 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec2Remitter')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('remitterLegalName')}</span>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm">
                    {cleanSenderName}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('originatingAccInst')}</span>
                  <p dir="ltr" className="font-mono font-semibold text-slate-900 text-xs">
                    {transaction.accountNumber || transaction.senderAccountNumber || '—'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {t('issuingPlatform')} <strong>{t('brand')}</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* 3. BENEFICIARY DETAILS */}
            <div className="pt-4 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec3Beneficiary')}
              </span>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('beneficiaryNameLabel')}</span>
                    <p className="font-bold text-slate-900 text-xs sm:text-sm">
                      {transaction.recipientName || cleanSenderName}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">{t('beneficiaryBankLabel')}</span>
                    <p className="font-semibold text-slate-900 text-xs">
                      {transaction.recipientBank || t('brand')}
                    </p>
                  </div>
                </div>

                {(transaction.recipientAccountNumber || transaction.swiftCode || transaction.recipientCountry) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-[11px]">
                    {transaction.recipientAccountNumber && (
                      <div>
                        <span className="text-slate-500 block">{t('accountIbanShort')}</span>
                        <span dir="ltr" className="font-mono font-bold text-slate-800">{transaction.recipientAccountNumber}</span>
                      </div>
                    )}
                    {transaction.swiftCode && (
                      <div>
                        <span className="text-slate-500 block">{t('swiftBicShort')}</span>
                        <span dir="ltr" className="font-mono font-bold text-slate-800">
                          {transaction.swiftCode.toUpperCase() === 'AEGSGB2L' ? 'BRCLGB2L' : transaction.swiftCode}
                        </span>
                      </div>
                    )}
                    {transaction.recipientCountry && (
                      <div>
                        <span className="text-slate-500 block">{t('destCountryShort')}</span>
                        <span className="font-semibold text-slate-800">{transaction.recipientCountry}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 4. PAYMENT INFORMATION */}
            <div className="pt-4 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec4PaymentInfo')}
              </span>
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200 text-center space-y-1">
                <span className="text-[11px] uppercase tracking-wider font-bold text-slate-500 block">
                  {t('totalSettledAmount')}
                </span>
                <div dir="ltr" className="text-3xl sm:text-4xl font-black text-[#00264d] font-mono tracking-tight">
                  ${transaction.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {transaction.currency || 'USD'}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs text-slate-600 border-t border-slate-200">
                  <span>{t('actualDescription')} <strong className="text-slate-900 font-semibold">{cleanDescription}</strong></span>
                  <span>•</span>
                  <span>{t('clearingFeeLabel')} <strong className="text-emerald-700 font-bold">{t('zeroFeeValue')}</strong></span>
                </div>
              </div>
            </div>

            {/* 5. TRANSACTION REFERENCE */}
            <div className="pt-4 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec5TxRef')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[9px] text-slate-500 uppercase block font-sans font-bold">{t('txReferenceLabel')}</span>
                  <span dir="ltr" className="font-bold text-slate-900 break-all">{transaction.reference}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[9px] text-slate-500 uppercase block font-sans font-bold">{t('accountNumber')}</span>
                  <span dir="ltr" className="font-bold text-slate-900 break-all">{transaction.accountNumber || '—'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[9px] text-slate-500 uppercase block font-sans font-bold">{t('recordedTimestamp')}</span>
                  <span dir="ltr" className="font-bold text-slate-800 break-words font-sans">{formattedDate}</span>
                </div>
              </div>
            </div>

            {/* 6. TRANSACTION STATUS */}
            <div className="pt-4 space-y-3">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                {t('sec6TxStatus')}
              </span>
              
              {/* Status Banner */}
              <div className={`p-4 rounded-xl border ${statusInfo.bg} flex items-center gap-3.5 shadow-sm`}>
                {statusInfo.icon}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs uppercase font-extrabold tracking-wider text-slate-700">
                      {t('currentStatusColon')}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded text-[11px] font-black uppercase tracking-wider ${statusInfo.badgeBg}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                  <p className="text-xs mt-1 leading-snug">
                    {statusInfo.desc}
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* ================= OFFICIAL DIGITAL SEAL & SIGNATURE FOOTER ================= */}
          <div className="mt-8 pt-4 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <p className="font-black text-slate-900 uppercase tracking-wide">
                  {t('verifiedElectronicAdvice')}
                </p>
                <p className="text-[10px] text-slate-500">
                  {t('issuedByBarclay')}
                </p>
              </div>
            </div>

            {/* Official Stamp / Seal */}
            <div className="border-2 border-dashed border-[#00264d] px-3.5 py-2 rounded-xl text-center select-none bg-slate-50/50 transform -rotate-1 self-start sm:self-auto">
              <span className="text-[10px] uppercase font-black text-[#00264d] tracking-widest block">
                {t('brandUpper')}
              </span>
              <span dir="ltr" className="text-[9px] font-mono font-bold text-slate-600 block">
                {t('refPrefix')} {transaction.reference}
              </span>
              <span className="text-[8px] font-mono text-emerald-700 font-bold block">
                {t('statusColonUpper')} {statusInfo.label}
              </span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
