import React from 'react';
import { X, Building2, ShieldCheck, Globe, Award, Landmark, Lock, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-[#00172e] border border-[#003866] rounded-2xl shadow-2xl overflow-hidden text-white">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#002b52] flex items-center justify-between bg-[#001428]">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="sm" />
            <div>
              <h3 className="text-sm font-extrabold text-white">About Aegis Online Bank</h3>
              <p className="text-[10px] text-cyan-400">Digital Banking & Account Services</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#002850] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5 text-xs text-slate-300 leading-relaxed">
          <div className="p-4 rounded-xl bg-[#002244] border border-[#003d73] space-y-2">
            <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-cyan-400" />
              <span>Modern International Digital Banking</span>
            </h4>
            <p>
              Aegis Online Bank is an online banking platform built for personal and business account holders. Manage multi-currency balances, submit deposit proofs, track receipts, issue virtual debit cards, and initiate international transfers from one unified dashboard.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#001c38] border border-[#002f5e] space-y-1.5">
              <ShieldCheck className="w-5 h-5 text-cyan-400" />
              <h5 className="font-bold text-white">Protected Sessions</h5>
              <p className="text-[11px] text-slate-400">
                Encrypted connections, 4-digit security PIN confirmation, and activity monitoring protect your account access and transfers.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#001c38] border border-[#002f5e] space-y-1.5">
              <Globe className="w-5 h-5 text-emerald-400" />
              <h5 className="font-bold text-white">International Transfers</h5>
              <p className="text-[11px] text-slate-400">
                Initiate SWIFT wire transfer requests across 30+ supported countries with transparent status tracking.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#001c38] border border-[#002f5e] space-y-1.5">
              <Award className="w-5 h-5 text-amber-400" />
              <h5 className="font-bold text-white">Three-Tier KYC Structure</h5>
              <p className="text-[11px] text-slate-400">
                Progress from Tier 1 standard accounts to verified Tier 2 and Tier 3 accounts with expanded daily transfer limits.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#001c38] border border-[#002f5e] space-y-1.5">
              <Lock className="w-5 h-5 text-purple-400" />
              <h5 className="font-bold text-white">Digital Funding Options</h5>
              <p className="text-[11px] text-slate-400">
                Submit funding confirmations via supported Bitcoin, USDT, or bank wire payment methods for verification.
              </p>
            </div>
          </div>

          <div className="border-t border-[#002b52] pt-3 text-[11px] text-slate-400">
            <p>
              Aegis Online Bank provides digital account management, transfer tracking, and virtual card tools.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
