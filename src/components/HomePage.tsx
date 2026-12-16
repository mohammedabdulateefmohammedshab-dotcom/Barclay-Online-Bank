import React, { useState } from 'react';
import {
  Check,
  Users,
  Wallet,
  HandCoins,
  Building2,
  ShieldCheck,
  RefreshCw,
  PiggyBank,
  Landmark,
  Briefcase,
  Lock,
  Mail,
  Send,
  ArrowRight
} from 'lucide-react';
import { SupportedLanguage } from '../lib/languages';
import { useI18n } from '../lib/i18nContext';
import { FinancialSettings } from '../types';
import { BrandLogo } from './BrandLogo';
import { BankingFooter } from './BankingFooter';
import heroAdvisorImg from '../assets/images/hero_banking_advisor_1794834365759.jpg';
import hologramGlobeImg from '../assets/images/hologram_digital_globe_1794834365963.jpg';
import solutionDigitalImg from '../assets/images/solution_digital_interface_1794834366640.jpg';
import solutionWireImg from '../assets/images/solution_wire_transfer_1794834367020.jpg';
import footerSkyscrapersImg from '../assets/images/footer_skyscrapers_monochrome_1794834368465.jpg';

interface HomePageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenAdminAuth?: () => void;
  onOpenAbout: () => void;
  onOpenSupport: () => void;
  currentLang?: SupportedLanguage;
  settings?: FinancialSettings;
}

