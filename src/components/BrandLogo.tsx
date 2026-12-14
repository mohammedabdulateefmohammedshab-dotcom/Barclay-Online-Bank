import React, { useId } from 'react';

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
        <linearGradient id={`aegisNavy_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#123D6B" />
          <stop offset="55%" stopColor="#0A2540" />
          <stop offset="100%" stopColor="#061729" />
        </linearGradient>

        <linearGradient id={`aegisHighlight_${uid}`} x1="0%" y1="0%" x2="100%" y2="40%">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0A2540" />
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

      <path
        d="M 80 10 L 138 38 C 138 92, 110 128, 80 148 C 50 128, 22 92, 22 38 Z"
        fill={`url(#aegisNavy_${uid})`}
      />

      <path
        d="M 80 18 L 130 42 C 130 88, 106 120, 80 138 C 54 120, 30 88, 30 42 Z"
        fill={`url(#aegisHighlight_${uid})`}
        opacity="0.92"
      />

      <path
        d="M 80 26 L 122 47 C 122 82, 102 110, 80 126 C 58 110, 38 82, 38 47 Z"
        fill="#0A2540"
      />

      <g transform="translate(44, 46)">
        <polygon points="36,4 4,20 68,20" fill={`url(#templeSilver_${uid})`} stroke="#0A2540" strokeWidth="1" />
        <rect x="6" y="20" width="60" height="5" rx="1" fill={`url(#templeSilver_${uid})`} stroke="#0A2540" strokeWidth="0.8" />

        <rect x="11" y="27" width="7" height="28" rx="1.5" fill={`url(#templeSilver_${uid})`} />
        <rect x="9" y="25" width="11" height="3" rx="0.5" fill="#FFFFFF" />
        <rect x="9" y="54" width="11" height="3" rx="0.5" fill={`url(#templeSilver_${uid})`} />

        <rect x="25" y="27" width="7" height="28" rx="1.5" fill={`url(#templeSilver_${uid})`} />
        <rect x="23" y="25" width="11" height="3" rx="0.5" fill="#FFFFFF" />
        <rect x="23" y="54" width="11" height="3" rx="0.5" fill={`url(#templeSilver_${uid})`} />

        <rect x="39" y="27" width="7" height="28" rx="1.5" fill={`url(#templeSilver_${uid})`} />
        <rect x="37" y="25" width="11" height="3" rx="0.5" fill="#FFFFFF" />
        <rect x="37" y="54" width="11" height="3" rx="0.5" fill={`url(#templeSilver_${uid})`} />

        <rect x="53" y="27" width="7" height="28" rx="1.5" fill={`url(#templeSilver_${uid})`} />
        <rect x="51" y="25" width="11" height="3" rx="0.5" fill="#FFFFFF" />
        <rect x="51" y="54" width="11" height="3" rx="0.5" fill={`url(#templeSilver_${uid})`} />

        <rect x="4" y="57" width="64" height="4" rx="1" fill={`url(#templeSilver_${uid})`} stroke="#0A2540" strokeWidth="0.8" />
        <rect x="1" y="61" width="70" height="5" rx="1" fill={`url(#templeSilver_${uid})`} />
      </g>

      <path
        d="M 12 102 C 24 134, 52 148, 80 148 C 114 148, 142 122, 150 96 C 132 114, 106 124, 78 122 C 50 120, 28 108, 12 102 Z"
        fill={`url(#swooshSilver_${uid})`}
      />

      <path
        d="M 50 96 C 80 88, 122 66, 142 32 C 150 20, 152 12, 152 8 C 150 14, 138 36, 118 56 C 96 76, 68 90, 50 96 Z"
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
    <div className="flex flex-col justify-center leading-none text-left">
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
        AEGIS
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
        ONLINE BANK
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
          Private &amp; Corporate Banking
        </span>
      )}
    </div>
  );

  const renderBadges = () => {
    if (!showBadges) return null;
    return (
      <div className={`mt-3 pt-2 border-t ${isLight ? 'border-[#E2E8F0] text-[#475569]' : 'border-white/15 text-slate-300'} flex items-center justify-between gap-3 text-[11px] font-medium`}>
        <span>Secure</span>
        <span aria-hidden="true">·</span>
        <span>Global</span>
        <span aria-hidden="true">·</span>
        <span>Regulated</span>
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
