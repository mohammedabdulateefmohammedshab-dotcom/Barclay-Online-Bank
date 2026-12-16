import React, { useState } from 'react';
import {
  ShieldCheck,
  ChevronDown,
  LayoutDashboard,
  CreditCard,
  Headphones,
  Check,
  LogOut,
  Bell,
  Menu,
  X,
  Lock
} from 'lucide-react';
import { UserProfile, AdminRoleRecord } from '../types';
import { LANGUAGES, SupportedLanguage, TRANSLATIONS } from '../lib/languages';
import { BrandLogo } from './BrandLogo';
import { store } from '../lib/store';

interface HeaderProps {
  currentUser: UserProfile | null;
  activeAdmin?: AdminRoleRecord | null;
  isAdminMode: boolean;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenAdminAuth?: () => void;
  onLogout: () => void;
  onToggleAdminView: () => void;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  currentLang: SupportedLanguage;
  onChangeLang: (lang: SupportedLanguage) => void;
  onOpenAbout: () => void;
  onOpenSupport: () => void;
  onOpenCustomerDrawer?: () => void;
  activeTab?: string;
  onSelectTab?: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  activeAdmin,
  isAdminMode,
  onOpenAuth,
  onLogout,
  onToggleAdminView,
  unreadNotificationsCount,
  onOpenNotifications,
  currentLang,
  onChangeLang,
  onOpenAbout,
  onOpenSupport,
  onOpenCustomerDrawer,
  activeTab,
  onSelectTab
}) => {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

  const currentLangObj = LANGUAGES.find(l => l.code === currentLang) || LANGUAGES[0];

  const handleNavClick = (tab: string, sectionId?: string) => {
    if (onSelectTab) onSelectTab(tab);
    setMobileMenuOpen(false);
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A2540] text-white border-b border-[#163859]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Corporate Brand Mark & Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-md"
          title="Barclay Online Bank"
        >
          <BrandLogo variant="emblem" size="xs" theme="dark" />
          <span className="text-base sm:text-lg font-bold tracking-tight uppercase text-white">
            BARCLAY BANK
          </span>
        </button>

        {/* Zone 2: Corporate Navigation Links or Encrypted Session Bar */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-200">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b-2 ${
              activeTab === 'home' && !isAdminMode
                ? 'text-white border-white font-semibold'
                : 'border-transparent'
            }`}
          >
            Home
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className={`hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b-2 ${
                activeTab === 'dashboard' && !isAdminMode
                  ? 'text-white border-white font-semibold'
                  : 'border-transparent'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-sky-300" />
              <span>Dashboard</span>
            </button>
          )}

          {!currentUser && (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('home', 'services-section')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Services
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('home', 'solutions-section')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Solutions
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenAbout}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.aboutUs}
          </button>

          <button
            type="button"
            onClick={onOpenSupport}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.contactSupport}
          </button>
        </nav>

        {/* Zone 3: Security Indicator, Language, Notifications & Client Profile Controls */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {currentUser && (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#113255] border border-[#1E466E] text-[11px] font-medium text-slate-200 whitespace-nowrap shrink-0">
              <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>256-Bit Encrypted Session</span>
            </div>
          )}

          {/* Language Selector */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setLangMenuOpen(!langMenuOpen)}
              className="flex items-center gap-1.5 text-xs text-slate-100 hover:bg-[#14395E] px-2.5 py-1.5 rounded-md bg-[#102F4F] border border-[#1E466E] transition-colors cursor-pointer whitespace-nowrap"
              title="Select Language"
            >
              <span>{currentLangObj.flag}</span>
              <span className="font-medium hidden xl:inline">{currentLangObj.native}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
            </button>

            {langMenuOpen && (
              <div
                className="absolute right-0 mt-1.5 w-48 bg-white border border-[#E2E8F0] rounded-lg shadow-lg py-1 z-50 text-xs text-[#1E293B]"
                onMouseLeave={() => setLangMenuOpen(false)}
              >
                {LANGUAGES.map(lang => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      onChangeLang(lang.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#F4F6F9] transition-colors ${
                      currentLang === lang.code ? 'text-[#0A2540] font-semibold bg-[#F4F6F9]' : 'text-[#1E293B]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{lang.flag}</span>
                      <span>{lang.native}</span>
                    </span>
                    {currentLang === lang.code && <Check className="w-3.5 h-3.5 text-[#0052CC]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentUser ? (
            <div className="flex items-center gap-2">
              {/* Notification Bell */}
              <button
                type="button"
                onClick={onOpenNotifications}
                className="relative p-2 rounded-md bg-[#102F4F] hover:bg-[#14395E] text-white border border-[#1E466E] transition-colors cursor-pointer"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-slate-100" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* Client Profile Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 bg-[#102F4F] hover:bg-[#14395E] border border-[#1E466E] px-2.5 py-1.5 rounded-md text-left transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-white text-[#0A2540] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                    {currentUser.photoUrl ? (
                      <img
                        src={currentUser.photoUrl}
                        alt={currentUser.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        {currentUser.fullName.charAt(0)}{currentUser.surname.charAt(0)}
                      </>
                    )}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs font-semibold leading-tight text-white whitespace-nowrap">
                      {currentUser.fullName} {currentUser.surname.charAt(0)}.
                    </p>
                    <p className="text-[10px] text-slate-300 font-mono leading-tight whitespace-nowrap">
                      •••• {currentUser.accountNumber.slice(-4)}
                    </p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
                </button>

                {userMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white border border-[#E2E8F0] rounded-lg shadow-xl py-2 z-50 text-xs text-[#1E293B]"
                    onMouseLeave={() => setUserMenuOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-[#E2E8F0]">
                      <p className="font-bold text-[#0A2540] text-sm">
                        {currentUser.fullName} {currentUser.surname}
                      </p>
                      <p className="text-[11px] text-[#64748B] font-mono truncate">{currentUser.email}</p>
                      <p className="mt-1 text-[11px] text-[#475569]">
                        {currentUser.tier} · {currentUser.country}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleNavClick('dashboard');
                        setUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#F4F6F9] text-[#1E293B] flex items-center gap-2.5 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-[#0A2540]" />
                      <span>Account Summary &amp; Card</span>
                    </button>

                    {onOpenCustomerDrawer && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenCustomerDrawer();
                          setUserMenuOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F4F6F9] text-[#1E293B] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Menu className="w-4 h-4 text-[#0052CC]" />
                        <span>Banking Menu &amp; Profile</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onOpenNotifications();
                        setUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#F4F6F9] text-[#1E293B] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Bell className="w-4 h-4 text-[#0A2540]" />
                      <span>Notifications ({unreadNotificationsCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenSupport();
                        setUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#F4F6F9] text-[#1E293B] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Headphones className="w-4 h-4 text-[#0A2540]" />
                      <span>Client Support Desk</span>
                    </button>

                    {(currentUser.role === 'admin' || store.isCurrentUserAdmin()) && (
                      <button
                        type="button"
                        onClick={() => {
                          onToggleAdminView();
                          setUserMenuOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F4F6F9] text-[#0052CC] flex items-center gap-2.5 border-t border-[#E2E8F0] cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#0052CC]" />
                        <span className="font-semibold">Management Portal</span>
                      </button>
                    )}

                    <div className="border-t border-[#E2E8F0] my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        setUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#FEF2F2] text-[#DC2626] font-medium flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-[#DC2626]" />
                      <span>{t.logout}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : activeAdmin ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleAdminView}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white text-[#0A2540] hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 text-[#0A2540]" />
                <span>Management Portal</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#102F4F] hover:bg-[#163D66] border border-[#1E466E] text-xs font-medium text-white transition-colors cursor-pointer"
                title="Logout Administrator"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.logout}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hidden md:inline-flex items-center px-5 py-2 rounded-md text-xs font-semibold text-[#0A2540] bg-white hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.login}
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
            className="md:hidden p-2 rounded-md text-slate-100 hover:bg-[#14395E] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white text-[#1E293B] border-t border-[#E2E8F0] px-5 py-4 space-y-2 shadow-lg">
          {currentUser && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#F4F6F9] border border-[#E2E8F0] text-[11px] font-medium text-[#0A2540]">
              <Lock className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
              <span>256-Bit Encrypted Session</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className={`w-full text-left py-2.5 px-3 rounded-md text-sm font-semibold transition-colors ${
              activeTab === 'home' ? 'bg-[#F4F6F9] text-[#0A2540]' : 'text-[#475569] hover:text-[#0A2540]'
            }`}
          >
            Home
          </button>

          {currentUser && (
            <>
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className={`w-full text-left py-2.5 px-3 rounded-md text-sm font-semibold transition-colors flex items-center gap-2 ${
                  activeTab === 'dashboard' ? 'bg-[#F4F6F9] text-[#0A2540]' : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 text-[#0A2540]" />
                <span>Dashboard</span>
              </button>

              {onOpenCustomerDrawer && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCustomerDrawer();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left py-2.5 px-3 rounded-md text-sm font-semibold text-[#0052CC] hover:bg-[#F4F6F9] flex items-center gap-2"
                >
                  <CreditCard className="w-4 h-4 text-[#0052CC]" />
                  <span>Banking Menu &amp; Profile</span>
                </button>
              )}
            </>
          )}

          {(currentUser?.role === 'admin' || activeAdmin || store.isCurrentUserAdmin()) && (
            <button
              type="button"
              onClick={() => {
                onToggleAdminView();
                setMobileMenuOpen(false);
              }}
              className="w-full text-left py-2.5 px-3 rounded-md text-sm font-semibold text-[#0052CC] hover:bg-[#F4F6F9] flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Management Portal</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNavClick('home', 'services-section')}
            className="w-full text-left py-2.5 px-3 rounded-md text-sm font-medium text-[#475569] hover:text-[#0A2540] hover:bg-[#F4F6F9]"
          >
            Services
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('home', 'solutions-section')}
            className="w-full text-left py-2.5 px-3 rounded-md text-sm font-medium text-[#475569] hover:text-[#0A2540] hover:bg-[#F4F6F9]"
          >
            Solutions
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAbout();
              setMobileMenuOpen(false);
            }}
            className="w-full text-left py-2.5 px-3 rounded-md text-sm font-medium text-[#475569] hover:text-[#0A2540] hover:bg-[#F4F6F9]"
          >
            {t.aboutUs}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSupport();
              setMobileMenuOpen(false);
            }}
            className="w-full text-left py-2.5 px-3 rounded-md text-sm font-medium text-[#475569] hover:text-[#0A2540] hover:bg-[#F4F6F9]"
          >
            {t.contactSupport}
          </button>

          {/* Mobile Language Selector */}
          <div className="pt-2 border-t border-[#E2E8F0]">
            <label className="block text-[11px] font-semibold text-[#64748B] px-3 mb-1">Language</label>
            <select
              value={currentLang}
              onChange={(e) => onChangeLang(e.target.value as SupportedLanguage)}
              className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-md px-3 py-2 text-xs text-[#1E293B]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.flag} {lang.native}
                </option>
              ))}
            </select>
          </div>

          {!currentUser && !activeAdmin && (
            <div className="pt-3 grid grid-cols-2 gap-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  onOpenAuth('login');
                  setMobileMenuOpen(false);
                }}
                className="py-2.5 px-4 rounded-md bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0A2540] text-center"
              >
                {t.login}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenAuth('register');
                  setMobileMenuOpen(false);
                }}
                className="py-2.5 px-4 rounded-md bg-[#0A2540] text-xs font-semibold text-white text-center"
              >
                {t.createAccount}
              </button>
            </div>
          )}

          {!currentUser && activeAdmin && (
            <div className="pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 px-4 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#DC2626] flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.logout} ({activeAdmin.email})</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
