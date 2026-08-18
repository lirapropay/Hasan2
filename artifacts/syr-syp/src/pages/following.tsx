import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'wouter';
import {
  ChevronLeft, UserMinus, Loader2, Building2, Users, Search, X,
  SortAsc, Clock, TrendingUp, ChevronDown,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-context';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { toast } from 'sonner';

interface FollowedVendor {
  vendorId: string;
  businessName: string;
  category: string;
  logoUrl: string | null;
  governorate: string | null;
  isGolden: boolean;
  badge_type?: string;
  followedAt: string;
}

interface VendorSearchResult {
  vendorId: string;
  businessName: string;
  logoUrl: string | null;
  isGolden: boolean;
  badge_type?: string;
}

type SortMode = 'recent' | 'name' | 'visited';

function formatDateYMD(dateStr: string): string {
  const d = new Date(dateStr);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

const CAT_LABELS: Record<string, string> = {
  currency: 'صرافة وعملات',
  gold: 'ذهب ومجوهرات',
  fuel: 'محروقات',
  food: 'مواد غذائية',
  vegetables: 'خضار وفواكه',
  meat: 'لحوم',
  construction: 'مواد بناء',
  agriculture: 'زراعة',
  transport: 'نقل وشحن',
  electronics: 'إلكترونيات',
  feed: 'أعلاف',
};

const SORT_OPTIONS: { id: SortMode; label: string; icon: React.ElementType }[] = [
  { id: 'recent',  label: 'تمت متابعته مؤخراً', icon: Clock },
  { id: 'name',    label: 'ترتيب حسب الإسم',    icon: SortAsc },
  { id: 'visited', label: 'الأكثر زيارة',        icon: TrendingUp },
];

function getVisitCounts(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem('syp-vendor-visits') ?? '{}') as Record<string, number>; }
  catch { return {}; }
}

