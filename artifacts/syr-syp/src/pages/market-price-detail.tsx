import React, { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useRoute, useLocation, useSearch, Link } from 'wouter';
import {
  ChevronLeft, ChevronRight, MapPin, Phone, Building2, TrendingUp, TrendingDown,
  Bell, ChevronDown, ChevronUp, AlertCircle, X,
  Gem, Zap, ShoppingBag, ShoppingCart, Leaf, Sprout, Wrench, Truck, Smartphone, Bitcoin, Store,
  Star, Flag, CheckCircle, UserPlus, UserCheck, Loader2, Share2, Eye
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { useMarketOpen } from '@/components/live-badge';
import { GuestModal } from '@/components/guest-modal';
import { ProfileIncompleteModal } from '@/components/profile-incomplete-modal';
import { useApp } from '@/context/app-context';
import { useUser, useAuth } from '@/context/auth-context';
import { useGetProfile } from '@workspace/api-client-react';
import { useVendorFollowCache } from '@/context/vendor-follow-context';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  BarChart, Bar, Cell
} from 'recharts';
import { syncVendorRating } from '@/lib/user-prefs-sync';

type Period = 'daily' | 'weekly' | 'monthly';

function generateHistory(basePrice: number, period: Period) {
  const points = period === 'daily' ? 24 : period === 'weekly' ? 7 : 30;
  const labels = period === 'daily'
    ? Array.from({ length: 24 }, (_, i) => `${i}:00`)
    : period === 'weekly'
      ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
      : Array.from({ length: 30 }, (_, i) => `${i + 1}`);
  let price = basePrice * (1 + (Math.random() - 0.5) * 0.04);
  return Array.from({ length: points }, (_, i) => {
    price = price * (1 + (Math.random() - 0.5) * 0.008);
    return { label: labels[i] ?? `${i + 1}`, rate: parseFloat(price.toFixed(0)) };
  });
}

interface PriceSource {
  vendorId?: string;
  businessName: string;
  phone: string;
  address: string;
  logoUrl: string | null;
  isGolden?: boolean;
  badge_type?: string;
  avgRating?: number | null;
  ratingCount?: number;
  price: number;
  priceBuy: number | null;
  priceSell: number | null;
  trustScore: number;
  governorate: string | null;
  city: string | null;
  notes: string | null;
  updatedAt: string;
}

interface MarketPrice {
  productNameAr: string;
  productName: string;
  category: string;
  unit: string;
  currency: string;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  weightedAvg: number;
  sourceCount: number;
  governorate: string | null;
  sources: PriceSource[];
}

const CAT_LABELS: Record<string, string> = {
  currency: 'صرافة وعملات', gold: 'ذهب ومجوهرات', fuel: 'محروقات',
  food: 'مواد غذائية', vegetables: 'خضار وفواكه', meat: 'لحوم',
  construction: 'مواد بناء', agriculture: 'زراعة', metals: 'معادن',
  transport: 'نقل وشحن', electronics: 'إلكترونيات', crypto: 'كريبتو',
  local_market: 'أسواق محلية', feed: 'أعلاف', oils: 'الزيوت وزيت الزيتون',
};

const CAT_COLORS: Record<string, string> = {
  currency: '#0284c7', gold: '#f59e0b', fuel: '#ef4444',
  food: '#22c55e', vegetables: '#16a34a', meat: '#dc2626',
  construction: '#78716c', agriculture: '#65a30d', metals: '#9ca3af',
  transport: '#8b5cf6', electronics: '#06b6d4', crypto: '#f97316',
  local_market: '#d97706', feed: '#84cc16', oils: '#78a75a',
};

function CategoryIcon({ category, className = 'w-5 h-5', color }: { category: string; className?: string; color?: string }) {
  const props = { className, ...(color ? { style: { color } } : {}) };
  switch (category) {
    case 'currency':     return <TrendingUp {...props} />;
    case 'gold':         return <Gem {...props} />;
    case 'fuel':         return <Zap {...props} />;
    case 'food':         return <ShoppingBag {...props} />;
    case 'vegetables':   return <Leaf {...props} />;
    case 'meat':         return <ShoppingCart {...props} />;
    case 'construction': return <Building2 {...props} />;
    case 'agriculture':  return <Sprout {...props} />;
    case 'metals':       return <Wrench {...props} />;
    case 'transport':    return <Truck {...props} />;
    case 'electronics':  return <Smartphone {...props} />;
    case 'crypto':       return <Bitcoin {...props} />;
    case 'local_market': return <Store {...props} />;
    case 'feed':         return <Sprout {...props} />;
    default:             return <Store {...props} />;
  }
}

const RANK_COLORS = ['#f59e0b', '#94a3b8', '#cd7c3a'];

// ─── Rating helpers (localStorage) ───────────────────────────────────────────
const RATINGS_KEY = 'syp-vendor-ratings';
const REPORTS_KEY = 'syp-vendor-reports';

type VoteType = 1 | 2 | 3 | 4 | 5;

function getVote(businessName: string): VoteType | null {
  try {
    const val = (JSON.parse(localStorage.getItem(RATINGS_KEY) ?? '{}') as Record<string, number>)[businessName];
    return val >= 1 && val <= 5 ? (val as VoteType) : null;
  } catch { return null; }
}

function setVote(businessName: string, vote: VoteType | null) {
  try {
    const data: Record<string, number> = JSON.parse(localStorage.getItem(RATINGS_KEY) ?? '{}');
    if (vote === null) delete data[businessName]; else data[businessName] = vote;
    localStorage.setItem(RATINGS_KEY, JSON.stringify(data));
  } catch {}
  syncVendorRating(businessName, vote ? (vote >= 4 ? 'up' : vote <= 2 ? 'down' : null) : null);
}

