import React, { useState, useEffect, useRef, useCallback } from 'react';
import { store } from './lib/store';
import {
  UserProfile,
  BankTransaction,
  DepositRecord,
  WithdrawalRecord,
  PaymentSubmission,
  VerificationRequest,
  BankNotification,
  FinancialSettings,
  InvestmentPlan,
  UserInvestment,
  ReferralRecord,
  AdminRoleRecord,
  BankingPaymentInfo,
  AdminTier,
  AuthRole,
  SwiftRequest,
} from './types';
import { SupportedLanguage, getStoredLanguage } from './lib/languages';
import { useI18n } from './lib/i18nContext';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginPage } from './components/AdminLoginPage';
import { AuthModal } from './components/AuthModal';
import { DepositModal } from './components/DepositModal';
import { TransferModal } from './components/TransferModal';
import { WithdrawalModal } from './components/WithdrawalModal';
import { TransactionReceiptModal } from './components/TransactionReceiptModal';
import { TierUpgradeModal } from './components/TierUpgradeModal';
import { NotificationsModal } from './components/NotificationsModal';
import { SupportModal } from './components/SupportModal';
import { SwiftCodeModal } from './components/SwiftCodeModal';
import { AboutModal } from './components/AboutModal';
import { LiveChatWidget } from './components/LiveChatWidget';
import { testConnection } from './lib/firebase';
import { BrandLogo } from './components/BrandLogo';
import { syncSupportPushSubscriptionIfGranted } from './lib/supportPush';
import { StandaloneSupportPushBanner } from './components/SupportPushToggle';

function isAdminSetupUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/admin-setup' ||
    path === '/admin-setup/' ||
    hash === '#admin-setup' ||
    hash === '#/admin-setup'
  );
}

function isAdminRouteUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    isAdminSetupUrl() ||
    path === '/admin' ||
    path === '/admin/' ||
    path === '/admin-login' ||
    path === '/admin-login/' ||
    hash === '#admin' ||
    hash === '#/admin' ||
    hash === '#admin-login' ||
    hash === '#/admin-login' ||
    hash === '#portal' ||
    search.includes('admin=true')
  );
}

