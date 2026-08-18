import React, { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRoute, useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Phone, Building2, Star, Users, ChevronLeft, Share2,
  UserPlus, UserCheck, Loader2, ArrowRight, Calendar, X,
  Flag, AlertTriangle, Clock, Navigation, Download, Eye, TrendingUp, ChevronRight, ChevronUp, ChevronDown,
  AlertCircle, RefreshCw
} from 'lucide-react';
import { useUser, useAuth } from '@/context/auth-context';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { useApp } from '@/context/app-context';
import { useVendorFollowCache } from '@/context/vendor-follow-context';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { useGetProfile } from '@workspace/api-client-react';

interface VendorPublicData {
  id: string;
  userId: string;
  businessName: string;
  logoUrl: string | null;
  governorate: string | null;
  city: string | null;
  phone: string | null;
  address: string | null;
  isGolden: boolean;
  badge_type?: string;
  trustScore: number;
  createdAt: string;
  avgRating: number | null;
  ratingCount: number;
  followerCount: number;
  prices: Array<{
    id: string;
    itemName: string;
    category: string;
    priceBuy: number | null;
    priceSell: number | null;
    unit: string | null;
    notes: string | null;
    updatedAt: string;
    updateFrequency?: string;
  }>;
}

const CAT_LABELS: Record<string, string> = {
  currency: 'صرافة', gold: 'ذهب', fuel: 'وقود', food: 'غذاء',
  vegetables: 'خضار', meat: 'لحوم', dairy: 'ألبان', bread: 'مخابز',
  medicine: 'أدوية', electronics: 'إلكترونيات', clothing: 'ملابس',
  cars: 'سيارات', construction: 'بناء', oils: 'زيت', other: 'أخرى',
  agriculture: 'زراعة', metals: 'معادن', transport: 'نقل', crypto: 'كريبتو',
  local_market: 'السوق المحلي', feed: 'أعلاف',
};

const CAT_COLORS: Record<string, string> = {
  currency: '#0284c7', gold: '#f59e0b', fuel: '#ef4444', food: '#22c55e',
  vegetables: '#16a34a', meat: '#dc2626', electronics: '#7c3aed', construction: '#92400e',
  other: '#6b7280',
};

function formatRelativeAr(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'الآن';
  if (mins < 60) return `منذ ${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} ساعة`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `منذ ${days} يوم`;
  return new Date(dateStr).toLocaleDateString('ar-SY');
}

function isStale(dateStr: string, frequency?: string): boolean {
  const staleMs = frequency === 'weekly' ? 5 * 24 * 60 * 60 * 1000
    : frequency === 'monthly' ? 15 * 24 * 60 * 60 * 1000
    : 24 * 60 * 60 * 1000;
  return Date.now() - new Date(dateStr).getTime() > staleMs;
}

const LOCAL_KEY = (name: string, userId?: string) => userId ? `syp-vendor-report-${name.replace(/\s/g, '-')}-${userId}` : `syp-vendor-report-${name.replace(/\s/g, '-')}`;
const hasReported = (name: string, userId?: string) => !!localStorage.getItem(LOCAL_KEY(name, userId));
const RATING_KEY = (vendorId: string) => `syp-vendor-rating-${vendorId}`;
const getSavedRating = (vendorId: string): number => parseInt(localStorage.getItem(RATING_KEY(vendorId)) ?? '0') || 0;

function StarRow({ avg, count }: { avg: number; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map(s => (
          <Star key={s}
            className={`w-4 h-4 ${s <= Math.round(avg) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30 fill-muted-foreground/10'}`}
          />
        ))}
      </div>
      <span className="text-sm font-black text-amber-500">{avg.toFixed(1)}</span>
      <span className="text-xs text-muted-foreground">({count} تقييم)</span>
    </div>
  );
}

