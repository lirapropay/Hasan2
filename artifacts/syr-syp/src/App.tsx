import React, { lazy, Suspense, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Switch, Route, useLocation, Router as WouterRouter, Redirect, Link } from 'wouter';
import { QueryClientProvider, QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { toast } from 'sonner';
import { TooltipProvider } from "@/components/ui/tooltip";
import { Moon, Sun, Menu, User, ArrowLeftRight, Home as HomeIcon, Gem, Coins, Settings, Shield, Info, LogOut, BarChart2, Bell, Wallet, Bitcoin, RefreshCw, Building2, Landmark, Store, ShieldX, Clock, Trash2, HelpCircle, MessageSquare, Timer, Heart } from 'lucide-react';
import { LandingSimCard } from '@/components/landing-sim-card';
import { useTheme } from "next-themes";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ThemeProvider } from "next-themes";
import { AppProvider, useApp } from '@/context/app-context';
import { VendorFollowProvider } from '@/context/vendor-follow-context';
import { Skeleton } from '@/components/ui/skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import { AuthProvider, useAuth, useUser } from '@/context/auth-context';
import { setAuthTokenGetter, setDeviceId, useGetExchangeRates, useGetProfile } from '@workspace/api-client-react';
import { setPrefsTokenGetter, loadPrefsFromServer } from '@/lib/user-prefs-sync';
import { GuestModal } from '@/components/guest-modal';
import { NotificationsPanel } from '@/components/notifications-panel';
import { AnimatedLogo } from '@/components/animated-logo';
import { OfflineBar } from '@/components/offline-bar';
import { VideoIntroSplash, shouldShowOnce, shouldShowPersistent, markPersistentShown } from '@/components/video-intro-splash';
import { LoadingSplash } from '@/components/loading-splash';

// ── شاشة صورة المقدمة ──────────────────────────────────────────────────────
function IntroImageSplash({ url, duration, onDone }: { url: string; duration: number; onDone: () => void }) {
  const doneRef = useRef(false);
  const finish = useCallback(() => { if (!doneRef.current) { doneRef.current = true; onDone(); } }, [onDone]);
  useEffect(() => { const t = setTimeout(finish, duration * 1000); return () => clearTimeout(t); }, [duration, finish]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }} className="fixed inset-0 z-[9999] bg-black flex items-center justify-center"
      onClick={finish}>
      <img src={url} alt="مقدمة" className="w-full h-full object-cover" />
    </motion.div>
  );
}
import { FloatingAiButton } from '@/components/floating-ai-button';
import { saveQueryToCache, loadCachedQueries } from '@/lib/offline-cache';

const ANIM_DONE = 1.0;

// ── Splash-skip: remember the last time the splash finished so tab restores
// (mobile kills the tab in background) don't show the 2.8 s loading screen again.
const LAST_ACTIVE_KEY = 'syp-last-active-at';
const SKIP_SPLASH_WITHIN_MS = 3 * 60 * 1000; // 3 minutes
function wasRecentlyActive(): boolean {
  try {
    const raw = localStorage.getItem(LAST_ACTIVE_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < SKIP_SPLASH_WITHIN_MS;
  } catch { return false; }
}
function markAppActive(): void {
  try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch {}
}

// Mark immediately on every page load/reload — before any splash logic runs.
// This ensures that even if the user closes the tab during the loading splash,
// the next restore will still recognise them as recently active.
markAppActive();

// Seed QueryClient with cached data for instant offline display
const cachedEntries = loadCachedQueries();
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Longer staleTime + no window-focus refetch prevents the jarring
      // "reload" flash that users see when returning to the tab after a few
      // seconds. Data is kept fresh by individual query refetchIntervals.
      staleTime: 5 * 60 * 1000,  // 5 minutes — fresh enough, no focus-flash
      gcTime: 10 * 60 * 1000,
      // On slow/offline connections: show cached data, retry in background
      retry: (failureCount, _error) => {
        if (!navigator.onLine) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false, // prevents mass-refetch on tab restore
      refetchOnMount: true,
      // Show stale cached data while revalidating
      placeholderData: (prev: unknown) => prev,
    },
  },
});

// Pre-populate cache with offline data
cachedEntries.forEach(({ queryKey, data }) => {
  queryClient.setQueryData(queryKey, data);
});

// Persist successful query results to localStorage for offline use
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'updated' && event.query.state.status === 'success') {
    saveQueryToCache(event.query.queryKey as unknown[], event.query.state.data);
  }
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const PageLoader = () => (
  <div className="flex flex-col gap-4 p-4">
    <Skeleton className="h-24 w-full rounded-xl" />
    <Skeleton className="h-20 w-full rounded-xl" />
    <Skeleton className="h-20 w-full rounded-xl" />
  </div>
);

const HomePage = lazy(() => import('./pages/home'));
const ConverterPage = lazy(() => import('./pages/converter'));
const MetalsPage = lazy(() => import('./pages/metals'));
const CurrenciesPage = lazy(() => import('./pages/currencies'));
const ProfilePage = lazy(() => import('./pages/profile'));
const CurrencyDetailPage = lazy(() => import('./pages/currency-detail'));
const GoldDetailPage = lazy(() => import('./pages/gold-detail'));
const MetalDetailPage = lazy(() => import('./pages/metal-detail'));
const SettingsPage = lazy(() => import('./pages/settings'));
const WalletPage = lazy(() => import('./pages/wallet'));
const MarketPage = lazy(() => import('./pages/market'));
const AlertsPage = lazy(() => import('./pages/alerts'));
const CryptoPage = lazy(() => import('./pages/crypto'));
const PrivacyPage = lazy(() => import('./pages/privacy'));
const AboutPage = lazy(() => import('./pages/about'));
const AdminPage = lazy(() => import('./pages/admin'));
const ServicesOnboardingPage = lazy(() => import('./pages/services-onboarding'));
const MarketEconomyPage = lazy(() => import('./pages/market-economy'));
const MembershipPage = lazy(() => import('./pages/membership'));
const SupportPage = lazy(() => import('./pages/support'));
const VendorDashboardPage = lazy(() => import('./pages/vendor-dashboard'));
const BusinessProfilePage = lazy(() => import('./pages/business-profile'));
const MarketPriceDetailPage = lazy(() => import('./pages/market-price-detail'));
const FollowingPage = lazy(() => import('./pages/following'));
const SignInPageLazy = lazy(() => import('./pages/sign-in'));
const SignUpPageLazy = lazy(() => import('./pages/sign-up'));
const ForgotPasswordPageLazy = lazy(() => import('./pages/forgot-password'));
const ResetPasswordPageLazy = lazy(() => import('./pages/reset-password'));
const PrivacyPolicyPageLazy = lazy(() => import('./pages/privacy-policy'));
const FaqPage = lazy(() => import('./pages/faq'));
const CompleteProfilePage = lazy(() => import('./pages/complete-profile'));
const VendorPublicPage = lazy(() => import('./pages/vendor-public'));

function DarkModeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <button type="button"
      dir="ltr"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={`relative w-12 h-6 rounded-full transition-colors duration-300 flex items-center flex-shrink-0 ${isDark ? 'bg-primary' : 'bg-gray-200'}`}
    >
      <span className={`absolute flex items-center justify-center w-5 h-5 rounded-full shadow-md bg-white transition-all duration-300 ${isDark ? 'translate-x-[26px]' : 'translate-x-[2px]'}`}>
        {isDark ? <Moon className="w-3 h-3 text-primary" /> : <Sun className="w-3 h-3 text-yellow-500" />}
      </span>
    </button>
  );
}

function NumberFormatToggle() {
  const { numberFormat, setNumberFormat } = useApp();
  const isArabic = numberFormat === 'arabic';
  return (
    <button type="button"
      dir="ltr"
      onClick={() => setNumberFormat(isArabic ? 'english' : 'arabic')}
      className={`relative w-14 h-6 rounded-full transition-colors duration-300 flex items-center flex-shrink-0 ${isArabic ? 'bg-primary' : 'bg-gray-200 dark:bg-gray-700'}`}
      title={isArabic ? 'تحويل للأرقام الإنجليزية' : 'تحويل للأرقام العربية'}
    >
      <span className={`absolute text-[8px] font-bold leading-none pointer-events-none select-none transition-all duration-300 ${isArabic ? 'left-1.5 text-white/70' : 'right-1.5 text-gray-400 dark:text-gray-500'}`}>
        {isArabic ? '١٢٣' : '123'}
      </span>
      <span className={`absolute flex items-center justify-center w-5 h-5 rounded-full shadow-md bg-white transition-all duration-300 text-[9px] font-black select-none ${isArabic ? 'translate-x-[34px] text-primary' : 'translate-x-[2px] text-gray-400 dark:text-gray-500'}`}>
        {isArabic ? '١' : '1'}
      </span>
    </button>
  );
}