function clearAdminRouteUrl() {
  if (typeof window === 'undefined') return;
  if (isAdminRouteUrl()) {
    window.history.replaceState(null, '', '/');
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState<boolean>(store.isAuthReady());
  const [users, setUsers] = useState<UserProfile[]>(store.getUsers());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(store.getCurrentUser());
  const [activeAdmin, setActiveAdmin] = useState<AdminRoleRecord | null>(
    store.getCurrentAdminRecord()
  );
  const [adminTier, setAdminTier] = useState<AdminTier | null>(store.getCurrentAdminTier());
  const [admins, setAdmins] = useState<AdminRoleRecord[]>(store.getAdmins());
  const [transactions, setTransactions] = useState<BankTransaction[]>(store.getTransactions());
  const [deposits, setDeposits] = useState<DepositRecord[]>(store.getDeposits());
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>(store.getWithdrawals());
  const [paymentSubmissions, setPaymentSubmissions] = useState<PaymentSubmission[]>(
    store.getPaymentSubmissions()
  );
  const [verificationRequests, setVerificationRequests] = useState<VerificationRequest[]>(
    store.getVerificationRequests()
  );
  const [investmentPlans, setInvestmentPlans] = useState<InvestmentPlan[]>(
    store.getInvestmentPlans()
  );
  const [investments, setInvestments] = useState<UserInvestment[]>(store.getInvestments());
  const [referrals, setReferrals] = useState<ReferralRecord[]>(store.getReferrals());
  const [bankingInfos, setBankingInfos] = useState<BankingPaymentInfo[]>(store.getAllBankingInfos());
  const [notifications, setNotifications] = useState<BankNotification[]>(store.getNotifications());
  const [swiftRequests, setSwiftRequests] = useState<SwiftRequest[]>(store.getSwiftRequests());
  const [settings, setSettings] = useState<FinancialSettings>(store.getSettings());

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminRouteUrl());

  // Navigation & View Mode: Persistent across page refreshes
  const [activeTab, setActiveTab] = useState<'home' | 'dashboard'>(() => {
    const saved = typeof window !== 'undefined' ? sessionStorage.getItem('aegis_active_tab') : null;
    if (saved === 'dashboard') return 'dashboard';
    const initUser = store.getCurrentUser();
    return initUser ? 'dashboard' : 'home';
  });

  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const savedAdmin = sessionStorage.getItem('aegis_management_active') === 'true';
      return (savedAdmin || isAdminRouteUrl()) && store.isCurrentUserAdmin();
    }
    return false;
  });

  const { currentLang, setLanguage, t } = useI18n();
  const lastSyncedLangUidRef = useRef<string | null>(null);
  const pendingLocalLangRef = useRef<SupportedLanguage | null>(null);

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [resetOobCode, setResetOobCode] = useState<string | null>(null);
  const [authPrefillEmail, setAuthPrefillEmail] = useState<string | null>(null);
  const [authPrefillInfo, setAuthPrefillInfo] = useState<string | null>(null);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [withdrawalModalOpen, setWithdrawalModalOpen] = useState(false);
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [swiftModalOpen, setSwiftModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<BankTransaction | null>(null);

  // Subscribe to real-time store & Firebase Auth persistence updates
  useEffect(() => {
    testConnection();
    const syncState = () => {
      const ready = store.isAuthReady();
      const u = store.getCurrentUser();
      const adminRec = store.getCurrentAdminRecord();
      const tier = store.getCurrentAdminTier();
      const hasAdminAccess = Boolean(adminRec || store.isCurrentUserAdmin() || u?.role === 'admin');

      setAuthReady(ready);
      setUsers(store.getUsers());
      setCurrentUser(u);
      setActiveAdmin(adminRec);
      setAdminTier(tier);
      setAdmins(store.getAdmins());
      setTransactions(store.getTransactions());
      setDeposits(store.getDeposits());
      setWithdrawals(store.getWithdrawals());
      setPaymentSubmissions(store.getPaymentSubmissions());
      setVerificationRequests(store.getVerificationRequests());
      setInvestmentPlans(store.getInvestmentPlans());
      setInvestments(store.getInvestments());
      setReferrals(store.getReferrals());
      setBankingInfos(store.getAllBankingInfos());
      setNotifications(store.getNotifications());
      setSwiftRequests(store.getSwiftRequests());
      setSettings(store.getSettings());

      if (ready && !u && !hasAdminAccess) {
        setIsAdminMode(false);
        sessionStorage.removeItem('aegis_management_active');
      } else if (hasAdminAccess) {
        if (
          sessionStorage.getItem('aegis_management_active') === 'true' ||
          isAdminRouteUrl() ||
          sessionStorage.getItem('aegis_active_tab') === null
        ) {
          setIsAdminMode(true);
          sessionStorage.setItem('aegis_management_active', 'true');
        }
      } else if (u && !hasAdminAccess) {
        setIsAdminMode(false);
        sessionStorage.removeItem('aegis_management_active');
        if (sessionStorage.getItem('aegis_active_tab') !== 'home') {
          setActiveTab('dashboard');
          sessionStorage.setItem('aegis_active_tab', 'dashboard');
        }
      }
    };

    syncState();
    const unsubscribe = store.subscribe(syncState);
    return unsubscribe;
  }, []);

  // Synchronize preferredLanguage between Firestore profile/banking_info, localStorage, and UI
  const activeUid = currentUser?.uid || activeAdmin?.uid || null;
  const activeFirestoreLang = activeUid ? store.getFirestorePreferredLanguage(activeUid) : null;

  useEffect(() => {
    if (!authReady) return;
    if (!activeUid) {
      lastSyncedLangUidRef.current = null;
      pendingLocalLangRef.current = null;
      return;
    }

    if (activeFirestoreLang) {
      if (pendingLocalLangRef.current && pendingLocalLangRef.current !== activeFirestoreLang) {
        return;
      }
      pendingLocalLangRef.current = null;
      if (activeFirestoreLang !== currentLang) {
        setLanguage(activeFirestoreLang);
      }
      lastSyncedLangUidRef.current = activeUid;
    } else if (lastSyncedLangUidRef.current !== activeUid) {
      lastSyncedLangUidRef.current = activeUid;
      const stored = getStoredLanguage();
      if (stored) {
        if (stored !== currentLang) {
          setLanguage(stored);
        }
        void store.savePreferredLanguage(stored);
      }
    }
  }, [authReady, activeUid, activeFirestoreLang, currentLang, setLanguage]);

  useEffect(() => {
    if (!authReady || !activeUid) return;
    try {
      void syncSupportPushSubscriptionIfGranted();
    } catch {
      // Non-blocking push subscription sync
    }
  }, [authReady, activeUid]);

  const handleChangeLanguage = useCallback(
    (lang: SupportedLanguage) => {
      pendingLocalLangRef.current = lang;
      setLanguage(lang);
      void store.savePreferredLanguage(lang).finally(() => {
        if (pendingLocalLangRef.current === lang) {
          pendingLocalLangRef.current = null;
        }
      });
    },
    [setLanguage]
  );

  // Route listener for dedicated Admin Login page (/admin, #/admin, #admin, ?admin=true)
  useEffect(() => {
    const checkAdminRoute = () => {
      const routeActive = isAdminRouteUrl();
      setIsAdminRoute(routeActive);
      if (routeActive) {
        const u = store.getCurrentUser();
        const adminRec = store.getCurrentAdminRecord();
        if (adminRec || store.isCurrentUserAdmin() || u?.role === 'admin') {
          setIsAdminMode(true);
          sessionStorage.setItem('aegis_management_active', 'true');
        }
      }
    };

    checkAdminRoute();
    window.addEventListener('hashchange', checkAdminRoute);
    window.addEventListener('popstate', checkAdminRoute);
    return () => {
      window.removeEventListener('hashchange', checkAdminRoute);
      window.removeEventListener('popstate', checkAdminRoute);
    };
  }, []);

  // Detect Firebase password reset callback links (?mode=resetPassword&oobCode=... or ?authMode=resetPassword)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const oobParam = params.get('oobCode');
    const authModeParam = params.get('authMode');
    const emailParam = params.get('email');

    if (modeParam === 'resetPassword' && oobParam) {
      setResetOobCode(oobParam);
      setAuthInitialMode('forgot');
      setAuthPrefillEmail(emailParam || null);
      setAuthPrefillInfo(null);
      setAuthModalOpen(true);
      window.history.replaceState(null, '', window.location.pathname || '/');
    } else if (authModeParam === 'resetPassword') {
      setResetOobCode(null);
      setAuthInitialMode('login');
      setAuthPrefillEmail(emailParam || null);
      setAuthPrefillInfo(
        'Password reset confirmed. Please sign in using your new password.'
      );
      setAuthModalOpen(true);
      window.history.replaceState(null, '', window.location.pathname || '/');
    } else if (params.get('openSupport') === '1') {
      setSupportModalOpen(true);
      window.history.replaceState(null, '', window.location.pathname || '/');
    }
  }, []);

  const userTransactions = currentUser
    ? transactions.filter((t) => t.userId === currentUser.uid)
    : [];
  const userDeposits = currentUser
    ? deposits.filter((d) => d.userId === currentUser.uid)
    : [];
  const userWithdrawals = currentUser
    ? withdrawals.filter((w) => w.userId === currentUser.uid)
    : [];
  const userInvestments = currentUser
    ? investments.filter((i) => i.userId === currentUser.uid)
    : [];
  const userReferrals = currentUser
    ? referrals.filter(
        (r) => r.referrerUid === currentUser.uid || r.referredUid === currentUser.uid
      )
    : [];
  const userNotifications = currentUser
    ? notifications.filter((n) => n.userId === currentUser.uid)
    : [];
  const userVerificationRequests = currentUser
    ? verificationRequests.filter((v) => v.userId === currentUser.uid)
    : [];

  const unreadCount = userNotifications.filter((n) => !n.read).length;

  const handleOpenAuth = (mode: 'login' | 'register' | 'forgot') => {
    setResetOobCode(null);
    setAuthPrefillInfo(null);
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  };

  const handleLogout = async () => {
    sessionStorage.removeItem('aegis_active_tab');
    sessionStorage.removeItem('aegis_management_active');
    await store.logoutUser();
    setCurrentUser(null);
    setActiveAdmin(null);
    setAdminTier(null);
    setActiveTab('home');
    setIsAdminMode(false);
    clearAdminRouteUrl();
    setIsAdminRoute(false);
  };

  const handleTransferCreated = (tx: BankTransaction) => {
    setSelectedReceiptTx(tx);
  };

  const handleWithdrawalCreated = (tx: BankTransaction) => {
    setSelectedReceiptTx(tx);
  };

  if (!authReady) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-gradient-to-b from-[#F8FAFC] via-[#F4F6F9] to-[#EBF1F8] text-[#0A2540] flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(0,82,204,0.07),transparent_60%)]"
        />

        <div className="relative z-10 flex flex-col items-center text-center max-w-xs sm:max-w-sm w-full">
          <div className="relative flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32">
            <div
              aria-hidden="true"
              className="absolute inset-2.5 rounded-full bg-[#0052CC]/10 blur-md animate-barclay-halo"
            />

            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="barclayLoadingRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0052CC" />
                  <stop offset="60%" stopColor="#0A2540" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
              </defs>

              <circle
                cx="60"
                cy="60"
                r="53"
                fill="none"
                stroke="#CBD5E1"
                strokeOpacity="0.5"
                strokeWidth="2.2"
              />

              <g className="animate-barclay-orbit">
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  fill="none"
                  stroke="url(#barclayLoadingRing)"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  className="animate-barclay-arc"
                />
              </g>

              <g className="animate-barclay-orbit-slow">
                <circle
                  cx="60"
                  cy="60"
                  r="57"
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeDasharray="24 334"
                />
              </g>
            </svg>

            <div className="relative z-10 w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-full bg-white shadow-[0_14px_34px_-10px_rgba(10,37,64,0.16)] ring-1 ring-[#0A2540]/[0.06] flex items-center justify-center">
              <BrandLogo variant="emblem" size="md" theme="light" />
            </div>
          </div>

          <h1 className="mt-7 text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#0A2540] leading-snug">
            {t('welcomeBackHeading')}
          </h1>

          <div className="mt-2.5 flex items-center justify-center gap-2 text-[13px] sm:text-sm font-medium text-[#475569]">
            <svg
              viewBox="0 0 20 20"
              className="w-3.5 h-3.5 shrink-0 animate-barclay-orbit"
              aria-hidden="true"
            >
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="2.2"
              />
              <circle
                cx="10"
                cy="10"
                r="7.5"
                fill="none"
                stroke="#0052CC"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="16 32"
              />
            </svg>
            <span>{t('restoringSession')}</span>
          </div>

          <p className="mt-8 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#64748B]">
            {t('brandShort')} <span aria-hidden="true" className="mx-1.5 text-[#94A3B8]">·</span> {t('onlineBankSub')}
          </p>
        </div>
      </div>
    );
  }

  const canAccessAdmin = Boolean(
    activeAdmin || store.isCurrentUserAdmin() || currentUser?.role === 'admin'
  );

  // Access Denied guard if an authenticated normal CUSTOMER attempts to visit /admin (preserves their session)
  if (isAdminRoute && currentUser && !canAccessAdmin) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-xl p-7 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 mx-auto flex items-center justify-center font-bold text-lg">
            403
          </div>
          <h1 className="text-xl font-bold text-[#0A2540]">{t('accessRestricted')}</h1>
          <p className="text-xs text-[#475569] leading-relaxed">
            {t('accessRestrictedDesc', { email: currentUser.email })}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                clearAdminRouteUrl();
                setIsAdminRoute(false);
                setIsAdminMode(false);
                setActiveTab('dashboard');
                sessionStorage.setItem('aegis_active_tab', 'dashboard');
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs tracking-wide cursor-pointer transition-colors"
            >
              {t('returnToDashboard')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated standalone Admin Login Page when accessing /admin or #/admin while unauthenticated
  if (isAdminRoute && !canAccessAdmin) {
    return (
      <AdminLoginPage
        initialView={isAdminSetupUrl() ? 'setup' : 'login'}
        onSuccess={(adminRecord, adminUser) => {
          if (adminRecord) setActiveAdmin(adminRecord);
          if (adminUser) {
            store.setCurrentUserId(adminUser.uid);
            setCurrentUser(adminUser);
          } else if (adminRecord) {
            store.setCurrentUserId(adminRecord.uid);
          }
          setAdminTier(adminRecord?.tier || store.getCurrentAdminTier() || 'tier1');
          setIsAdminMode(true);
          sessionStorage.setItem('aegis_management_active', 'true');
          sessionStorage.removeItem('aegis_active_tab');
          window.history.replaceState(null, '', '/#/admin');
        }}
        onBackToSite={() => {
          clearAdminRouteUrl();
          setIsAdminRoute(false);
          setIsAdminMode(false);
          setActiveTab('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F6F9] font-sans antialiased text-[#1E293B] flex flex-col selection:bg-[#0052CC] selection:text-white">
      {/* Universal Header */}
      <Header
        currentUser={currentUser}
        activeAdmin={activeAdmin}
        isAdminMode={isAdminMode && canAccessAdmin}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
        onToggleAdminView={() => {
          if (!canAccessAdmin) return;
          setIsAdminMode(true);
          sessionStorage.setItem('aegis_management_active', 'true');
        }}
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={() => setNotificationsModalOpen(true)}
        currentLang={currentLang}
        onChangeLang={handleChangeLanguage}
        onOpenAbout={() => setAboutModalOpen(true)}
        onOpenSupport={() => setSupportModalOpen(true)}
        onOpenCustomerDrawer={() => {
          clearAdminRouteUrl();
          setIsAdminRoute(false);
          setIsAdminMode(false);
          sessionStorage.removeItem('aegis_management_active');
          setActiveTab('dashboard');
          sessionStorage.setItem('aegis_active_tab', 'dashboard');
          setCustomerDrawerOpen(true);
        }}
        activeTab={isAdminMode && canAccessAdmin ? 'admin' : activeTab}
        onSelectTab={(tab) => {
          clearAdminRouteUrl();
          setIsAdminRoute(false);
          setIsAdminMode(false);
          sessionStorage.removeItem('aegis_management_active');
          setActiveTab(tab as 'home' | 'dashboard');
          sessionStorage.setItem('aegis_active_tab', tab);
        }}
      />

      <StandaloneSupportPushBanner isAuthenticated={Boolean(activeUid)} />

      {/* Main Content Area */}
      <main className="flex-1 w-full min-w-0">
        {isAdminMode && canAccessAdmin ? (
          <AdminDashboard
            users={users}
            transactions={transactions}
            deposits={deposits}
            withdrawals={withdrawals}
            paymentSubmissions={paymentSubmissions}
            verificationRequests={verificationRequests}
            investmentPlans={investmentPlans}
            investments={investments}
            referrals={referrals}
            admins={admins}
            bankingInfos={bankingInfos}
            swiftRequests={swiftRequests}
            adminTier={adminTier || activeAdmin?.tier || currentUser?.adminTier || 'tier1'}
            activeAdmin={activeAdmin}
            settings={settings}
            onViewReceipt={(tx) => setSelectedReceiptTx(tx)}
            onExitAdmin={() => {
              clearAdminRouteUrl();
              setIsAdminRoute(false);
              sessionStorage.removeItem('aegis_management_active');
              setIsAdminMode(false);
              setActiveTab(currentUser ? 'dashboard' : 'home');
              sessionStorage.setItem('aegis_active_tab', currentUser ? 'dashboard' : 'home');
            }}
            onLogout={handleLogout}
          />
        ) : currentUser && activeTab === 'dashboard' ? (
          <UserDashboard
            currentUser={currentUser}
            transactions={userTransactions}
            deposits={userDeposits}
            withdrawals={userWithdrawals}
            investmentPlans={investmentPlans}
            investments={userInvestments}
            referrals={userReferrals}
            verificationRequests={userVerificationRequests}
            settings={settings}
            drawerOpen={customerDrawerOpen}
            onCloseDrawer={() => setCustomerDrawerOpen(false)}
            onOpenDeposit={() => setDepositModalOpen(true)}
            onOpenTransfer={() => setTransferModalOpen(true)}
            onOpenWithdrawal={() => setWithdrawalModalOpen(true)}
            onOpenTierUpgrade={() => setTierModalOpen(true)}
            onOpenReceipt={(tx) => setSelectedReceiptTx(tx)}
            onOpenNotifications={() => setNotificationsModalOpen(true)}
            onOpenSupport={() => setSupportModalOpen(true)}
            onLogout={handleLogout}
          />
        ) : (
          <HomePage
            onOpenAuth={handleOpenAuth}
            onOpenAbout={() => setAboutModalOpen(true)}
            onOpenSupport={() => setSupportModalOpen(true)}
            currentLang={currentLang}
            settings={settings}
          />
        )}
      </main>

      {/* Unified User & Admin Login / Registration Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setResetOobCode(null);
          setAuthPrefillInfo(null);
        }}
        initialMode={authInitialMode}
        resetOobCode={resetOobCode}
        prefillEmail={authPrefillEmail}
        prefillInfoMessage={authPrefillInfo}
        onSuccess={(user, adminRecord, role?: AuthRole) => {
          if (adminRecord) setActiveAdmin(adminRecord);
          if (user) {
            store.setCurrentUserId(user.uid);
            setCurrentUser(user);
          } else if (adminRecord) {
            store.setCurrentUserId(adminRecord.uid);
          }
          const isAdminRole =
            role === 'SUPER_ADMIN' ||
            role === 'ADMIN' ||
            Boolean(adminRecord) ||
            store.isCurrentUserAdmin() ||
            user?.role === 'admin';

          if (isAdminRole) {
            setAdminTier(adminRecord?.tier || store.getCurrentAdminTier() || 'tier1');
            setIsAdminMode(true);
            sessionStorage.setItem('aegis_management_active', 'true');
            sessionStorage.removeItem('aegis_active_tab');
          } else {
            setIsAdminMode(false);
            sessionStorage.removeItem('aegis_management_active');
            setActiveTab('dashboard');
            sessionStorage.setItem('aegis_active_tab', 'dashboard');
          }
        }}
      />

      {currentUser && (
        <>
          <DepositModal
            isOpen={depositModalOpen}
            onClose={() => setDepositModalOpen(false)}
            currentUser={currentUser}
            settings={settings}
          />

          <TransferModal
            isOpen={transferModalOpen}
            onClose={() => setTransferModalOpen(false)}
            currentUser={currentUser}
            settings={settings}
            onTransferSuccess={handleTransferCreated}
            onRequestSwiftCode={() => setSwiftModalOpen(true)}
          />

          <WithdrawalModal
            isOpen={withdrawalModalOpen}
            onClose={() => setWithdrawalModalOpen(false)}
            currentUser={currentUser}
            settings={settings}
            onWithdrawalSubmitted={handleWithdrawalCreated}
          />

          <TierUpgradeModal
            isOpen={tierModalOpen}
            onClose={() => setTierModalOpen(false)}
            currentUser={currentUser}
            settings={settings}
          />

          <NotificationsModal
            isOpen={notificationsModalOpen}
            onClose={() => setNotificationsModalOpen(false)}
            notifications={userNotifications}
            userId={currentUser.uid}
            currentUser={currentUser}
          />

          <SwiftCodeModal
            isOpen={swiftModalOpen}
            onClose={() => setSwiftModalOpen(false)}
            currentUser={currentUser}
            settings={settings}
          />
        </>
      )}

      {/* Receipts */}
      <TransactionReceiptModal
        transaction={selectedReceiptTx}
        onClose={() => setSelectedReceiptTx(null)}
      />

      {/* Support Modal */}
      <SupportModal
        isOpen={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
        currentUser={currentUser}
        onOpenAuth={() => {
          setSupportModalOpen(false);
          handleOpenAuth('login');
        }}
        userName={currentUser ? `${currentUser.fullName} ${currentUser.surname}` : undefined}
        accountNumber={currentUser?.accountNumber}
      />

      {/* About Modal */}
      <AboutModal isOpen={aboutModalOpen} onClose={() => setAboutModalOpen(false)} />

      {/* Live Support Chat (outside Admin Portal) */}
      {!(isAdminMode && canAccessAdmin) && (
        <LiveChatWidget
          currentUser={currentUser}
          onOpenAuth={() => handleOpenAuth('login')}
        />
      )}
    </div>
  );
}