export default function VendorPublicPage() {
  const [, params] = useRoute('/app/vendor-profile/:vendorId');
  const [, navigate] = useLocation();
  const vendorId = params?.vendorId ?? '';
  const { formatNum } = useApp();
  const { user, getToken } = useAuth();
  const { isSignedIn } = useUser();

  const { getCachedFollow, setCachedFollow } = useVendorFollowCache();
  const cached = vendorId ? getCachedFollow(vendorId) : undefined;
  const [following, setFollowing] = useState<boolean | null>(cached ?? null);
  const [followStatusLoaded, setFollowStatusLoaded] = useState(cached !== undefined);
  const [followLoading, setFollowLoading] = useState(false);
  const [unfollowConfirm, setUnfollowConfirm] = useState(false);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState(false);

  // Load current user's profile to check if name is filled before following
  const { data: myProfile } = useGetProfile({
    query: { queryKey: ['my-profile-follow-check'], enabled: !!isSignedIn, staleTime: 30_000 },
  });
  const [shareCopied, setShareCopied] = useState(false);
  const [logoLightbox, setLogoLightbox] = useState(false);

  // Rating + Report state
  const [savedRating, setSavedRating] = useState(() => getSavedRating(vendorId));
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [pendingRating, setPendingRating] = useState<number>(0);
  const [ratingComment, setRatingComment] = useState('');
  const [reported, setReported] = useState(() => hasReported(vendorId, user?.id));
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSending, setReportSending] = useState(false);

  // Price detail modal
  const [selectedPrice, setSelectedPrice] = useState<VendorPublicData['prices'][number] | null>(null);

  // Dark mode reactive detection — must be before any early return (Rules of Hooks)
  const [isDark, setIsDark] = useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const el = document.documentElement;
    const observer = new MutationObserver(() => setIsDark(el.classList.contains('dark')));
    observer.observe(el, { attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // ── Visit tracking ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!vendorId) return;
    try {
      const raw = localStorage.getItem('syp-vendor-visits');
      const visits: Record<string, number> = raw ? JSON.parse(raw) as Record<string, number> : {};
      visits[vendorId] = (visits[vendorId] ?? 0) + 1;
      localStorage.setItem('syp-vendor-visits', JSON.stringify(visits));
    } catch {}
  }, [vendorId]);

  const { data: vendor, isLoading, isError, refetch } = useQuery<VendorPublicData | null>({
    queryKey: ['vendor-public', vendorId],
    queryFn: async () => {
      const res = await fetch(`/api/vendor/public/${vendorId}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`vendor_fetch_failed:${res.status}`);
      return res.json() as Promise<VendorPublicData>;
    },
    enabled: !!vendorId,
    staleTime: 0,
    refetchOnMount: 'always',
    retry: 1,
  });

  // Social links
  type SocialPlatform = 'whatsapp' | 'facebook' | 'instagram' | 'x' | 'tiktok';
  interface SocialLinkData { username?: string; url: string; }
  type SocialLinks = Partial<Record<SocialPlatform, SocialLinkData>>;
  const { data: socialLinks, isError: socialLinksError, refetch: refetchSocialLinks } = useQuery<SocialLinks>({
    queryKey: ['vendor-social-public', vendor?.userId],
    queryFn: async () => {
      const res = await fetch(`/api/vendor/social-links/public/${vendor!.userId}`);
      if (!res.ok) throw new Error(`social_links_fetch_failed:${res.status}`);
      return res.json() as Promise<SocialLinks>;
    },
    enabled: !!vendor?.userId,
    staleTime: 5_000,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (!vendorId || !isSignedIn) { setFollowStatusLoaded(true); return; }
    // Always fetch from server (in background if cached, blocking if not)
    getToken().then(t =>
      fetch(`/api/vendor/follow/${vendorId}/status`, { headers: { Authorization: `Bearer ${t}` } })
        .then(r => r.ok ? r.json() : null)
        .then((d: { following?: boolean } | null) => {
          if (d) {
            setFollowing(!!d.following);
            setCachedFollow(vendorId, !!d.following);
          }
          setFollowStatusLoaded(true);
        })
        .catch(() => setFollowStatusLoaded(true))
    );
  }, [vendorId, isSignedIn, getToken, setCachedFollow]);

  useEffect(() => {
    setSavedRating(getSavedRating(vendorId));
    setReported(hasReported(vendorId, user?.id));
  }, [vendorId]);

  const handleFollow = async () => {
    if (!user) { navigate('/app/sign-in'); return; }
    if (vendor && user.id === vendor.userId) {
      toast('لا يمكنك متابعة نفسك 😅', { duration: 2500 });
      return;
    }
    if (following) { setUnfollowConfirm(true); return; }
    // Block follow if user has no name saved in profile
    const p = myProfile as unknown as Record<string, string> | undefined;
    const hasName = !!(p?.firstName?.trim() || p?.lastName?.trim());
    if (!hasName) { setShowCompleteProfileModal(true); return; }
    setFollowLoading(true);
    try {
      const t = await getToken();
      const res = await fetch(`/api/vendor/follow/${vendorId}`, { method: 'POST', headers: { Authorization: `Bearer ${t}` } });
      if (res.ok) { setFollowing(true); setCachedFollow(vendorId, true); }
      else if (res.status === 403) { toast.error('تم حظرك من متابعة هذا التاجر', { duration: 3500 }); }
      else if (res.status === 412) { setShowCompleteProfileModal(true); }
    } catch { /**/ }
    setFollowLoading(false);
  };

  const handleUnfollow = async () => {
    setFollowLoading(true);
    try {
      const t = await getToken();
      const res = await fetch(`/api/vendor/follow/${vendorId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } });
      if (res.ok) { setFollowing(false); setUnfollowConfirm(false); setCachedFollow(vendorId, false); }
    } catch { /**/ }
    setFollowLoading(false);
  };

  const handleShare = () => {
    const url = `${window.location.origin}/app/vendor-profile/${vendorId}`;
    if (navigator.share) {
      navigator.share({ title: vendor?.businessName ?? 'تاجر', url }).catch(e => {
        if ((e as Error)?.name !== 'AbortError') console.error(e);
      });
    } else {
      void navigator.clipboard.writeText(url).then(() => {
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      });
    }
  };

  const submitRating = async () => {
    if (!pendingRating) return;
    localStorage.setItem(RATING_KEY(vendorId), String(pendingRating));
    setSavedRating(pendingRating);
    if (isSignedIn) {
      try {
        const tok = await getToken();
        await fetch(`/api/vendor/ratings/${vendorId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ rating: pendingRating, comment: ratingComment.trim() || undefined }),
        });
      } catch { /**/ }
    }
    toast.success('تم إرسال تقييمك');
    setShowRatingModal(false);
  };

  const submitReport = useCallback(async () => {
    if (!reportReason.trim()) return;
    setReportSending(true);
    localStorage.setItem(LOCAL_KEY(vendorId, user?.id), '1');
    setReported(true);
    try {
      await fetch(`/api/vendor/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorId, reason: reportReason.trim() }),
      });
    } catch { /**/ }
    setReportSending(false);
    setShowReportModal(false);
    toast.success('تم الإبلاغ بنجاح');
  }, [vendorId, reportReason]);

  const exportCSV = () => {
    if (!vendor) return;
    const rows = [['المنتج', 'الفئة', 'سعر الشراء', 'سعر البيع', 'الوحدة', 'ملاحظات', 'آخر تحديث']];
    vendor.prices.forEach(p => rows.push([
      p.itemName,
      CAT_LABELS[p.category] ?? p.category,
      p.priceBuy != null ? String(p.priceBuy) : '',
      p.priceSell != null ? String(p.priceSell) : '',
      p.unit ?? '',
      p.notes ?? '',
      new Date(p.updatedAt).toLocaleDateString('ar-SY'),
    ]));
    const csv = '\uFEFF' + rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `prices-${vendor.businessName}.csv`;
    a.click();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-14" dir="rtl">
        {/* Header skeleton */}
        <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md border-b border-border flex items-center justify-between px-4 py-3">
          <div className="p-1.5"><Skeleton className="w-5 h-5 rounded" /></div>
          <Skeleton className="h-4 w-32 rounded" />
          <div className="p-1.5"><Skeleton className="w-5 h-5 rounded" /></div>
        </div>
        <div className="px-4 pt-5 flex flex-col gap-4">
          {/* Logo + name */}
          <div className="flex flex-col items-center gap-3 py-4">
            <Skeleton className="w-24 h-24 rounded-2xl" />
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-3 w-24 rounded" />
          </div>
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            {[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-2xl" />)}
          </div>
          {/* Follow button */}
          <Skeleton className="h-11 w-full rounded-2xl" />
          {/* Info cards */}
          {[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
          {/* Price rows */}
          <div className="mt-2 flex flex-col gap-2">
            {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6" dir="rtl">
        <AlertTriangle className="w-16 h-16 text-amber-500/60" />
        <p className="font-bold text-foreground text-lg">تعذّر تحميل بيانات التاجر</p>
        <p className="text-sm text-muted-foreground text-center">حدث خطأ أثناء الاتصال بالخادم. يرجى التحقق من اتصالك والمحاولة مجدداً.</p>
        <div className="flex gap-3">
          <button type="button" onClick={() => void refetch()}
            className="px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-black text-sm active:scale-95 transition-transform">
            إعادة المحاولة
          </button>
          <button type="button" onClick={() => navigate('/app/home')}
            className="px-5 py-2.5 rounded-2xl bg-secondary text-foreground font-bold text-sm flex items-center gap-1 active:scale-95 transition-transform">
            <ArrowRight className="w-4 h-4" /> الرئيسية
          </button>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6" dir="rtl">
        <Building2 className="w-16 h-16 text-muted-foreground/40" />
        <p className="font-bold text-muted-foreground text-lg">التاجر غير موجود</p>
        <button type="button" onClick={() => navigate('/app/home')} className="text-primary font-bold text-sm flex items-center gap-1">
          <ArrowRight className="w-4 h-4" /> العودة للرئيسية
        </button>
      </div>
    );
  }

  const activePrices = vendor.prices.filter(p => {
    const freq = p.updateFrequency ?? 'daily';
    const expireMs = freq === 'daily' ? 48 * 3_600_000 : freq === 'weekly' ? 7 * 24 * 3_600_000 : 30 * 24 * 3_600_000;
    return Date.now() - new Date(p.updatedAt).getTime() < expireMs;
  });

  const byCategory = activePrices.reduce<Record<string, typeof vendor.prices>>((acc, p) => {
    const cat = p.category ?? 'other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {});

  const mapUrl = vendor.address
    ? `https://maps.google.com/?q=${encodeURIComponent(vendor.address + (vendor.city ? `, ${vendor.city}` : '') + ', Syria')}`
    : vendor.governorate
    ? `https://maps.google.com/?q=${encodeURIComponent(vendor.governorate + ', Syria')}`
    : null;


  // Social icon renderer for header
  const HEADER_SOCIAL_PLATFORMS: { id: SocialPlatform; color: string; darkColor: string; label: string }[] = [
    { id: 'whatsapp',  color: '#25D366', darkColor: '#25D366', label: 'واتساب' },
    { id: 'facebook',  color: '#1877F2', darkColor: '#1877F2', label: 'فيسبوك' },
    { id: 'instagram', color: '#E1306C', darkColor: '#E1306C', label: 'إنستغرام' },
    { id: 'x',         color: '#111111', darkColor: '#e2e8f0', label: 'إكس' },
    { id: 'tiktok',    color: '#111111', darkColor: '#e2e8f0', label: 'تيك توك' },
  ];

  function HeaderSocialIcon({ platform, size = 18 }: { platform: SocialPlatform; size?: number }) {
    if (platform === 'whatsapp') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>;
    if (platform === 'facebook') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>;
    if (platform === 'instagram') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>;
    if (platform === 'x') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>;
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V9.15a8.16 8.16 0 004.77 1.52V7.23a4.85 4.85 0 01-1-.54z"/></svg>;
  }

  const activeSocialLinks = HEADER_SOCIAL_PLATFORMS.filter(p => !!socialLinks?.[p.id]);

  return (
    <div className="min-h-screen bg-background pb-14" dir="rtl">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md border-b border-border flex items-center justify-between px-4 py-3">
        <button type="button" onClick={() => window.history.back()} className="p-2 hover:bg-secondary rounded-xl">
          <ChevronLeft className="w-6 h-6 rotate-180" />
        </button>
        <div className="flex-1" />
        <button type="button" onClick={handleShare} className="p-1.5 hover:bg-secondary rounded-xl transition-colors" style={{ color: '#D20073' }}>
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      <AnimatePresence>
        {shareCopied && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-full shadow-lg">
            ✓ تم نسخ الرابط
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* ─── Profile card ─── */}
        <div className="bg-card rounded-3xl p-5 border border-border shadow-sm">
          <div className="flex gap-4 items-start">
            {/* Image + date below */}
            <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
              {vendor.logoUrl ? (
                <button type="button" onClick={() => setLogoLightbox(true)}
                  className="focus:outline-none active:scale-95 transition-transform">
                  <img src={vendor.logoUrl} className="w-20 h-20 rounded-2xl object-cover border border-border" alt="" />
                </button>
              ) : (
                <div className="w-20 h-20 rounded-2xl flex items-center justify-center border border-amber-200/60"
                  style={{ background: 'linear-gradient(135deg, #fef3c720, #fbbf2420)' }}>
                  <Building2 className="w-10 h-10 text-amber-600" />
                </div>
              )}
              <span className="flex flex-col items-center gap-0.5">
                <span className="text-[9px] text-foreground dark:text-white font-bold">تاريخ الانضمام</span>
                <span className="flex items-center gap-1 text-[10px] text-foreground dark:text-white font-bold">
                  <Calendar className="w-3 h-3 text-foreground dark:text-white" />
                  {(() => { const d = new Date(vendor.createdAt); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })()}
                </span>
              </span>
            </div>
            <div className="flex flex-col gap-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-0.5 flex-wrap">
                <h1 className="font-black text-lg leading-tight text-blue-600 dark:text-blue-400">{vendor.businessName}</h1>
                <VendorBadge badgeType={vendor.badge_type} isGolden={vendor.isGolden} size={20} />
              </div>
              {vendor.avgRating !== null && vendor.ratingCount > 0 && (
                <StarRow avg={vendor.avgRating} count={vendor.ratingCount} />
              )}
              <div className="flex items-center gap-3 flex-wrap text-xs text-foreground/80 dark:text-foreground/85 font-bold mt-0.5">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {formatNum(vendor.followerCount, { decimals: 0 })} متابع
                </span>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="mt-4 space-y-1.5">
            {vendor.phone && (
              <a href={`tel:${vendor.phone}`} className="flex items-center gap-2 text-primary font-bold text-sm">
                <Phone className="w-4 h-4 flex-shrink-0" />
                <span dir="ltr">{vendor.phone}</span>
                <ChevronRight className="w-4 h-4 flex-shrink-0" />
              </a>
            )}
            {(vendor.governorate || vendor.address) && (
              <div className="flex flex-col gap-0.5">
                {vendor.governorate && (
                  <div className="flex items-center gap-2 text-foreground/80 dark:text-foreground/85 text-xs font-bold">
                    <MapPin className="w-4 h-4 flex-shrink-0" />
                    <span>{vendor.governorate}</span>
                    {vendor.city && <><span className="text-foreground/40">|</span><span>{vendor.city}</span></>}
                  </div>
                )}
                {vendor.address && (
                  <div className="flex items-start gap-2 text-foreground/80 dark:text-foreground/85 text-xs font-bold">
                    <div className="w-4 h-4 flex-shrink-0" />
                    <span>{vendor.address}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Map button */}
          {mapUrl && (
            <a href={mapUrl} target="_blank" rel="noopener noreferrer"
              className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold hover:opacity-80 transition-opacity w-fit"
              style={{ background: '#D2007318', color: '#D20073' }}>
              <Navigation className="w-3.5 h-3.5" />
              عرض على الخريطة
            </a>
          )}

          {/* Follow button */}
          {!followStatusLoaded ? (
            <div className="w-full mt-4 py-2.5 rounded-2xl bg-secondary flex items-center justify-center">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <button type="button" disabled={followLoading} onClick={handleFollow}
              className={`w-full mt-4 py-2.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 ${
                following ? 'bg-secondary text-muted-foreground border border-border' : 'bg-primary text-primary-foreground'
              }`}>
              {followLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : following ? (
                <><UserCheck className="w-4 h-4" /> أتابع</>
              ) : (
                <><UserPlus className="w-4 h-4" /> متابعة</>
              )}
            </button>
          )}

          {/* Rating + Report row */}
          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between">
            <button type="button"
              onClick={() => { setPendingRating(savedRating || 3); setRatingComment(''); setShowRatingModal(true); }}
              className="flex items-center gap-2 group">
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(s => (
                  <Star key={s}
                    className={`w-4 h-4 transition-colors ${savedRating >= s ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30 group-hover:text-amber-300'}`} />
                ))}
              </div>
              <span className="text-xs text-foreground/75 dark:text-foreground/80 font-bold">
                {savedRating ? 'تعديل التقييم' : 'قيّم التاجر'}
              </span>
            </button>
            <button type="button"
              onClick={() => !reported && setShowReportModal(true)}
              disabled={reported}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                reported
                  ? 'bg-orange-50 dark:bg-orange-900/20 text-orange-500 cursor-not-allowed'
                  : 'bg-secondary text-foreground/75 hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20'
              }`}>
              <Flag className="w-3.5 h-3.5" />
              {reported ? 'تم الإبلاغ' : 'إبلاغ'}
            </button>
          </div>
        </div>

        {/* ─── Social links card ─── */}
        {socialLinksError ? (
          <div className="bg-card rounded-2xl border border-red-200 dark:border-red-800/40 shadow-sm p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-red-500">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span className="font-semibold">تعذّر تحميل روابط التواصل الاجتماعي</span>
            </div>
            <button
              type="button"
              onClick={() => void refetchSocialLinks()}
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors flex-shrink-0"
            >
              <RefreshCw className="w-3 h-3" /> إعادة المحاولة
            </button>
          </div>
        ) : activeSocialLinks.length > 0 ? (
          <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
            <h3 className="font-bold text-sm mb-3 text-right">
              وسائل التواصل الإجتماعي الخاصة بنشاط {vendor.businessName}
            </h3>
            <div className="flex items-center gap-4 flex-wrap justify-center">
              {activeSocialLinks.map(p => {
                const link = socialLinks![p.id]!;
                const iconColor = isDark ? p.darkColor : p.color;
                return (
                  <a
                    key={p.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 transition-all active:scale-90 hover:opacity-80"
                    onClick={e => e.stopPropagation()}
                  >
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm"
                      style={{ background: iconColor + '20', color: iconColor }}
                    >
                      <HeaderSocialIcon platform={p.id} size={22} />
                    </div>
                    <span className="text-[10px] font-bold" style={{ color: iconColor }}>{p.label}</span>
                  </a>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* ─── Prices section ─── */}
        {activePrices.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-base">الأسعار الحالية</h2>
              <button type="button" onClick={exportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 dark:bg-[#D20073]/10 dark:text-[#D20073] dark:border-[#D20073]/30 dark:hover:bg-[#D20073]/20 transition-colors">
                <Download className="w-3.5 h-3.5" />
                تصدير CSV
              </button>
            </div>

            {Object.entries(byCategory).map(([cat, items]) => (
              <div key={cat} className="space-y-2">
                <div className="px-1 flex items-center gap-2">
                  <span className="font-black text-sm" style={{ color: CAT_COLORS[cat] ?? '#6b7280' }}>
                    {CAT_LABELS[cat] ?? cat}
                  </span>
                  <span className="text-xs text-foreground font-black dark:text-white bg-secondary/80 px-2 py-0.5 rounded-full">{items.length}</span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {items.map(p => {
                    const stale = isStale(p.updatedAt, p.updateFrequency);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => navigate(`/app/market-price/${p.category}/${encodeURIComponent(p.itemName)}?vendorId=${vendorId}`)}
                        className="w-full text-right active:scale-[0.985] transition-transform"
                      >
                        <div className="rounded-2xl overflow-hidden shadow-md price-card">
                          <div className="px-3.5 pt-3 pb-3 flex flex-col gap-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                                <p className="font-bold text-sm leading-snug" style={{ color: 'var(--pc-text)' }}>{p.itemName}</p>
                                <span className="flex items-center gap-0.5 text-xs font-semibold" style={{ color: 'var(--pc-text-muted)' }}>
                                  <Clock className="w-3 h-3 flex-shrink-0" />
                                  {formatRelativeAr(p.updatedAt)}
                                </span>
                              </div>
                              {stale && (
                                <span className="flex items-center gap-0.5 text-[9px] text-amber-400 flex-shrink-0 mt-0.5">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  غير محدّث
                                </span>
                              )}
                            </div>
                            {(p.priceBuy != null || p.priceSell != null) && (() => {
                              const hasBoth = p.priceBuy != null && p.priceSell != null;
                              const colW = hasBoth ? 'w-1/3' : 'w-1/2';
                              return (
                                <div style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 8 }} className="flex items-stretch gap-0">
                                  {p.priceBuy != null && (
                                    <div className={`${colW} flex flex-col gap-1 px-2 items-center`}>
                                      <div className="flex items-center gap-1">
                                        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                          <ChevronDown className="w-3 h-3 text-white" />
                                        </div>
                                        <span className="text-green-400 text-sm font-bold">شراء</span>
                                      </div>
                                      <div className="flex items-baseline gap-0.5">
                                        <span className="text-green-400 font-black text-lg leading-none whitespace-nowrap">{formatNum(p.priceBuy, { decimals: 0 })}</span>
                                        <span className="text-green-400/70 text-xs font-semibold">ل.س</span>
                                      </div>
                                    </div>
                                  )}
                                  {hasBoth && (
                                    <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                                  )}
                                  {p.priceSell != null && (
                                    <div className={`${colW} flex flex-col gap-1 px-2 items-center`}>
                                      <div className="flex items-center gap-1">
                                        <span className="text-red-400 text-sm font-bold">بيع</span>
                                        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                          <ChevronUp className="w-3 h-3 text-white" />
                                        </div>
                                      </div>
                                      <div className="flex items-baseline gap-0.5">
                                        <span className="text-red-400 font-black text-lg leading-none whitespace-nowrap">{formatNum(p.priceSell, { decimals: 0 })}</span>
                                        <span className="text-red-400/70 text-xs font-semibold">ل.س</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                {p.unit && <span className="text-xs font-bold text-blue-500 dark:text-blue-400">{p.unit}</span>}
                              </div>
                              <ChevronLeft className="w-4 h-4 flex-shrink-0 text-foreground/50 dark:text-white/60 -mt-1" />
                            </div>
                            {p.notes && (
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--pc-text-muted)' }}>{p.notes}</p>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {activePrices.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            <Building2 className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="font-bold text-sm">لا توجد أسعار منشورة حالياً</p>
          </div>
        )}
      </div>

      {/* ─── Logo Lightbox ─── */}
      <AnimatePresence>
        {logoLightbox && vendor.logoUrl && (
          <motion.div
            className="fixed inset-0 z-[400] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setLogoLightbox(false)}>
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }}
              className="relative max-w-sm w-full" onClick={e => e.stopPropagation()}>
              <img src={vendor.logoUrl} alt={vendor.businessName}
                className="w-full rounded-3xl object-contain shadow-2xl" />
              <button type="button" onClick={() => setLogoLightbox(false)}
                className="absolute -top-3 -right-3 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center text-white">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Price Detail Modal ─── */}
      <AnimatePresence>
        {selectedPrice && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedPrice(null)} />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl shadow-2xl mx-auto overflow-hidden"
              dir="rtl"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              onClick={e => e.stopPropagation()}>
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-border" />
              </div>
              <div className="px-5 pb-6 flex flex-col gap-4">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-black text-base">{selectedPrice.itemName}</h3>
                    <span className="text-xs text-muted-foreground">{CAT_LABELS[selectedPrice.category] ?? selectedPrice.category}</span>
                  </div>
                  <button type="button" onClick={() => setSelectedPrice(null)}
                    className="p-1.5 hover:bg-secondary rounded-xl"><X className="w-4 h-4" /></button>
                </div>

                {/* Vendor source card */}
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200/60 dark:border-blue-800/40">
                  {vendor.logoUrl ? (
                    <img src={vendor.logoUrl} className="w-10 h-10 rounded-xl object-cover flex-shrink-0" alt="" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-5 h-5 text-amber-600" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-0.5">
                      <span className="font-black text-sm text-blue-600 dark:text-blue-400 truncate">{vendor.businessName}</span>
                      <VendorBadge badgeType={vendor.badge_type} isGolden={vendor.isGolden} size={16} />
                    </div>
                    {vendor.governorate && (
                      <span className="text-[10px] text-muted-foreground">{vendor.governorate}</span>
                    )}
                  </div>
                  {vendor.avgRating != null && vendor.ratingCount > 0 && (
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span className="text-xs font-bold text-amber-500">{vendor.avgRating.toFixed(1)}</span>
                    </div>
                  )}
                </div>

                {/* Prices */}
                <div className="flex flex-col gap-2">
                  {selectedPrice.priceSell != null && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-900/15 border border-red-200/50">
                      <span className="text-sm font-bold text-red-700 dark:text-red-300">سعر البيع</span>
                      <span className="font-black text-lg text-red-600 dark:text-red-400">
                        {formatNum(selectedPrice.priceSell, { decimals: 0 })} <span className="text-xs text-red-500/70">ل.س</span>
                      </span>
                    </div>
                  )}
                  {selectedPrice.priceBuy != null && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-green-50 dark:bg-green-900/15 border border-green-200/50">
                      <span className="text-sm font-bold text-green-700 dark:text-green-300">سعر الشراء</span>
                      <span className="font-black text-lg text-green-600 dark:text-green-400">
                        {formatNum(selectedPrice.priceBuy, { decimals: 0 })} <span className="text-xs text-green-500/70">ل.س</span>
                      </span>
                    </div>
                  )}
                  {selectedPrice.priceBuy != null && selectedPrice.priceSell != null && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-blue-50 dark:bg-blue-900/15 border border-blue-200/50">
                      <span className="text-sm font-bold text-blue-700 dark:text-blue-300">متوسط السعر</span>
                      <span className="font-black text-lg text-blue-600 dark:text-blue-400">
                        {formatNum(Math.round((selectedPrice.priceBuy + selectedPrice.priceSell) / 2), { decimals: 0 })} <span className="text-xs text-blue-500/70">ل.س</span>
                      </span>
                    </div>
                  )}
                  {selectedPrice.priceBuy == null && selectedPrice.priceSell == null && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-primary/5 border border-primary/20">
                      <span className="text-sm font-bold">السعر</span>
                      <span className="font-black text-lg text-primary">— <span className="text-xs text-muted-foreground">ل.س</span></span>
                    </div>
                  )}
                  {selectedPrice.unit && (
                    <p className="text-xs text-muted-foreground text-center">الوحدة: {selectedPrice.unit}</p>
                  )}
                  {selectedPrice.notes && (
                    <p className="text-xs text-muted-foreground bg-secondary/60 rounded-xl p-3 leading-relaxed">{selectedPrice.notes}</p>
                  )}
                </div>

                {/* Update time + stale warning */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" />
                    {formatRelativeAr(selectedPrice.updatedAt)}
                  </span>
                  {isStale(selectedPrice.updatedAt, selectedPrice.updateFrequency) && (
                    <span className="flex items-center gap-1 text-[11px] text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full">
                      <AlertTriangle className="w-3 h-3" />
                      قد يكون هذا السعر غير محدَّث
                    </span>
                  )}
                </div>

                {/* Compare button */}
                <button type="button"
                  onClick={() => { setSelectedPrice(null); navigate(`/app/market/${selectedPrice.category}`); }}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-primary/40 bg-primary/5 text-primary font-black text-sm hover:bg-primary/10 transition-colors">
                  <TrendingUp className="w-4 h-4" />
                  مقارنة مع تجار آخرين في نفس الفئة
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Rating Modal ─── */}
      <AnimatePresence>
        {showRatingModal && (
          <motion.div className="fixed inset-0 z-[300] flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowRatingModal(false)} />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
              dir="rtl"
              initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-black text-base">تقييم <span className="text-blue-600 dark:text-blue-400">{vendor.businessName}</span></h3>
                <button type="button" onClick={() => setShowRatingModal(false)}
                  className="p-1.5 hover:bg-secondary rounded-xl"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex justify-center gap-3">
                {[1,2,3,4,5].map(star => (
                  <button key={star} type="button"
                    onClick={() => setPendingRating(star === pendingRating ? 0 : star)}
                    className={`p-1 rounded-xl transition-all active:scale-90 ${pendingRating >= star ? 'text-amber-500 scale-110' : 'text-muted-foreground/30 hover:text-amber-300'}`}>
                    <Star className={`w-8 h-8 ${pendingRating >= star ? 'fill-amber-500' : ''}`} />
                  </button>
                ))}
              </div>
              {pendingRating > 0 && (
                <p className="text-center text-sm font-black text-amber-500">
                  {pendingRating === 5 ? 'ممتاز ⭐' : pendingRating === 4 ? 'جيد جداً' : pendingRating === 3 ? 'جيد' : pendingRating === 2 ? 'مقبول' : 'ضعيف'}
                </p>
              )}
              <textarea
                value={ratingComment} onChange={e => setRatingComment(e.target.value)}
                placeholder="أضف تعليقاً (اختياري)..." rows={3}
                className="w-full resize-none rounded-2xl bg-secondary/60 border border-border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowRatingModal(false)}
                  className="flex-1 py-2.5 rounded-2xl border border-border font-bold text-sm hover:bg-secondary transition-colors">
                  إلغاء
                </button>
                <button type="button" onClick={() => void submitRating()} disabled={!pendingRating}
                  className="flex-1 py-2.5 rounded-2xl bg-primary text-primary-foreground font-black text-sm disabled:opacity-50 active:scale-95 transition-all">
                  إرسال التقييم
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Report Modal ─── */}
      <AnimatePresence>
        {showReportModal && (
          <motion.div className="fixed inset-0 z-[300] flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowReportModal(false)} />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
              dir="rtl"
              initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-black text-base">الإبلاغ عن <span className="text-blue-600 dark:text-blue-400">{vendor.businessName}</span></h3>
                <button type="button" onClick={() => setShowReportModal(false)}
                  className="p-1.5 hover:bg-secondary rounded-xl"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex flex-col gap-2">
                {['أسعار مضللة أو مزيفة', 'نشاط مزيف', 'سلوك مشبوه', 'سبب آخر'].map(reason => (
                  <button key={reason} type="button"
                    onClick={() => setReportReason(reason)}
                    className={`text-right px-3 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                      reportReason === reason
                        ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-800/40 text-red-700 dark:text-red-300'
                        : 'border-border hover:bg-secondary'
                    }`}>
                    {reason}
                  </button>
                ))}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowReportModal(false)}
                  className="flex-1 py-2.5 rounded-2xl border border-border font-bold text-sm hover:bg-secondary transition-colors">
                  إلغاء
                </button>
                <button type="button" onClick={() => void submitReport()}
                  disabled={!reportReason || reportSending}
                  className="flex-1 py-2.5 rounded-2xl bg-red-500 text-white font-black text-sm disabled:opacity-50 active:scale-95 transition-all flex items-center justify-center gap-2">
                  {reportSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                  إرسال البلاغ
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Unfollow confirmation ─── */}
      <AnimatePresence>
        {unfollowConfirm && (
          <motion.div className="fixed inset-0 z-[300] flex items-center justify-center p-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setUnfollowConfirm(false)}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div
              className="relative z-10 bg-card rounded-3xl p-6 shadow-2xl w-full max-w-sm" dir="rtl"
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              onClick={e => e.stopPropagation()}>
              <h3 className="font-black text-base mb-2">إلغاء المتابعة؟</h3>
              <p className="text-sm text-muted-foreground mb-5">هل تريد إلغاء متابعة <span className="font-bold text-blue-600 dark:text-blue-400">{vendor.businessName}</span>؟</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setUnfollowConfirm(false)}
                  className="flex-1 py-2.5 rounded-2xl border border-border font-bold text-sm hover:bg-secondary transition-colors">
                  إلغاء
                </button>
                <button type="button" onClick={() => void handleUnfollow()} disabled={followLoading}
                  className="flex-1 py-2.5 rounded-2xl bg-destructive text-destructive-foreground font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                  {followLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'إلغاء المتابعة'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Complete profile gate ─── */}
      <AnimatePresence>
        {showCompleteProfileModal && (
          <motion.div
            className="fixed inset-0 z-[400] flex items-center justify-center p-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowCompleteProfileModal(false)}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div
              className="relative z-10 bg-card rounded-3xl p-7 shadow-2xl w-full max-w-sm flex flex-col items-center gap-5 text-center"
              dir="rtl"
              initial={{ scale: 0.88, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.88, y: 16 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              onClick={e => e.stopPropagation()}>

              {/* Icon */}
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <Users className="w-8 h-8 text-primary" />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-1.5">
                <h3 className="font-black text-lg leading-snug">الملف الشخصي غير مكتمل</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  يجب عليك اكمال ملفك الشخصي لتستطيع متابعة هذا النشاط
                </p>
              </div>

              {/* Buttons */}
              <div className="flex flex-col gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => { setShowCompleteProfileModal(false); navigate('/app/complete-profile'); }}
                  className="w-full py-3 rounded-2xl bg-primary text-primary-foreground font-black text-sm transition-opacity active:opacity-80">
                  اكمل الملف الشخصي
                </button>
                <button
                  type="button"
                  onClick={() => setShowCompleteProfileModal(false)}
                  className="w-full py-2.5 rounded-2xl border border-border font-bold text-sm text-muted-foreground hover:bg-secondary transition-colors">
                  ليس الآن
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
