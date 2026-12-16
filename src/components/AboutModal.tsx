import React from 'react';
import { X, ShieldCheck, Globe, Award, Landmark, Lock } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-xl bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="sm" theme="dark" showTagline={false} />
            <div>
              <h3 className="text-sm font-bold text-white">About Barclay Online Bank</h3>
              <p className="text-[11px] text-slate-300">Private &amp; Corporate Banking Services</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5 text-xs text-[#475569] leading-relaxed bg-white">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <h4 className="text-sm font-bold text-[#0A2540] flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-[#0052CC]" />
              <span>Institutional Global Digital Banking</span>
            </h4>
            <p>
              Barclay Online Bank provides digital account management for personal and corporate account holders. Manage USD settlement balances, submit verified wire and treasury deposits, download official statements, manage virtual debit cards, and initiate international SWIFT transfers from one unified portal.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <ShieldCheck className="w-5 h-5 text-[#0052CC]" />
              <h5 className="font-bold text-[#0A2540]">Protected Sessions</h5>
              <p className="text-[11px] text-[#64748B]">
                256-bit TLS encryption, 4-digit security PIN authorization, and continuous session protection safeguard every transaction.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Globe className="w-5 h-5 text-[#047857]" />
              <h5 className="font-bold text-[#0A2540]">International Clearing</h5>
              <p className="text-[11px] text-[#64748B]">
                Initiate SWIFT wire transfer instructions across 30+ supported countries with transparent settlement status tracking.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Award className="w-5 h-5 text-[#0A2540]" />
              <h5 className="font-bold text-[#0A2540]">Three-Tier KYC Structure</h5>
              <p className="text-[11px] text-[#64748B]">
                Progress from Tier 1 standard accounts to verified Tier 2 and Tier 3 accounts with expanded daily transfer limits.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <Lock className="w-5 h-5 text-[#0052CC]" />
              <h5 className="font-bold text-[#0A2540]">Treasury Funding Options</h5>
              <p className="text-[11px] text-[#64748B]">
                Submit funding confirmations via international bank wire or supported institutional settlement rails for verification.
              </p>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-3 text-[11px] text-[#64748B]">
            <p>
              Barclay Online Bank &middot; Client Support: barclaysbanking47@gmail.com
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
