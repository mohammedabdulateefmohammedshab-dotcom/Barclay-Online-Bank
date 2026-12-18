import React, { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Smartphone } from 'lucide-react';
import {
  disableSupportPushNotifications,
  enableSupportPushNotifications,
  getCurrentPushSubscription,
  getNotificationPermissionSafe,
  isIOSDeviceWithoutStandalone,
  isSupportPushSupported,
} from '../lib/supportPush';

interface SupportPushToggleProps {
  variant?: 'compact' | 'card' | 'admin';
  isAuthenticated?: boolean;
}

export const SupportPushToggle: React.FC<SupportPushToggleProps> = ({
  variant = 'compact',
  isAuthenticated = true,
}) => {
  const [supported] = useState(() => isSupportPushSupported());
  const [iosNeedsInstall] = useState(() => isIOSDeviceWithoutStandalone());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionSafe()
  );
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let mounted = true;
    const checkStatus = async () => {
      try {
        const sub = await getCurrentPushSubscription();
        if (mounted) {
          setSubscribed(Boolean(sub));
          setPermission(getNotificationPermissionSafe());
        }
      } catch {
        // Ignore non-blocking status read failures
      }
    };
    void checkStatus();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return null;
  }

  if (iosNeedsInstall && !supported) {
    if (variant === 'admin') {
      return (
        <div className="px-3 py-1.5 rounded-xl bg-[#001e3c] border border-[#003866] text-[11px] text-slate-300 flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>Add to iPhone Home Screen to enable support push alerts</span>
        </div>
      );
    }
    return (
      <div className="px-3 py-2 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A] flex items-center gap-2">
        <Smartphone className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
        <span>
          Tap <strong>Share &rarr; Add to Home Screen</strong> on iPhone, then open the app to receive support reply alerts.
        </span>
      </div>
    );
  }

  if (!supported) {
    return null;
  }

  const isActive = permission === 'granted' && subscribed;

  const handleToggle = async () => {
    if (loading) return;
    setFeedback('');
    setLoading(true);
    try {
      if (isActive) {
        await disableSupportPushNotifications();
        setSubscribed(false);
        setPermission(getNotificationPermissionSafe());
      } else {
        const res = await enableSupportPushNotifications();
        setPermission(res.permission);
        if (res.ok) {
          setSubscribed(true);
        } else if (res.error) {
          setFeedback(res.error);
        }
      }
    } catch {
      setFeedback('Unable to update notification settings.');
    } finally {
      setLoading(false);
    }
  };

  if (variant === 'admin') {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={handleToggle}
          disabled={loading}
          className={`px-3.5 py-2 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
            isActive
              ? 'bg-emerald-950/60 hover:bg-emerald-900/60 border-emerald-500/40 text-emerald-300'
              : 'bg-[#002244] hover:bg-[#002f5c] border-[#003d73] text-cyan-300'
          }`}
        >
          {isActive ? (
            <>
              <BellRing className="w-3.5 h-3.5 text-emerald-400" />
              <span>{loading ? 'Updating...' : 'Support Alerts On'}</span>
            </>
          ) : (
            <>
              <Bell className="w-3.5 h-3.5 text-cyan-400" />
              <span>{loading ? 'Enabling...' : 'Enable Support Alerts'}</span>
            </>
          )}
        </button>
        {feedback && <span className="text-[10px] text-amber-300">{feedback}</span>}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {isActive ? (
            <BellRing className="w-4 h-4 text-[#047857] shrink-0" />
          ) : (
            <Bell className="w-4 h-4 text-[#0052CC] shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#0A2540]">
              {isActive ? 'Support Reply Notifications Active' : 'Get Notified When Support Replies'}
            </p>
            <p className="text-[10px] text-[#64748B] truncate">
              {feedback || (permission === 'denied' ? 'Blocked in browser settings' : 'Push alerts for support messages only')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          disabled={loading}
          className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
            isActive
              ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569]'
              : 'bg-[#0A2540] hover:bg-[#13385D] text-white'
          }`}
        >
          {loading ? '...' : isActive ? 'Turn Off' : 'Allow'}
        </button>
      </div>
    );
  }

  // compact variant for LiveChatWidget
  return (
    <div className="px-4 py-1.5 bg-[#EFF6FF] border-b border-[#DBEAFE] flex items-center justify-between gap-2 text-[11px] shrink-0">
      <div className="flex items-center gap-1.5 text-[#1E3A8A] min-w-0">
        {isActive ? (
          <BellRing className="w-3.5 h-3.5 text-[#047857] shrink-0" />
        ) : permission === 'denied' ? (
          <BellOff className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
        ) : (
          <Bell className="w-3.5 h-3.5 text-[#0052CC] shrink-0" />
        )}
        <span className="truncate">
          {feedback
            ? feedback
            : isActive
            ? 'Support reply alerts enabled'
            : permission === 'denied'
            ? 'Notifications blocked in browser'
            : 'Enable support reply alerts'}
        </span>
      </div>
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className={`px-2 py-0.5 rounded font-semibold shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
          isActive
            ? 'text-[#475569] hover:bg-white/70'
            : 'bg-[#0A2540] text-white hover:bg-[#13385D]'
        }`}
      >
        {loading ? '...' : isActive ? 'Mute' : 'Allow'}
      </button>
    </div>
  );
};

export const StandaloneSupportPushBanner: React.FC<{ isAuthenticated: boolean }> = ({
  isAuthenticated,
}) => {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') {
      setVisible(false);
      return;
    }

    let mounted = true;
    const check = async () => {
      try {
        const standalone =
          window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as unknown as { standalone?: boolean }).standalone === true;
        if (!standalone || !isSupportPushSupported()) return;
        const perm = getNotificationPermissionSafe();
        if (perm === 'denied' || perm === 'unsupported') return;
        const dismissed = sessionStorage.getItem('barclay_push_banner_dismissed') === '1';
        if (dismissed) return;
        const sub = await getCurrentPushSubscription();
        if (mounted && !sub) {
          setVisible(true);
        }
      } catch {
        // Non-blocking
      }
    };
    void check();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  if (!visible) return null;

  const handleAllow = async () => {
    setBannerError('');
    setLoading(true);
    try {
      const res = await enableSupportPushNotifications();
      if (res.ok) {
        setVisible(false);
      } else {
        setBannerError(res.error || 'Could not enable support alerts on this device.');
      }
    } catch {
      setBannerError('Could not enable support alerts right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = () => {
    try {
      sessionStorage.setItem('barclay_push_banner_dismissed', '1');
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  return (
    <div className="bg-[#0A2540] text-white border-b border-[#1E4976] px-4 py-2.5 text-xs">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Bell className="w-4 h-4 text-sky-300 shrink-0" />
          <span className="truncate">
            {bannerError || 'Enable alerts when Client Support sends or replies to a message?'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAllow}
            disabled={loading}
            className="px-3 py-1 rounded-md bg-white text-[#0A2540] hover:bg-slate-100 font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? '...' : 'Allow'}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="px-2 py-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
};
