import React, { useId } from 'react';
import { useI18n } from '../lib/i18nContext';

interface BrandLogoProps {
  variant?: 'horizontal' | 'stacked' | 'emblem';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  showBadges?: boolean;
  className?: string;
  theme?: 'dark' | 'light' | 'auto';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  size = 'md',
  showTagline = true,
  showBadges = false,
  className = '',
  theme = 'light'
}) => {
  const uid = useId().replace(/:/g, '');
  const { t } = useI18n();

  const sizeMap = {
    xs: { emblemH: 26, emblemW: 28 },
    sm: { emblemH: 34, emblemW: 36 },
    md: { emblemH: 44, emblemW: 46 },
    lg: { emblemH: 60, emblemW: 64 },
    xl: { emblemH: 80, emblemW: 84 }
  };

  const currentSize = sizeMap[size];
  const isLight = theme === 'light' || theme === 'auto';

  const renderEmblem = () => (
    <svg
      width={currentSize.emblemW}
      height={currentSize.emblemH}
      viewBox="0 0 160 150"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`barclayNavy_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0F4C97" />
          <stop offset="55%" stopColor="#0A2540" />
          <stop offset="100%" stopColor="#061729" />
        </linearGradient>

        <linearGradient id={`barclayBlue_${uid}`} x1="0%" y1="0%" x2="100%" y2="60%">
          <stop offset="0%" stopColor="#1D6FE8" />
          <stop offset="100%" stopColor="#0A3A7A" />
        </linearGradient>

        <linearGradient id={`swooshSilver_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>

        <linearGradient id={`swooshAzure_${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#0052CC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>

        <linearGradient id={`templeSilver_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>

      {/* Rounded Institutional Crest Base */}
      <rect x="16" y="10" width="128" height="130" rx="28" fill={`url(#barclayNavy_${uid})`} stroke="#1E4B85" strokeWidth="2.5" />

      {/* Bold Architectural "B" Monogram */}
      <path
        d="M 42 26 H 88 C 110 26, 124 37, 124 54 C 124 65, 117 73, 106 76 C 120 80, 128 90, 128 103 C 128 121, 112 132, 88 132 H 42 Z"
        fill={`url(#barclayBlue_${uid})`}
      />

      {/* Recessed Inner Vault Window */}
      <rect x="48" y="42" width="54" height="68" rx="8" fill="#071B33" opacity="0.92" />

      {/* Neoclassical Bank Colonnade */}
      <g transform="translate(46, 46)">
        <polygon points="30,3 4,17 56,17" fill={`url(#templeSilver_${uid})`} stroke="#071B33" strokeWidth="1" />
        <rect x="6" y="17" width="48" height="4.5" rx="1" fill={`url(#templeSilver_${uid})`} />

        <rect x="10" y="23" width="6" height="24" rx="1.2" fill={`url(#templeSilver_${uid})`} />
        <rect x="21" y="23" width="6" height="24" rx="1.2" fill={`url(#templeSilver_${uid})`} />
        <rect x="33" y="23" width="6" height="24" rx="1.2" fill={`url(#templeSilver_${uid})`} />
        <rect x="44" y="23" width="6" height="24" rx="1.2" fill={`url(#templeSilver_${uid})`} />

        <rect x="4" y="49" width="52" height="3.5" rx="1" fill={`url(#templeSilver_${uid})`} />
        <rect x="1" y="53" width="58" height="4.5" rx="1" fill={`url(#templeSilver_${uid})`} />
      </g>

      {/* Chrome Silver Lower Swoosh */}
      <path
        d="M 10 104 C 30 128, 66 136, 102 124 C 126 116, 142 98, 150 78 C 136 96, 114 108, 86 112 C 58 116, 30 112, 10 104 Z"
        fill={`url(#swooshSilver_${uid})`}
      />

      {/* Azure Upper Wing Swoosh */}
      <path
        d="M 46 102 C 80 94, 120 72, 144 34 C 149 26, 152 18, 152 14 C 146 24, 134 44, 114 64 C 92 84, 66 96, 46 102 Z"
        fill={`url(#swooshAzure_${uid})`}
      />
    </svg>
  );

  if (variant === 'emblem') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        {renderEmblem()}
      </div>
    );
  }

  const renderTypography = () => (
    <div className="flex flex-col justify-center leading-none text-start">
      <span
        className={`font-extrabold tracking-tight uppercase select-none ${
          isLight ? 'text-[#0A2540]' : 'text-white'
        }`}
        style={{
          fontSize: size === 'xl' ? '2rem' : size === 'lg' ? '1.6rem' : size === 'md' ? '1.25rem' : size === 'sm' ? '1.05rem' : '0.9rem',
          letterSpacing: '0.06em',
          lineHeight: 1.05
        }}
      >
        {t('brandShort')}
      </span>

      <span
        className={`font-bold tracking-widest uppercase select-none mt-0.5 ${
          isLight ? 'text-[#0052CC]' : 'text-sky-300'
        }`}
        style={{
          fontSize: size === 'xl' ? '0.95rem' : size === 'lg' ? '0.82rem' : size === 'md' ? '0.72rem' : size === 'sm' ? '0.62rem' : '0.55rem',
          letterSpacing: '0.16em',
          lineHeight: 1.1
        }}
      >
        {t('onlineBankSub')}
      </span>

      {showTagline && (
        <span
          className={`mt-1 select-none font-medium ${
            isLight ? 'text-[#64748B]' : 'text-slate-300'
          }`}
          style={{
            fontSize: size === 'xl' ? '0.72rem' : size === 'lg' ? '0.64rem' : size === 'md' ? '0.56rem' : '0.5rem',
            letterSpacing: '0.03em'
          }}
        >
          {t('privateCorpBanking')}
        </span>
      )}
    </div>
  );

  const renderBadges = () => {
    if (!showBadges) return null;
    return (
      <div className={`mt-3 pt-2 border-t ${isLight ? 'border-[#E2E8F0] text-[#475569]' : 'border-white/15 text-slate-300'} flex items-center justify-between gap-3 text-[11px] font-medium`}>
        <span>{t('secureBadge')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('globalBadge')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('regulatedBadge')}</span>
      </div>
    );
  };

  if (variant === 'stacked') {
    return (
      <div className={`inline-flex flex-col items-center text-center gap-2 ${className}`}>
        {renderEmblem()}
        {renderTypography()}
        {renderBadges()}
      </div>
    );
  }

  return (
    <div className={`inline-flex flex-col ${className}`}>
      <div className="inline-flex items-center gap-3">
        {renderEmblem()}
        {renderTypography()}
      </div>
      {renderBadges()}
    </div>
  );
};