function GreetingBar() {
  const { language } = useApp();
  const { user, isSignedIn, getToken } = useUser();
  const ar = language === 'ar';
  const h = new Date().getHours();
  const { data: profileData } = useQuery({
    queryKey: ['greeting-profile', user?.id],
    queryFn: async () => {
      const tok = await getToken();
      if (!tok) return null;
      const res = await fetch('/api/v2/profile', { headers: { Authorization: `Bearer ${tok}` } });
      if (!res.ok) return null;
      return res.json() as Promise<{ firstName?: string }>;
    },
    enabled: !!isSignedIn,
    staleTime: 0,
  });
  const profileFirstName = profileData?.firstName ?? '';

  const greeting = (() => {
    if (ar) {
      if (h >= 5 && h < 12) return 'صباح الخير';
      if (h >= 12 && h < 17) return 'طاب يومك';
      if (h >= 17 && h < 22) return 'مساء الخير';
      return 'طابت ليلتك';
    }
    if (h >= 5 && h < 12) return 'Good Morning';
    if (h >= 12 && h < 17) return 'Good Afternoon';
    if (h >= 17 && h < 22) return 'Good Evening';
    return 'Good Night';
  })();

  const isDay = h >= 5 && h < 17;
  const isEvening = h >= 17 && h < 22;
  const iconColor = isDay ? '#EAB308' : isEvening ? '#f59e0b' : '#818cf8';
  const WeatherIcon = isDay ? Sun : Moon;

  const firstName = isSignedIn
    ? ((user?.user_metadata?.first_name as string | undefined)
        || (user?.user_metadata?.full_name as string | undefined)?.split(' ')[0]
        || profileFirstName
        || '')
    : '';

  return (
    <div className="flex items-center gap-2">
      <motion.div
        animate={isDay ? { rotate: [0, 8, -8, 0] } : { scale: [1, 1.12, 1] }}
        transition={{ duration: isDay ? 5 : 3, repeat: Infinity, ease: 'easeInOut' }}
        className="flex-shrink-0"
      >
        <WeatherIcon className="w-5 h-5" style={{ color: iconColor }} />
      </motion.div>
      <div className="flex flex-col items-center leading-none gap-0.5">
        <span className="text-sm font-bold text-foreground">{greeting}</span>
        {firstName && (
          <span className="text-xs font-bold truncate max-w-[90px]" style={{ color: '#D20073' }} dir="rtl">
            {firstName}
          </span>
        )}
      </div>
    </div>
  );
}

function useVendorInfo() {
  const { getToken } = useAuth();
  const { isSignedIn } = useUser();
  const queryClient = useQueryClient();

  const { data: vendorData } = useQuery({
    queryKey: ['vendor-status', isSignedIn],
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        localStorage.removeItem('syp-vendor-biz');
        return { isVendor: false as const, businessName: '', isVendorActive: true, isVendorRestricted: false, restrictedUntil: null as string | null };
      }
      try {
        const res = await fetch('/api/vendor/profile', {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json() as { businessName: string; isActive?: boolean; isRestricted?: boolean; restrictedUntil?: string | null };
          const biz = data.businessName ?? '';
          localStorage.setItem('syp-vendor-biz', biz);
          localStorage.setItem('syp-vendor-active', String(data.isActive !== false));
          return { isVendor: true as const, businessName: biz, isVendorActive: data.isActive !== false, isVendorRestricted: data.isRestricted ?? false, restrictedUntil: data.restrictedUntil ?? null };
        } else {
          // On 403 (role not vendor yet) or 404 (profile not found), try email-based linking
          // This handles vendors approved without a pre-linked user_id
          try {
            const linkRes = await fetch('/api/vendor/link-by-email', {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              credentials: 'include',
            });
            if (linkRes.ok) {
              const linked = await linkRes.json() as { businessName?: string; isActive?: boolean; isRestricted?: boolean; restrictedUntil?: string | null };
              const biz = linked.businessName ?? '';
              localStorage.setItem('syp-vendor-biz', biz);
              localStorage.setItem('syp-vendor-active', String(linked.isActive !== false));
              return { isVendor: true as const, businessName: biz, isVendorActive: linked.isActive !== false, isVendorRestricted: linked.isRestricted ?? false, restrictedUntil: linked.restrictedUntil ?? null };
            }
          } catch { /* link failed */ }
          localStorage.removeItem('syp-vendor-biz');
          return { isVendor: false as const, businessName: '', isVendorActive: true, isVendorRestricted: false, restrictedUntil: null as string | null };
        }
      } catch {
        // Network error / server unreachable — never restore from localStorage here.
        // If vendor was deleted while the server was down, localStorage would be stale.
        // React Query's placeholderData keeps the previous UI state during transient restarts.
        return { isVendor: false as const, businessName: '', isVendorActive: true, isVendorRestricted: false, restrictedUntil: null as string | null };
      }
    },
    enabled: !!isSignedIn,
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
    const onApproved = () => {
      void queryClient.invalidateQueries({ queryKey: ['vendor-status'] });
    };
    const onDeleted = () => {
      void queryClient.invalidateQueries({ queryKey: ['vendor-status'] });
    };
    document.addEventListener('syp-vendor-approved', onApproved);
    document.addEventListener('syp-vendor-deleted', onDeleted);
    return () => {
      document.removeEventListener('syp-vendor-approved', onApproved);
      document.removeEventListener('syp-vendor-deleted', onDeleted);
    };
  }, [queryClient]);

  // While Clerk's auth state is still resolving (isSignedIn === undefined), don't
  // collapse straight to "not a vendor" — that causes a visible flash of the
  // membership-request button before flipping to the vendor dashboard button once
  // auth resolves. Fall back to the last-known cached vendor status instead, and
  // only commit to "not a vendor" once we're certain the user is signed out.
  const cachedIsVendor = !!localStorage.getItem('syp-vendor-biz');
  const isVendor = isSignedIn === false ? false : (vendorData?.isVendor ?? cachedIsVendor);
  const businessName = isSignedIn === false ? '' : (vendorData?.businessName ?? localStorage.getItem('syp-vendor-biz') ?? '');
  const isVendorActive = isSignedIn === false
    ? true
    : (vendorData?.isVendorActive ?? (localStorage.getItem('syp-vendor-active') !== 'false'));
  const isVendorRestricted = isSignedIn === false ? false : (vendorData?.isVendorRestricted ?? false);
  const restrictedUntil = isSignedIn === false ? null : (vendorData?.restrictedUntil ?? null);

  return { isVendor, businessName, isVendorActive, isVendorRestricted, restrictedUntil };
}

