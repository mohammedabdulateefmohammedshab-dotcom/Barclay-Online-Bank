import React, { useState, useEffect } from 'react';
import { X, Settings, CheckCircle2, AlertCircle, Save, ArrowLeft } from 'lucide-react';
import { UserProfile } from '../types';
import { store, formatFriendlyAppError } from '../lib/store';
import { useI18n } from '../lib/i18nContext';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  isOpen,
  onClose,
  currentUser
}) => {
  const { t } = useI18n();
  const [currency, setCurrency] = useState(currentUser.currency || 'USD');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [wireAlerts, setWireAlerts] = useState(true);
  const [security2FA, setSecurity2FA] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCurrency(currentUser.currency || 'USD');
      setSaved(false);
      setSaveError('');
    }
  }, [isOpen, currentUser.currency]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setSaveError('');
    try {
      const res = await store.updateUserProfile(currentUser.uid, { currency });
      if (!res.success) {
        setSaveError(res.error || 'We couldn’t update your preferences. Please try again.');
        return;
      }
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 1500);
    } catch (err: unknown) {
      setSaveError(formatFriendlyAppError(err, 'We couldn’t update your preferences. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-9 h-9 rounded-lg bg-[#0052CC] flex items-center justify-center text-white">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">{t('settings')}</h3>
              <p className="text-[11px] text-slate-300">{t('accountSettingsSub')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {saved && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              <span>{t('preferencesSavedSuccess')}</span>
            </div>
          )}

          {saveError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#1E293B]">
              {t('primaryDisplayCurrency')}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg px-3.5 py-2.5 text-xs text-[#1E293B] focus:outline-none focus:border-[#0052CC]"
            >
              <option value="USD">USD ($) — United States Dollar</option>
              <option value="GBP">GBP (£) — British Pound Sterling</option>
              <option value="EUR">EUR (€) — Euro</option>
            </select>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
              {t('commSecurityAlerts')}
            </span>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[#0A2540]">{t('depositSettlementNotifs')}</p>
                <p className="text-[11px] text-[#64748B]">{t('depositSettlementNotifsDesc')}</p>
              </div>
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0A2540] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[#0A2540]">{t('outboundWireConfirmations')}</p>
                <p className="text-[11px] text-[#64748B]">{t('outboundWireConfirmationsDesc')}</p>
              </div>
              <input
                type="checkbox"
                checked={wireAlerts}
                onChange={(e) => setWireAlerts(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0A2540] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[#0A2540]">{t('highValueTxGuards')}</p>
                <p className="text-[11px] text-[#64748B]">{t('highValueTxGuardsDesc')}</p>
              </div>
              <input
                type="checkbox"
                checked={security2FA}
                onChange={(e) => setSecurity2FA(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0A2540] cursor-pointer"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t('savingPreferences') : t('savePreferences')}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