const reportsKey = (userId?: string) => userId ? `${REPORTS_KEY}-${userId}` : REPORTS_KEY;

function hasReported(businessName: string, userId?: string): boolean {
  try { return (JSON.parse(localStorage.getItem(reportsKey(userId)) ?? '[]') as string[]).includes(businessName); }
  catch { return false; }
}

function addReport(businessName: string, reason: string, userId?: string) {
  try {
    const key = reportsKey(userId);
    const list: string[] = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!list.includes(businessName)) {
      list.push(businessName);
      localStorage.setItem(key, JSON.stringify(list));
    }
    const report = { businessName, reason, timestamp: Date.now() };
    const existing: typeof report[] = JSON.parse(localStorage.getItem('syp-vendor-report-list') ?? '[]');
    existing.push(report);
    localStorage.setItem('syp-vendor-report-list', JSON.stringify(existing.slice(-100)));
  } catch {}
}

function formatRelativeAr(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m}د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h}س`;
  return `منذ ${Math.floor(h / 24)}ي`;
}

function AlertModal({ onClose, productName, currentPrice, currentBuy, currentSell, t, formatNum }: {
  onClose: () => void;
  productName: string;
  currentPrice: number;
  currentBuy: number | null;
  currentSell: number | null;
  t: (k: string) => string;
  formatNum: (v: number, o?: { decimals?: number }) => string;
}) {
  const { getToken } = useUser();
  const hasBuySell = currentBuy !== null && currentSell !== null;
  const [alertType, setAlertType] = useState<'buy' | 'sell' | 'price'>(hasBuySell ? 'buy' : 'price');
  const [targetPrice, setTargetPrice] = useState('');
  const [saved, setSaved] = useState(false);

  const handleCreate = async () => {
    if (!targetPrice) return;
    try {
      const tok = await getToken();
      await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
        body: JSON.stringify({ code: productName, nameAr: productName, type: alertType === 'price' ? 'buy' : alertType, targetPrice: parseFloat(targetPrice) }),
      });
    } catch { /* ignore */ }
    setSaved(true);
    setTimeout(onClose, 1500);
  };

  const refPrice = alertType === 'buy' ? (currentBuy ?? currentPrice)
    : alertType === 'sell' ? (currentSell ?? currentPrice)
    : currentPrice;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="w-full max-w-sm bg-card rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b bg-primary/5">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Bell className="w-5 h-5 text-accent" /> {t('priceAlert')}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-secondary">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        <div className="p-4">
          {saved ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Bell className="w-8 h-8 text-primary" />
              </div>
              <p className="font-bold text-primary text-lg">تم إنشاء التنبيه بنجاح!</p>
              <p className="text-sm text-foreground/70 dark:text-white mt-1">سيتم إعلامك عند بلوغ السعر المستهدف</p>
            </div>
          ) : (
            <>
              <div className="bg-secondary/50 rounded-xl p-3 mb-4 flex justify-around items-center">
                {hasBuySell ? (
                  <>
                    <div className="text-center">
                      <p className="text-xs text-foreground/60 dark:text-white/70 mb-1">{t('buyPrice')}</p>
                      <p className="font-bold text-foreground dark:text-white text-sm">
                        {formatNum(currentBuy!, { decimals: 0 })} ل.س
                      </p>
                    </div>
                    <div className="w-px h-8 bg-border" />
                    <div className="text-center">
                      <p className="text-xs text-foreground/60 dark:text-white/70 mb-1">{t('sellPrice')}</p>
                      <p className="font-bold text-foreground dark:text-white text-sm">
                        {formatNum(currentSell!, { decimals: 0 })} ل.س
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="text-center">
                    <p className="text-xs text-foreground/60 dark:text-white/70 mb-1">{t('currentPrice')}</p>
                    <p className="font-bold text-foreground dark:text-white text-sm">
                      {formatNum(currentPrice, { decimals: 0 })} ل.س
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs font-semibold text-foreground/70 dark:text-white mb-2">{t('priceType')}</p>
              <div className="flex gap-2 mb-4">
                {hasBuySell ? (
                  <>
                    <button type="button" onClick={() => setAlertType('buy')}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${alertType === 'buy' ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/30'}`}>
                      {t('buyPrice')}
                    </button>
                    <button type="button" onClick={() => setAlertType('sell')}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${alertType === 'sell' ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/30'}`}>
                      {t('sellPrice')}
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setAlertType('price')}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold border-2 bg-primary text-primary-foreground border-primary">
                    {t('currentPrice')}
                  </button>
                )}
              </div>
              <p className="text-xs font-semibold text-foreground/70 dark:text-white mb-2">{t('targetPrice')}</p>
              <Input type="number" value={targetPrice}
                onChange={e => setTargetPrice(e.target.value)}
                placeholder={`${formatNum(refPrice, { decimals: 0 })}`}
                className="mb-4 h-12 text-lg" dir="ltr" />
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={onClose}>إلغاء</Button>
                <Button onClick={() => void handleCreate()} className="flex-1" disabled={!targetPrice}>
                  <Bell className="w-4 h-4 ml-2" /> {t('createAlert')}
                </Button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function VendorPopup({ source, onClose, formatNum: _formatNum, profileCompleted }: { source: PriceSource; onClose: () => void; formatNum: (v: number, o?: { decimals?: number }) => string; profileCompleted: boolean | undefined }) {
  const { isSignedIn } = useUser();
  const { getToken } = useAuth();
  const { getCachedFollow, setCachedFollow } = useVendorFollowCache();
  const cachedState = source.vendorId ? getCachedFollow(source.vendorId) : undefined;
  const [following, setFollowing] = React.useState<boolean | null>(cachedState ?? null);
  const [followStatusLoaded, setFollowStatusLoaded] = React.useState(cachedState !== undefined);
  const [followLoading, setFollowLoading] = React.useState(false);
  const [unfollowConfirm, setUnfollowConfirm] = React.useState(false);
  const [shareCopied, setShareCopied] = React.useState(false);
  const [showProfileIncomplete, setShowProfileIncomplete] = React.useState(false);

  React.useEffect(() => {
    if (!source.vendorId || !isSignedIn) { setFollowStatusLoaded(true); return; }
    const t = async () => {
      try {
        const token = await getToken();
        const res = await fetch(`/api/vendor/follow/${source.vendorId}/status`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const d = await res.json() as { following: boolean };
          setFollowing(d.following);
          setCachedFollow(source.vendorId!, d.following);
        }
      } catch { /**/ }
      setFollowStatusLoaded(true);
    };
    void t();
  }, [source.vendorId, isSignedIn, getToken, setCachedFollow]);

  const doFollow = async () => {
    if (!source.vendorId) return;
    if (profileCompleted === false) { setShowProfileIncomplete(true); return; }
    setFollowLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/vendor/follow/${source.vendorId}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) { setFollowing(true); setCachedFollow(source.vendorId, true); }
    } catch { /**/ }
    setFollowLoading(false);
  };

  const doUnfollow = async () => {
    if (!source.vendorId) return;
    setFollowLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/vendor/follow/${source.vendorId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) { setFollowing(false); setCachedFollow(source.vendorId, false); }
    } catch { /**/ }
    setFollowLoading(false);
    setUnfollowConfirm(false);
  };

  return (
    <>
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[200] flex items-end justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        <motion.div
          className="relative z-10 w-full max-w-md bg-card rounded-t-3xl p-5 pb-8 shadow-2xl"
          dir="rtl"
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-0.5">
              <h3 className="font-black text-base text-blue-600 dark:text-blue-400">{source.businessName}</h3>
              <VendorBadge badgeType={source.badge_type} isGolden={source.isGolden} showGlow={!!(source.isGolden)} size={22} />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/app/vendor-profile/${source.vendorId}`;
                  if (navigator.share) {
                    navigator.share({ title: source.businessName, url }).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error(e); });
                  } else {
                    void navigator.clipboard.writeText(url).then(() => {
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2000);
                    });
                  }
                }}
                className="p-1.5 hover:bg-secondary rounded-xl transition-colors text-pink-500"
                title="مشاركة"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button type="button" onClick={onClose} className="p-1.5 hover:bg-secondary rounded-xl">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {shareCopied && (
            <div className="mb-3 text-center text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl py-1.5">
              ✓ تم نسخ رابط التاجر
            </div>
          )}

          <div className="flex gap-3 items-start">
            {source.logoUrl ? (
              <img src={source.logoUrl} className="w-14 h-14 rounded-xl object-cover border border-border flex-shrink-0" alt="" />
            ) : (
              <div className="w-14 h-14 rounded-xl flex items-center justify-center border border-amber-200/60 flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #fef3c730, #fbbf2420)' }}>
                <Building2 className="w-7 h-7 text-amber-600" />
              </div>
            )}
            <div className="flex flex-col gap-1.5 flex-1">
              {source.avgRating != null && (
                <div className="flex items-center gap-1.5">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star key={s} className={`w-3 h-3 ${s <= Math.round(source.avgRating!) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30 fill-muted-foreground/10'}`} />
                    ))}
                  </div>
                  <span className="text-xs font-bold text-amber-500">{source.avgRating.toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground">({source.ratingCount ?? 0})</span>
                </div>
              )}
              {source.phone && (
                <a href={`tel:${source.phone}`} className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <span className="text-sm font-bold text-primary" dir="ltr">{source.phone}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-primary/60 flex-shrink-0" />
                </a>
              )}
              <div className="flex flex-col gap-0.5">
                {(source.governorate || source.city) && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {[source.governorate, source.city].filter(Boolean).join(' / ')}
                    </span>
                  </div>
                )}
                {source.address && <span className="text-sm font-semibold text-neutral-900 dark:text-white pr-5">{source.address}</span>}
              </div>
            </div>
          </div>

          {/* Follow button */}
          {source.vendorId && (
            isSignedIn ? (
              !followStatusLoaded ? (
                <div className="w-full mt-4 py-2.5 rounded-2xl bg-secondary flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : unfollowConfirm ? (
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => setUnfollowConfirm(false)}
                    className="flex-1 py-2.5 rounded-2xl bg-secondary text-foreground font-bold text-sm">تراجع</button>
                  <button type="button" disabled={followLoading} onClick={() => void doUnfollow()}
                    className="flex-1 py-2.5 rounded-2xl bg-red-500 text-white font-black text-sm disabled:opacity-60 flex items-center justify-center gap-2">
                    {followLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                    تأكيد الإلغاء
                  </button>
                </div>
              ) : (
                <button type="button" disabled={followLoading}
                  onClick={() => { if (following) setUnfollowConfirm(true); else void doFollow(); }}
                  className={`w-full mt-4 py-2.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 ${following ? 'bg-secondary text-muted-foreground border border-border' : 'bg-primary text-primary-foreground'}`}>
                  {followLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : following ? <><UserCheck className="w-4 h-4" /> أتابع</> : <><UserPlus className="w-4 h-4" /> متابعة</>}
                </button>
              )
            ) : (
              <button type="button" onClick={onClose}
                className="w-full mt-4 py-2.5 rounded-2xl font-black text-sm bg-primary/10 text-primary flex items-center justify-center gap-2 transition-all active:scale-95">
                <UserPlus className="w-4 h-4" /> سجل دخول للمتابعة
              </button>
            )
          )}

          {/* View full profile */}
          {source.vendorId && (
            <Link href={`/app/vendor-profile/${source.vendorId}`} onClick={onClose}>
              <button type="button" className="w-full mt-2 py-2 rounded-2xl font-bold text-sm bg-primary/10 text-primary border border-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 hover:bg-primary/15">
                عرض الملف الشخصي
              </button>
            </Link>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
    <ProfileIncompleteModal open={showProfileIncomplete} onClose={() => setShowProfileIncomplete(false)} />
    </>
  );
}