export const HomePage: React.FC<HomePageProps> = ({
  onOpenAuth,
  onOpenAbout,
  onOpenSupport,
  settings
}) => {
  const { t, dir } = useI18n();

  const [activeExpTab, setActiveExpTab] = useState<'skills' | 'mission' | 'profile'>('skills');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'error' | 'subscribed'>('idle');

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
      setNewsletterStatus('error');
      return;
    }
    setNewsletterStatus('subscribed');
    setNewsletterEmail('');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const CheckItem: React.FC<{ title?: string; text: string }> = ({ title, text }) => (
    <li className="flex items-start gap-3 text-sm leading-relaxed text-[#475569]">
      <span className="mt-0.5 w-5 h-5 rounded bg-[#E6F0FA] text-[#0052CC] border border-[#BFDBFE] flex items-center justify-center shrink-0">
        <Check className="w-3 h-3 stroke-[2.75]" />
      </span>
      <span>
        {title && <strong className="text-[#0A2540] font-semibold">{title} </strong>}
        {text}
      </span>
    </li>
  );

  const experienceContent = {
    skills: {
      headline: t('expSkillsHeadline'),
      paragraphs: [t('expSkillsP1'), t('expSkillsP2')]
    },
    mission: {
      headline: t('expMissionHeadline'),
      paragraphs: [t('expMissionP1'), t('expMissionP2')]
    },
    profile: {
      headline: t('expProfileHeadline'),
      paragraphs: [t('expProfileP1'), t('expProfileP2')]
    }
  }[activeExpTab];

  const progressMetrics = [
    { label: t('metricSettlement'), value: 98 },
    { label: t('metricEncryption'), value: 96 },
    { label: t('metricSegregation'), value: 99 }
  ];

  const actionSteps = [
    { icon: Users, title: t('step1Title'), desc: t('step1Desc') },
    { icon: Wallet, title: t('step2Title'), desc: t('step2Desc') },
    { icon: HandCoins, title: t('step3Title'), desc: t('step3Desc') },
    { icon: Building2, title: t('step4Title'), desc: t('step4Desc') }
  ];

  const keyStats = [
    { value: '9K+', label: t('statClients') },
    { value: '1.2K+', label: t('statSpecialists') },
    { value: '$77M+', label: t('statVolume') },
    { value: '80+', label: t('statJurisdictions') }
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] flex flex-col">
      {/* 1. INSTITUTIONAL NAVY HERO BANNER */}
      <section className="relative overflow-hidden bg-[#0A2540] text-white border-b border-[#163859]">
        <img
          src={heroAdvisorImg}
          alt={t('brand')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A2540] via-[#0A2540]/92 to-[#0A2540]/75" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2.5 text-slate-200">
              <BrandLogo variant="emblem" size="xs" theme="dark" />
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-slate-200">
                {t('heroEyebrow')}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.15]">
              {t('heroHeadline')}
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              {t('heroSubtext')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-6 py-3 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{t('openAnAccount')}</span>
                <ArrowRight className={`w-4 h-4 ${dir === 'rtl' ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-6 py-3 rounded-md bg-white/10 hover:bg-white/15 border border-white/25 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {t('login')}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('services-section')}
                className="px-4 py-3 text-sm font-medium text-slate-200 hover:text-white underline-offset-4 hover:underline cursor-pointer"
              >
                {t('exploreServices')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KEY INSTITUTIONAL METRICS BAR */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {keyStats.map((stat, idx) => (
              <div
                key={idx}
                className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <span dir="ltr" className="text-2xl sm:text-3xl font-bold text-[#0A2540] tabular-nums inline-block">
                  {stat.value}
                </span>
                <span className="text-xs font-medium text-[#64748B] mt-1 block">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. GLOBAL BANKING CAPABILITIES & OVERVIEW */}
      <section id="who-we-are" className="py-14 sm:py-20 bg-[#F4F6F9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-white shadow-xs">
                <img
                  src={hologramGlobeImg}
                  alt={t('whoWeAreHeadline')}
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0052CC] block">
                  {t('whoWeAre')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight mt-1">
                  {t('whoWeAreHeadline')}
                </h2>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">
                {t('whoWeAreDesc')}
              </p>

              <ul className="space-y-3">
                <CheckItem title={t('checkDirectTitle')} text={t('checkDirectText')} />
                <CheckItem title={t('checkTierTitle')} text={t('checkTierText')} />
                <CheckItem title={t('checkCrossBorderTitle')} text={t('checkCrossBorderText')} />
                <CheckItem title={t('checkSafeguardsTitle')} text={t('checkSafeguardsText')} />
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="px-5 py-2.5 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  {t('aboutBarclay')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY CHOOSE BARCLAY (Interactive Institutional Tabs + Metrics) */}
      <section className="py-14 sm:py-20 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0052CC] block">
                {t('institutionalStandards')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight mt-1">
                {t('builtForStewardship')}
              </h2>
            </div>

            <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-1 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setActiveExpTab('skills')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeExpTab === 'skills'
                    ? 'bg-[#0A2540] text-white'
                    : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('tabCapabilities')}
              </button>
              <button
                type="button"
                onClick={() => setActiveExpTab('mission')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeExpTab === 'mission'
                    ? 'bg-[#0A2540] text-white'
                    : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('tabMission')}
              </button>
              <button
                type="button"
                onClick={() => setActiveExpTab('profile')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeExpTab === 'profile'
                    ? 'bg-[#0A2540] text-white'
                    : 'text-[#475569] hover:text-[#0A2540]'
                }`}
              >
                {t('tabClientFocus')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-4">
              <h3 className="text-lg font-bold text-[#0A2540]">{experienceContent.headline}</h3>
              {experienceContent.paragraphs.map((para, idx) => (
                <p key={idx} className="text-sm text-[#475569] leading-relaxed">
                  {para}
                </p>
              ))}
            </div>

            <div className="lg:col-span-6 space-y-5 bg-[#F8FAFC] p-6 rounded-xl border border-[#E2E8F0]">
              {progressMetrics.map((metric, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#0A2540]">{metric.label}</span>
                    <span dir="ltr" className="text-[#0052CC] font-mono tabular-nums">{metric.value}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0A2540] transition-all duration-500"
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Onboarding Steps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4">
            {actionSteps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={idx}
                  onClick={() => onOpenAuth('register')}
                  className="p-5 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0052CC]/40 transition-colors space-y-3 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#E6F0FA] text-[#0A2540] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-[#0A2540]">{step.title}</h4>
                  <p className="text-xs text-[#64748B] leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. OUR SERVICES */}
      <section id="services-section" className="py-14 sm:py-20 bg-[#F4F6F9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0052CC] block">
              {t('services')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight">
              {t('servicesHeadline')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: ShieldCheck, title: t('srv1Title'), desc: t('srv1Desc') },
              { icon: RefreshCw, title: t('srv2Title'), desc: t('srv2Desc') },
              { icon: PiggyBank, title: t('srv3Title'), desc: t('srv3Desc') },
              { icon: Landmark, title: t('srv4Title'), desc: t('srv4Desc') },
              { icon: Briefcase, title: t('srv5Title'), desc: t('srv5Desc') },
              { icon: Lock, title: t('srv6Title'), desc: t('srv6Desc') }
            ].map((srv, idx) => {
              const Icon = srv.icon;
              return (
                <div
                  key={idx}
                  className="p-6 rounded-xl bg-white border border-[#E2E8F0] shadow-xs space-y-4"
                >
                  <div className="w-11 h-11 rounded-lg bg-[#0A2540] text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0A2540]">{srv.title}</h3>
                  <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{srv.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. INSTITUTIONAL SOLUTIONS WITH PHOTOGRAPHY */}
      <section id="solutions-section" className="py-14 sm:py-20 bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0052CC] block">
              {t('bankingPlatformsEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight">
              {t('solutionsHeadline')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              { img: solutionDigitalImg, title: t('sol1Title'), desc: t('sol1Desc') },
              { img: solutionWireImg, title: t('sol2Title'), desc: t('sol2Desc') },
              { img: hologramGlobeImg, title: t('sol3Title'), desc: t('sol3Desc') },
              { img: heroAdvisorImg, title: t('sol4Title'), desc: t('sol4Desc') }
            ].map((sol, idx) => (
              <div
                key={idx}
                className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col"
              >
                <img
                  src={sol.img}
                  alt={sol.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-52 sm:h-60 object-cover border-b border-[#E2E8F0]"
                />
                <div className="p-6 space-y-2">
                  <h3 className="text-base font-bold text-[#0A2540]">{sol.title}</h3>
                  <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{sol.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. CORPORATE ADVISORY & CLIENT UPDATES BANNER */}
      <section className="relative overflow-hidden bg-[#102A43] text-white border-t border-[#1D3B58]">
        <img
          src={footerSkyscrapersImg}
          alt={t('brand')}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-15"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Mail className="w-4 h-4" />
                <span>{t('advisoryEyebrow')}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {t('advisoryHeadline')}
              </h2>
              <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                {t('advisoryDesc')}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="px-5 py-2.5 rounded-md bg-white text-[#0A2540] hover:bg-slate-100 font-semibold text-xs transition-colors cursor-pointer"
                >
                  {t('contactClientSupport')}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="p-5 rounded-xl bg-[#0A2540]/90 border border-[#244B73] space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  {t('subscribeUpdates')}
                </h3>
                <form onSubmit={handleNewsletterSubmit} className="flex items-center gap-2">
                  <input
                    dir="ltr"
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (newsletterStatus !== 'idle') setNewsletterStatus('idle');
                    }}
                    placeholder={t('yourEmailPlaceholder')}
                    className="flex-1 bg-white/10 border border-white/20 rounded-md px-3 py-2 text-xs text-white placeholder-slate-300 focus:outline-none focus:border-sky-300 min-w-0"
                  />
                  <button
                    type="submit"
                    aria-label={t('subscribeBtn')}
                    className="px-3.5 py-2 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('subscribeBtn')}</span>
                  </button>
                </form>
                {newsletterStatus === 'error' && (
                  <p className="text-xs text-rose-300">{t('subscribeError')}</p>
                )}
                {newsletterStatus === 'subscribed' && (
                  <p className="text-xs text-emerald-300">{t('subscribeSuccess')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. INSTITUTIONAL BANKING FOOTER */}
      <BankingFooter
        settings={settings}
        onOpenSupport={onOpenSupport}
        onOpenAbout={onOpenAbout}
      />
    </div>
  );
};
