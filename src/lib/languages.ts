import type { SupportedLanguage } from '../types';
import { enTranslations, type TranslationKey } from './locales/en';
import { frTranslations } from './locales/fr';
import { esTranslations } from './locales/es';
import { deTranslations } from './locales/de';
import { arTranslations } from './locales/ar';
import { zhTranslations } from './locales/zh';
import { ruTranslations } from './locales/ru';
import { ptTranslations } from './locales/pt';

export type { SupportedLanguage, TranslationKey };

export const LANGUAGE_STORAGE_KEY = 'barclay_preferred_language';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  native: string;
  flag: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', native: 'English', flag: '🇬🇧', dir: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', flag: '🇫🇷', dir: 'ltr' },
  { code: 'es', label: 'Spanish', native: 'Español', flag: '🇪🇸', dir: 'ltr' },
  { code: 'de', label: 'German', native: 'Deutsch', flag: '🇩🇪', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', flag: '🇦🇪', dir: 'rtl' },
  { code: 'zh', label: 'Chinese', native: '简体中文', flag: '🇨🇳', dir: 'ltr' },
  { code: 'ru', label: 'Russian', native: 'Русский', flag: '🇷🇺', dir: 'ltr' },
  { code: 'pt', label: 'Portuguese', native: 'Português', flag: '🇵🇹', dir: 'ltr' },
];

export const TRANSLATIONS: Record<SupportedLanguage, Record<TranslationKey, string>> = {
  en: enTranslations,
  fr: frTranslations,
  es: esTranslations,
  de: deTranslations,
  ar: arTranslations,
  zh: zhTranslations,
  ru: ruTranslations,
  pt: ptTranslations,
};

const SUPPORTED_CODES = new Set<string>(LANGUAGES.map((l) => l.code));

export function isSupportedLanguage(val: unknown): val is SupportedLanguage {
  return typeof val === 'string' && SUPPORTED_CODES.has(val.trim().toLowerCase());
}

export function normalizeSupportedLanguage(val: unknown): SupportedLanguage | null {
  if (typeof val !== 'string') return null;
  const code = val.trim().toLowerCase();
  return SUPPORTED_CODES.has(code) ? (code as SupportedLanguage) : null;
}

export function detectBrowserLanguage(): SupportedLanguage {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  for (const raw of candidates) {
    if (!raw) continue;
    const base = raw.split('-')[0].toLowerCase();
    if (isSupportedLanguage(base)) {
      return base;
    }
  }
  return 'en';
}

export function getStoredLanguage(): SupportedLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return normalizeSupportedLanguage(raw);
  } catch {
    return null;
  }
}

export function setStoredLanguage(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage restrictions
  }
}

export function getInitialLanguage(): SupportedLanguage {
  return getStoredLanguage() || detectBrowserLanguage() || 'en';
}

export function getLanguageDirection(lang: SupportedLanguage): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function translate(
  lang: SupportedLanguage,
  key: TranslationKey | string,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const template =
    (dict as Record<string, string>)[key] ??
    (TRANSLATIONS.en as Record<string, string>)[key] ??
    key;

  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

export function translateStatus(status: string | undefined, lang: SupportedLanguage): string {
  if (!status) return '';
  const norm = status.trim().toLowerCase();
  const map: Record<string, TranslationKey> = {
    pending: 'pending',
    'pending review': 'pendingReview',
    'pending barclay review': 'pendingBarclayReview',
    completed: 'completed',
    reversed: 'reversed',
    cancelled: 'cancelled',
    approved: 'approved',
    rejected: 'rejected',
    credited: 'credited',
    active: 'active',
    inactive: 'inactive',
    blocked: 'blocked',
    restricted: 'restricted',
    verified: 'verified',
    unissued: 'unissued',
    frozen: 'frozen',
    available: 'available',
    'kyc verified': 'kycVerified',
    'kyc pending': 'kycPending',
  };
  const key = map[norm];
  return key ? translate(lang, key) : status;
}

export function translatePaymentMethod(method: string | undefined, lang: SupportedLanguage): string {
  if (!method) return '';
  switch (method) {
    case 'Bank_Wire':
      return translate(lang, 'intlWireBankTransfer');
    case 'Card_Token':
      return translate(lang, 'methodSavedCard');
    case 'BTC':
      return 'BTC';
    case 'USDT_ERC20':
      return 'USDT ERC-20';
    default:
      return method.replace(/_/g, ' ');
  }
}