function SourceCard({
  source, rank, onInfoClick, formatNum, profileCompleted
}: { source: PriceSource; rank: number; onInfoClick: () => void; formatNum: (v: number, o?: { decimals?: number }) => string; profileCompleted: boolean | undefined }) {
  const rankColor = rank <= 3 ? RANK_COLORS[rank - 1] : undefined;
  const [vote, setVoteState] = useState<VoteType | null>(() => getVote(source.businessName));
  const { getToken } = useAuth();
  const { isSignedIn, user } = useUser();
  const [reported, setReported] = useState(() => hasReported(source.businessName, user?.id));
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [pendingRating, setPendingRating] = useState<VoteType | null>(null);
  const [ratingComment, setRatingComment] = useState('');
  const [showPrices, setShowPrices] = useState(false);
  const [showProfileIncomplete, setShowProfileIncomplete] = useState(false);

  const handleVote = (v: VoteType) => {
    const next = vote === v ? null : v;
    setVote(source.businessName, next);
    setVoteState(next as VoteType | null);
  };

  const submitReport = useCallback(async () => {
    if (!reportReason.trim()) return;
    setReportSending(true);
    addReport(source.businessName, reportReason, user?.id);
    setReported(true);
    try {
      if (source.vendorId) {
        const tok = await getToken();
        await fetch('/api/vendor/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tok}` },
          body: JSON.stringify({ vendorId: source.vendorId, reason: reportReason.trim() }),
        });
      }
    } catch { /**/ }
    setReportSending(false);
    setShowReport(false);
    toast.success('تم الإبلاغ بنجاح');
  }, [source.businessName, source.vendorId, reportReason, user?.id, getToken]);

  const openRatingModal = (star: VoteType) => {
    if (isSignedIn && profileCompleted === false) { setShowProfileIncomplete(true); return; }
    setPendingRating(star);
    setRatingComment('');
    setShowRatingModal(true);
  };

  const submitRating = async () => {
    if (!pendingRating) return;
    handleVote(pendingRating);
    if (isSignedIn && source.vendorId) {
      try {
        const tok = await getToken();
        await fetch(`/api/vendor/ratings/${source.vendorId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tok}` },
          body: JSON.stringify({ rating: pendingRating, comment: ratingComment.trim() || undefined }),
        });
      } catch { /**/ }
    }
    setShowRatingModal(false);
  };

  return (
    <>
    <div className="flex gap-3 px-4 py-3 border-b border-border/40 last:border-0">
      <div className="flex-shrink-0 w-5 flex items-start pt-1.5">
        <span className="text-sm font-black tabular-nums" style={{ color: rankColor ?? 'var(--foreground)' }}>
          {rank}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <button type="button" onClick={onInfoClick} className="flex items-center gap-0.5 mb-0.5 w-full text-right focus:outline-none">
          {source.logoUrl ? (
            <img src={source.logoUrl} alt={source.businessName}
              className="w-5 h-5 rounded-md object-cover border border-border flex-shrink-0" />
          ) : (
            <div className="w-5 h-5 rounded-md flex items-center justify-center border border-amber-200/60 flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #fef3c730, #fbbf2420)' }}>
              <Building2 className="w-3 h-3 text-amber-600" />
            </div>
          )}
          <p className="font-black text-sm break-words text-blue-600 dark:text-blue-400">{source.businessName}</p>
          <VendorBadge badgeType={source.badge_type} isGolden={source.isGolden} showGlow={!!(source.isGolden)} size={16} />
        </button>

        {source.avgRating != null && (
          <div className="flex items-center gap-1 mb-1">
            {[1, 2, 3, 4, 5].map(s => (
              <Star key={s} className={`w-2.5 h-2.5 ${s <= Math.round(source.avgRating!) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/20 fill-muted-foreground/10'}`} />
            ))}
            <span className="text-[9px] font-bold text-amber-500 ml-0.5">{source.avgRating.toFixed(1)}</span>
          </div>
        )}

        {source.phone && (
          <a href={`tel:${source.phone}`} className="flex items-center gap-1.5 mb-0.5">
            <Phone className="w-3 h-3 text-primary flex-shrink-0" />
            <span className="text-xs font-bold text-primary" dir="ltr">{source.phone}</span>
            <ChevronRight className="w-3 h-3 text-primary/60 flex-shrink-0" />
          </a>
        )}

        {(source.governorate || source.city || source.address) && (
          <div className="flex items-start gap-1 mb-1.5">
            <MapPin className="w-2.5 h-2.5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5">
              {(source.governorate || source.city) && (
                <span className="text-xs font-semibold text-neutral-800 dark:text-white/90">
                  {[source.governorate, source.city].filter(Boolean).join(' / ')}
                </span>
              )}
              {source.address && <span className="text-xs font-semibold text-neutral-800 dark:text-white/90">{source.address}</span>}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          {(source.priceBuy || source.priceSell) ? (
            showPrices ? (
              <>
                {source.priceBuy && (
                  <span className="text-sm font-black bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-lg">شراء: {formatNum(source.priceBuy, { decimals: 0 })}</span>
                )}
                {source.priceSell && (
                  <span className="text-sm font-black bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-lg">بيع: {formatNum(source.priceSell, { decimals: 0 })}</span>
                )}
              </>
            ) : (
              <button type="button" onClick={() => setShowPrices(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 transition-colors">
                <Eye className="w-3.5 h-3.5 text-primary" />
                عرض السعر
              </button>
            )
          ) : (
            <span className="text-sm font-black text-primary">
              {formatNum(source.price, { decimals: 0 })} <span className="text-[9px] font-normal text-muted-foreground">ل.س</span>
            </span>
          )}
          <span className="text-xs font-semibold text-neutral-800 dark:text-white/90 mr-auto">{formatRelativeAr(source.updatedAt)}</span>
        </div>

        {source.notes && (
          <p className="text-xs font-semibold text-neutral-800 dark:text-white/90 mt-1 leading-relaxed line-clamp-2">{source.notes}</p>
        )}

        {/* Star Rating + Report row */}
        <div className="flex items-center gap-2 mt-2">
          <button type="button" onClick={() => openRatingModal(vote ?? 3)}
            className="flex items-center gap-0.5 group">
            {([1, 2, 3, 4, 5] as VoteType[]).map(star => (
              <span key={star} className={`p-0.5 rounded transition-all ${(vote ?? 0) >= star ? 'text-amber-500' : 'text-muted-foreground/25 group-hover:text-amber-300'}`}>
                <Star className={`w-3.5 h-3.5 ${(vote ?? 0) >= star ? 'fill-amber-500' : ''}`} />
              </span>
            ))}
          </button>
          {vote !== null && (
            <span className="text-[9px] text-amber-500 font-bold">{vote}/5</span>
          )}
          <button type="button"
            onClick={() => {
              if (reported) return;
              if (isSignedIn && profileCompleted === false) { setShowProfileIncomplete(true); return; }
              setShowReport(true);
            }}
            className={`flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-bold transition-all mr-auto ${reported ? 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' : 'bg-secondary/60 text-muted-foreground hover:text-orange-500'}`}
          >
            <Flag className="w-3 h-3" />
            {reported ? 'تم الإبلاغ' : 'إبلاغ'}
          </button>
        </div>
      </div>
    </div>

    <AnimatePresence>
      {showReport && (
        <motion.div className="fixed inset-0 z-[300] flex items-end justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowReport(false)} />
          <motion.div
            className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
            dir="rtl"
            initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">الإبلاغ عن <span className="text-blue-600 dark:text-blue-400">{source.businessName}</span></h3>
              <button type="button" onClick={() => setShowReport(false)}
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
              <button type="button" onClick={() => setShowReport(false)}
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

    <ProfileIncompleteModal open={showProfileIncomplete} onClose={() => setShowProfileIncomplete(false)} />

    {/* Rating Modal */}
    <AnimatePresence>
      {showRatingModal && (
        <motion.div
          className="fixed inset-0 z-[300] flex items-end justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowRatingModal(false)} />
          <motion.div
            className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
            dir="rtl"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">تقييم {source.businessName}</h3>
              <button type="button" onClick={() => setShowRatingModal(false)}
                className="p-1.5 hover:bg-secondary rounded-xl"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex justify-center gap-2">
              {([1, 2, 3, 4, 5] as VoteType[]).map(star => (
                <button key={star} type="button"
                  onClick={() => setPendingRating(star === pendingRating ? null : star)}
                  className={`p-1 rounded-xl transition-all active:scale-90 ${(pendingRating ?? 0) >= star ? 'text-amber-500 scale-110' : 'text-muted-foreground/30 hover:text-amber-300'}`}
                >
                  <Star className={`w-8 h-8 ${(pendingRating ?? 0) >= star ? 'fill-amber-500' : ''}`} />
                </button>
              ))}
            </div>
            {pendingRating && (
              <p className="text-center text-sm font-black text-amber-500">{
                pendingRating === 5 ? 'ممتاز ⭐' :
                pendingRating === 4 ? 'جيد جداً' :
                pendingRating === 3 ? 'جيد' :
                pendingRating === 2 ? 'مقبول' : 'ضعيف'
              }</p>
            )}
            <textarea
              value={ratingComment}
              onChange={e => setRatingComment(e.target.value)}
              placeholder="أضف تعليقاً (اختياري)..."
              rows={3}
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
    </>
  );
}

export default function MarketPriceDetailPage() {
  const [, params] = useRoute('/app/market-price/:category/:product');
  const [, navigate] = useLocation();
  const search = useSearch();
  const urlVendorId = new URLSearchParams(search).get('vendorId');
  const category = params?.category ?? '';
  const productNameAr = decodeURIComponent(params?.product ?? '');

  const { t, formatNum } = useApp();
  const { isSignedIn } = useUser();
  const isMarketOpen = useMarketOpen();

  const [expanded, setExpanded] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<PriceSource | null>(null);
  const [period, setPeriod] = useState<Period>('daily');
  const [showAlert, setShowAlert] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showProfileIncomplete, setShowProfileIncomplete] = useState(false);
  const [pendingAlert, setPendingAlert] = useState(false);

  const { data: profileData, isLoading: profileLoading } = useGetProfile({
    query: { queryKey: ['profile', 'detail-guard'], enabled: !!isSignedIn, staleTime: 30_000 },
  });
  const profileCompleted = (profileData as unknown as { profileCompleted?: boolean } | undefined)?.profileCompleted;

  React.useEffect(() => {
    if (pendingAlert && !profileLoading) {
      setPendingAlert(false);
      if (profileCompleted === false) setShowProfileIncomplete(true);
      else setShowAlert(true);
    }
  }, [pendingAlert, profileLoading, profileCompleted]);

  const catColor = CAT_COLORS[category] ?? '#003C32';
  const catLabel = CAT_LABELS[category] ?? category;

  const { data: price = null, isLoading: loading, isError } = useQuery<MarketPrice | null>({
    queryKey: ['market-price-detail', category, productNameAr],
    queryFn: async () => {
      const res = await fetch(`/api/market/prices?category=${encodeURIComponent(category)}`);
      if (!res.ok) throw new Error('fetch failed');
      const data: MarketPrice[] = await res.json();
      return data.find(p => p.productNameAr === productNameAr) ?? null;
    },
    staleTime: 0,
  });

  const queryClient = useQueryClient();

  const sortedSources = React.useMemo(() => {
    const all = [...(price?.sources ?? [])].sort((a, b) => b.trustScore - a.trustScore);
    if (urlVendorId) {
      const filtered = all.filter(s => s.vendorId === urlVendorId);
      return filtered.length > 0 ? filtered : all;
    }
    return all;
  }, [price, urlVendorId]);

  /** Round to at most 1 decimal (9.5, not 9 or 9.55) */
  const sRound = (n: number) => Math.round(n * 10) / 10;
  /** Smart decimals: 1 if fractional, 0 if whole */
  const sDec = (n: number | null) => (n != null && n % 1 !== 0) ? 1 : 0;

  const avgBuy = React.useMemo(() => {
    const list = sortedSources.filter(s => s.priceBuy);
    return list.length ? sRound(list.reduce((a, s) => a + (s.priceBuy ?? 0), 0) / list.length) : null;
  }, [sortedSources]);

  const avgSell = React.useMemo(() => {
    const list = sortedSources.filter(s => s.priceSell);
    return list.length ? sRound(list.reduce((a, s) => a + (s.priceSell ?? 0), 0) / list.length) : null;
  }, [sortedSources]);

  const mainPrice = React.useMemo(() => {
    if (urlVendorId && sortedSources.length > 0) {
      const s = sortedSources[0];
      return sRound(s.priceSell ?? s.priceBuy ?? s.price);
    }
    // When buy+sell both exist, mainPrice = their average for consistency
    if (avgBuy != null && avgSell != null) return sRound((avgBuy + avgSell) / 2);
    return price ? sRound(price.weightedAvg || price.avgPrice) : 0;
  }, [price, urlVendorId, sortedSources, avgBuy, avgSell]);

  const history = React.useMemo(() => generateHistory(mainPrice || 1000, period), [mainPrice, period]);
  const first = history[0]?.rate ?? mainPrice;
  const last = history[history.length - 1]?.rate ?? mainPrice;
  const chartChange = ((last - first) / Math.max(first, 1)) * 100;
  const isUp = chartChange >= 0;

  const top3 = sortedSources.slice(0, 3);
  const rest = sortedSources.slice(3);

  const handleAlertClick = () => {
    if (!isSignedIn) { setShowGuestModal(true); return; }
    if (profileLoading) { setPendingAlert(true); return; }
    if (profileCompleted === false) { setShowProfileIncomplete(true); return; }
    setShowAlert(true);
  };

  if (loading) return (
    <div className="flex flex-col pb-28 min-h-screen" dir="rtl">
      <div className="flex items-center gap-3 p-4">
        <button type="button" onClick={() => navigate('/app/home')} className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="p-4 flex flex-col gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
      </div>
    </div>
  );

  if (isError) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <AlertCircle className="w-12 h-12 text-red-400" />
      <h2 className="font-black text-lg">تعذّر تحميل السعر</h2>
      <p className="text-muted-foreground text-sm">تحقق من اتصالك بالإنترنت وأعد المحاولة</p>
      <div className="flex gap-2">
        <Button onClick={() => void queryClient.invalidateQueries({ queryKey: ['market-price-detail', category, productNameAr] })} className="rounded-2xl">
          إعادة المحاولة
        </Button>
        <Button onClick={() => navigate('/app/home')} variant="outline" className="rounded-2xl">
          العودة للرئيسية
        </Button>
      </div>
    </div>
  );

  if (!price) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <AlertCircle className="w-12 h-12 text-muted-foreground opacity-40" />
      <h2 className="font-black text-lg">السعر غير موجود</h2>
      <p className="text-muted-foreground text-sm">لم يتم العثور على بيانات لهذا المنتج</p>
      <Button onClick={() => navigate('/app/home')} variant="outline" className="rounded-2xl">
        العودة للرئيسية
      </Button>
    </div>
  );

  return (
    <>
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-4 pb-10" dir="rtl">

        {/* ── Header row — same layout as currency-detail ── */}
        <div className="flex items-center gap-3 mb-2">
          <button type="button" onClick={() => window.history.back()}
            className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors flex-shrink-0">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: catColor + '18' }}>
              <CategoryIcon category={category} className="w-5 h-5" color={catColor} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold break-words">{productNameAr}</h2>
              <p className="text-xs font-medium text-foreground/80 dark:text-white/90">{catLabel}</p>
            </div>
          </div>
          <button type="button"
            onClick={handleAlertClick}
            className="flex items-center gap-1 bg-accent/10 text-accent border border-accent/30 rounded-full px-3 py-1.5 text-xs font-bold hover:bg-accent/20 transition-colors flex-shrink-0"
          >
            <Bell className="w-3.5 h-3.5" /> {t('alert')}
          </button>
        </div>

        {/* Vendor strip — only when coming from vendor profile page — above the card */}
        {urlVendorId && sortedSources[0] && (
          <div className="flex items-center gap-2">
            {sortedSources[0].logoUrl ? (
              <img src={sortedSources[0].logoUrl} className="w-7 h-7 rounded-lg object-cover border border-border flex-shrink-0" alt="" />
            ) : (
              <div className="w-7 h-7 rounded-lg flex items-center justify-center border border-amber-200/60 flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #fef3c730, #fbbf2420)' }}>
                <Building2 className="w-4 h-4 text-amber-600" />
              </div>
            )}
            <div className="flex items-center gap-0.5">
              <span className="font-bold text-xs text-blue-600 dark:text-blue-400 leading-tight">{sortedSources[0].businessName}</span>
              <VendorBadge badgeType={sortedSources[0].badge_type} isGolden={sortedSources[0].isGolden} showGlow={!!(sortedSources[0].isGolden)} size={14} />
            </div>
          </div>
        )}

        {/* ── Main price card — matches local big card design ── */}
        <div className="rounded-2xl overflow-hidden shadow-lg price-card">
          <div className="p-4 flex flex-col gap-3">
            {/* Top row */}
            <div className="flex items-start justify-between gap-3">
              {/* FIRST in RTL → physical RIGHT: badges + name */}
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1" style={{ color: isUp ? '#86efac' : '#fca5a5' }}>
                    <motion.span animate={{ y: isUp ? [-1.5, 1.5] : [1.5, -1.5] }} transition={{ duration: 0.9, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }} className="text-xs font-bold">
                      {isUp ? '▲' : '▼'}
                    </motion.span>
                    <span className="text-[10px] font-bold" dir="ltr">{chartChange >= 0 ? '+' : ''}{chartChange.toFixed(2)}%</span>
                  </div>
                </div>
                <p className="font-black text-lg leading-snug" style={{ color: 'var(--pc-text)' }}>{productNameAr}</p>
                <p className="text-xs">
                  <span style={{ color: 'var(--pc-text-muted)' }}>{catLabel} · </span>
                  <span className="text-blue-500 dark:text-blue-400 font-semibold">{price.unit}</span>
                </p>
              </div>
              {/* LAST in RTL → physical LEFT: category icon */}
              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center price-card-icon-bg">
                  <CategoryIcon category={category} className="w-7 h-7" color="#4ade80" />
                </div>
              </div>
            </div>
            {/* Main price + متوسط السعر */}
            <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 10 }}>
              <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{formatNum(mainPrice, { decimals: sDec(mainPrice) })}</span>
              <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
              <div style={{ width: 1, height: 22, background: 'var(--pc-divider)', flexShrink: 0 }} />
              <span className="text-[11px]" style={{ color: 'var(--pc-text-muted)' }}>متوسط السعر</span>
            </div>
            {/* Buy / sell — big circles like local big card */}
            {(avgBuy || avgSell || price.minPrice < price.maxPrice) && (
              <>
                <div style={{ height: 1, background: 'var(--pc-divider)' }} />
                <div className="flex items-stretch gap-0">
                  {avgBuy ? (
                    <div className="flex-1 flex flex-col gap-1.5 px-2">
                      <span className="text-green-400 text-[11px] font-bold text-right">{t('buyPrice')}</span>
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                          <ChevronUp className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-green-400 font-black text-2xl">{formatNum(avgBuy, { decimals: sDec(avgBuy) })}</span>
                          <span className="text-green-400/70 text-sm font-semibold">ل.س</span>
                        </div>
                      </div>
                    </div>
                  ) : price.minPrice < price.maxPrice ? (
                    <div className="flex-1 flex flex-col gap-1 px-2">
                      <span className="text-[11px] font-bold text-green-400">أدنى سعر</span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-green-400 font-black text-2xl">{formatNum(price.minPrice, { decimals: 0 })}</span>
                        <span className="text-green-400/70 text-sm font-semibold">ل.س</span>
                      </div>
                    </div>
                  ) : null}
                  {(avgBuy || price.minPrice < price.maxPrice) && (avgSell || price.minPrice < price.maxPrice) && (
                    <div style={{ width: 1, background: 'var(--pc-divider)', flexShrink: 0 }} />
                  )}
                  {avgSell ? (
                    <div className="flex-1 flex flex-col gap-1.5 px-2">
                      <span className="text-red-400 text-[11px] font-bold text-left">{t('sellPrice')}</span>
                      <div className="flex items-center justify-between" dir="ltr">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                          <ChevronDown className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-red-400/70 text-sm font-semibold">ل.س</span>
                          <span className="text-red-400 font-black text-2xl">{formatNum(avgSell, { decimals: sDec(avgSell) })}</span>
                        </div>
                      </div>
                    </div>
                  ) : price.minPrice < price.maxPrice ? (
                    <div className="flex-1 flex flex-col gap-1 px-2">
                      <span className="text-[11px] font-bold text-red-400">أعلى سعر</span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-red-400/70 text-sm font-semibold">ل.س</span>
                        <span className="text-red-400 font-black text-2xl">{formatNum(price.maxPrice, { decimals: 0 })}</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── Period selector — identical to currency-detail ── */}
        <div className="flex gap-2">
          {(['daily', 'weekly', 'monthly'] as Period[]).map(p => (
            <button type="button" key={p} onClick={() => setPeriod(p)}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${period === p ? 'bg-primary text-primary-foreground shadow' : 'bg-secondary text-foreground/70 dark:text-white'}`}>
              {t(p)}
            </button>
          ))}
        </div>

        {/* ── Line chart — identical to currency-detail ── */}
        <Card className="border-border shadow-sm">
          <CardContent className="p-3">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={history} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 9 }} domain={['auto', 'auto']} width={65} tickFormatter={v => formatNum(Number(v), { decimals: 0 })} />
                <Tooltip
                  contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }}
                  formatter={(v: unknown) => [`${formatNum(Number(v), { decimals: 0 })} ل.س`, 'السعر']}
                />
                <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* ── Price comparison bar chart ── */}
        {!urlVendorId && sortedSources.length > 1 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className="border-none shadow-sm overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between border-b border-border/60"
                style={{ background: catColor + '08' }}>
                <h3 className="font-black text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" style={{ color: catColor }} />
                  مقارنة الأسعار ({sortedSources.length} مصدر)
                </h3>
              </div>
              <CardContent className="p-3">
                <ResponsiveContainer width="100%" height={Math.max(120, Math.min(sortedSources.length * 32, 240))}>
                  <BarChart
                    data={sortedSources.slice(0, 8).map(s => ({
                      name: s.businessName.length > 10 ? s.businessName.slice(0, 10) + '…' : s.businessName,
                      price: s.priceSell ?? s.priceBuy ?? s.price,
                      isBest: s === sortedSources[0],
                    }))}
                    layout="vertical"
                    margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 9 }} tickFormatter={v => formatNum(Number(v), { decimals: 0 })} domain={['auto', 'auto']} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={70} />
                    <Tooltip
                      contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }}
                      formatter={(v: unknown) => [`${formatNum(Number(v), { decimals: 0 })} ل.س`, 'السعر']}
                    />
                    <Bar dataKey="price" radius={[0, 6, 6, 0]}>
                      {sortedSources.slice(0, 8).map((s, i) => (
                        <Cell key={i} fill={i === 0 ? catColor : catColor + '55'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <p className="text-[10px] text-muted-foreground text-center mt-1">
                  الشريط الأول = أفضل سعر · الأسعار بالليرة السورية
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ── Sources section ── */}
        {!urlVendorId && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-none shadow-sm overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between border-b border-border/60"
              style={{ background: catColor + '08' }}>
              <h3 className="font-black text-sm flex items-center gap-2">
                <CategoryIcon category={category} className="w-4 h-4" color={catColor} />
                المصدر ({sortedSources.length})
              </h3>
            </div>

            {top3.map((src, i) => (
              <motion.div key={src.businessName + i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}>
                <SourceCard source={src} rank={i + 1} onInfoClick={() => setSelectedVendor(src)} formatNum={formatNum} profileCompleted={profileCompleted} />
              </motion.div>
            ))}

            {rest.length > 0 && (
              <>
                <button type="button"
                  onClick={() => setExpanded(v => !v)}
                  className="w-full py-2.5 flex items-center justify-center gap-2 border-t border-border/40 hover:bg-secondary/60 transition-colors"
                  style={{ color: catColor }}
                >
                  <div className="flex-1 h-px bg-border/60" />
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold border flex-shrink-0"
                    style={{ borderColor: catColor + '40', background: catColor + '08', color: catColor }}>
                    {expanded
                      ? <><ChevronUp className="w-3 h-3" />عرض أقل</>
                      : <><ChevronDown className="w-3 h-3" />عرض {rest.length} مصدر إضافي</>
                    }
                  </div>
                  <div className="flex-1 h-px bg-border/60" />
                </button>

                <AnimatePresence>
                  {expanded && rest.map((src, i) => (
                    <motion.div key={src.businessName + i}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ delay: i * 0.04 }}>
                      <SourceCard source={src} rank={i + 4} onInfoClick={() => setSelectedVendor(src)} formatNum={formatNum} profileCompleted={profileCompleted} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </>
            )}
          </Card>
        </motion.div>}

      </motion.div>

      {/* Vendor info popup */}
      {selectedVendor && (
        <VendorPopup source={selectedVendor} onClose={() => setSelectedVendor(null)} formatNum={formatNum} profileCompleted={profileCompleted} />
      )}

      {/* Price alert modal */}
      <AnimatePresence>
        {showAlert && (
          <AlertModal
            onClose={() => setShowAlert(false)}
            productName={productNameAr}
            currentPrice={mainPrice}
            currentBuy={avgBuy}
            currentSell={avgSell}
            t={t}
            formatNum={formatNum}
          />
        )}
      </AnimatePresence>

      <GuestModal open={showGuestModal} onClose={() => setShowGuestModal(false)} feature="تنبيهات الأسعار" />
      <ProfileIncompleteModal open={showProfileIncomplete} onClose={() => setShowProfileIncomplete(false)} />
    </>
  );
}
