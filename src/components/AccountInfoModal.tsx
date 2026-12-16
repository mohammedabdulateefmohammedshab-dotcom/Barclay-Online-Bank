import React, { useState } from 'react';
import { X, Copy, Check, Landmark } from 'lucide-react';
import { UserProfile, FinancialSettings } from '../types';

interface AccountInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
}

export const AccountInfoModal: React.FC<AccountInfoModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const bankingDetails = [
    { label: 'Account Holder Legal Name', value: `${currentUser.fullName} ${currentUser.surname}`, key: 'name' },
    { label: '10-Digit Account Number', value: currentUser.accountNumber, key: 'acc' },
    {
      label: 'Routing / SWIFT BIC Code',
      value:
        settings.clearingSwiftCode && settings.clearingSwiftCode.toUpperCase() !== 'AEGSGB2L'
          ? settings.clearingSwiftCode
          : 'BRCLGB2L',
      key: 'swift',
    },
    { label: 'Inbound Payment Reference', value: `AEG-${currentUser.accountNumber}`, key: 'ref' },
    { label: 'Settlement Currency', value: `${currentUser.currency || 'USD'}`, key: 'curr' },
    { label: 'Account Tier', value: currentUser.tier, key: 'tier' },
    { label: 'Account Status', value: currentUser.status === 'suspended' ? 'Restricted' : 'Active', key: 'status' },
    { label: 'Registered Country', value: currentUser.country || 'International', key: 'country' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <Landmark className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Account Information</h3>
              <p className="text-[11px] text-slate-300">Premier Checking &amp; Wire Settlement Details</p>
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

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-3">
            {currentUser.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt={currentUser.fullName}
                className="w-11 h-11 rounded-lg object-cover border border-[#CBD5E1] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-[#0A2540] text-white flex items-center justify-center font-bold text-sm shrink-0">
                {currentUser.fullName.charAt(0)}{currentUser.surname.charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0A2540] truncate">
                {currentUser.fullName} {currentUser.surname}
              </p>
              <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                Acc: {currentUser.accountNumber} &middot; {currentUser.tier}
              </p>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            Use your 10-digit account number, SWIFT code, and payment reference when submitting deposits or receiving account settlements.
          </p>

          <div className="space-y-2">
            {bankingDetails.map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs"
              >
                <div className="min-w-0 pr-3">
                  <span className="text-[10px] text-[#64748B] uppercase tracking-wider block font-semibold">
                    {item.label}
                  </span>
                  <span className="font-mono text-[#0A2540] font-semibold text-xs sm:text-sm mt-0.5 block break-all">
                    {item.value}
                  </span>
                </div>

                {(item.key === 'acc' || item.key === 'ref' || item.key === 'name' || item.key === 'swift') && (
                  <button
                    type="button"
                    onClick={() => handleCopy(item.value, item.key)}
                    className="p-2 rounded bg-white hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0A2540] transition-colors shrink-0 cursor-pointer"
                    title={`Copy ${item.label}`}
                  >
                    {copiedKey === item.key ? (
                      <Check className="w-4 h-4 text-[#047857]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
