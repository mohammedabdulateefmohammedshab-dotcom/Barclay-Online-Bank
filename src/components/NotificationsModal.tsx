import React from 'react';
import {
  X,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  ArrowLeft
} from 'lucide-react';
import { BankNotification, UserProfile } from '../types';
import { store } from '../lib/store';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../lib/i18nContext';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: BankNotification[];
  userId: string;
  currentUser?: UserProfile | null;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  userId,
  currentUser
}) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.read) store.markNotificationAsRead(n.id);
    });
  };

  const handleClearAll = () => {
    store.clearUserNotifications(userId);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />;
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
      case 'transaction':
        return <Clock className="w-4 h-4 text-[#0052CC] shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-[#0A2540] shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm font-sans">
      <div className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-xl shadow-2xl overflow-hidden text-[#1E293B]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A2540] text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer flex items-center gap-1 text-xs font-medium shrink-0"
              aria-label="Back"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            {currentUser ? (
              currentUser.photoUrl ? (
                <img
                  src={currentUser.photoUrl}
                  alt={currentUser.fullName}
                  className="w-9 h-9 rounded-lg object-cover border border-white/25 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#0052CC] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {currentUser.fullName.charAt(0)}{currentUser.surname.charAt(0)}
                </div>
              )
            ) : (
              <BrandLogo variant="horizontal" size="sm" theme="dark" />
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white">{t('accountNotificationsTitle')}</h3>
              <p className="text-[11px] text-slate-300 truncate">
                {t('accountNotificationsSub')}
              </p>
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

        {/* Action bar */}
        <div className="px-6 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">
            {t('totalNotificationsColon')} <strong className="text-[#0A2540] tabular-nums">{notifications.length}</strong>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-[#0052CC] hover:underline font-semibold cursor-pointer"
            >
              {t('markAllRead')}
            </button>
            <span className="text-[#CBD5E1]">|</span>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-rose-700 hover:underline font-semibold cursor-pointer"
            >
              {t('clearAll')}
            </button>
          </div>
        </div>

        {/* List */}
        <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2.5 bg-white">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-[#64748B] text-xs">
              <Bell className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
              <p className="font-semibold text-[#0A2540]">{t('noNewNotifications')}</p>
              <p className="text-[11px] text-[#64748B] mt-0.5">{t('noNewNotificationsSub')}</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => store.markNotificationAsRead(notif.id)}
                className={`p-3.5 rounded-xl border text-start cursor-pointer transition-colors ${
                  notif.read
                    ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-80'
                    : 'bg-[#F0F7FF] border-[#BFDBFE]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {getIcon(notif.type)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-[#0A2540] truncate">{notif.title}</h4>
                      <span dir="ltr" className="text-[10px] text-[#64748B] font-mono shrink-0">
                        {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#475569] mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
