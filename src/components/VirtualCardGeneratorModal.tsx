import React, { useState, useEffect } from 'react';
import { X, Loader2, ArrowLeft } from 'lucide-react';
import { store } from '../lib/store';
import { UserProfile, CardDetails } from '../types';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface VirtualCardGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  onCardGenerated: (card: CardDetails) => void;
}

export const VirtualCardGeneratorModal: React.FC<VirtualCardGeneratorModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onCardGenerated
}) => {
  const { t } = useI18n();
  const [elapsed, setElapsed] = useState(0); // 0 to 30 seconds
  const totalDuration = 30;

  useEffect(() => {
    if (!isOpen) {
      setElapsed(0);
      return;
    }

    const interval = setInterval(() => {
      setElapsed((prev) => {
        if (prev >= totalDuration) {
          clearInterval(interval);
          return totalDuration;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen]);

  // When timer hits 30 seconds, automatically issue card
  useEffect(() => {
    if (isOpen && elapsed >= totalDuration) {
      const issue = async () => {
        const result = await store.issueVirtualCard(currentUser.uid);
        if (result.success && result.card) {
          onCardGenerated(result.card);
        }
      };
      issue();
    }
  }, [elapsed, isOpen, currentUser.uid, onCardGenerated]);

  if (!isOpen) return null;

  const percentage = Math.min(100, Math.round((elapsed / totalDuration) * 100));
  const remaining = Math.max(0, totalDuration - elapsed);

  let currentStep = t('cardStep1');
  let stepNumber = 1;
  if (elapsed >= 24) {
    currentStep = t('cardStep4');
    stepNumber = 4;
  } else if (elapsed >= 16) {
    currentStep = t('cardStep3');
    stepNumber = 3;
  } else if (elapsed >= 8) {
    currentStep = t('cardStep2');
    stepNumber = 2;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {elapsed >= totalDuration && (
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
                aria-label="Back"
                title="Back"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </button>
            )}
            <BrandLogo variant="emblem" size="sm" theme="dark" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              {t('barclayCardServices')}
            </span>
          </div>
          {elapsed >= totalDuration && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 sm:p-7 text-center space-y-6">
          {/* Realistic Metallic Platinum Card Preview */}
          <div
            dir="ltr"
            className="relative mx-auto w-64 aspect-[1.586/1] rounded-xl bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#0A2540] border border-slate-700 shadow-lg p-4 flex flex-col justify-between overflow-hidden text-left text-white"
          >
            <div className="flex justify-between items-start z-10">
              <span className="text-[10px] font-semibold tracking-wider uppercase text-slate-200">
                {t('barclayBankCardHeader')}
              </span>
              <span className="text-[9px] font-bold tracking-widest uppercase text-slate-300">
                {t('platinumDebit')}
              </span>
            </div>

            <div className="flex items-center justify-between z-10">
              <div className="flex items-center gap-2">
                {/* EMV Metallic Chip */}
                <svg viewBox="0 0 40 28" className="w-8 h-6" aria-hidden="true">
                  <rect x="1" y="1" width="38" height="26" rx="4" fill="#D4AF37" stroke="#FDE68A" strokeWidth="1" />
                  <path d="M1 10h13M26 10h13M1 18h13M26 18h13M14 1v26M26 1v26" stroke="#78350F" strokeOpacity="0.45" strokeWidth="1" fill="none" />
                </svg>
                <span className="font-mono text-xs text-white tracking-widest font-semibold">
                  4552 •••• •••• ••••
                </span>
              </div>
            </div>

            <div className="flex justify-between items-end text-[9px] font-mono text-slate-300 z-10">
              <div>
                <span className="text-[7px] text-slate-400 uppercase block font-sans">{t('cardholderLabel')}</span>
                <span className="uppercase text-white font-semibold">
                  {currentUser.fullName} {currentUser.surname}
                </span>
              </div>
              <div className="flex items-center">
                <span className="w-4 h-4 rounded-full bg-[#EB001B]/90 inline-block" />
                <span className="w-4 h-4 rounded-full bg-[#F79E1B]/90 inline-block -ml-1.5" />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-[#0A2540]">
              {t('issuingYourPlatinumCard')}
            </h3>
            <p className="text-xs text-[#64748B] mt-1">
              {t('configuringCardCredentials')}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono font-semibold">
              <span className="text-[#0052CC]">{t('percentComplete', { percent: percentage })}</span>
              <span className="text-[#64748B]">{t('secondsRemaining', { seconds: remaining })}</span>
            </div>

            <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0A2540] rounded-full transition-all duration-1000"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-start text-xs flex items-center gap-3">
            <Loader2 className="w-4 h-4 text-[#0052CC] animate-spin shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase font-bold text-[#0052CC] block">
                {t('stepOf4', { step: stepNumber })}
              </span>
              <p className="text-[#1E293B] text-xs truncate mt-0.5 font-medium">{currentStep}</p>
            </div>
          </div>

          <p className="text-[11px] text-[#64748B]">
            {t('protectedCardIssuance')}
          </p>
        </div>
      </div>
    </div>
  );
};