function getUnreadAdminMsgCount(userId: string): number {
  try {
    const lastSeen = parseInt(localStorage.getItem('syp-support-last-seen') ?? '0', 10);
    const raw = localStorage.getItem(`syp-conv-${userId}`);
    if (!raw) return 0;
    const conv = JSON.parse(raw) as { msgs?: { role: string; timestamp: number }[] };
    if (!conv?.msgs) return 0;
    return conv.msgs.filter(m => m.role === 'admin' && m.timestamp > lastSeen).length;
  } catch { return 0; }
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center gap-3 px-5 py-3 w-full text-right transition-colors text-sm hover:bg-secondary/60 ${active ? 'text-[#D20073] font-bold bg-[#D20073]/5' : 'font-medium text-neutral-900 dark:text-white/90'}`}>
      {icon}
      <span className="flex-1">{label}</span>
      {active && <span className="w-1.5 h-1.5 rounded-full bg-[#D20073] flex-shrink-0" />}
    </button>
  );
}

function Header() {
  const { signOut } = useAuth();
  const { t } = useApp();
  const [location, navigate] = useLocation();
  const strippedLoc = stripBase(location);
  const { isSignedIn, user } = useUser();
  const { isVendor, businessName, isVendorActive, isVendorRestricted, restrictedUntil } = useVendorInfo();
  const [showSuspendedModal, setShowSuspendedModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasPendingVendorApp, setHasPendingVendorApp] = useState(
    () => !!localStorage.getItem('syp-vendor-app-submitted')
  );
  // Clear pending flag once vendor is approved; sync when membership page sets it
  useEffect(() => {
    if (isVendor) {
      localStorage.removeItem('syp-vendor-app-submitted');
      setHasPendingVendorApp(false);
    }
  }, [isVendor]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'syp-vendor-app-submitted') setHasPendingVendorApp(!!e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // Clear pending flag when a vendor-rejection notification arrives so the user can re-apply
  useEffect(() => {
    const onNotif = (e: Event) => {
      const data = (e as CustomEvent).detail as { category?: string; type?: string } | undefined;
      if (data?.category === 'vendors' && data?.type === 'warning') {
        localStorage.removeItem('syp-vendor-app-submitted');
        setHasPendingVendorApp(false);
      }
    };
    document.addEventListener('syp-notification', onNotif);
    return () => document.removeEventListener('syp-notification', onNotif);
  }, []);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestFeature, setGuestFeature] = useState('');
  const [unreadSupport, setUnreadSupport] = useState(0);

  useEffect(() => {
    if (!isSignedIn || !user?.id) { setUnreadSupport(0); return; }
    const update = () => setUnreadSupport(getUnreadAdminMsgCount(user.id));
    update();
    const iv = setInterval(update, 5000);
    const onNotif = () => setTimeout(update, 500);
    document.addEventListener('syp-notification', onNotif);
    return () => { clearInterval(iv); document.removeEventListener('syp-notification', onNotif); };
  }, [isSignedIn, user?.id]);

  function guardedNavigate(path: string, feature: string) {
    if (!isSignedIn) {
      setGuestFeature(feature);
      setShowGuestModal(true);
    } else {
      navigate(path);
    }
  }

  function isActivePath(path: string) {
    return strippedLoc === path || strippedLoc.startsWith(path + '/');
  }

  function menuItemClass(path: string) {
    const active = isActivePath(path);
    return `flex items-center gap-2 ${active ? 'text-[#D20073] font-bold bg-[#D20073]/8' : ''}`;
  }

  return (
    <>
      <header
        dir="ltr"
        className="fixed top-0 left-0 right-0 h-14 bg-card border-b z-50 px-3 flex items-center justify-between"
      >
        <div className="flex items-center flex-shrink-0">
          <DarkModeToggle />
        </div>

        <div className="flex-1 flex justify-center">
          <GreetingBar />
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <NumberFormatToggle />
          <NotificationsPanel />
          <Button variant="ghost" size="icon" className="rounded-full w-10 h-10 flex-shrink-0" onClick={() => setMenuOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent side="right" className="w-80 p-0 flex flex-col overflow-hidden" dir="rtl">
              {/* رأس القائمة — شعار متحرك في المنتصف فقط */}
              <div className="flex flex-col items-center justify-center px-4 py-5 border-b border-border bg-card flex-shrink-0">
                <AnimatedLogo fontSize="22px" />
              </div>
              {/* العناصر */}
              <nav className="flex-1 overflow-y-auto py-2 flex flex-col" style={{ scrollbarWidth: 'none' }}>
                {/* لوحة الأسعار */}
                <NavItem icon={<BarChart2 className="w-4 h-4 flex-shrink-0" />} label={t('marketDashboard')}
                  active={isActivePath('/app/market')} onClick={() => { navigate('/app/market'); setMenuOpen(false); }} />

                {/* قريباً */}
                <div className="flex items-center gap-3 px-5 py-3 text-sm text-neutral-600 dark:text-white/60 font-medium cursor-default select-none">
                  <Landmark className="w-4 h-4 flex-shrink-0" />
                  <span className="flex-1 text-sm">الأسواق والاقتصاد</span>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.5 rounded-full">قريباً</span>
                </div>

                {/* حالة التاجر */}
                {isVendor && isVendorActive && !isVendorRestricted && (
                  <button type="button"
                    onClick={() => { navigate('/app/vendor'); setMenuOpen(false); }}
                    className={`flex items-center gap-3 px-5 py-3 w-full text-right transition-colors text-sm hover:bg-blue-50 dark:hover:bg-blue-900/10 text-blue-600 dark:text-blue-400 ${isActivePath('/app/vendor') ? 'font-bold bg-blue-50 dark:bg-blue-900/10' : 'font-medium'}`}>
                    <Store className="w-4 h-4 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="flex-1 truncate">{`لوحة تحكم / ${businessName}`}</span>
                    {isActivePath('/app/vendor') && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 flex-shrink-0" />}
                  </button>
                )}
                {isVendor && isVendorActive && isVendorRestricted && (
                  <button type="button" onClick={() => { navigate('/app/vendor'); setMenuOpen(false); }}
                    className="flex items-center gap-3 px-5 py-3 w-full text-right hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors">
                    <Timer className="w-4 h-4 flex-shrink-0 text-amber-500" />
                    <span className="flex-1 text-xs text-amber-600 dark:text-amber-400 font-bold leading-tight">
                      تم تقييد حساب النشاط مؤقتاً
                      {restrictedUntil && (
                        <span className="block text-[10px] font-normal text-amber-500/80 mt-0.5">
                          حتى {new Date(restrictedUntil).toLocaleDateString('ar-SY')}
                        </span>
                      )}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                  </button>
                )}
                {isVendor && !isVendorActive && (
                  <button type="button" onClick={() => { setShowSuspendedModal(true); setMenuOpen(false); }}
                    className="flex items-center gap-3 px-5 py-3 w-full text-right hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors">
                    <ShieldX className="w-4 h-4 flex-shrink-0 text-red-500" />
                    <span className="flex-1 text-xs text-red-500 font-bold">تم إيقاف حساب النشاط</span>
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
                  </button>
                )}
                {!isVendor && !hasPendingVendorApp && (
                  <button type="button"
                    onClick={() => { guardedNavigate('/app/membership', 'طلب عضوية الإعلان عن الأسعار'); setMenuOpen(false); }}
                    className="flex items-center gap-3 px-5 py-3 w-full text-right transition-colors text-sm hover:bg-blue-50 dark:hover:bg-blue-900/10 text-blue-600 dark:text-blue-400 font-medium">
                    <Building2 className="w-4 h-4 flex-shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="flex-1">طلب عضوية الإعلان عن الأسعار</span>
                  </button>
                )}
                {!isVendor && hasPendingVendorApp && (
                  <div className="flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground cursor-default select-none opacity-70">
                    <Building2 className="w-4 h-4 flex-shrink-0 text-amber-500" />
                    <span className="flex-1 text-xs text-amber-600 dark:text-amber-400 font-medium leading-tight">طلبك قيد المراجعة</span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                  </div>
                )}

                <NavItem icon={<Bitcoin className="w-4 h-4 flex-shrink-0" />} label={t('cryptoCurrencies')}
                  active={isActivePath('/app/crypto')} onClick={() => { navigate('/app/crypto'); setMenuOpen(false); }} />
                <NavItem icon={<Bell className="w-4 h-4 flex-shrink-0" />} label={t('priceAlerts')}
                  active={isActivePath('/app/alerts')} onClick={() => { guardedNavigate('/app/alerts', t('priceAlerts')); setMenuOpen(false); }} />
                {isSignedIn && (
                  <NavItem icon={<Heart className="w-4 h-4 flex-shrink-0" />} label="المتابعات"
                    active={isActivePath('/app/following')} onClick={() => { navigate('/app/following'); setMenuOpen(false); }} />
                )}
                <NavItem icon={<Wallet className="w-4 h-4 flex-shrink-0" />} label={t('wallet')}
                  active={isActivePath('/app/wallet')} onClick={() => { guardedNavigate('/app/wallet', t('wallet')); setMenuOpen(false); }} />
                <NavItem icon={<Settings className="w-4 h-4 flex-shrink-0" />} label={t('settings')}
                  active={isActivePath('/app/settings')} onClick={() => { navigate('/app/settings'); setMenuOpen(false); }} />

                {/* فاصل */}
                <div className="my-2 border-t border-border/60" />

                <NavItem icon={<Shield className="w-4 h-4 flex-shrink-0" />} label={t('privacy')}
                  active={isActivePath('/app/privacy')} onClick={() => { navigate('/app/privacy'); setMenuOpen(false); }} />
                <NavItem icon={<HelpCircle className="w-4 h-4 flex-shrink-0" />} label="الأسئلة الشائعة"
                  active={isActivePath('/app/faq')} onClick={() => { navigate('/app/faq'); setMenuOpen(false); }} />
                <button type="button" onClick={() => { navigate('/app/support'); setMenuOpen(false); }}
                  className={`flex items-center gap-3 px-5 py-3 w-full text-right hover:bg-secondary/60 transition-colors text-sm ${isActivePath('/app/support') ? 'text-[#D20073] font-bold bg-[#D20073]/5' : 'font-medium text-neutral-900 dark:text-white/90'}`}>
                  <MessageSquare className="w-4 h-4 flex-shrink-0" />
                  <span className="flex-1">مركز الدعم</span>
                  {unreadSupport > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white bg-[#D20073] leading-none flex-shrink-0">
                      {unreadSupport > 9 ? '9+' : unreadSupport}
                    </span>
                  )}
                </button>
                <NavItem icon={<Info className="w-4 h-4 flex-shrink-0" />} label={t('about')}
                  active={isActivePath('/app/about')} onClick={() => { navigate('/app/about'); setMenuOpen(false); }} />

                {isSignedIn && (
                  <>
                    <div className="my-2 border-t border-border/60" />
                    <button type="button" onClick={() => { signOut(); setMenuOpen(false); }}
                      className="flex items-center gap-3 px-5 py-3 w-full text-right text-destructive hover:bg-destructive/5 transition-colors text-sm">
                      <LogOut className="w-4 h-4 flex-shrink-0" />
                      <span>{t('signOut')}</span>
                    </button>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <GuestModal open={showGuestModal} onClose={() => setShowGuestModal(false)} feature={guestFeature} />

      {/* Vendor Suspended Modal */}
      <AnimatePresence>
        {showSuspendedModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => setShowSuspendedModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 20 }}
              className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border"
              dir="rtl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <ShieldX className="w-8 h-8 text-red-500" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-red-500 mb-2">تم إيقاف حساب النشاط</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    تم إيقاف حساب النشاط الخاص بك من قِبَل إدارة المنصة.
                    <br /><br />
                    لمعرفة السبب والطعن بالقرار، تواصل مع فريق الدعم.
                  </p>
                </div>
                <div className="flex flex-col gap-2 w-full">
                  <Button
                    className="w-full font-bold rounded-xl gap-2"
                    style={{ background: 'linear-gradient(135deg, #D20073, #a8005a)' }}
                    onClick={() => {
                      try { localStorage.setItem('syp-support-prefill', 'فتح تذكرة دعم'); } catch {}
                      setShowSuspendedModal(false);
                      navigate('/app/support');
                    }}
                  >
                    <MessageSquare className="w-4 h-4" />
                    تواصل مع فريق الدعم
                  </Button>
                  <Button variant="outline" className="w-full font-bold rounded-xl" onClick={() => setShowSuspendedModal(false)}>
                    إغلاق
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function BottomNav() {
  const [location] = useLocation();
  const strippedLoc = stripBase(location);
  const { t } = useApp();
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const obs = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const navItems = [
    { path: '/app/profile', icon: User, label: t('profile') },
    { path: '/app/converter', icon: ArrowLeftRight, label: t('converter') },
    { path: '/app/home', icon: HomeIcon, label: t('home'), isMain: true },
    { path: '/app/metals', icon: Gem, label: t('metals') },
    { path: '/app/currencies', icon: Coins, label: t('currencies') },
  ];

  const isActiveNav = (path: string) =>
    strippedLoc === path || strippedLoc.startsWith(path + '/');

  const isInAppSection = strippedLoc.startsWith('/app/');
  if (!isInAppSection) return null;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border/60"
      style={{ boxShadow: '0 -4px 20px rgba(0,0,0,0.07)' }}
    >
      <div className="flex items-end h-16 max-w-md mx-auto px-1">
        {navItems.map((item) => {
          const isActive = isActiveNav(item.path);
          const Icon = item.icon;

          if (item.isMain) {
            return (
              <Link
                key={item.path}
                href={item.path}
                className="flex-1 flex flex-col items-center justify-end pb-2"
              >
                <motion.div
                  whileTap={{ scale: 0.88 }}
                  className="w-12 h-12 -mt-4 rounded-2xl flex items-center justify-center bg-primary"
                  style={{ boxShadow: '0 6px 20px rgba(0,60,50,0.45)' }}
                >
                  <Icon className="w-5 h-5 text-white" strokeWidth={2} />
                </motion.div>
              </Link>
            );
          }

          return (
            <Link
              key={item.path}
              href={item.path}
              className="flex-1 flex flex-col items-center justify-end pb-1.5 gap-1"
            >
              <motion.div
                className="relative flex items-center justify-center rounded-xl transition-all duration-200"
                style={{
                  width: 42,
                  height: 34,
                  background: isActive ? 'rgba(210,0,115,0.11)' : 'transparent',
                }}
                whileTap={{ scale: 0.82 }}
              >
                <Icon
                  style={{
                    width: 20,
                    height: 20,
                    color: isActive ? '#D20073' : (isDark ? '#f1f5f9' : '#1a1a1a'),
                    strokeWidth: isActive ? 2.5 : 1.8,
                  }}
                />
                {isActive && (
                  <motion.div
                    layoutId="nav-pill-indicator"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2"
                    style={{ width: 18, height: 3, borderRadius: 2, background: '#D20073' }}
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
              </motion.div>
              <span
                className="text-[10px] leading-none font-semibold"
                style={{ color: isActive ? '#D20073' : (isDark ? '#f1f5f9' : '#1a1a1a') }}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/* ── Redirect to complete-profile if profile is incomplete ─────── */
function ProfileCompletionGuard() {
  const { isSignedIn, isLoaded } = useUser();
  const [location, navigate] = useLocation();
  const { data: profile, isLoading, isFetching } = useGetProfile({
    query: { queryKey: ['profile', 'guard'], enabled: !!isSignedIn, refetchOnWindowFocus: false, staleTime: 0 },
  });
  useEffect(() => {
    // Never redirect while data is loading/refetching (prevents stale-cache redirect after profile update)
    if (!isLoaded || isLoading || isFetching || !isSignedIn) return;
    // Safety: don't redirect if already on complete-profile
    if (location.includes('complete-profile')) return;
    const p = profile as unknown as { profileCompleted?: boolean } | undefined;
    if (p && p.profileCompleted === false) {
      navigate('/app/complete-profile');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isLoading, isFetching, isSignedIn, profile]);
  return null;
}

function AppShell({ children }: { children: React.ReactNode }) {
  // Keep the "recently active" flag fresh so tab restores skip the splash
  useEffect(() => {
    markAppActive();
    const iv = setInterval(markAppActive, 30_000);
    return () => clearInterval(iv);
  }, []);
  return (
    <div className="min-h-screen bg-background pb-16 pt-14">
      <Header />
      <OfflineBar />
      <main className="p-4 max-w-md mx-auto w-full">
        <Suspense fallback={<PageLoader />}>{children}</Suspense>
      </main>
      <BottomNav />
    </div>
  );
}

/* ── Live exchange-rate ticker ────────────────────────────────────── */
const TICKER_FALLBACK = [
  { code: 'USD', flag: '🇺🇸', rate: 13500, change:  0.00 },
  { code: 'EUR', flag: '🇪🇺', rate: 14800, change:  0.00 },
  { code: 'TRY', flag: '🇹🇷', rate:   355, change:  0.00 },
  { code: 'GBP', flag: '🇬🇧', rate: 17100, change:  0.00 },
  { code: 'AED', flag: '🇦🇪', rate:  3675, change:  0.00 },
];

interface TickerRow { code: string; flag: string; rate: number; change: number }

function CurrencyTickerBoard() {
  const { data: ratesData } = useGetExchangeRates();

  const baseRows = useMemo<TickerRow[]>(() => {
    const api = ratesData as unknown as { rates?: Record<string, number>; usd_to_syp?: number; try_to_syp?: number } | undefined;
    const usd = api?.usd_to_syp;
    const fx  = api?.rates;
    if (!usd || !fx) return TICKER_FALLBACK.map(r => ({ ...r }));
    return [
      { code: 'USD', flag: '🇺🇸', rate: Math.round(usd),                                                    change: 0 },
      { code: 'EUR', flag: '🇪🇺', rate: Math.round(fx['EUR'] ? usd / fx['EUR'] : 14800),                    change: 0 },
      { code: 'TRY', flag: '🇹🇷', rate: Math.round(api?.try_to_syp ?? (fx['TRY'] ? usd / fx['TRY'] : 355)), change: 0 },
      { code: 'GBP', flag: '🇬🇧', rate: Math.round(fx['GBP'] ? usd / fx['GBP'] : 17100),                    change: 0 },
      { code: 'AED', flag: '🇦🇪', rate: Math.round(fx['AED'] ? usd / fx['AED'] : 3675),                     change: 0 },
    ];
  }, [ratesData]);

  const [perturbations, setPerturbations] = useState<number[]>(() => TICKER_FALLBACK.map(() => 0));
  const [flash, setFlash] = useState<{ idx: number; dir: 'up' | 'down' } | null>(null);

  const rows = useMemo<TickerRow[]>(() =>
    baseRows.map((row, i) => ({
      ...row,
      rate: Math.round(row.rate * (1 + (perturbations[i] ?? 0))),
      change: parseFloat((row.change + (perturbations[i] ?? 0) * 100).toFixed(2)),
    })),
    [baseRows, perturbations]
  );

  useEffect(() => {
    const iv = setInterval(() => {
      const i = Math.floor(Math.random() * TICKER_FALLBACK.length);
      const factor = (Math.random() - 0.47) * 0.003;
      setPerturbations(prev => prev.map((p, idx) => idx !== i ? p : p + factor));
      setFlash({ idx: i, dir: factor >= 0 ? 'up' : 'down' });
      setTimeout(() => setFlash(null), 650);
    }, 1800);
    return () => clearInterval(iv);
  }, []);

  return (
    <motion.div
      className="w-full max-w-xs rounded-2xl overflow-hidden shadow-lg border border-border bg-card"
      initial={{ opacity: 0, y: 24, scale: 0.93 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex items-center gap-2 px-4 py-3 bg-primary rounded-t-2xl">
        <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
        <span className="text-xs font-bold text-white tracking-wide">أسعار الصرف · LiraPro</span>
        <div className="flex items-center gap-1 mr-auto">
          <span className="text-[10px] text-white/50">ل.س</span>
          <RefreshCw className="w-3 h-3 text-white/40" style={{ animation: 'spin 4s linear infinite' }} />
        </div>
      </div>

      <div className="divide-y divide-border/30">
        {rows.map((row, i) => {
          const isFlashing = flash?.idx === i;
          const isUp = row.change >= 0;
          return (
            <motion.div
              key={row.code}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 + i * 0.09, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 px-4 py-2.5 transition-colors duration-300"
              style={{
                background: isFlashing
                  ? flash?.dir === 'up' ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.07)'
                  : 'transparent',
              }}
            >
              <span className="text-base flex-shrink-0">{row.flag}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-foreground" dir="ltr">{row.code}/SYP</p>
              </div>
              <motion.span
                key={row.rate}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="font-bold text-sm tabular-nums text-primary"
                dir="ltr"
              >
                {row.rate.toLocaleString()}
              </motion.span>
              <div
                className="flex items-center gap-0.5 text-[11px] font-bold w-14 justify-end flex-shrink-0"
                style={{ color: isUp ? '#16a34a' : '#ef4444' }}
              >
                <motion.span
                  animate={{ y: isUp ? [-1.5, 1.5] : [1.5, -1.5] }}
                  transition={{ duration: 0.9, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                >
                  {isUp ? '▲' : '▼'}
                </motion.span>
                <span dir="ltr">{Math.abs(row.change).toFixed(2)}%</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="px-4 py-2 flex items-center gap-1.5 bg-muted/50">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
        <span className="text-[10px] text-muted-foreground font-medium">محاكاة العرض الفعلي</span>
      </div>
    </motion.div>
  );
}

/* ── Services Feature Card ──────────────────────────────────────── */
const SERVICES_FEATURES_AR = [
  'حجز المواعيد في العيادات والمشافي',
  'التسوق من المحلات والنشاطات القريبة منك',
  'عرض الخدمات المحلية المتاحة قريباً منك',
  'متابعة الأسعار اليومية من التجار المحليين',
  'الوصول السريع لأسواق منطقتك',
];

function ServicesFeatureCard() {
  return (
    <div className="w-full max-w-xs rounded-2xl overflow-hidden shadow-lg relative border border-primary/25 bg-background">
      <div className="relative z-10 flex items-center gap-2 px-4 py-3 bg-primary">
        <Store className="w-4 h-4 text-white" />
        <span className="text-xs font-bold text-white tracking-wide">الخدمات المحلية</span>
        <span className="mr-auto text-[10px] text-white/70 font-semibold">قريباً</span>
      </div>
      <div className="relative z-10 p-4 flex flex-col gap-2.5">
        {SERVICES_FEATURES_AR.map((f, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05 + i * 0.08 }}
            className="flex items-start gap-2"
          >
            <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 bg-primary" />
            <span className="text-xs leading-snug text-foreground/70">{f}</span>
          </motion.div>
        ))}
      </div>
      <div className="relative z-10 px-4 py-2.5 bg-primary/6">
        <p className="text-[10px] font-bold text-center text-primary">
          اضغط "الخدمات المحلية" في الصفحة الرئيسية لمزيد من التفاصيل
        </p>
      </div>
    </div>
  );
}

/* ── ISP Feature Card ────────────────────────────────────────────── */
const ISP_FEATURES_AR = [
  'إنشاء حساب مزود خدمة احترافي',
  'إدارة قائمة عملائك ومتابعتهم',
  'تلقّي إشعارات الحجز والطلبات فورياً',
  'متابعة الإيرادات والمعاملات المالية',
  'لوحة تحكم متكاملة لإدارة أعمالك',
];

function ISPFeatureCard() {
  return (
    <div className="w-full max-w-xs rounded-2xl overflow-hidden shadow-lg border border-primary/25 bg-background">
      <div className="flex items-center gap-2 px-4 py-3 bg-primary">
        <Building2 className="w-4 h-4 text-white" />
        <span className="text-xs font-bold text-white tracking-wide">مزودو الخدمات والأعمال</span>
        <span className="mr-auto text-[10px] text-white/60">قريباً ✨</span>
      </div>
      <div className="p-4 flex flex-col gap-2.5">
        {ISP_FEATURES_AR.map((f, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05 + i * 0.08 }}
            className="flex items-start gap-2"
          >
            <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 bg-primary" />
            <span className="text-xs leading-snug text-foreground/70">{f}</span>
          </motion.div>
        ))}
      </div>
      <div className="px-4 py-2.5 bg-primary/6">
        <p className="text-[10px] font-bold text-center text-primary">
          قريباً — ترقّب الإطلاق!
        </p>
      </div>
    </div>
  );
}

/* ── Welcome Screen ──────────────────────────────────────────────── */
function Welcome() {
  const { t, language } = useApp();
  const [cardIdx, setCardIdx] = useState(0);
  const isFirstRef = React.useRef(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(() => {
    try { return localStorage.getItem('syp-privacy-accepted') === 'true'; } catch { return false; }
  });
  const [, navigate] = useLocation();

  useEffect(() => {
    const delay = isFirstRef.current ? 5000 : 4000;
    const timer = setTimeout(() => {
      isFirstRef.current = false;
      setCardIdx(prev => (prev + 1) % 4);
    }, delay);
    return () => clearTimeout(timer);
  }, [cardIdx]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background" dir="rtl">

      {/* Brand heading */}
      <motion.div
        className="mb-5 flex justify-center"
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="rounded-2xl px-5 py-3 flex flex-col items-center border border-gray-100 dark:border-primary/40 shadow-sm bg-white dark:bg-card">
          <AnimatedLogo fontSize="clamp(1.2rem, 5vw, 1.6rem)" />
        </div>
      </motion.div>

      {/* Card carousel */}
      <div className="w-full flex flex-col items-center gap-3 mb-5">
        <div style={{ height: '290px', position: 'relative' }} className="w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={cardIdx}
              initial={{ rotateY: -90, opacity: 0, x: -20 }}
              animate={{ rotateY: 0, opacity: 1, x: 0 }}
              exit={{ rotateY: 90, opacity: 0, x: 20 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex items-center justify-center"
              style={{ perspective: '1000px' }}
            >
              {cardIdx === 0 && <LandingSimCard />}
              {cardIdx === 1 && <CurrencyTickerBoard />}
              {cardIdx === 2 && <ServicesFeatureCard />}
              {cardIdx === 3 && <ISPFeatureCard />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Dots */}
        <div className="flex items-center gap-2 mt-1">
          {[0, 1, 2, 3].map(i => (
            <motion.button
              key={i}
              onClick={() => setCardIdx(i)}
              animate={{ width: i === cardIdx ? 22 : 8 }}
              transition={{ duration: 0.3 }}
              className="h-2 rounded-full cursor-pointer"
              style={{
                background: i === cardIdx ? 'hsl(var(--primary))' : '#D20073',
                opacity: i === cardIdx ? 1 : 0.35,
              }}
            />
          ))}
        </div>
      </div>

      {/* Welcome text — green */}
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: ANIM_DONE }}
        className="text-lg font-black mb-1 text-center text-primary"
      >
        {language === 'ar' ? (
          <>أهلاً بك في <span style={{ fontFamily: "'Orbitron', sans-serif", fontWeight: 900, fontSize: '1.05em', letterSpacing: '0.03em' }}>LiraPro</span></>
        ) : (
          <>Welcome to <span style={{ fontFamily: "'Orbitron', sans-serif", fontWeight: 900, fontSize: '1.05em' }}>LiraPro</span></>
        )}
      </motion.p>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: ANIM_DONE + 0.12 }}
        className="text-sm font-semibold mb-0.5 text-center leading-relaxed px-4 text-primary"
      >
        {t('welcomeSubtitle')}
      </motion.p>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: ANIM_DONE + 0.22 }}
        className="text-sm font-semibold mb-5 text-center leading-relaxed px-4 text-primary"
      >
        {t('welcomeSubtitle2')}
      </motion.p>

      {/* Buttons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: ANIM_DONE + 0.15 }}
        className="flex flex-col gap-3 w-full max-w-xs"
      >
        <Link href="/sign-in" className="w-full">
          <Button className="w-full h-12 bg-primary text-primary-foreground hover:bg-primary/90" size="lg">{t('signIn')}</Button>
        </Link>
        {/* إنشاء حساب — same card style as guest button */}
        <div className="w-full rounded-2xl overflow-hidden" style={{ border: '2px solid hsl(var(--primary) / 0.55)', background: 'hsl(var(--primary) / 0.04)' }}>
          <button
            type="button"
            onClick={() => navigate('/sign-up')}
            className="w-full h-12 font-bold text-sm transition-colors hover:bg-primary/10 active:bg-primary/15"
            style={{ color: 'hsl(var(--primary))' }}
          >
            {t('signUp')}
          </button>
        </div>

        {/* Guest button — green bordered card */}
        <div className="w-full rounded-2xl overflow-hidden" style={{ border: '2px solid hsl(var(--primary) / 0.55)', background: 'hsl(var(--primary) / 0.04)' }}>
          <button
            type="button"
            onClick={() => navigate('/app/home')}
            className="w-full h-12 font-bold text-sm transition-colors hover:bg-primary/10 active:bg-primary/15"
            style={{ color: 'hsl(var(--primary))' }}
          >
            {t('guestMode')}
          </button>
        </div>

        {/* Privacy consent */}
        <label className="flex items-start gap-2.5 cursor-pointer select-none mt-1 px-1">
          <div className="relative flex-shrink-0 mt-0.5">
            <input
              type="checkbox"
              className="sr-only"
              checked={privacyAccepted}
              onChange={e => {
                setPrivacyAccepted(e.target.checked);
                try { localStorage.setItem('syp-privacy-accepted', e.target.checked ? 'true' : 'false'); } catch {}
              }}
            />
            <div
              className="w-[18px] h-[18px] rounded border-2 flex items-center justify-center transition-colors pointer-events-none"
              style={{
                borderColor: privacyAccepted ? 'hsl(var(--primary))' : '#bbb',
                background: privacyAccepted ? 'hsl(var(--primary))' : 'transparent',
              }}
            >
              {privacyAccepted && (
                <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                  <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </div>
          </div>
          <span className="text-[11px] text-muted-foreground leading-relaxed">
            {language === 'ar' ? (
              <>بالمتابعة، فإنك توافق على شروط الاستخدام و{' '}
                <button type="button" onClick={e => { e.stopPropagation(); navigate('/privacy-policy'); }}
                  className="font-bold underline" style={{ color: 'hsl(var(--primary))' }}>
                  سياسة الخصوصية
                </button>
              </>
            ) : (
              <>By continuing, you agree to our Terms of Service and{' '}
                <button type="button" onClick={e => { e.stopPropagation(); navigate('/privacy-policy'); }}
                  className="font-bold underline" style={{ color: 'hsl(var(--primary))' }}>
                  Privacy Policy
                </button>
              </>
            )}
          </span>
        </label>
      </motion.div>
    </div>
  );
}

function VendorAwareRedirect() {
  const { getToken } = useAuth();
  const [, navigate] = useLocation();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch('/api/vendor/profile', { headers, credentials: 'include' });
        if (!cancelled && res.ok) {
          // If the vendor account is suspended, go to home — not back to /app/vendor.
          // Sending suspended vendors to /app/vendor creates an infinite redirect loop
          // because the dashboard immediately redirects them away once they've seen the notice.
          const profile = await res.json() as { isActive?: boolean; id?: number | string };
          const suspendKey = profile?.id ? `syp-vendor-suspended-${profile.id}` : null;
          const alreadySeenSuspension = suspendKey
            ? (() => { try { return !!localStorage.getItem(suspendKey); } catch { return false; } })()
            : false;

          if (!cancelled) {
            if (profile?.isActive === false && alreadySeenSuspension) {
              // Suspension notice already shown — stay on home, don't loop back to vendor
              navigate('/app/home');
            } else {
              navigate('/app/vendor');
            }
          }
          setChecked(true);
          return;
        }

        const linkRes = await fetch('/api/vendor/link-by-email', {
          method: 'POST',
          headers,
          credentials: 'include',
        });
        if (!cancelled) {
          navigate(linkRes.ok ? '/app/vendor' : '/app/home');
        }
      } catch {
        if (!cancelled) navigate('/app/home');
      }
      if (!cancelled) setChecked(true);
    })();
    return () => { cancelled = true; };
  }, [getToken, navigate]);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }
  return null;
}

function HomeRedirect() {
  const { isLoaded, isSignedIn } = useUser();
  // Skip the 2.8-second loading splash if the user was active recently (tab restore scenario)
  const skipSplash = wasRecentlyActive();
  const [showLoading, setShowLoading] = useState(!skipSplash);
  const [preloaded, setPreloaded] = useState<{ onceUrl?: string; persistentUrl?: string } | null>(skipSplash ? {} : null);
  // null = لا توجد صورة، object = توجد صورة، undefined = لا يزال ينتظر نتائج LoadingSplash
  const [introImage, setIntroImage] = useState<{ url: string; duration: number } | null | undefined>(skipSplash ? null : undefined);
  const [phase, setPhase] = useState<'checking' | 'once' | 'persistent' | 'done'>('checking');

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      // If the user was active recently (tab restore), skip the persistent splash
      // entirely — they already saw it during this session.
      setPhase(!skipSplash && shouldShowPersistent() ? 'persistent' : 'done');
    } else {
      if (shouldShowOnce()) setPhase('once');
      else if (!skipSplash && shouldShowPersistent()) setPhase('persistent');
      else setPhase('done');
    }
  }, [isLoaded, isSignedIn, skipSplash]);

  // شاشة التحميل تظهر دائماً أولاً — تُحمِّل البيانات مسبقاً ثم تُبلّغنا
  if (showLoading) {
    return (
      <AnimatePresence>
        <LoadingSplash key="splash" onDone={(data) => {
          markAppActive();
          setPreloaded({ onceUrl: data.onceUrl, persistentUrl: data.persistentUrl });
          if (data.introImageUrl) {
            setIntroImage({ url: data.introImageUrl, duration: data.introImageDuration ?? 4 });
          } else {
            setIntroImage(null);
          }
          setShowLoading(false);
        }} />
      </AnimatePresence>
    );
  }

  // انتظر حتى تعرف LoadingSplash وجود صورة مقدمة أم لا
  if (introImage === undefined) return null;

  // عرض صورة المقدمة إن وُجدت
  if (introImage !== null) {
    return (
      <AnimatePresence>
        <IntroImageSplash key="intro-img" url={introImage.url} duration={introImage.duration}
          onDone={() => setIntroImage(null)} />
      </AnimatePresence>
    );
  }

  // When splash was skipped (quick restore) show a minimal spinner while Clerk/auth loads
  // instead of a blank screen which looks like a reload to the user
  if (phase === 'checking') return (
    <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-background">
      <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
    </div>
  );

  if (phase === 'once') {
    return <VideoIntroSplash type="once" preloadedUrl={preloaded?.onceUrl} onDone={() => {
      setPhase(shouldShowPersistent() ? 'persistent' : 'done');
    }} />;
  }
  if (phase === 'persistent') {
    return <VideoIntroSplash type="persistent" preloadedUrl={preloaded?.persistentUrl} onDone={() => {
      markPersistentShown();
      setPhase('done');
    }} />;
  }

  if (isSignedIn) return <VendorAwareRedirect />;
  return <Welcome />;
}

type AccountStatus = {
  banned: boolean; banReason?: string | null; bannedAt?: string | null;
  restricted: boolean; restrictedUntil?: string | null; restrictReason?: string | null;
  softDeleted: boolean; deletedAt?: string | null; deleteReason?: string | null;
};

function AccountBlockedScreen({ type, reason, date, until, onClear }: {
  type: 'ban' | 'restrict' | 'delete';
  reason?: string | null;
  date?: string | null;
  until?: string | null;
  onClear?: () => void;
}) {
  const { signOut } = useAuth();
  const [, navigate] = useLocation();

  const config = {
    ban: {
      icon: <ShieldX className="w-9 h-9 text-red-500" />,
      bg: 'bg-red-100 dark:bg-red-900/30',
      title: 'تم حظر الحساب',
      desc: 'تم حظر حسابك على منصة LiraPro. لا يمكنك الوصول إلى المنصة في الوقت الحالي.',
      reasonLabel: 'سبب الحظر:',
      color: '#dc2626',
    },
    restrict: {
      icon: <Clock className="w-9 h-9 text-amber-500" />,
      bg: 'bg-amber-100 dark:bg-amber-900/30',
      title: 'تم تقييد الحساب مؤقتاً',
      desc: 'تم تقييد حسابك على منصة LiraPro بشكل مؤقت. سيُرفع التقييد تلقائياً عند انتهاء المدة.',
      reasonLabel: 'سبب التقييد:',
      color: '#d97706',
    },
    delete: {
      icon: <Trash2 className="w-9 h-9 text-gray-500" />,
      bg: 'bg-gray-100 dark:bg-gray-900/30',
      title: 'تم حذف الحساب',
      desc: 'تم حذف حسابك من منصة LiraPro. تواصل مع الدعم لاسترجاع حسابك أو للاستفسار.',
      reasonLabel: 'سبب الحذف:',
      color: '#6b7280',
    },
  }[type];

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background" dir="rtl">
      <div className="w-full max-w-sm flex flex-col items-center gap-5">
        <div className={`w-20 h-20 rounded-3xl ${config.bg} flex items-center justify-center`}>
          {config.icon}
        </div>

        <div className="text-center w-full">
          <h2 className="text-2xl font-black text-foreground mb-2">{config.title}</h2>
          <p className="text-sm text-muted-foreground mb-4 leading-relaxed">{config.desc}</p>

          {reason && (
            <div className="bg-secondary rounded-2xl p-3.5 text-right mb-3 w-full">
              <p className="text-[10px] font-bold text-muted-foreground mb-1">{config.reasonLabel}</p>
              <p className="text-sm text-foreground font-medium">{reason}</p>
            </div>
          )}

          {type === 'restrict' && until && (
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-3 text-right mb-3 w-full border border-amber-200 dark:border-amber-800">
              <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 mb-1">ينتهي التقييد في:</p>
              <p className="text-sm font-black text-amber-800 dark:text-amber-300">
                {new Date(until).toLocaleDateString('ar-SY', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          )}

          {(type === 'ban' || type === 'delete') && date && (
            <p className="text-[10px] text-muted-foreground mb-3">
              {new Date(date).toLocaleDateString('ar-SY', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          )}
        </div>

        <Button
          className="w-full h-12 text-white font-bold rounded-2xl"
          style={{ background: config.color }}
          onClick={() => navigate('/app/support')}
        >
          التواصل مع الدعم
        </Button>
        {onClear && (
          <Button variant="outline" className="w-full h-11 rounded-2xl text-xs gap-1.5 border-border"
            onClick={() => { onClear(); signOut(); }}>
            تحقق مجدداً / تسجيل الدخول بحساب آخر
          </Button>
        )}
        <Button variant="ghost" className="w-full h-11 text-muted-foreground rounded-2xl" onClick={() => signOut()}>
          تسجيل الخروج من الحساب
        </Button>
      </div>
    </div>
  );
}

const BAN_STORAGE_KEY = 'syp-blocked';

function BanGuard({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, isSignedIn, isLoaded } = useUser();
  const { signOut } = useAuth();

  const [status, setStatus] = useState<AccountStatus | null>(() => {
    try {
      const stored = localStorage.getItem(BAN_STORAGE_KEY);
      return stored ? (JSON.parse(stored) as AccountStatus) : null;
    } catch { return null; }
  });
  const [_checking, setChecking] = useState(false);
  const signedOutRef = React.useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    signedOutRef.current = false;

    let mounted = true;
    const check = async () => {
      if (!mounted) return;
      setChecking(true);
      try {
        const d = await fetch(`/api/users/ban-status/${user.id}`).then(r => r.json()) as AccountStatus;
        if (!mounted) return;
        setStatus(d);
        if (d.banned || d.restricted || d.softDeleted) {
          localStorage.setItem(BAN_STORAGE_KEY, JSON.stringify(d));
          if (!signedOutRef.current) {
            signedOutRef.current = true;
            if (d.banned) {
              fetch('/api/admin/ban-attempt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, email: user.email, userAgent: navigator.userAgent, reason: d.banReason, bannedAt: d.bannedAt }),
              }).catch(() => {});
            }
            signOut();
          }
        } else {
          localStorage.removeItem(BAN_STORAGE_KEY);
        }
      } catch {
        if (mounted) setStatus(prev => prev ?? { banned: false, restricted: false, softDeleted: false });
      }
      if (mounted) setChecking(false);
    };

    check();
    const interval = setInterval(check, 60_000);
    return () => { mounted = false; clearInterval(interval); };
  }, [isLoaded, isSignedIn, user, user?.id, signOut]);

  const clearBlockedStatus = React.useCallback(() => {
    localStorage.removeItem(BAN_STORAGE_KEY);
    setStatus(null);
    signedOutRef.current = false;
  }, []);

  useEffect(() => {
    if (status?.restricted && status.restrictedUntil && new Date(status.restrictedUntil) <= new Date()) {
      localStorage.removeItem(BAN_STORAGE_KEY);
      signedOutRef.current = false;
    }
  }, [status?.restricted, status?.restrictedUntil]);

  // Only block rendering if we have a confirmed bad status from cache
  // This prevents a blank spinner on every page load for normal users
  const hasCachedBadStatus = status && (status.banned || status.restricted || status.softDeleted);
  if (!isLoaded && hasCachedBadStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  const onSupportPage = location.startsWith('/app/support');

  if (status?.softDeleted && !onSupportPage) {
    return <AccountBlockedScreen type="delete" reason={status.deleteReason} date={status.deletedAt} onClear={clearBlockedStatus} />;
  }
  if (status?.banned && !onSupportPage) {
    return <AccountBlockedScreen type="ban" reason={status.banReason} date={status.bannedAt} onClear={clearBlockedStatus} />;
  }
  if (status?.restricted && !onSupportPage) {
    if (status.restrictedUntil && new Date(status.restrictedUntil) <= new Date()) {
      return <>{children}</>;
    }
    return <AccountBlockedScreen type="restrict" reason={status.restrictReason} until={status.restrictedUntil} onClear={clearBlockedStatus} />;
  }
  return <>{children}</>;
}

function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem('syp-device-id');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('syp-device-id', id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function AuthSetup() {
  const { getToken, isSignedIn } = useAuth();

  // Keep getToken accessible in the stable getter without re-creating it
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  // Stable getter — created once when the user first signs in, reused after
  const stableGetterRef = useRef<(() => Promise<string | null>) | null>(null);

  // ── Synchronous render-time update ─────────────────────────────────────────
  // Setting _authTokenGetter here (not in useEffect) guarantees it is ready
  // before React Query fires the first enabled query in this same render cycle.
  // useEffect runs *after* all effects are flushed, so using it alone causes a
  // race where queries enabled by isSignedIn fire before the getter is set.
  if (isSignedIn) {
    if (!stableGetterRef.current) {
      stableGetterRef.current = async () => {
        try { return await getTokenRef.current(); }
        catch { return null; }
      };
    }
    setAuthTokenGetter(stableGetterRef.current);
    setPrefsTokenGetter(stableGetterRef.current);
  } else {
    stableGetterRef.current = null;
    setAuthTokenGetter(null);
    setPrefsTokenGetter(null);
  }

  useEffect(() => {
    // Register a stable device ID so every API call carries X-Device-Id
    setDeviceId(getOrCreateDeviceId());
    return () => setDeviceId(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      setAuthTokenGetter(null);
      setPrefsTokenGetter(null);
      setDeviceId(null);
    };
  }, []);

  return null;
}

function UserPrefsSync() {
  const { isSignedIn } = useAuth();
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!isSignedIn) {
      loadedRef.current = false;
      return;
    }
    if (loadedRef.current) return;
    loadedRef.current = true;
    void loadPrefsFromServer();
  }, [isSignedIn]);

  return null;
}

function AuthCacheClearer() {
  const { user } = useUser();
  const prevIdRef = useRef<string | null>(null);
  useEffect(() => {
    const id = user?.id ?? null;
    if (prevIdRef.current !== null && prevIdRef.current !== id) {
      queryClient.clear();
    }
    prevIdRef.current = id;
  }, [user?.id]);
  return null;
}

function AppRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthSetup />
      <UserPrefsSync />
      <AuthCacheClearer />
      <AppSideEffects />
      <BanGuard>
        <Switch>
          <Route path="/" component={HomeRedirect} />

          <Route path="/sign-in">
            <Suspense fallback={<PageLoader />}><SignInPageLazy /></Suspense>
          </Route>
          <Route path="/sign-up">
            <Suspense fallback={<PageLoader />}><SignUpPageLazy /></Suspense>
          </Route>
          <Route path="/forgot-password">
            <Suspense fallback={<PageLoader />}><ForgotPasswordPageLazy /></Suspense>
          </Route>
          <Route path="/reset-password">
            <Suspense fallback={<PageLoader />}><ResetPasswordPageLazy /></Suspense>
          </Route>
          <Route path="/privacy-policy">
            <Suspense fallback={<PageLoader />}><PrivacyPolicyPageLazy /></Suspense>
          </Route>

          <Route path="/admin">
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><PageLoader /></div>}>
              <AdminPage />
            </Suspense>
          </Route>

          <Route path="/app/complete-profile">
            <Suspense fallback={<PageLoader />}><CompleteProfilePage /></Suspense>
          </Route>

          <Route path="/app/*?">
            <AppShell>
              <ProfileCompletionGuard />
              <Switch>
                <Route path="/app/home" component={HomePage} />
                <Route path="/app/converter" component={ConverterPage} />
                <Route path="/app/metals" component={MetalsPage} />
                <Route path="/app/currencies" component={CurrenciesPage} />
                <Route path="/app/profile" component={ProfilePage} />
                <Route path="/app/currency/:code" component={CurrencyDetailPage} />
                <Route path="/app/gold/:karat" component={GoldDetailPage} />
                <Route path="/app/metal/:symbol" component={MetalDetailPage} />
                <Route path="/app/settings" component={SettingsPage} />
                <Route path="/app/wallet" component={WalletPage} />
                <Route path="/app/market" component={MarketPage} />
                <Route path="/app/market-economy" component={MarketEconomyPage} />
                <Route path="/app/market-price/:category/:product" component={MarketPriceDetailPage} />
                <Route path="/app/alerts" component={AlertsPage} />
                <Route path="/app/following" component={FollowingPage} />
                <Route path="/app/crypto" component={CryptoPage} />
                <Route path="/app/privacy" component={PrivacyPage} />
                <Route path="/app/about" component={AboutPage} />
                <Route path="/app/services/onboarding" component={ServicesOnboardingPage} />
                <Route path="/app/membership" component={MembershipPage} />
                <Route path="/app/vendor" component={VendorDashboardPage} />
                <Route path="/app/vendor/profile" component={BusinessProfilePage} />
                <Route path="/app/vendor-profile/:vendorId" component={VendorPublicPage} />
                <Route path="/app/faq" component={FaqPage} />
                <Route path="/app/support" component={SupportPage} />
                <Route><Redirect to="/app/home" /></Route>
              </Switch>
            </AppShell>
          </Route>

          <Route><Redirect to="/" /></Route>
        </Switch>
      </BanGuard>
    </QueryClientProvider>
  );
}

type SseNotifItem = {
  id?: number; title?: string; body?: string;
  type?: string; icon?: string; createdAt?: string; sender?: string;
};

function AppSideEffects() {
  const { isSignedIn, user } = useUser();
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  // Stable ref so SSE handler always reads the latest userId without reconnecting
  const userIdRef = useRef<string | undefined>(user?.id);
  useEffect(() => { userIdRef.current = user?.id; }, [user?.id]);

  // Push notification subscription (only when signed in — server requires auth)
  useEffect(() => {
    if (!isSignedIn) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    (async () => {
      try {
        const tok = await getToken();
        if (!tok) return;
        const reg = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        const keyRes = await fetch('/api/push/vapid-public-key');
        if (!keyRes.ok) return;
        const { publicKey } = await keyRes.json() as { publicKey: string };
        // Fix base64url → Uint8Array with proper padding
        const b64 = publicKey.replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '='.repeat((4 - b64.length % 4) % 4);
        const keyBytes = Uint8Array.from(atob(padded), c => c.charCodeAt(0));
        // Unsubscribe stale subscription first (ensures VAPID key always matches)
        const existingSub = await reg.pushManager.getSubscription();
        if (existingSub) {
          const existingKey = existingSub.options?.applicationServerKey;
          if (existingKey) {
            const existingBytes = new Uint8Array(existingKey as ArrayBuffer);
            const keysMatch = existingBytes.length === keyBytes.length &&
              existingBytes.every((b, i) => b === keyBytes[i]);
            if (!keysMatch) await existingSub.unsubscribe();
          }
        }
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes });
        }
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify(sub.toJSON()),
        });
      } catch { /* silent */ }
    })();
  }, [isSignedIn, getToken]);

  // SSE real-time notification stream
  useEffect(() => {
    if (!isSignedIn) return;
    let es: EventSource | null = null;
    let retryTimeout: ReturnType<typeof setTimeout> | null = null;
    let retries = 0;
    let unmounted = false;

    async function connect() {
      try {
        const tok = await getToken();
        if (!tok || unmounted) return;
        es = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(tok)}`);

        es.addEventListener('notification', (e) => {
          try {
            const data = JSON.parse((e as MessageEvent).data) as SseNotifItem;
            const uid = userIdRef.current;
            // Prepend the new notification directly into the cache so the panel updates instantly
            queryClient.setQueryData<SseNotifItem[]>(
              ['user-notifications', uid],
              (old) => {
                const item: SseNotifItem = {
                  id: data.id ?? Date.now(),
                  title: data.title ?? '',
                  body: data.body ?? '',
                  type: data.type ?? 'info',
                  icon: data.icon ?? 'bell',
                  createdAt: data.createdAt ?? new Date().toISOString(),
                  ...(data.sender ? { sender: data.sender } : {}),
                };
                return [item, ...(old ?? [])];
              },
            );
            // Also invalidate so the full list refreshes from the server in the background
            void queryClient.invalidateQueries({ queryKey: ['user-notifications', uid] });
            if (data.title) {
              document.dispatchEvent(new CustomEvent('syp-notification', { detail: data }));
            }
            // Invalidate profile cache when verification-related notifications arrive
            // so golden/blue badge updates immediately on the user's own device
            const t = data.title ?? '';
            if (t.includes('توثيق') || t.includes('التحقق')) {
              void queryClient.invalidateQueries({ queryKey: ['profile'] });
            }
          } catch {}
        });

        es.addEventListener('profile_updated', () => {
          void queryClient.invalidateQueries({ queryKey: ['profile'] });
          // Also refresh vendor status so sidebar shows vendor dashboard immediately after approval
          void queryClient.invalidateQueries({ queryKey: ['vendor-status'] });
          document.dispatchEvent(new CustomEvent('syp-profile-updated'));
        });

        es.addEventListener('broadcast', () => {
          void queryClient.invalidateQueries({ queryKey: ['broadcast'] });
        });

        es.addEventListener('broadcast_end', () => {
          void queryClient.invalidateQueries({ queryKey: ['broadcast'] });
        });

        es.onerror = () => {
          es?.close();
          es = null;
          if (!unmounted) {
            const delay = Math.min(1000 * 2 ** retries, 30_000);
            retries++;
            retryTimeout = setTimeout(() => { void connect(); }, delay);
          }
        };

        es.addEventListener('connected', () => {
          retries = 0;
          // Refresh notifications on reconnect to catch any missed while disconnected
          void queryClient.invalidateQueries({ queryKey: ['user-notifications', userIdRef.current] });
        });
      } catch {}
    }

    void connect();
    return () => {
      unmounted = true;
      if (retryTimeout) clearTimeout(retryTimeout);
      es?.close();
    };
  }, [isSignedIn, getToken, queryClient]);

  // 5-minute session heartbeat — keeps lastSeenAt fresh in the DB
  useEffect(() => {
    if (!isSignedIn) return;
    const ping = async () => {
      try {
        const tok = await getToken();
        if (!tok) return;
        const deviceId = localStorage.getItem('syp-device-id');
        await fetch('/api/sessions/heartbeat', {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${tok}`,
            ...(deviceId ? { 'X-Device-Id': deviceId } : {}),
          },
        });
      } catch { /* non-critical */ }
    };
    void ping();
    const interval = setInterval(() => { void ping(); }, 5 * 60_000);
    return () => clearInterval(interval);
  }, [isSignedIn, getToken]);

  // SW message listener — relay NOTIFICATION_DISMISSED to server as a read receipt
  useEffect(() => {
    if (!isSignedIn || !('serviceWorker' in navigator)) return;
    const handleMsg = async (event: MessageEvent<{ type: string; notifId?: number | null; walletId?: string | null }>) => {
      if (event.data?.type !== 'NOTIFICATION_DISMISSED') return;
      const { notifId, walletId } = event.data;
      if (!notifId || !walletId) return;
      try {
        const tok = await getToken();
        if (!tok) return;
        await fetch(`/api/notifications/${notifId}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ walletId }),
        });
      } catch { /* non-critical */ }
    };
    navigator.serviceWorker.addEventListener('message', handleMsg);
    return () => navigator.serviceWorker.removeEventListener('message', handleMsg);
  }, [isSignedIn, getToken]);

  useEffect(() => {
    const reported = new Set<string>();
    const reportError = async (payload: {
      message: string;
      url: string;
      page: string;
      stack?: string;
      userId?: string;
      userName?: string;
      userEmail?: string;
      meta?: Record<string, unknown>;
    }) => {
      try {
        const signature = `${payload.message}::${payload.stack ?? ''}::${payload.url}`;
        if (reported.has(signature)) return;
        reported.add(signature);
        await fetch('/api/errors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        toast.success('تم إرسال المشكلة إلى الفريق، وسيُعمل على حلها.');
      } catch {
        // ignore reporting failures
      }
    };

    const handleError = (event: ErrorEvent) => {
      if (!event || event.message === 'Script error.') return;
      const page = window.location.pathname + window.location.search;
      const userName = user?.user_metadata?.full_name as string | undefined ?? user?.user_metadata?.first_name as string | undefined;
      reportError({
        message: event.message || 'Unknown error',
        url: event.filename || page,
        page,
        stack: event.error?.stack ?? undefined,
        userId: user?.id,
        userName,
        userEmail: user?.email ?? undefined,
        meta: {
          lineno: event.lineno,
          colno: event.colno,
          userAgent: navigator.userAgent,
        },
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = typeof reason === 'string'
        ? reason
        : reason instanceof Error
          ? reason.message
          : JSON.stringify(reason ?? 'Unhandled rejection');
      const stack = reason instanceof Error ? reason.stack : undefined;
      const page = window.location.pathname + window.location.search;
      const userName = user?.user_metadata?.full_name as string | undefined ?? user?.user_metadata?.first_name as string | undefined;
      reportError({
        message: `Unhandled promise rejection: ${message}`,
        url: page,
        page,
        stack,
        userId: user?.id,
        userName,
        userEmail: user?.email ?? undefined,
        meta: {
          userAgent: navigator.userAgent,
        },
      });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, [user]);

  return null;
}

// ── PageOkReporter ─────────────────────────────────────────────────────────────
// After each navigation, waits 3 seconds. If no error occurred on that page,
// sends POST /api/errors/page-ok so the backend can auto-resolve fixed errors.
function PageOkReporter() {
  const [location] = useLocation();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const page = window.location.pathname + window.location.search;
      fetch('/api/errors/page-ok', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: page, page }),
      }).catch(() => {});
    }, 3000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [location]);

  return null;
}

function App() {
  useEffect(() => {
    fetch('/api/visit', { method: 'POST' }).catch(() => {});
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <AppProvider>
        <AuthProvider>
          <VendorFollowProvider>
            <WouterRouter base={basePath}>
              <TooltipProvider>
                <AppRoutes />
                <FloatingAiButton />
                <Toaster />
                <PageOkReporter />
              </TooltipProvider>
            </WouterRouter>
          </VendorFollowProvider>
        </AuthProvider>
      </AppProvider>
    </ThemeProvider>
  );
}

export default App;
