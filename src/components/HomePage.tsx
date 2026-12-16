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
import { SupportedLanguage, TRANSLATIONS } from '../lib/languages';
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
  currentLang: SupportedLanguage;
  settings?: FinancialSettings;
}

export const HomePage: React.FC<HomePageProps> = ({
  onOpenAuth,
  onOpenAbout,
  onOpenSupport,
  currentLang,
  settings
}) => {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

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
      headline: 'Responsible finance and disciplined liquidity built for long-term value.',
      paragraphs: [
        'Barclay Online Bank operates multi-jurisdictional payment routing, real-time account synchronization, and dedicated client specialists. Our platform delivers immediate liquidity, instant 10-digit account issuance, and verifiable international wire settlements.',
        'We serve individual account holders and institutional businesses with structured accounts, Platinum Debit card controls, and multi-tier verification scaled to your growth.'
      ]
    },
    mission: {
      headline: 'Client stewardship and clarity at every stage.',
      paragraphs: [
        'Our mission at Barclay Online Bank is to provide accessible, transparent financial infrastructure for individuals, executives, and corporate enterprises without hidden complexity.',
        'Every transaction posts cleanly in real time with electronic advices, itemized audit trails, and responsive client support across global banking corridors.'
      ]
    },
    profile: {
      headline: 'A modern corporate banking portal engineered around security.',
      paragraphs: [
        'Designed to simplify cross-border cash management, Barclay Online Bank unifies checking governance, SWIFT clearing, and virtual card controls under a single institutional portal.',
        'From Tier 1 accounts to Tier 3 high-volume global transfer limits, every client balance is safeguarded with multi-layered verification.'
      ]
    }
  }[activeExpTab];

  const progressMetrics = [
    { label: 'Core Settlement Availability', value: 98 },
    { label: 'Network Encryption & Controls', value: 96 },
    { label: 'Security & Asset Segregation', value: 99 }
  ];

  const actionSteps = [
    {
      icon: Users,
      title: '1. Open Your Account',
      desc: 'Complete onboarding with your essential details and receive a permanent 10-digit Premier Checking account number.'
    },
    {
      icon: Wallet,
      title: '2. Fund Your Ledger',
      desc: 'Deposit funds via verified bank wire settlements or approved treasury channels with instant status tracking.'
    },
    {
      icon: HandCoins,
      title: '3. Transfer Globally',
      desc: 'Execute domestic and international SWIFT wire transfers across 30+ countries with printable electronic receipts.'
    },
    {
      icon: Building2,
      title: '4. Commercial & Property Treasury',
      desc: 'Access structured financing guidance and higher tier limits supported by our banking specialists seven days a week.'
    }
  ];

  const keyStats = [
    { value: '9K+', label: 'Private & Corporate Clients' },
    { value: '1.2K+', label: 'Banking Specialists' },
    { value: '$77M+', label: 'Settled Annual Volume' },
    { value: '80+', label: 'Supported Jurisdictions' }
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] flex flex-col">
      {/* 1. INSTITUTIONAL NAVY HERO BANNER */}
      <section className="relative overflow-hidden bg-[#0A2540] text-white border-b border-[#163859]">
        <img
          src={heroAdvisorImg}
          alt="Barclay Online Bank corporate advisory"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A2540] via-[#0A2540]/92 to-[#0A2540]/75" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2.5 text-slate-200">
              <BrandLogo variant="emblem" size="xs" theme="dark" />
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-slate-200">
                Barclay Online Bank &middot; Private &amp; Corporate Banking
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.15]">
              Institutional Online Banking Built for Clarity and Control
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              Manage premier checking balances, international SWIFT wire settlements, and virtual Platinum Debit cards in one secure corporate portal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="px-6 py-3 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Open an Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-6 py-3 rounded-md bg-white/10 hover:bg-white/15 border border-white/25 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.login || 'Client Sign In'}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('services-section')}
                className="px-4 py-3 text-sm font-medium text-slate-200 hover:text-white underline-offset-4 hover:underline cursor-pointer"
              >
                Explore Services
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KEY INSTITUTIONAL METRICS BAR */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {keyStats.map((stat) => (
              <div
                key={stat.label}
                className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <span className="text-2xl sm:text-3xl font-bold text-[#0A2540] tabular-nums block">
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
                  alt="Global settlement and corporate banking network"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0052CC] block">
                  Who We Are
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight mt-1">
                  Global Personal &amp; Commercial Banking Infrastructure
                </h2>
              </div>

              <p className="text-sm text-[#475569] leading-relaxed">
                Barclay Online Bank combines institutional cash management with straightforward digital access. Deposit funds via verified wire channels, manage card limits in real time, and issue electronic advices with transparent oversight.
              </p>

              <ul className="space-y-3">
                <CheckItem
                  title="Direct Clearing & Settlement:"
                  text="Real-time ledger updates with printable electronic advices and reference tracking."
                />
                <CheckItem
                  title="Multi-Tier Governance:"
                  text="Structured Tier 1, Tier 2, and Tier 3 transaction allowances aligned to verified identity."
                />
                <CheckItem
                  title="Cross-Border Coverage:"
                  text="International wire origination across major global banking corridors."
                />
                <CheckItem
                  title="Continuous Safeguards:"
                  text="256-bit encrypted sessions and 4-digit PIN authorization on outbound movements."
                />
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="px-5 py-2.5 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  About Barclay Online Bank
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
                Institutional Standards
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight mt-1">
                Built for Dependable Account Stewardship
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
                Capabilities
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
                Our Mission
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
                Client Focus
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
              {progressMetrics.map((metric) => (
                <div key={metric.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#0A2540]">{metric.label}</span>
                    <span className="text-[#0052CC] font-mono tabular-nums">{metric.value}%</span>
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
            {actionSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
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
              {t.services || 'Banking Services'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight">
              Personal &amp; Commercial Banking Tailored To You
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: ShieldCheck,
                title: 'Premier Checking Accounts',
                desc: 'Digital current accounts built for daily liquidity with a permanent 10-digit account number and instant ledger tracking.'
              },
              {
                icon: RefreshCw,
                title: 'Personal Credit & Lending',
                desc: 'Structured credit facilities tailored to personal cashflow goals, property financing, and vehicle acquisitions.'
              },
              {
                icon: PiggyBank,
                title: 'Money Markets & Treasury Reserves',
                desc: 'Dedicated reserve accounts to organize savings by purpose with real-time balance visibility and fixed-term plans.'
              },
              {
                icon: Landmark,
                title: 'Corporate Business Banking',
                desc: 'Multi-currency corporate checking, treasury operations, and international contractor payouts for global enterprises.'
              },
              {
                icon: Briefcase,
                title: 'Commercial & Trade Finance',
                desc: 'Working capital facilities, equipment lines, and acquisition financing with disciplined underwriting review.'
              },
              {
                icon: Lock,
                title: 'Protected Custody & Card Controls',
                desc: '256-bit session protection, instant Platinum Debit freeze controls, online payment switches, and PIN verification.'
              }
            ].map((srv) => {
              const Icon = srv.icon;
              return (
                <div
                  key={srv.title}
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
              Banking Platforms
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A2540] tracking-tight">
              Digital Treasury &amp; Payment Solutions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                img: solutionDigitalImg,
                alt: 'Business Online Banking interface',
                title: 'Business Online Banking',
                desc: 'Manage corporate balances, virtual Platinum Debit cards, and real-time account statements from one structured portal.'
              },
              {
                img: solutionWireImg,
                alt: 'Remote Deposit Capture and Mobile Banking',
                title: 'Remote Deposit Verification',
                desc: 'Submit verified bank wire proofs and treasury deposit instructions with real-time review status updates.'
              },
              {
                img: hologramGlobeImg,
                alt: 'Automated Treasury Settlement',
                title: 'Global Treasury Settlement',
                desc: 'Streamline multi-currency payouts and international operational cashflow through verifiable clearing workflows.'
              },
              {
                img: heroAdvisorImg,
                alt: 'Wire Transfer Origination',
                title: 'SWIFT Wire Origination',
                desc: 'Initiate domestic and international wire transfers with electronic advices and transparent clearing records.'
              }
            ].map((sol) => (
              <div
                key={sol.title}
                className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col"
              >
                <img
                  src={sol.img}
                  alt={sol.alt}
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
          alt="Financial district architecture"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-15"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Mail className="w-4 h-4" />
                <span>Client Advisory &amp; Market Briefings</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Partner With Our Banking &amp; Treasury Desk
              </h2>
              <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                Receive account updates or speak directly with our client relations specialists regarding premier checking, SWIFT wire limits, or corporate treasury.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="px-5 py-2.5 rounded-md bg-white text-[#0A2540] hover:bg-slate-100 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Contact Client Support
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="p-5 rounded-xl bg-[#0A2540]/90 border border-[#244B73] space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  Subscribe to Banking Updates
                </h3>
                <form onSubmit={handleNewsletterSubmit} className="flex items-center gap-2">
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (newsletterStatus !== 'idle') setNewsletterStatus('idle');
                    }}
                    placeholder="Your email address"
                    className="flex-1 bg-white/10 border border-white/20 rounded-md px-3 py-2 text-xs text-white placeholder-slate-300 focus:outline-none focus:border-sky-300 min-w-0"
                  />
                  <button
                    type="submit"
                    aria-label="Subscribe to updates"
                    className="px-3.5 py-2 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Subscribe</span>
                  </button>
                </form>
                {newsletterStatus === 'error' && (
                  <p className="text-xs text-rose-300">Please enter a valid email address.</p>
                )}
                {newsletterStatus === 'subscribed' && (
                  <p className="text-xs text-emerald-300">
                    Thank you. You are subscribed to Barclay Online Bank briefings.
                  </p>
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
