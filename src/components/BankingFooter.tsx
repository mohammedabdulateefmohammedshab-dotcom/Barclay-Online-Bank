import React, { useState } from 'react';
import { Lock, Mail, Globe, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { FinancialSettings } from '../types';

interface BankingFooterProps {
  settings?: FinancialSettings;
  onOpenSupport?: () => void;
  onOpenAbout?: () => void;
}

type LegalTopic = 'privacy' | 'security' | 'terms' | null;

export const BankingFooter: React.FC<BankingFooterProps> = ({
  settings,
  onOpenSupport,
  onOpenAbout
}) => {
  const [legalModal, setLegalModal] = useState<LegalTopic>(null);

  const supportEmail = 'barclaysbanking47@gmail.com';
  const swiftCode =
    settings?.clearingSwiftCode && settings.clearingSwiftCode.toUpperCase() !== 'AEGSGB2L'
      ? settings.clearingSwiftCode
      : 'BRCLGB2L';
  const clearingBank = settings?.clearingBankName || 'Barclay Clearing Bank (UK)';

  const legalContent: Record<Exclude<LegalTopic, null>, { title: string; body: string[] }> = {
    privacy: {
      title: 'Client Privacy & Data Protection Notice',
      body: [
        'Barclay Online Bank processes client identification, account balances, and international settlement records solely to operate retail and corporate banking services and satisfy compliance obligations.',
        'Personal details, card token summaries, and electronic transfer advices are protected under strict access controls and never sold or disclosed to unaffiliated marketing third parties.',
        `For privacy or data access requests, write to our client support desk at ${supportEmail}.`
      ]
    },
    security: {
      title: 'Online Security & Session Protection',
      body: [
        'All online banking sessions are protected by 256-bit transport encryption, role-based access enforcement, and 4-digit transaction authorization PIN confirmation for outbound wires and card adjustments.',
        'Never share your login password, transaction PIN, or one-time clearance codes with anyone. Barclay representatives will never ask for your full password by email or telephone.',
        `Report suspicious activity immediately to ${supportEmail}.`
      ]
    },
    terms: {
      title: 'Account Terms & Deposit Safeguards',
      body: [
        'Premier Checking / Current Accounts, digital debit cards, and cross-border wire settlements are governed by Barclay Online Bank account terms, tiered KYC verification limits, and international anti-money-laundering standards.',
        'Client account balances and transaction ledgers are segregated per individual 10-digit account identifier with real-time electronic audit trails and printable transaction advices.'
      ]
    }
  };

  return (
    <>
      <footer className="bg-[#0A2540] text-slate-300 border-t border-[#163859] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Institution Summary */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="emblem" size="sm" theme="dark" />
                <div>
                  <span className="text-sm font-bold tracking-wide uppercase text-white block">
                    Barclay Online Bank
                  </span>
                  <span className="text-[11px] text-slate-300">
                    Corporate Retail &amp; Private Banking
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-md">
                Institutional personal, premier checking, and corporate treasury services with international SWIFT routing, real-time account ledgers, and dedicated client support.
              </p>
            </div>

            {/* Routing & Support Details */}
            <div className="md:col-span-4 space-y-2.5 text-xs">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                Routing &amp; Client Support
              </h4>
              <div className="space-y-1.5 text-slate-300">
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <a
                    href={`mailto:${supportEmail}`}
                    className="font-mono text-white hover:underline"
                  >
                    {supportEmail}
                  </a>
                </p>
                <p className="flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>
                    SWIFT / BIC: <strong className="font-mono text-white">{swiftCode}</strong>
                  </span>
                </p>
                <p className="text-[11px] text-slate-300">
                  Clearing Institution: {clearingBank}
                </p>
              </div>
            </div>

            {/* Governance & Policy Links */}
            <div className="md:col-span-3 space-y-2.5 text-xs">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                Governance &amp; Security
              </h4>
              <ul className="space-y-2 text-slate-300">
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className="hover:text-white hover:underline cursor-pointer text-left"
                  >
                    Privacy Notice
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('security')}
                    className="hover:text-white hover:underline cursor-pointer text-left"
                  >
                    Security Standards
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className="hover:text-white hover:underline cursor-pointer text-left"
                  >
                    Account Terms &amp; Safeguards
                  </button>
                </li>
                {onOpenSupport && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenSupport}
                      className="hover:text-white hover:underline cursor-pointer text-left"
                    >
                      Contact Client Support
                    </button>
                  </li>
                )}
                {onOpenAbout && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenAbout}
                      className="hover:text-white hover:underline cursor-pointer text-left"
                    >
                      About Barclay Online Bank
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Regulatory & Deposit Protection Notice */}
          <div className="pt-6 border-t border-[#163859] space-y-3">
            <div className="flex items-start gap-2.5 text-[11px] text-slate-300 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
              <p>
                Regulatory &amp; Deposit Protection Notice: Client funds held with Barclay Online Bank are maintained in segregated account ledgers protected by 256-bit TLS encryption, mandatory multi-tier identity verification, and continuous transaction monitoring. International transfers are subject to SWIFT clearing verification and applicable jurisdictional compliance checks.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
              <p>Barclay Online Bank &copy; 2026. All rights reserved.</p>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <Lock className="w-3 h-3 text-emerald-400" />
                  <span>256-Bit Encrypted Banking Portal</span>
                </span>
                <span aria-hidden="true">·</span>
                <a href={`mailto:${supportEmail}`} className="font-mono text-slate-200 hover:underline">
                  {supportEmail}
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
            <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">{legalContent[legalModal].title}</h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs leading-relaxed text-[#475569]">
              {legalContent[legalModal].body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
              <div className="pt-3 flex justify-end border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="px-4 py-2 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