export default function FollowingPage() {
  const [, navigate] = useLocation();
  const { getToken, user } = useAuth();
  const [vendors, setVendors] = useState<FollowedVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [unfollowConfirm, setUnfollowConfirm] = useState<FollowedVendor | null>(null);
  const [unfollowing, setUnfollowing] = useState(false);
  const [fetchError, setFetchError] = useState(false);

  // — Autocomplete search state —
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<VendorSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // — Sort state —
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  const authFetch = useCallback(async (url: string, opts?: RequestInit) => {
    const token = await getToken();
    return fetch(url, {
      ...opts,
      headers: { ...(opts?.headers as Record<string, string>), Authorization: `Bearer ${token}` },
    });
  }, [getToken]);

  const loadFollowings = useCallback(async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const res = await authFetch('/api/vendor/my-followings');
      if (res.ok) {
        setVendors(await res.json() as FollowedVendor[]);
      } else {
        setFetchError(true);
      }
    } catch {
      setFetchError(true);
    }
    setLoading(false);
  }, [authFetch]);

  const [location] = useLocation();
  useEffect(() => {
    if (user) void loadFollowings();
    else setLoading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loadFollowings, location]);

  // — Debounced search API call —
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) { setSearchResults([]); setShowDropdown(false); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/vendor/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json() as VendorSearchResult[];
          setSearchResults(data);
          setShowDropdown(true);
        }
      } finally { setSearching(false); }
    }, 280);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
          searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setShowSortDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const followedIds = useMemo(() => new Set(vendors.map(v => v.vendorId)), [vendors]);

  // — Sorted vendor list —
  const sortedVendors = useMemo(() => {
    const list = [...vendors];
    if (sortMode === 'name') return list.sort((a, b) => a.businessName.localeCompare(b.businessName, 'ar'));
    if (sortMode === 'visited') {
      const visits = getVisitCounts();
      return list.sort((a, b) => (visits[b.vendorId] ?? 0) - (visits[a.vendorId] ?? 0));
    }
    return list.sort((a, b) => new Date(b.followedAt).getTime() - new Date(a.followedAt).getTime());
  }, [vendors, sortMode]);

  const handleUnfollow = async (v: FollowedVendor) => {
    setUnfollowing(true);
    try {
      const res = await authFetch(`/api/vendor/follow/${v.vendorId}`, { method: 'DELETE' });
      if (res.ok) {
        setVendors(prev => prev.filter(x => x.vendorId !== v.vendorId));
        toast.success(`تم إلغاء متابعة ${v.businessName}`);
      }
    } catch { /**/ }
    setUnfollowing(false);
    setUnfollowConfirm(null);
  };

  const goToVendor = (vendorId: string) => {
    // Track visit
    try {
      const visits = getVisitCounts();
      visits[vendorId] = (visits[vendorId] ?? 0) + 1;
      localStorage.setItem('syp-vendor-visits', JSON.stringify(visits));
    } catch {}
    setShowDropdown(false);
    navigate(`/app/vendor-profile/${vendorId}`);
  };

  const currentSortOption = SORT_OPTIONS.find(o => o.id === sortMode)!;

  if (!user && !loading) {
    navigate('/app/sign-in');
    return null;
  }

  return (
    <div className="flex flex-col pb-28 min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <div className="sticky top-14 z-40 bg-background/95 backdrop-blur-xl border-b border-border/60 px-4 py-3 flex items-center gap-3">
        <button type="button" onClick={() => navigate('/app/home')} className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
          <ChevronLeft className="w-5 h-5 rotate-180" />
        </button>
        <div className="flex-1 min-w-0">
          <span className="font-black text-sm">المتابعات</span>
          {!loading && vendors.length > 0 && (
            <span className="mr-2 text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
              {vendors.length}
            </span>
          )}
        </div>
      </div>

      <div className="px-4 pt-3 pb-1 flex flex-col gap-2">
        {/* ── Google-style autocomplete search ── */}
        <div className="relative">
          <div className="flex items-center gap-2 bg-secondary/70 rounded-2xl px-3 py-2.5 border border-border/60 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20 transition-all">
            {searching
              ? <Loader2 className="w-4 h-4 text-primary animate-spin flex-shrink-0" />
              : <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => { if (searchResults.length > 0) setShowDropdown(true); }}
              placeholder="ابحث عن أي تاجر بالاسم..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
              dir="rtl"
            />
            {searchQuery && (
              <button type="button" onClick={() => { setSearchQuery(''); setShowDropdown(false); }}>
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Autocomplete dropdown */}
          <AnimatePresence>
            {showDropdown && searchResults.length > 0 && (
              <motion.div
                ref={dropdownRef}
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="absolute top-full mt-1.5 w-full bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
              >
                <div className="py-1 max-h-72 overflow-y-auto">
                  {searchResults.map((v, i) => {
                    const isFollowed = followedIds.has(v.vendorId);
                    return (
                      <button
                        key={v.vendorId}
                        type="button"
                        onClick={() => goToVendor(v.vendorId)}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-right hover:bg-secondary/60 transition-colors ${i < searchResults.length - 1 ? 'border-b border-border/40' : ''}`}
                      >
                        {/* Logo */}
                        <div className="w-9 h-9 rounded-xl overflow-hidden bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/30 flex items-center justify-center flex-shrink-0">
                          {v.logoUrl
                            ? <img src={v.logoUrl} className="w-full h-full object-cover" alt="" />
                            : <Building2 className="w-4.5 h-4.5 text-amber-500" />}
                        </div>
                        {/* Name + badge */}
                        <div className="flex-1 min-w-0 flex items-center gap-0.5">
                          <span className="font-bold text-sm text-blue-600 dark:text-blue-400 truncate">
                            {v.businessName}
                          </span>
                          <VendorBadge badgeType={v.badge_type} isGolden={v.isGolden} size={16} />
                        </div>
                        {isFollowed && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold flex-shrink-0">
                            تتابعه
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Sort dropdown ── */}
        {!loading && vendors.length > 0 && (
          <div className="relative" ref={sortDropdownRef}>
            <button
              type="button"
              onClick={() => setShowSortDropdown(v => !v)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary/60 border border-border/50 text-sm text-muted-foreground hover:bg-secondary transition-colors"
            >
              <currentSortOption.icon className="w-3.5 h-3.5 text-primary" />
              <span className="font-bold text-xs">{currentSortOption.label}</span>
              <ChevronDown className={`w-3.5 h-3.5 mr-auto transition-transform ${showSortDropdown ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
              {showSortDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute top-full mt-1 right-0 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden min-w-[200px]"
                >
                  {SORT_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { setSortMode(opt.id); setShowSortDropdown(false); }}
                      className={`w-full flex items-center gap-2 px-4 py-2.5 text-sm text-right transition-colors hover:bg-secondary/60 ${sortMode === opt.id ? 'text-primary font-black bg-primary/8' : 'text-foreground'}`}
                    >
                      <opt.icon className={`w-3.5 h-3.5 flex-shrink-0 ${sortMode === opt.id ? 'text-primary' : 'text-muted-foreground'}`} />
                      {opt.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="px-4 pt-2 flex flex-col gap-3">
        {loading ? (
          <Card className="border-none shadow-sm overflow-hidden">
            <CardContent className="p-0">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className={`flex items-center gap-3 px-4 py-3.5 ${i < 5 ? 'border-b border-border/40' : ''}`}>
                  <Skeleton className="w-12 h-12 rounded-xl flex-shrink-0" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-3.5 w-36 rounded" />
                    <Skeleton className="h-2.5 w-24 rounded" />
                  </div>
                  <Skeleton className="h-7 w-24 rounded-xl flex-shrink-0" />
                </div>
              ))}
            </CardContent>
          </Card>
        ) : fetchError ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-4 py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
              <Users className="w-8 h-8 text-red-400" />
            </div>
            <div>
              <p className="font-black text-base mb-1">حدث خطأ في تحميل البيانات</p>
              <p className="text-sm text-muted-foreground">تعذّر جلب قائمة متابعاتك</p>
            </div>
            <button type="button" onClick={() => void loadFollowings()}
              className="px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-black text-sm active:scale-95 transition-all">
              إعادة المحاولة
            </button>
          </motion.div>
        ) : vendors.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-4 py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Users className="w-8 h-8 text-primary/40" />
            </div>
            <div>
              <p className="font-black text-base mb-1">لا تتابع أي تاجر بعد</p>
              <p className="text-sm text-muted-foreground">ابحث عن التجار في الأسعار المحلية وتابعهم لتظهر هنا</p>
            </div>
            <button type="button" onClick={() => navigate('/app/home')}
              className="px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground font-black text-sm active:scale-95 transition-all">
              استعرض أسعار التجار
            </button>
          </motion.div>
        ) : (
          <Card className="border-none shadow-sm overflow-hidden">
            <CardContent className="p-0">
              {sortedVendors.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-bold">لا يوجد تجار مطابقون</p>
                </div>
              )}
              {sortedVendors.map((v, i) => (
                <motion.div
                  key={v.vendorId}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer hover:bg-secondary/40 transition-colors ${i < sortedVendors.length - 1 ? 'border-b border-border/40' : ''}`}
                  onClick={() => goToVendor(v.vendorId)}
                >
                  {/* Logo */}
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/30 flex items-center justify-center flex-shrink-0">
                    {v.logoUrl
                      ? <img src={v.logoUrl} className="w-full h-full object-cover" alt="" />
                      : <Building2 className="w-6 h-6 text-amber-500" />}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-0.5 mb-0.5">
                      <span className="font-black text-sm text-blue-600 dark:text-blue-400 truncate">
                        {v.businessName}
                      </span>
                      <VendorBadge badgeType={v.badge_type} isGolden={v.isGolden} size={16} />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {v.category && (
                        <span className="text-[10px] text-muted-foreground">
                          {CAT_LABELS[v.category] ?? v.category}
                        </span>
                      )}
                      {v.governorate && (
                        <span className="text-[10px] text-muted-foreground">· {v.governorate}</span>
                      )}
                      <span className="text-[10px] text-muted-foreground/60 mr-auto" dir="ltr">
                        {formatDateYMD(v.followedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Unfollow button */}
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); setUnfollowConfirm(v); }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-secondary text-muted-foreground text-[11px] font-bold active:scale-95 transition-all hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20 flex-shrink-0"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    إلغاء المتابعة
                  </button>
                </motion.div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Unfollow confirmation modal */}
      <AnimatePresence>
        {unfollowConfirm && (
          <motion.div className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => !unfollowing && setUnfollowConfirm(null)} />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-5 shadow-2xl mx-auto"
              initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
                  <UserMinus className="w-7 h-7 text-red-500" />
                </div>
                <div>
                  <h3 className="font-black text-base mb-1">إلغاء المتابعة</h3>
                  <p className="text-sm text-muted-foreground">
                    هل تريد إلغاء متابعة{' '}
                    <strong className="text-foreground">{unfollowConfirm.businessName}</strong>؟
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button type="button" disabled={unfollowing} onClick={() => setUnfollowConfirm(null)}
                  className="flex-1 py-3 rounded-2xl bg-secondary text-foreground font-bold text-sm disabled:opacity-60">
                  تراجع
                </button>
                <button type="button" disabled={unfollowing}
                  onClick={() => void handleUnfollow(unfollowConfirm)}
                  className="flex-1 py-3 rounded-2xl bg-red-500 text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2">
                  {unfollowing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserMinus className="w-4 h-4" />}
                  إلغاء المتابعة
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
