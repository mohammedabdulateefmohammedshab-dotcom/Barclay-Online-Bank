import React from 'react';
import { X, ShieldCheck, Globe, Award, Landmark, Lock, ArrowLeft } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-xl bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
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
            <BrandLogo variant="horizontal" size="sm" theme="dark" showTagline={false} />
            <div>
              <h3 className="text-sm font-bold text-white">{t('aboutBarclayTitle')}</h3>
              <p className="text-[11px] text-slate-300">{t('privateCorpBanking')}</p>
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

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5 text-xs text-[#475569] leading-relaxed bg-white">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <h4 className="text-sm font-bold text-[#0A2540] flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-[#0052CC]" />
              <span>{t('aboutModalHeadline')}</span>
            </h4>
            <p>{t('aboutModalIntro')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <ShieldCheck className="w-5 h-5 text-[#0052CC]" />
              <h5 className="font-bold text-[#0A2540]">{t('aboutCard1Title')}</h5>
              <p className="text-[11px] text-[#64748B]">{t('aboutCard1Desc')}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Globe className="w-5 h-5 text-[#047857]" />
              <h5 className="font-bold text-[#0A2540]">{t('aboutCard2Title')}</h5>
              <p className="text-[11px] text-[#64748B]">{t('aboutCard2Desc')}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Award className="w-5 h-5 text-[#0A2540]" />
              <h5 className="font-bold text-[#0A2540]">{t('aboutCard3Title')}</h5>
              <p className="text-[11px] text-[#64748B]">{t('aboutCard3Desc')}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Lock className="w-5 h-5 text-[#0052CC]" />
              <h5 className="font-bold text-[#0A2540]">{t('aboutCard4Title')}</h5>
              <p className="text-[11px] text-[#64748B]">{t('aboutCard4Desc')}</p>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-3 text-[11px] text-[#64748B]">
            <p>
              {t('brand')} &middot; {t('contactSupport')}:{' '}
              <span dir="ltr">barclaysbanking47@gmail.com</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
