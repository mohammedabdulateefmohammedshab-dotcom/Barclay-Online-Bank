import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  AlertCircle,
  DollarSign,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Mail
} from 'lucide-react';
import { UserProfile, FinancialSettings, BankTransaction } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { BrandLogo } from './BrandLogo';

interface WithdrawalModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  settings: FinancialSettings;
  onWithdrawalSubmitted: (transaction: BankTransaction) => void;
}

export const WithdrawalModal: React.FC<WithdrawalModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  settings,
  onWithdrawalSubmitted
}) => {
  const [method, setMethod] = useState<'bank' | 'crypto'>('bank');
  const [amount, setAmount] = useState('');
  const [destination, setDestination] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [bankName, setBankName] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [pin, setPin] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  // Auto-fill from saved banking profile when opened
  useEffect(() => {
    if (!isOpen) return;
    const saved = store.getBankingInfo(currentUser.uid);
    if (saved) {
      if (method === 'bank') {
        if (!beneficiaryName && saved.bankAccountName) setBeneficiaryName(saved.bankAccountName);
        if (!destination && saved.bankAccountNumber) setDestination(saved.bankAccountNumber);
        if (!bankName && saved.bankName && saved.bankName !== 'Aegis Online Bank') setBankName(saved.bankName);
        if (!swiftCode && saved.swiftBicCode && saved.swiftBicCode !== 'AEGSGB2L') setSwiftCode(saved.swiftBicCode);
      } else {
        const savedWallet = saved.btcPayoutAddress || saved.usdtPayoutAddress || '';
        if (savedWallet) setDestination(savedWallet);
      }
    }
  }, [isOpen, method, currentUser.uid]);

  if (!isOpen) return null;

  if (currentUser.status === 'suspended') {
    const supportEmail = settings.supportEmail || 'newzelebarclaysupport@gmail.com';
    const mailtoSubject = encodeURIComponent(`Account Restriction Inquiry - ${currentUser.fullName} ${currentUser.surname} (${currentUser.accountNumber})`);
    const mailtoBody = encodeURIComponent(`Hello, I am ${currentUser.fullName} ${currentUser.surname}. I am writing regarding my account (${currentUser.accountNumber}) which has been restricted...`);
    const mailtoUrl = `mailto:${supportEmail}?subject=${mailtoSubject}&body=${mailtoBody}`;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
        <div className="relative w-full max-w-md bg-[#00172e] border border-rose-500/50 rounded-3xl shadow-2xl p-6 sm:p-8 text-white text-center space-y-5">
          <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>

          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block">
              Security Compliance Alert
            </span>
            <h3 className="text-lg font-black text-white mt-1">Account Suspension Active</h3>
          </div>

          <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200 leading-relaxed font-medium">
            Your account has been suspended. Kindly contact support for more assistance.
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={onClose}
              className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#002244] hover:bg-[#002f5c] text-xs font-semibold text-slate-300 transition-colors"
            >
              Close
            </button>
            <a
              href={mailtoUrl}
              className="w-full sm:w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-xs font-bold text-white flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition-all"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Support</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      setErrorMessage('Please enter a valid withdrawal amount.');
      return;
    }

    if (numAmount > currentUser.balance) {
      setErrorMessage(`Insufficient funds. Available balance: $${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`);
      return;
    }

    if (pin !== currentUser.pin) {
      setErrorMessage('Invalid 4-digit Secure PIN entered.');
      return;
    }

    setLoading(true);
    try {
      const result = await store.submitWithdrawal({
        userId: currentUser.uid,
        method,
        amount: numAmount,
        beneficiaryName: beneficiaryName.trim() || `${currentUser.fullName} ${currentUser.surname}`,
        destination: destination.trim(),
        bankName: method === 'bank' ? (bankName.trim() || 'External Financial Institution') : 'Private Crypto Custody',
        swiftCode: method === 'bank' ? swiftCode.trim() : '',
        country: currentUser.country,
        pin
      });

      if (result.error || !result.transaction) {
        setErrorMessage(result.error || 'Failed to submit withdrawal.');
      } else {
        setSuccess(true);
        setTimeout(() => {
          setSuccess(false);
          setAmount('');
          setPin('');
          onWithdrawalSubmitted(result.transaction!);
          onClose();
        }, 2000);
      }
    } catch (err: any) {
      setErrorMessage(formatFriendlyAppError(err, 'Unable to submit withdrawal request. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#00172e] border border-[#003866] rounded-2xl shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#002b52] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" size="sm" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Online Banking Payouts
              </span>
              <h3 className="text-base font-extrabold text-white">Request Withdrawal</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#002850] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance Preview */}
        <div className="px-6 py-2.5 bg-[#001224] border-b border-[#00284d] flex items-center justify-between text-xs">
          <span className="text-slate-400">Available Balance:</span>
          <span className="font-bold text-emerald-400 font-mono">
            ${currentUser.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
          </span>
        </div>

        {success ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-400/40">
              <CheckCircle2 className="w-8 h-8 animate-bounce" />
            </div>
            <h4 className="text-lg font-bold text-white">Withdrawal Request Submitted</h4>
            <p className="text-xs text-slate-300">
              Your withdrawal has been submitted as <strong>Pending</strong> with reserved balance protection. If cancelled during processing, the exact reserved amount is returned automatically to your balance.
            </p>
          </div>
        ) : (
          <form onSubmit={handleWithdrawalSubmit} className="p-6 space-y-3.5 max-h-[78vh] overflow-y-auto">
            {errorMessage && (
              <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 bg-[#001326] p-1 rounded-xl border border-[#002d57]">
              <button
                type="button"
                onClick={() => setMethod('bank')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  method === 'bank' ? 'bg-[#00264d] text-cyan-400 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Bank Account (ACH / Wire)
              </button>
              <button
                type="button"
                onClick={() => setMethod('crypto')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  method === 'crypto' ? 'bg-[#00264d] text-cyan-400 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Crypto Address (BTC / USDT)
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Beneficiary Full Name *
              </label>
              <input
                type="text"
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder={`${currentUser.fullName} ${currentUser.surname}`}
                className="w-full bg-[#002040] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            {method === 'bank' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Destination Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. HSBC UK"
                    className="w-full bg-[#002040] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    SWIFT / BIC (Optional)
                  </label>
                  <input
                    type="text"
                    value={swiftCode}
                    onChange={(e) => setSwiftCode(e.target.value.toUpperCase())}
                    placeholder="e.g. MIDLGB22"
                    className="w-full bg-[#002040] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {method === 'bank' ? 'Destination Account Number / IBAN *' : 'Destination Crypto Wallet Address *'}
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={method === 'bank' ? 'e.g. GB29 ... or Account #' : 'e.g. bc1q... or 0x...'}
                className="w-full bg-[#002040] border border-[#003866] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-400 font-mono focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Withdrawal Amount ($ USD) *
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="number"
                  step="any"
                  min="1"
                  max={currentUser.balance}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#002040] border border-[#003866] rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 font-semibold focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Enter Your 4-Digit Secure PIN *
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full bg-[#002040] border border-[#003866] rounded-lg pl-9 pr-3 py-2 text-xs text-white font-mono tracking-widest text-center focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#00172e] border border-[#00284d] space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>Withdrawal Amount:</span>
                <span className="font-mono font-bold text-white">${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Disbursement Fee:</span>
                <span className="font-mono text-emerald-400 font-bold">$0.00 (Standard Processing)</span>
              </div>
              <div className="border-t border-[#002447] pt-1.5 flex items-center justify-between text-xs font-bold">
                <span className="text-white">Net Payout to Beneficiary:</span>
                <span className="font-mono text-emerald-400 font-extrabold text-sm">
                  ${(parseFloat(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                </span>
              </div>
              <p className="text-[10px] text-slate-400 pt-0.5">
                Requested funds are reserved while Pending and automatically refunded if the request is Cancelled.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? 'Reserving Funds & Submitting...' : 'Submit Withdrawal for Processing'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
