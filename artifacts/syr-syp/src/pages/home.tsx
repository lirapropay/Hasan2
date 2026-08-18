import React, { useState, useRef, useEffect, useCallback, useMemo, useLayoutEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGetExchangeRates, useGetGoldPrices, useGetNews, useGetProfile } from "@workspace/api-client-react";
import { useAlertChecker } from '@/components/notifications-panel';
import { motion, AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Newspaper, Search, ExternalLink, Gem, Clock, Stethoscope, ShoppingCart, Zap, Smartphone, MapPin, Building2, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, X, RefreshCw, Store, Navigation, Loader2, Phone, ShoppingBag, Leaf, Sprout, Wrench, Truck, Bitcoin, UserPlus, UserCheck, Share2, Star, Users, ShieldCheck, Info, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Link, useLocation, useSearch } from 'wouter';
import { useTheme } from 'next-themes';
import { useApp } from '@/context/app-context';
import { useUser, useAuth } from '@/context/auth-context';
import { useVendorFollowCache } from '@/context/vendor-follow-context';
import { AnimatedLogo } from '@/components/animated-logo';
import { LiveBadge, useMarketOpen } from '@/components/live-badge';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { ManualBadge } from '@/components/manual-badge';

const SYRIAN_GOVERNORATES = [
  'إدلب','دمشق','ريف دمشق','حلب','حمص','حماة',
  'اللاذقية','طرطوس','دير الزور','الرقة','الحسكة','السويداء','درعا','القنيطرة',
];

/** Round to at most 1 decimal place (e.g. 9.5, not 9 or 9.55) */
function smartRound(n: number): number { return Math.round(n * 10) / 10; }
/** Return 1 if the number has a meaningful decimal part, else 0 */
function smartDec(n: number): number { return n % 1 !== 0 ? 1 : 0; }

interface PriceSource {
  businessName: string;
  phone: string;
  address: string;
  logoUrl: string | null;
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

const CAT_CONF: Record<string, { label: string; color: string }> = {
  currency:     { label: 'صرافة وعملات',   color: '#0284c7' },
  gold:         { label: 'ذهب ومجوهرات',   color: '#f59e0b' },
  fuel:         { label: 'محروقات',         color: '#ef4444' },
  food:         { label: 'مواد غذائية',    color: '#22c55e' },
  vegetables:   { label: 'خضار وفواكه',    color: '#16a34a' },
  meat:         { label: 'لحوم',            color: '#dc2626' },
  construction: { label: 'مواد بناء',      color: '#78716c' },
  agriculture:  { label: 'محاصيل زراعية',  color: '#65a30d' },
  transport:    { label: 'نقل وشحن',       color: '#8b5cf6' },
  electronics:  { label: 'إلكترونيات',     color: '#06b6d4' },
  feed:         { label: 'أعلاف',           color: '#84cc16' },
  oils:         { label: 'الزيوت وزيت الزيتون', color: '#78a75a' },
};

interface VendorPopupData {
  vendorId: string;
  name: string; phone: string; address: string;
  governorate: string | null; city: string | null; logoUrl: string | null;
  isGolden?: boolean; badgeType?: string; avgRating?: number | null; ratingCount?: number;
}

function _formatRelativeAr(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m}د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h}س`;
  return `منذ ${Math.floor(h / 24)}ي`;
}

const CURRENCY_PRIORITY = ['USD', 'EUR', 'TRY', 'SAR', 'AED', 'EGP'];
const CURRENCY_INITIAL_SHOW = 6;

const CATS_FILTER = [
  { id: 'currency', label: 'صرافة' },
  { id: 'gold', label: 'ذهب' },
  { id: 'fuel', label: 'وقود' },
  { id: 'agriculture', label: 'محاصيل' },
  { id: 'food', label: 'غذاء' },
  { id: 'vegetables', label: 'خضار' },
  { id: 'meat', label: 'لحوم' },
  { id: 'construction', label: 'بناء' },
  { id: 'oils',         label: 'الزيوت وزيت الزيتون' },
];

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
    case 'transport':    return <Truck {...props} />;
    case 'electronics':  return <Smartphone {...props} />;
    case 'feed':         return <Sprout {...props} />;
    case 'oils': {
      const { className: cls, style: st } = props as { className?: string; style?: React.CSSProperties };
      return (
        <svg viewBox="0 0 24 24" fill="none" className={cls} style={st} aria-hidden="true">
          {/* Olive tree trunk */}
          <line x1="12" y1="16" x2="12" y2="20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          {/* Roots */}
          <line x1="12" y1="20" x2="9.5" y2="22" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          <line x1="12" y1="20" x2="14.5" y2="22" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          {/* Tree canopy - filled circles to represent olive leaves */}
          <circle cx="12" cy="10" r="4.5" fill="currentColor" opacity="0.85"/>
          <circle cx="8.5" cy="12" r="2.8" fill="currentColor" opacity="0.75"/>
          <circle cx="15.5" cy="12" r="2.8" fill="currentColor" opacity="0.75"/>
          <circle cx="9.5" cy="8.5" r="2.5" fill="currentColor" opacity="0.70"/>
          <circle cx="14.5" cy="8.5" r="2.5" fill="currentColor" opacity="0.70"/>
          {/* Small olives on tree */}
          <circle cx="10.5" cy="10.5" r="1" fill="white" opacity="0.7"/>
          <circle cx="13.5" cy="9" r="0.9" fill="white" opacity="0.6"/>
          {/* Oil bottle left */}
          <rect x="6.5" y="18.5" width="3" height="4" rx="0.7" fill="currentColor" opacity="0.6"/>
          <rect x="7.2" y="17.5" width="1.6" height="1.2" rx="0.4" fill="currentColor" opacity="0.55"/>
          {/* Oil bottle right */}
          <rect x="14.5" y="18.5" width="3" height="4" rx="0.7" fill="currentColor" opacity="0.6"/>
          <rect x="15.2" y="17.5" width="1.6" height="1.2" rx="0.4" fill="currentColor" opacity="0.55"/>
        </svg>
      );
    }
    default:             return <Store {...props} />;
  }
}

function CatFilterRow({ cats, category, setCategory, searchStr }: {
  cats: { id: string; label: string }[];
  category: string;
  setCategory: (c: string) => void;
  searchStr: string;
}) {
  const { resolvedTheme } = useTheme();
  const highlight = useMemo(() => {
    try { return new URLSearchParams(searchStr).get('highlight') === 'cats'; } catch { return false; }
  }, [searchStr]);
  const rowRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (highlight) rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlight]);

  return (
    <div ref={rowRef} className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
      {cats.map(c => (
        <button type="button"
          key={c.id}
          onClick={() => setCategory(c.id)}
          className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border shadow-sm transition-all"
          style={{
            ...(category === c.id
              ? { background: '#D20073', color: '#fff', borderColor: '#D20073', boxShadow: '0 2px 8px #D2007330' }
              : c.id
                ? { background: (CAT_CONF[c.id]?.color ?? '#003C32') + '14', color: c.id === 'construction' ? (resolvedTheme === 'dark' ? '#e5e7eb' : '#292524') : (CAT_CONF[c.id]?.color ?? '#003C32'), borderColor: (CAT_CONF[c.id]?.color ?? '#003C32') + '40' }
                : { background: 'var(--card)', color: 'var(--foreground)', borderColor: 'var(--border)' }),
            ...(highlight && c.id ? {} : {}),
          }}
        >
          {c.id && <CategoryIcon category={c.id} className="w-4 h-4" color={category === c.id ? 'rgba(255,255,255,0.9)' : c.id === 'construction' ? (resolvedTheme === 'dark' ? '#e5e7eb' : '#292524') : (CAT_CONF[c.id]?.color ?? '#003C32')} />}
          <span className="relative overflow-hidden inline-block">
            {c.label}
            {highlight && c.id && (
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  top: -3, bottom: -3,
                  width: '45%',
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.82), transparent)',
                  borderRadius: 2,
                  pointerEvents: 'none',
                  animation: 'cat-shimmer-pass 0.85s ease-in-out 3 forwards',
                }}
              />
            )}
          </span>
        </button>
      ))}
      {highlight && (
        <style>{`
          @keyframes cat-shimmer-pass {
            0%   { transform: translateX(-200%); opacity: 0; }
            8%   { opacity: 1; }
            92%  { opacity: 1; }
            100% { transform: translateX(300%); opacity: 0; }
          }
        `}</style>
      )}
    </div>
  );
}

// ── Isolated countdown so the 1-second tick never causes HomePage to re-render ──
function BroadcastCountdown({ endsAt, color }: { endsAt: string; color?: string }) {
  const [remaining, setRemaining] = React.useState(() =>
    Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000))
  );
  React.useEffect(() => {
    const tick = setInterval(() => {
      setRemaining(Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(tick);
  }, [endsAt]);
  return (
    <span className="flex-shrink-0 text-[11px] font-mono font-black tabular-nums" style={{ color: color ?? '#ff4444' }}>
      {Math.floor(remaining / 60).toString().padStart(2, '0')}:{(remaining % 60).toString().padStart(2, '0')}
    </span>
  );
}

const LocalMarketSection = React.memo(function LocalMarketSection() {
  const searchStr = useSearch();
  const queryClient = useQueryClient();
  const [governorate, setGovernorate] = useState('');
  const [detectedCity, setDetectedCity] = useState('');
  const [showGovPicker, setShowGovPicker] = useState(false);
  const [category, setCategory] = useState(() => {
    try { return new URLSearchParams(searchStr).get('cat') ?? 'currency'; } catch { return 'currency'; }
  });
  const [catShowCount, setCatShowCount] = useState<Record<string, number>>({});
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [autoLocated, setAutoLocated] = useState(false);
  const [locationModalMsg, setLocationModalMsg] = useState<string | null>(null);
  const [vendorPopup, setVendorPopup] = useState<VendorPopupData | null>(null);
  const { user, getToken } = useAuth();
  const { getCachedFollow, setCachedFollow } = useVendorFollowCache();
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [followStatusLoadedIds, setFollowStatusLoadedIds] = useState<Set<string>>(new Set());
  const [followLoading, setFollowLoading] = useState(false);
  const [unfollowConfirmId, setUnfollowConfirmId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [expandedVendors, setExpandedVendors] = useState<Set<string>>(new Set());
  const [showAvgPriceInfo, setShowAvgPriceInfo] = useState(false);
  const [, navigate] = useLocation();
  const { formatNum } = useApp();

  const detectGovernorate = () => {
    if (!navigator.geolocation) {
      setGeoError('الجهاز لا يدعم تحديد الموقع');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    setLocationModalMsg('جارِ عرض الأسعار حسب موقعك الجغرافي يرجى الانتظار');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=ar`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address ?? {};
            const state: string = addr.state ?? '';
            const cityHint: string = addr.city ?? addr.town ?? addr.village ?? addr.suburb ?? addr.county ?? '';
            const matchedGov = SYRIAN_GOVERNORATES.find(
              g => state.includes(g) || g.includes(state.replace('محافظة ', ''))
            );
            if (matchedGov) {
              setGovernorate(matchedGov);
              setAutoLocated(true);
              if (cityHint && cityHint !== matchedGov) {
                setDetectedCity(cityHint);
              } else {
                setDetectedCity('');
              }
            } else {
              setGeoError('تعذّر تحديد المحافظة — تأكد أنك داخل سوريا');
            }
          } else {
            setGeoError('فشل جلب بيانات الموقع');
          }
        } catch { setGeoError('خطأ في تحديد الموقع'); }
        setGeoLoading(false);
        setLocationModalMsg(null);
      },
      (err) => {
        setGeoLoading(false);
        setLocationModalMsg(null);
        if (err.code === 1) setGeoError('تم رفض الوصول للموقع — يرجى السماح من إعدادات المتصفح');
        else if (err.code === 2) setGeoError('تعذّر تحديد الموقع حاليًا، حاول مجددًا');
        else setGeoError('انتهت مهلة تحديد الموقع');
      },
      { timeout: 8000 }
    );
  };

  const { data: prices = [], isFetching: loading, isError: pricesError, refetch: refetchPrices } = useQuery<MarketPrice[]>({
    queryKey: ['market-prices', governorate, detectedCity, category],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (governorate) params.set('governorate', governorate);
      if (detectedCity) params.set('city', detectedCity);
      if (category) params.set('category', category);
      const res = await fetch(`/api/market/prices?${params}`);
      if (!res.ok) throw new Error(`market_prices_fetch_failed:${res.status}`);
      return res.json() as Promise<MarketPrice[]>;
    },
    staleTime: 30_000,
  });

  const fetchPrices = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['market-prices', governorate, detectedCity, category] });
  }, [queryClient, governorate, detectedCity, category]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, MarketPrice[]>();
    for (const p of prices) {
      if (!map.has(p.category)) map.set(p.category, []);
      map.get(p.category)!.push(p);
    }
    return map;
  }, [prices]);

  return (
    <section style={{ touchAction: "pan-y" }}>
      {/* Location Loading Modal */}
      {locationModalMsg && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl shadow-2xl px-8 py-7 flex flex-col items-center gap-4 max-w-xs w-full mx-4">
            <div className="flex gap-2 items-end h-8">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="block w-3 h-3 rounded-full bg-amber-500"
                  style={{
                    animation: `locationDot 0.9s ease-in-out ${i * 0.2}s infinite`,
                  }}
                />
              ))}
            </div>
            <p className="text-sm font-bold text-center leading-relaxed text-foreground">{locationModalMsg}</p>
          </div>
          <style>{`
            @keyframes locationDot {
              0%, 100% { transform: translateY(0); opacity: 1; }
              40% { transform: translateY(-10px); opacity: 0.6; }
            }
          `}</style>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Store className="w-4 h-4 text-amber-600" />
          <span>الأسعار المحلية</span>
          <span className="text-[11px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-bold">
            من المصادر المحلية الموثوقة
          </span>
        </h2>
        <button type="button" onClick={fetchPrices} className="p-1.5 hover:bg-secondary rounded-xl transition-colors">
          <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 mb-4">
        <div className="flex gap-2">
          <button type="button"
            onClick={detectGovernorate}
            disabled={geoLoading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-[11px] font-bold border transition-all flex-shrink-0"
            style={{ background: 'var(--secondary)', color: 'var(--foreground)', borderColor: 'var(--border)' }}
          >
            {geoLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
            {autoLocated && (detectedCity || governorate) ? (detectedCity || governorate) : 'حسب موقعي'}
          </button>

          <div className="relative flex-1">
            <button type="button"
              onClick={() => setShowGovPicker(v => !v)}
              className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-2xl text-[11px] font-bold border transition-all ${
                governorate
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-secondary text-secondary-foreground border-border'
              }`}
            >
              <MapPin className="w-3 h-3 flex-shrink-0" />
              <span className="truncate flex-1 text-right">
                {governorate
                  ? (detectedCity ? `${governorate} — ${detectedCity}` : governorate)
                  : 'اختيار المحافظة'}
              </span>
              {governorate
                ? <button type="button" onClick={e => { e.stopPropagation(); setGovernorate(''); setDetectedCity(''); }}><X className="w-2.5 h-2.5" /></button>
                : <ChevronDown className="w-3 h-3 opacity-60 flex-shrink-0" />}
            </button>
            <AnimatePresence>
              {showGovPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full mt-1 right-0 z-50 bg-card border border-border rounded-2xl shadow-xl overflow-hidden w-full"
                >
                  <div className="p-1 flex flex-col gap-0.5 max-h-56 overflow-y-auto">
                    {SYRIAN_GOVERNORATES.map(g => (
                      <button type="button"
                        key={g}
                        onClick={() => {
                          setGovernorate(g);
                          setShowGovPicker(false);
                          setLocationModalMsg(`جارِ عرض الأسعار حسب محافظة ${g} يرجى الانتظار`);
                          setTimeout(() => setLocationModalMsg(null), 1600);
                        }}
                        className={`text-right px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                          governorate === g ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'
                        }`}
                      >{g}</button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Geo error */}
        {geoError && (
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/40 text-xs text-red-700 dark:text-red-400">
            <X className="w-3 h-3 flex-shrink-0" />
            <span>{geoError}</span>
          </div>
        )}

        {/* Category pills — always visible, never hidden */}
        <CatFilterRow
          cats={CATS_FILTER}
          category={category}
          setCategory={setCategory}
          searchStr={searchStr}
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}
        </div>
      ) : pricesError ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-10 rounded-2xl border border-dashed border-red-200 dark:border-red-800/40"
          style={{ background: 'var(--secondary)' + '60' }}
        >
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 bg-red-50 dark:bg-red-900/20">
            <AlertCircle className="w-7 h-7 text-red-500" />
          </div>
          <p className="font-black text-sm text-foreground/80">تعذّر تحميل الأسعار</p>
          <p className="text-[11px] text-muted-foreground mt-1">تحقق من اتصالك بالإنترنت وأعد المحاولة</p>
          <button type="button"
            onClick={() => void refetchPrices()}
            className="mt-3 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-primary/15 text-primary hover:bg-primary/25 transition-colors flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" /> إعادة المحاولة
          </button>
        </motion.div>
      ) : prices.length === 0 ? (
        /* Empty state — section stays visible, never disappears */
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center py-10 rounded-2xl border border-dashed border-border/60"
          style={{ background: 'var(--secondary)' + '60' }}
        >
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: '#f59e0b18' }}>
            {category
              ? <CategoryIcon category={category} className="w-7 h-7" color={CAT_CONF[category]?.color ?? '#d97706'} />
              : <Store className="w-7 h-7 text-amber-600" />}
          </div>
          <p className="font-black text-sm text-foreground/80">لا توجد معلومات عن الأسعار بعد</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            {governorate
              ? `لم تُدخل أسعار في ${governorate} لهذه الفئة`
              : 'لم يقم أي تاجر بإدخال أسعار في هذه الفئة'}
          </p>
          {(category || governorate) && (
            <button type="button"
              onClick={() => { setCategory(''); setGovernorate(''); }}
              className="mt-3 text-[11px] font-bold px-3 py-1.5 rounded-xl bg-primary/15 text-primary hover:bg-primary/25 transition-colors"
            >
              عرض كل الأسعار
            </button>
          )}
        </motion.div>
      ) : (
        <div className="flex flex-col gap-6">
          {Array.from(grouped.entries()).map(([cat, catPrices]) => {
            const conf = CAT_CONF[cat] ?? { label: cat, color: '#003C32', emoji: '📊' };

            return (
              <div key={cat} className="flex flex-col gap-2">
                {/* Category header */}
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: conf.color + '15' }}>
                    <CategoryIcon category={cat} className="w-5 h-5" color={conf.color} />
                  </div>
                  <span className="font-black text-sm">{conf.label}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-bold text-foreground dark:text-white bg-secondary">
                    {catPrices.length} سعر
                  </span>
                  {governorate && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5 bg-primary/15 text-primary">
                      <MapPin className="w-2 h-2" />{governorate}
                    </span>
                  )}
                </div>

                {/* Price cards — sorted, source names above each card */}
                {(() => {
                  const sortedPrices = cat === 'currency'
                    ? [...catPrices].sort((a, b) => {
                        const name = (p: MarketPrice) => (p.productName ?? '') + ' ' + (p.productNameAr ?? '');
                        const ai = CURRENCY_PRIORITY.findIndex(c => name(a).includes(c));
                        const bi = CURRENCY_PRIORITY.findIndex(c => name(b).includes(c));
                        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
                      })
                    : catPrices;
                  const showCount = catShowCount[cat] ?? CURRENCY_INITIAL_SHOW;
                  const hasMore = sortedPrices.length > CURRENCY_INITIAL_SHOW;
                  const isFullyExpanded = showCount >= sortedPrices.length;
                  const visiblePrices = sortedPrices.slice(0, showCount);

                  return (
                    <>
                      <div className="flex flex-col gap-3">
                        {visiblePrices.map((p, idx) => {
                          const cardKey = `${cat}-${idx}`;
                          const isExpanded = expandedVendors.has(cardKey);
                          const visibleSources = isExpanded ? p.sources : p.sources.slice(0, 3);
                          const hasMoreSources = p.sources.length > 3;
                          const hasBuySell = p.sources.some(s => s.priceBuy && s.priceSell);
                          const srcsBuy = p.sources.filter(s => s.priceBuy);
                          const srcsSell = p.sources.filter(s => s.priceSell);
                          const avgBuy = hasBuySell && srcsBuy.length
                            ? smartRound(srcsBuy.reduce((a, s) => a + (s.priceBuy ?? 0), 0) / srcsBuy.length)
                            : null;
                          const avgSell = hasBuySell && srcsSell.length
                            ? smartRound(srcsSell.reduce((a, s) => a + (s.priceSell ?? 0), 0) / srcsSell.length)
                            : null;
                          // mainPrice = average of buy+sell when both exist, else API weighted avg
                          const mainPrice = (hasBuySell && avgBuy != null && avgSell != null)
                            ? smartRound((avgBuy + avgSell) / 2)
                            : smartRound(p.weightedAvg || p.avgPrice);
                          const isBig = idx === 0;

                          return (
                            <div
                              key={idx}
                              className="flex flex-col gap-1.5"
                            >
                              {/* Source names */}
                              {p.sources.length > 0 && (
                                <div className="flex flex-wrap gap-1 px-0.5">
                                  {visibleSources.map((src, si) => (
                                    <button type="button"
                                      key={si}
                                      onClick={() => {
                                        const vid = (src as unknown as Record<string, unknown>).vendorId as string | undefined;
                                        setVendorPopup({
                                          vendorId: vid ?? '',
                                          name: src.businessName, logoUrl: src.logoUrl,
                                          phone: src.phone, address: src.address,
                                          governorate: src.governorate, city: src.city,
                                          isGolden: (src as unknown as Record<string, unknown>).isGolden as boolean ?? false,
                                          badgeType: ((src as unknown as Record<string, unknown>).badge_type ?? (src as unknown as Record<string, unknown>).badgeType) as string | undefined,
                                          avgRating: (src as unknown as Record<string, unknown>).avgRating as number | null ?? null,
                                          ratingCount: (src as unknown as Record<string, unknown>).ratingCount as number ?? 0,
                                        });
                                        if (vid) {
                                          const cached = getCachedFollow(vid);
                                          if (cached !== undefined) {
                                            setFollowingMap(prev => ({ ...prev, [vid]: cached }));
                                            setFollowStatusLoadedIds(prev => new Set(prev).add(vid));
                                          } else {
                                            setFollowStatusLoadedIds(prev => { const n = new Set(prev); n.delete(vid); return n; });
                                          }
                                          if (user) {
                                            getToken().then(t =>
                                              fetch(`/api/vendor/follow/${vid}/status`, { headers: { Authorization: `Bearer ${t}` } })
                                                .then(r => r.ok ? r.json() : null)
                                                .then((d: { following?: boolean } | null) => {
                                                  if (d) { setFollowingMap(prev => ({ ...prev, [vid]: !!d.following })); setCachedFollow(vid, !!d.following); }
                                                }).catch(() => {})
                                                .finally(() => setFollowStatusLoadedIds(prev => new Set(prev).add(vid)))
                                            );
                                          } else {
                                            setFollowStatusLoadedIds(prev => new Set(prev).add(vid));
                                          }
                                        }
                                      }}
                                      className="flex items-center gap-0.5 px-2.5 py-1 rounded-full border bg-primary/[.08] border-primary/25" style={{ touchAction: "manipulation" }}
                                    >
                                      {src.logoUrl && <img src={src.logoUrl} className="w-4 h-4 rounded-full object-cover flex-shrink-0 mr-0.5" alt="" />}
                                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400 truncate max-w-[110px]">{src.businessName}</span>
                                      <VendorBadge badgeType={(src as unknown as Record<string,unknown>).badge_type as string|undefined} isGolden={(src as unknown as Record<string,unknown>).isGolden as boolean|undefined} size={14} />
                                    </button>
                                  ))}
                                  {hasMoreSources && (
                                    <button type="button"
                                      onClick={() => setExpandedVendors(prev => {
                                        const next = new Set(prev);
                                        if (next.has(cardKey)) next.delete(cardKey); else next.add(cardKey);
                                        return next;
                                      })}
                                      className="flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-border text-[10px] font-bold text-muted-foreground hover:bg-secondary transition-colors"
                                    >
                                      {isExpanded ? 'عرض أقل' : `عرض المزيد +${p.sources.length - 3}`}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Price card — new dark green design */}
                              <button
                                type="button"
                                onClick={() => navigate(`/app/market-price/${p.category}/${encodeURIComponent(p.productNameAr)}`)}
                                className="w-full text-right" style={{ touchAction: "manipulation" }}
                              >
                                {isBig ? (
                                  /* ── BIG CARD ── */
                                  <div className="rounded-2xl overflow-hidden shadow-lg price-card">
                                    <div className="p-4 flex flex-col gap-3">
                                      {/* Row 1 */}
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="flex flex-col items-start gap-2 flex-1">
                                          <div className="flex items-center gap-2">
                                            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full" style={{ background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.25)' }}>
                                              <motion.span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }} style={{ boxShadow: '0 0 4px #4ade80' }} />
                                              <ShieldCheck className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
                                              <span className="text-green-400 text-[11px] font-bold">موثوق</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                              <Users className="w-3.5 h-3.5" style={{ color: '#f472b6' }} />
                                              <span className="text-[11px] font-semibold" style={{ color: 'var(--pc-text)' }}>{p.sourceCount} {p.sourceCount === 1 ? 'مصدر' : 'مصادر'}</span>
                                            </div>
                                          </div>
                                          <p className="font-bold text-base leading-snug text-right" style={{ color: 'var(--pc-text)' }}>{p.productNameAr}</p>
                                        </div>
                                        <div className="flex flex-col items-center gap-2 flex-shrink-0">
                                          <div className="w-14 h-14 rounded-2xl flex items-center justify-center price-card-icon-bg">
                                            <CategoryIcon category={cat} className="w-7 h-7" color="#4ade80" />
                                          </div>
                                          <ExternalLink className="w-4 h-4" style={{ color: 'var(--pc-text-muted)' }} />
                                        </div>
                                      </div>
                                      {/* Row 2: avg price */}
                                      <div className="flex items-center gap-2">
                                        <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{formatNum(mainPrice, { decimals: smartDec(mainPrice) })}</span>
                                        <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
                                        <div style={{ width: 1, height: 22, background: 'var(--pc-divider)', flexShrink: 0 }} />
                                        <span
                                          role="button"
                                          onClick={e => { e.stopPropagation(); setShowAvgPriceInfo(true); }}
                                          className="flex items-center gap-1 active:opacity-70 cursor-pointer"
                                          style={{ color: 'var(--pc-text)' }}
                                        >
                                          <Info className="w-3.5 h-3.5 flex-shrink-0" />
                                          <span className="text-[11px]">متوسط السعر</span>
                                        </span>
                                      </div>
                                      {/* Buy / Sell */}
                                      {hasBuySell && avgBuy && avgSell ? (
                                        <>
                                          <div style={{ height: 1, background: 'var(--pc-divider)' }} />
                                          <div className="flex items-stretch gap-0">
                                            {/* BUY — right side in RTL */}
                                            <div className="flex-1 flex flex-col gap-1 px-2">
                                              <span className="text-green-400 text-xs font-bold text-right">سعر الشراء</span>
                                              <div className="flex items-center justify-between">
                                                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                                  <ChevronUp className="w-3.5 h-3.5 text-white" />
                                                </div>
                                                <div className="flex items-baseline gap-0.5 min-w-0">
                                                  <span className="text-green-400 font-black text-2xl leading-none">{formatNum(avgBuy, { decimals: smartDec(avgBuy) })}</span>
                                                  <span className="text-green-400/70 text-xs font-semibold flex-shrink-0">ل.س</span>
                                                </div>
                                              </div>
                                            </div>
                                            <div style={{ width: 1, background: 'var(--pc-divider)', flexShrink: 0 }} />
                                            {/* SELL — left side in RTL */}
                                            <div className="flex-1 flex flex-col gap-1 px-2">
                                              <span className="text-red-400 text-xs font-bold text-left">سعر البيع</span>
                                              <div className="flex items-center justify-between">
                                                <div className="flex items-baseline gap-0.5 min-w-0">
                                                  <span className="text-red-400 font-black text-2xl leading-none">{formatNum(avgSell, { decimals: smartDec(avgSell) })}</span>
                                                  <span className="text-red-400/70 text-xs font-semibold flex-shrink-0">ل.س</span>
                                                </div>
                                                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                                  <ChevronDown className="w-3.5 h-3.5 text-white" />
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </>
                                      ) : p.minPrice < p.maxPrice ? (
                                        <>
                                          <div style={{ height: 1, background: 'var(--pc-divider)' }} />
                                          <div className="flex items-center justify-between text-[11px]">
                                            <span style={{ color: 'var(--pc-text-muted)' }}>النطاق</span>
                                            <span className="text-amber-400 font-bold" dir="ltr">{formatNum(p.minPrice, { decimals: 0 })} — {formatNum(p.maxPrice, { decimals: 0 })}</span>
                                          </div>
                                        </>
                                      ) : null}
                                    </div>
                                  </div>
                                ) : (
                                  /* ── SMALL CARD ── */
                                  <div className="rounded-2xl overflow-hidden shadow-md price-card">
                                    <div className="px-3.5 pt-3.5 pb-3 flex flex-col gap-2.5">
                                      {/* Top row */}
                                      <div className="flex items-center gap-3">
                                        <div className="flex flex-col items-start gap-1.5 flex-1 min-w-0">
                                          <div className="flex items-center gap-1.5">
                                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full" style={{ background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.25)' }}>
                                              <motion.span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }} style={{ boxShadow: '0 0 4px #4ade80' }} />
                                              <ShieldCheck className="w-3 h-3 text-green-400 flex-shrink-0" />
                                              <span className="text-green-400 text-[10px] font-bold">موثوق</span>
                                            </div>
                                            <div className="flex items-center gap-0.5">
                                              <Users className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#f472b6' }} />
                                              <span className="text-[10px] font-semibold" style={{ color: 'var(--pc-text)' }}>{p.sourceCount} {p.sourceCount === 1 ? 'مصدر' : 'مصادر'}</span>
                                            </div>
                                          </div>
                                          <p className="font-bold text-sm leading-snug truncate w-full text-right" style={{ color: 'var(--pc-text)' }}>{p.productNameAr}</p>
                                        </div>
                                        <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                                          <div className="w-12 h-12 rounded-xl flex items-center justify-center price-card-icon-bg">
                                            <CategoryIcon category={cat} className="w-6 h-6" color="#4ade80" />
                                          </div>
                                          <ChevronLeft className="w-3.5 h-3.5" style={{ color: 'var(--pc-text-muted)' }} />
                                        </div>
                                      </div>
                                      {/* Bottom row: 3 price columns */}
                                      <div className="flex items-stretch gap-0" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 8 }}>
                                        <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                          <div className="flex items-center justify-center gap-1 w-full">
                                            <span role="button" onClick={e => { e.stopPropagation(); setShowAvgPriceInfo(true); }} className="flex-shrink-0 cursor-pointer">
                                              <Info className="w-3 h-3" style={{ color: 'var(--pc-text)' }} />
                                            </span>
                                            <span className="text-[10px]" style={{ color: 'var(--pc-text)' }}>متوسط</span>
                                          </div>
                                          <div className="flex items-center justify-center gap-0.5 w-full">
                                            <span className="font-black text-xl leading-none" style={{ color: 'var(--pc-text)' }}>{formatNum(mainPrice, { decimals: smartDec(mainPrice) })}</span>
                                            <span className="text-xs leading-none font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
                                          </div>
                                        </div>
                                        {hasBuySell && avgBuy && avgSell && (
                                          <>
                                            <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                                            <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                              <div className="flex items-center justify-center gap-1 w-full">
                                                <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                                  <ChevronUp className="w-2.5 h-2.5 text-white" />
                                                </div>
                                                <span className="text-[10px] text-green-400 font-bold">شراء</span>
                                              </div>
                                              <div className="flex items-center justify-center gap-0.5 w-full">
                                                <span className="text-green-400 font-black text-lg leading-none">{formatNum(avgBuy, { decimals: smartDec(avgBuy) })}</span>
                                                <span className="text-green-400/70 text-xs leading-none font-semibold">ل.س</span>
                                              </div>
                                            </div>
                                            <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                                            <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                              <div className="flex items-center justify-center gap-1 w-full">
                                                <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                                  <ChevronDown className="w-2.5 h-2.5 text-white" />
                                                </div>
                                                <span className="text-[10px] text-red-400 font-bold">بيع</span>
                                              </div>
                                              <div className="flex items-center justify-center gap-0.5 w-full">
                                                <span className="text-red-400 font-black text-lg leading-none">{formatNum(avgSell, { decimals: smartDec(avgSell) })}</span>
                                                <span className="text-red-400/70 text-xs leading-none font-semibold">ل.س</span>
                                              </div>
                                            </div>
                                          </>
                                        )}
                                        {!hasBuySell && p.minPrice < p.maxPrice && (
                                          <>
                                            <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                                            <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                              <span className="text-[10px]" style={{ color: 'var(--pc-text-muted)' }}>النطاق</span>
                                              <span className="font-bold text-sm" style={{ color: 'var(--pc-text-dim)' }} dir="ltr">{formatNum(p.minPrice, { decimals: 0 })}–{formatNum(p.maxPrice, { decimals: 0 })}</span>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Expand / collapse button */}
                      {hasMore && (
                        <button
                          type="button"
                          onClick={() => setCatShowCount(prev => {
                            const current = prev[cat] ?? CURRENCY_INITIAL_SHOW;
                            if (current >= sortedPrices.length) {
                              return { ...prev, [cat]: CURRENCY_INITIAL_SHOW };
                            }
                            return { ...prev, [cat]: Math.min(current + CURRENCY_INITIAL_SHOW, sortedPrices.length) };
                          })}
                          className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-2xl border transition-all active:scale-95"
                          style={{ borderColor: 'var(--pc-divider)', color: 'var(--pc-text-muted)' }}
                        >
                          <span className="text-[11px] font-bold">
                            {isFullyExpanded ? 'إخفاء' : 'عرض المزيد'}
                          </span>
                          {isFullyExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* Avg price info popup */}
      <AnimatePresence>
        {showAvgPriceInfo && (
          <motion.div
            className="fixed inset-0 z-[210] flex items-center justify-center px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAvgPriceInfo(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div
              className="relative z-10 w-full max-w-sm rounded-2xl p-5 shadow-2xl"
              dir="rtl"
              style={{ background: '#0f2318', border: '1px solid rgba(74,222,128,0.2)' }}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'rgba(74,222,128,0.15)' }}>
                  <Info className="w-4 h-4 text-green-400" />
                </div>
                <span className="text-white font-bold text-sm">متوسط السعر</span>
              </div>
              <p className="text-white/70 text-sm leading-relaxed text-right">
                يعرض متوسط السعر بناءً على بيانات من عدة مصادر موثوقة لمساعدتك على معرفة السعر التقريبي في السوق
              </p>
              <button
                onClick={() => setShowAvgPriceInfo(false)}
                className="mt-4 w-full py-2 rounded-xl text-sm font-bold text-green-400"
                style={{ background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.25)' }}
              >
                حسناً
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vendor popup overlay */}
      <AnimatePresence>
        {vendorPopup && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVendorPopup(null)}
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
                  <h3 className="font-black text-base text-blue-600 dark:text-blue-400">{vendorPopup.name}</h3>
                  <VendorBadge badgeType={vendorPopup.badgeType} isGolden={vendorPopup.isGolden} size={22} />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/app/vendor-profile/${vendorPopup.vendorId}`;
                      if (navigator.share) {
                        navigator.share({ title: vendorPopup.name, url }).catch(e => { if ((e as Error)?.name !== 'AbortError') console.error(e); });
                      } else {
                        void navigator.clipboard.writeText(url).then(() => {
                          setShareCopied(true);
                          setTimeout(() => setShareCopied(false), 2000);
                        });
                      }
                    }}
                    className="p-1.5 hover:bg-secondary rounded-xl text-pink-500 transition-colors"
                    title="مشاركة"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setVendorPopup(null)} className="p-1.5 hover:bg-secondary rounded-xl">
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
                {vendorPopup.logoUrl ? (
                  <img src={vendorPopup.logoUrl} className="w-14 h-14 rounded-xl object-cover border border-border flex-shrink-0" alt="" />
                ) : (
                  <div className="w-14 h-14 rounded-xl flex items-center justify-center border border-amber-200/60 flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #fef3c730, #fbbf2420)' }}>
                    <Building2 className="w-7 h-7 text-amber-600" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5 flex-1">
                  {vendorPopup.avgRating !== undefined && vendorPopup.avgRating !== null && (
                    <div className="flex items-center gap-1.5">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star key={s} className={`w-3 h-3 ${s <= Math.round(vendorPopup.avgRating!) ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/30 fill-muted-foreground/10'}`} />
                        ))}
                      </div>
                      <span className="text-xs font-bold text-amber-500">{vendorPopup.avgRating.toFixed(1)}</span>
                      <span className="text-xs text-muted-foreground">({vendorPopup.ratingCount ?? 0})</span>
                    </div>
                  )}
                  {vendorPopup.phone && (
                    <a href={`tel:${vendorPopup.phone}`} className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                      <span className="text-sm font-bold text-primary" dir="ltr">{vendorPopup.phone}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-primary/60 flex-shrink-0" />
                    </a>
                  )}
                  <div className="flex flex-col gap-0.5">
                    {(vendorPopup.governorate || vendorPopup.city) && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                          {[vendorPopup.governorate, vendorPopup.city].filter(Boolean).join(' / ')}
                        </span>
                      </div>
                    )}
                    {vendorPopup.address && (
                      <span className="text-sm font-semibold text-neutral-900 dark:text-white pr-5">{vendorPopup.address}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Follow button */}
              {vendorPopup.vendorId && (
                user ? (
                  !followStatusLoadedIds.has(vendorPopup.vendorId) ? (
                    <div className="w-full mt-4 py-2.5 rounded-2xl bg-secondary flex items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                  <button
                    type="button"
                    disabled={followLoading}
                    onClick={async () => {
                      if (!vendorPopup.vendorId) return;
                      const isFollowing = followingMap[vendorPopup.vendorId] ?? getCachedFollow(vendorPopup.vendorId) ?? false;
                      if (isFollowing) {
                        setUnfollowConfirmId(vendorPopup.vendorId);
                        return;
                      }
                      setFollowLoading(true);
                      try {
                        const t = await getToken();
                        const res = await fetch(`/api/vendor/follow/${vendorPopup.vendorId}`, {
                          method: 'POST', headers: { Authorization: `Bearer ${t}` },
                        });
                        if (res.ok) {
                          setFollowingMap(prev => ({ ...prev, [vendorPopup.vendorId!]: true }));
                          setCachedFollow(vendorPopup.vendorId!, true);
                        }
                      } catch { /**/ }
                      setFollowLoading(false);
                    }}
                    className={`w-full mt-4 py-2.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60 ${
                      (followingMap[vendorPopup.vendorId] ?? getCachedFollow(vendorPopup.vendorId) ?? false)
                        ? 'bg-secondary text-muted-foreground border border-border'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    {followLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (followingMap[vendorPopup.vendorId] ?? getCachedFollow(vendorPopup.vendorId) ?? false) ? (
                      <><UserCheck className="w-4 h-4" /> أتابع</>
                    ) : (
                      <><UserPlus className="w-4 h-4" /> متابعة</>
                    )}
                  </button>
                  )
                ) : (
                  <Link href="/app/sign-in">
                    <button type="button" className="w-full mt-4 py-2.5 rounded-2xl font-black text-sm bg-primary/10 text-primary flex items-center justify-center gap-2 transition-all active:scale-95">
                      <UserPlus className="w-4 h-4" /> سجل دخول للمتابعة
                    </button>
                  </Link>
                )
              )}

              {/* View profile button */}
              {vendorPopup.vendorId && (
                <Link href={`/app/vendor-profile/${vendorPopup.vendorId}`} onClick={() => setVendorPopup(null)}>
                  <button type="button" className="w-full mt-2 py-2 rounded-2xl font-bold text-sm bg-primary/10 text-primary border border-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 hover:bg-primary/15">
                    عرض الملف الشخصي
                  </button>
                </Link>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unfollow confirmation modal */}
      <AnimatePresence>
        {unfollowConfirmId && (
          <motion.div
            className="fixed inset-0 z-[300] flex items-center justify-center px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setUnfollowConfirmId(null)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              className="relative z-10 w-full max-w-sm bg-card rounded-2xl p-6 shadow-2xl border border-border"
              dir="rtl"
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 20 }}
              onClick={e => e.stopPropagation()}
            >
              <h3 className="font-black text-base mb-2">إلغاء المتابعة</h3>
              <p className="text-sm text-muted-foreground mb-5 leading-relaxed">هل تريد إلغاء متابعة هذا النشاط؟</p>
              <div className="flex gap-2">
                <button type="button"
                  onClick={() => setUnfollowConfirmId(null)}
                  className="flex-1 py-2.5 rounded-2xl bg-secondary text-foreground font-bold text-sm">
                  تراجع
                </button>
                <button type="button"
                  disabled={followLoading}
                  onClick={async () => {
                    const vid = unfollowConfirmId;
                    setUnfollowConfirmId(null);
                    setFollowLoading(true);
                    try {
                      const t = await getToken();
                      const res = await fetch(`/api/vendor/follow/${vid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${t}` } });
                      if (res.ok) {
                        setFollowingMap(prev => ({ ...prev, [vid]: false }));
                        if (vid) setCachedFollow(vid, false);
                      }
                    } catch { /**/ }
                    setFollowLoading(false);
                  }}
                  className="flex-1 py-2.5 rounded-2xl bg-red-500 text-white font-black text-sm disabled:opacity-60">
                  إلغاء المتابعة
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}); // end React.memo(LocalMarketSection)

/* ── Floating Stars for Services Card ─────────────────────────── */
const STAR_SLOTS = [
  { x: '8%',  y: '14%', size: 11, dur: 3.2, delay: 0 },
  { x: '22%', y: '78%', size: 7,  dur: 2.8, delay: 0.7 },
  { x: '38%', y: '22%', size: 9,  dur: 3.6, delay: 1.4 },
  { x: '52%', y: '68%', size: 6,  dur: 2.5, delay: 0.3 },
  { x: '65%', y: '12%', size: 12, dur: 3.9, delay: 1.8 },
  { x: '78%', y: '55%', size: 8,  dur: 2.9, delay: 0.9 },
  { x: '88%', y: '28%', size: 6,  dur: 3.3, delay: 2.1 },
  { x: '12%', y: '48%', size: 10, dur: 3.7, delay: 1.1 },
  { x: '45%', y: '85%', size: 7,  dur: 2.6, delay: 2.4 },
  { x: '72%', y: '82%', size: 9,  dur: 3.1, delay: 0.5 },
  { x: '30%', y: '40%', size: 6,  dur: 4.0, delay: 1.6 },
  { x: '92%', y: '65%', size: 8,  dur: 2.7, delay: 2.8 },
];

function StarShape({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M12 1 L13.8 8.5 L21 10.5 L13.8 12.5 L12 20 L10.2 12.5 L3 10.5 L10.2 8.5 Z"
        fill={color}
      />
      <path
        d="M12 5 L12.8 9.5 L17 10.5 L12.8 11.5 L12 16 L11.2 11.5 L7 10.5 L11.2 9.5 Z"
        fill="rgba(255,255,255,0.55)"
      />
    </svg>
  );
}

function FloatingStars() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl" style={{ zIndex: 1 }}>
      {STAR_SLOTS.map((s, i) => (
        <motion.div
          key={i}
          style={{ position: 'absolute', left: s.x, top: s.y }}
          animate={{
            opacity: [0, 0, 1, 1, 0],
            scale:   [0.2, 0.2, 1, 1, 0.2],
            rotate:  [0, 0, 15, -10, 0],
          }}
          transition={{
            duration: s.dur,
            delay: s.delay,
            repeat: Infinity,
            ease: 'easeInOut',
            times: [0, 0.15, 0.4, 0.75, 1],
          }}
        >
          <StarShape size={s.size} color="#D20073" />
        </motion.div>
      ))}
    </div>
  );
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 }
};

const FLAG_MAP: Record<string, string> = {
  USD: '🇺🇸', EUR: '🇪🇺', TRY: '🇹🇷', GBP: '🇬🇧',
  AED: '🇦🇪', SAR: '🇸🇦', EGP: '🇪🇬', IQD: '🇮🇶',
  KWD: '🇰🇼', QAR: '🇶🇦', BHD: '🇧🇭', OMR: '🇴🇲',
  JOD: '🇯🇴', LBP: '🇱🇧', CAD: '🇨🇦', AUD: '🇦🇺',
  CHF: '🇨🇭', JPY: '🇯🇵', CNY: '🇨🇳', RUB: '🇷🇺',
  INR: '🇮🇳', DZD: '🇩🇿', MAD: '🇲🇦', TND: '🇹🇳',
  NOK: '🇳🇴', SEK: '🇸🇪', DKK: '🇩🇰', NZD: '🇳🇿',
};

function CurrencyFlag({ code, className = "w-6 h-6" }: { code: string; className?: string }) {
  if (code === 'SYP') {
    return <img src="/syria-flag.png" alt="SY" className={`${className} rounded-full object-cover flex-shrink-0`} />;
  }
  return <span className="text-2xl leading-none flex-shrink-0">{FLAG_MAP[code] ?? '🌍'}</span>;
}

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  if (mins < 1) return 'الآن';
  if (mins < 60) return `منذ ${mins} د`;
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} ي`;
}

const CURRENCIES = [
  { code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', isPrimary: true },
  { code: 'EUR', nameAr: 'يورو', nameEn: 'Euro' },
  { code: 'TRY', nameAr: 'ليرة تركية', nameEn: 'Turkish Lira' },
  { code: 'GBP', nameAr: 'جنيه إسترليني', nameEn: 'British Pound' },
  { code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal' },
  { code: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham' },
  { code: 'KWD', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar' },
  { code: 'QAR', nameAr: 'ريال قطري', nameEn: 'Qatari Riyal' },
  { code: 'BHD', nameAr: 'دينار بحريني', nameEn: 'Bahraini Dinar' },
  { code: 'OMR', nameAr: 'ريال عماني', nameEn: 'Omani Rial' },
  { code: 'JOD', nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar' },
  { code: 'EGP', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound' },
  { code: 'IQD', nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar' },
  { code: 'LBP', nameAr: 'ليرة لبنانية', nameEn: 'Lebanese Pound' },
  { code: 'CAD', nameAr: 'دولار كندي', nameEn: 'Canadian Dollar' },
  { code: 'AUD', nameAr: 'دولار أسترالي', nameEn: 'Australian Dollar' },
  { code: 'CHF', nameAr: 'فرنك سويسري', nameEn: 'Swiss Franc' },
  { code: 'JPY', nameAr: 'ين ياباني', nameEn: 'Japanese Yen' },
  { code: 'CNY', nameAr: 'يوان صيني', nameEn: 'Chinese Yuan' },
  { code: 'RUB', nameAr: 'روبل روسي', nameEn: 'Russian Ruble' },
  { code: 'INR', nameAr: 'روبية هندية', nameEn: 'Indian Rupee' },
  { code: 'DZD', nameAr: 'دينار جزائري', nameEn: 'Algerian Dinar' },
  { code: 'MAD', nameAr: 'درهم مغربي', nameEn: 'Moroccan Dirham' },
  { code: 'TND', nameAr: 'دينار تونسي', nameEn: 'Tunisian Dinar' },
  { code: 'NOK', nameAr: 'كرون نرويجي', nameEn: 'Norwegian Krone' },
  { code: 'SEK', nameAr: 'كرون سويدي', nameEn: 'Swedish Krona' },
  { code: 'DKK', nameAr: 'كرون دنماركي', nameEn: 'Danish Krone' },
  { code: 'NZD', nameAr: 'دولار نيوزيلندي', nameEn: 'New Zealand Dollar' },
];

interface BroadcastData {
  text: string;
  textColor: string;
  countdown?: number;
  countdownColor?: string;
  startedAt: string;
  endsAt?: string;
  speed?: 'slow' | 'normal' | 'fast';
  dir?: 'rtl' | 'ltr';
}


export default function HomePage() {
  const { data: ratesData, isLoading: loadingRates } = useGetExchangeRates();
  const { data: goldData, isLoading: loadingGold } = useGetGoldPrices();
  // Check user price alerts whenever exchange rates update
  useAlertChecker(ratesData?.rates as Record<string, number> | undefined);
  const [newsSearch, setNewsSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { formatNum, getBuyRate, getSellRate, getCustomBuyRate, getCustomSellRate, t, language } = useApp();
  const isMarketOpen = useMarketOpen();
  const [, navigate] = useLocation();
  const { isSignedIn } = useUser();

  const [showServicesModal, setShowServicesModal] = useState(false);
  const [globalExtraCount, setGlobalExtraCount] = useState(0);

  // Gold USD toggle — big card (karat 21)
  const [showGoldUSD, setShowGoldUSD] = useState(false);
  const [goldUSDModal, setGoldUSDModal] = useState(false);

  const handleShowGoldUSD = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (showGoldUSD) { setShowGoldUSD(false); return; }
    setGoldUSDModal(true);
    setTimeout(() => {
      setGoldUSDModal(false);
      setShowGoldUSD(true);
    }, 2200);
  };

  // Gold USD toggle — small cards (karat 24 / 18 / 14)
  const [smallGoldUSD, setSmallGoldUSD] = useState<Set<number>>(new Set());
  const [smallGoldModal, setSmallGoldModal] = useState<number | null>(null);

  const handleSmallGoldUSD = (e: React.MouseEvent, karat: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (smallGoldUSD.has(karat)) {
      setSmallGoldUSD(prev => { const s = new Set(prev); s.delete(karat); return s; });
      return;
    }
    setSmallGoldModal(karat);
    setTimeout(() => {
      setSmallGoldModal(null);
      setSmallGoldUSD(prev => new Set(prev).add(karat));
    }, 2200);
  };

  // Live broadcast
  const [broadcast, setBroadcast] = useState<BroadcastData | null>(null);
  const tickerSpanRef = useRef<HTMLSpanElement>(null);
  const tickerContainerRef = useRef<HTMLDivElement>(null);
  const [tickerDuration, setTickerDuration] = useState(8);
  const [tickerStart, setTickerStart] = useState('100vw');

  useLayoutEffect(() => {
    const el = tickerSpanRef.current;
    const container = tickerContainerRef.current;
    if (!el || !broadcast) return;
    const textWidth = el.scrollWidth;
    const containerWidth = container?.offsetWidth ?? 300;
    if (textWidth <= 0) return;
    const totalDistance = containerWidth + textWidth;
    const pxPerSec = broadcast.speed === 'slow' ? 60 : broadcast.speed === 'fast' ? 400 : 150;
    setTickerDuration(Math.max(1, totalDistance / pxPerSec));
    setTickerStart(`${containerWidth}px`);
  }, [broadcast?.text, broadcast?.speed]);

  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch('/api/broadcast');
        if (res.ok) {
          const data = await res.json() as BroadcastData | null;
          setBroadcast(data);

        }
      } catch { /* silent */ }
    };
    void poll();
    const interval = setInterval(() => void poll(), 8000);
    return () => clearInterval(interval);
  }, []);

  // Countdown moved to <BroadcastCountdown> component to avoid 1s re-renders
  const { data: profileData } = useGetProfile({ query: { enabled: !!isSignedIn, queryKey: ['/api/profile'] as readonly unknown[] } });
  const _firstName = isSignedIn
    ? (profileData?.firstName
        || (profileData as Record<string, string> | undefined)?.first_name
        || ((profileData as Record<string, string> | undefined)?.fullName ?? '').split(' ')[0]
        || '')
    : '';

  const _getTimeGreeting = () => {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'صباح الخير';
    if (h >= 12 && h < 17) return 'مساء الخير';
    if (h >= 17 && h < 21) return 'مساء النور';
    return 'تصبح على خير';
  };

  /* ── Price changes — derived from live rate vs cached previous rate ── */
  const PRICE_SS_KEY = 'syp-price-changes-ss';
  const [priceChanges, setPriceChanges] = useState<Record<string, number>>(() => {
    try {
      const s = sessionStorage.getItem(PRICE_SS_KEY);
      if (s) return JSON.parse(s);
    } catch { /* ignore */ }
    return Object.fromEntries(CURRENCIES.map(c => [c.code, 0]));
  });

  const handleNewsSearch = (val: string) => {
    setNewsSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(val), 600);
  };

  const { data: newsData, isLoading: loadingNews } = useGetNews(
    debouncedSearch ? { q: debouncedSearch } : {},
    { query: { staleTime: 5 * 60 * 1000, queryKey: ['news', debouncedSearch] as readonly unknown[] } }
  );

  /* ── Derive price changes from real rates vs previous session snapshot ── */
  const PREV_RATES_KEY = 'syp-prev-rates-ss';
  useEffect(() => {
    if (!ratesData) return;
    const currentUsd = ratesData.usd_to_syp;
    if (!currentUsd) return;
    let prevRates: Record<string, number> = {};
    try { const s = sessionStorage.getItem(PREV_RATES_KEY); if (s) prevRates = JSON.parse(s); } catch { /* ignore */ }

    const newChanges: Record<string, number> = {};
    for (const cur of CURRENCIES) {
      const code = cur.code;
      const currentRate = getCurrencyRateSYP(code);
      const prevRate = prevRates[code];
      if (prevRate && prevRate > 0 && currentRate > 0) {
        newChanges[code] = parseFloat((((currentRate - prevRate) / prevRate) * 100).toFixed(2));
      } else {
        newChanges[code] = 0;
      }
    }
    setPriceChanges(newChanges);
    try { sessionStorage.setItem(PRICE_SS_KEY, JSON.stringify(newChanges)); } catch { /* ignore */ }

    const snapshot: Record<string, number> = {};
    for (const cur of CURRENCIES) snapshot[cur.code] = getCurrencyRateSYP(cur.code);
    try { sessionStorage.setItem(PREV_RATES_KEY, JSON.stringify(snapshot)); } catch { /* ignore */ }
  }, [ratesData]);

  const rates = ratesData?.rates ?? {};
  const usdToSyp = ratesData?.usd_to_syp ?? 0;

  function getCurrencyRateSYP(code: string) {
    if (code === 'SYP') return 1;
    const codeRate = rates[code];
    if (!codeRate || !usdToSyp) return 0;
    return usdToSyp / codeRate;
  }

  const KARATS = [24, 21, 18, 14];

  return (
    <>
    <motion.div initial="hidden" animate="visible" variants={containerVariants} className="flex flex-col gap-6">

      {/* Gold USD modal — big card (karat 21) */}
      {goldUSDModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl shadow-2xl px-8 py-7 flex flex-col items-center gap-4 max-w-xs w-full mx-4">
            <div className="flex gap-2 items-end h-8">
              {[0, 1, 2].map(i => (
                <span key={i} className="block w-3 h-3 rounded-full bg-amber-500"
                  style={{ animation: `locationDot 0.9s ease-in-out ${i * 0.2}s infinite` }} />
              ))}
            </div>
            <p className="text-sm font-bold text-center leading-relaxed text-foreground">
              جارِ تبديل عرض السعر الى الدولار الأمريكي
            </p>
          </div>
        </div>
      )}

      {/* Hero */}
      <motion.div variants={itemVariants} className="flex flex-col">
        <div className="rounded-2xl overflow-hidden py-3 px-6 flex flex-col items-center border border-border shadow-sm bg-card" style={broadcast ? { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 } : {}}>
          <AnimatedLogo fontSize="clamp(1.5rem, 6vw, 2rem)" />
        </div>
        {broadcast && (
          <div
            className="overflow-hidden border-x border-b border-border rounded-b-2xl"
            style={{ background: 'rgba(10,10,10,0.90)', height: 34 }}
          >
            <style>{`
              @keyframes lira-ticker {
                0%   { transform: translateX(var(--ticker-start, 100vw)); }
                100% { transform: translateX(-100%); }
              }
            `}</style>
            <div className="flex items-center h-full gap-2 px-2">
              <span className="flex-shrink-0 flex items-center gap-1 text-[9px] font-black text-white bg-red-600 px-1.5 py-0.5 rounded-md leading-none">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                مباشر
              </span>
              <div ref={tickerContainerRef} className="flex-1 overflow-hidden relative h-full">
                <span
                  ref={tickerSpanRef}
                  className="absolute inset-y-0 flex items-center whitespace-nowrap text-[11px] font-bold"
                  style={{
                    color: broadcast.textColor,
                    left: 0,
                    animation: `lira-ticker ${tickerDuration}s linear infinite`,
                    ...({ '--ticker-start': tickerStart } as React.CSSProperties),
                    direction: broadcast.dir ?? 'rtl',
                  }}
                >
                  {broadcast.text}
                </span>
              </div>
              {broadcast.endsAt && (
                <BroadcastCountdown endsAt={broadcast.endsAt} color={broadcast.countdownColor} />
              )}
            </div>
          </div>
        )}
      </motion.div>

      {/* Services & Balance — Coming Soon CTA */}
      <motion.div variants={itemVariants}>
        <div className="flex flex-col items-center gap-1 mb-1">
          <span
            className="text-[10px] font-black px-3 py-0.5 rounded-full flex items-center gap-1"
            style={{ background: 'rgba(210,0,115,0.12)', color: '#D20073' }}
          >
            <Clock className="w-2.5 h-2.5" /> {language === 'ar' ? 'قريباً' : 'Coming Soon'}
          </span>
        </div>
        <motion.button
          onClick={() => setShowServicesModal(true)}
          className="w-full relative overflow-hidden rounded-3xl"
          style={{
            background: 'linear-gradient(135deg, rgba(210,0,115,0.1), rgba(0,60,50,0.07))',
            border: '2px solid rgba(210,0,115,0.3)',
          }}
          whileTap={{ scale: 0.97 }}
          whileHover={{ scale: 1.005 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        >
          <FloatingStars />
          <div className="absolute -left-8 -bottom-8 w-32 h-32 rounded-full pointer-events-none"
            style={{ background: 'rgba(0,60,50,0.15)' }} />
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full pointer-events-none"
            style={{ background: 'rgba(210,0,115,0.18)' }} />

          <div className="relative z-10 flex flex-col items-center gap-3 py-7 px-4">
            <motion.div
              className="w-20 h-20 rounded-3xl flex items-center justify-center"
              animate={{ boxShadow: ['0 8px 24px rgba(210,0,115,0.3)', '0 12px 36px rgba(210,0,115,0.5)', '0 8px 24px rgba(210,0,115,0.3)'] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
              style={{ background: 'linear-gradient(135deg, #D20073, #ff3d8f)' }}
            >
              <Store className="w-10 h-10 text-white" />
            </motion.div>
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="font-black text-xl leading-none" style={{ color: '#D20073' }}>
                {t('servicesBalance')}
              </p>
              <p className="text-sm font-semibold text-neutral-900 dark:text-white/90 leading-relaxed max-w-[230px]">
                {t('servicesSubtitle')}
              </p>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap justify-center">
                {([
                  { Icon: Stethoscope, label: language === 'ar' ? 'عيادات' : 'Clinics' },
                  { Icon: ShoppingCart, label: language === 'ar' ? 'تسوق' : 'Shop' },
                  { Icon: Smartphone,   label: language === 'ar' ? 'خدمات' : 'Services' },
                ] as const).map(({ Icon, label }) => (
                  <span
                    key={label}
                    className="text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1.5"
                    style={{ background: 'rgba(210,0,115,0.12)', color: '#D20073' }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </motion.button>
      </motion.div>

      {/* ── Local Market Prices (top section, below services) ── */}
      <motion.div variants={itemVariants}>
        <LocalMarketSection />
      </motion.div>


      {/* Exchange Rates */}
      <section>
        <div className="flex items-center gap-3 mb-4" style={{ marginBottom: '0.5rem' }}>
          <div className="flex-1 h-[2.5px] rounded-full" style={{ background: '#D20073' }} />
        </div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> أسعار الصرف المتداولة عالمياً
          </h2>
          <LiveBadge />
        </div>

        {loadingRates ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : ratesData ? (
          <>
          {/* Helper to render a currency card */}
          {(() => {
            const FIXED_CODES = ['USD', 'EUR', 'TRY', 'GBP', 'SAR', 'AED'];
            const fixedCurrencies = CURRENCIES.filter(c => FIXED_CODES.includes(c.code));
            const ARABIC_CURRENCY_CODES = ['KWD','QAR','BHD','OMR','JOD','EGP','IQD','LBP','DZD','MAD','TND'];
            const extraCurrencies = CURRENCIES.filter(c => !FIXED_CODES.includes(c.code)).sort((a, b) => {
              const aAr = ARABIC_CURRENCY_CODES.includes(a.code);
              const bAr = ARABIC_CURRENCY_CODES.includes(b.code);
              if (aAr && !bAr) return -1;
              if (!aAr && bAr) return 1;
              return 0;
            });
            const shownExtra = extraCurrencies.slice(0, globalExtraCount);
            const hasMoreExtra = globalExtraCount < extraCurrencies.length;

            const renderCurrencyCard = (cur: typeof CURRENCIES[0]) => {
              const rate = getCurrencyRateSYP(cur.code) || 0;
              const buyR = rate ? getCustomBuyRate(cur.code, rate) : 0;
              const sellR = rate ? getCustomSellRate(cur.code, rate) : 0;
              const name = language === 'ar' ? cur.nameAr : cur.nameEn;
              const change = priceChanges[cur.code] ?? 0;
              const isUp = change >= 0;

              if (cur.isPrimary) {
                return (
                  <motion.div key={cur.code} variants={itemVariants}>
                    <Link href={`/app/currency/${cur.code}`}>
                      <div className="rounded-2xl overflow-hidden shadow-lg cursor-pointer price-card">
                        <div className="px-4 pt-4 pb-3">
                          {/* Top row */}
                          <div className="flex items-start gap-3 mb-4">
                            <div className="flex flex-col gap-2 flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <LiveBadge />
                                <div className="flex items-center gap-1" style={{ color: isUp ? '#86efac' : '#fca5a5' }}>
                                  <motion.span animate={{ y: isUp ? [-1.5, 1.5] : [1.5, -1.5] }} transition={{ duration: 0.9, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }} className="text-xs font-bold">
                                    {isUp ? '▲' : '▼'}
                                  </motion.span>
                                  <span className="text-[10px] font-bold" dir="ltr">{Math.abs(change).toFixed(2)}%</span>
                                </div>
                              </div>
                              <p className="font-black text-lg leading-snug" style={{ color: 'var(--pc-text)' }}>{name} ({cur.code})</p>
                            </div>
                            <div className="flex flex-col items-center gap-2 flex-shrink-0">
                              <div className="w-14 h-14 rounded-2xl flex items-center justify-center price-card-icon-bg">
                                <CurrencyFlag code={cur.code} className="w-8 h-8" />
                              </div>
                              <ExternalLink className="w-4 h-4" style={{ color: 'var(--pc-text-muted)' }} />
                            </div>
                          </div>
                          {/* Main price */}
                          <div className="flex items-center gap-3 mb-3" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 12 }}>
                            <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{rate ? formatNum(rate, { decimals: 0 }) : '—'}</span>
                            <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
                            <div style={{ width: 1, height: 22, background: 'var(--pc-divider)', flexShrink: 0 }} />
                            <span className="text-[11px]" style={{ color: 'var(--pc-text)' }}>متوسط السعر</span>
                            {ratesData.is_manual_rate && <ManualBadge updatedAt={ratesData.manual_updated_at ?? undefined} />}
                          </div>
                          {/* Buy / sell */}
                          <div className="flex items-stretch gap-0" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 12 }}>
                            {/* BUY — right side in RTL */}
                            <div className="flex-1 flex flex-col gap-1 px-2">
                              <span className="text-green-400 text-xs font-bold text-right">{t('buyPrice')}</span>
                              <div className="flex items-center justify-between">
                                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                  <ChevronUp className="w-3.5 h-3.5 text-white" />
                                </div>
                                <div className="flex items-baseline gap-0.5">
                                  <span className="text-green-400 font-black text-2xl leading-none">{buyR ? formatNum(buyR, { decimals: 0 }) : '—'}</span>
                                  <span className="text-green-400/70 text-xs font-semibold">ل.س</span>
                                </div>
                              </div>
                            </div>
                            <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                            {/* SELL — left side in RTL */}
                            <div className="flex-1 flex flex-col gap-1 px-2">
                              <span className="text-red-400 text-xs font-bold text-left">{t('sellPrice')}</span>
                              <div className="flex items-center justify-between">
                                <div className="flex items-baseline gap-0.5">
                                  <span className="text-red-400 font-black text-2xl leading-none">{sellR ? formatNum(sellR, { decimals: 0 }) : '—'}</span>
                                  <span className="text-red-400/70 text-xs font-semibold">ل.س</span>
                                </div>
                                <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                  <ChevronDown className="w-3.5 h-3.5 text-white" />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              }

              return (
                <motion.div key={cur.code} variants={itemVariants}>
                  <Link href={`/app/currency/${cur.code}`}>
                    <div className="rounded-2xl overflow-hidden shadow-md cursor-pointer price-card">
                      <div className="px-3.5 pt-3.5 pb-3 flex flex-col gap-2.5">
                        {/* Top row */}
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col items-start gap-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <LiveBadge />
                              {change !== 0 && (
                                <div className="flex items-center gap-1" style={{ color: isUp ? '#86efac' : '#fca5a5' }}>
                                  <motion.span animate={{ y: isUp ? [-1.5, 1.5] : [1.5, -1.5] }} transition={{ duration: 0.9, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }} className="text-[11px] font-bold">
                                    {isUp ? '▲' : '▼'}
                                  </motion.span>
                                  <span className="text-[10px] font-bold" dir="ltr">{Math.abs(change).toFixed(2)}%</span>
                                </div>
                              )}
                            </div>
                            <p className="font-bold text-sm leading-snug truncate w-full text-right" style={{ color: 'var(--pc-text)' }}>{name} ({cur.code})</p>
                          </div>
                          <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center price-card-icon-bg">
                              <CurrencyFlag code={cur.code} className="w-7 h-7" />
                            </div>
                            <ChevronLeft className="w-3.5 h-3.5" style={{ color: 'var(--pc-text-muted)' }} />
                          </div>
                        </div>
                        {/* Bottom: 3 price columns */}
                        <div className="flex items-stretch gap-0" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 8 }}>
                          <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                            <span className="text-[10px]" style={{ color: 'var(--pc-text)' }}>متوسط</span>
                            <div className="flex items-center justify-center gap-0.5 w-full">
                              <span className="font-black text-xl leading-none" style={{ color: 'var(--pc-text)' }}>{rate ? formatNum(rate, { decimals: 0 }) : '—'}</span>
                              {rate > 0 && <span className="text-xs leading-none font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>}
                            </div>
                          </div>
                          <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                          <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                            <div className="flex items-center justify-center gap-1 w-full">
                              <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                <ChevronUp className="w-2.5 h-2.5 text-white" />
                              </div>
                              <span className="text-[10px] text-green-400 font-bold">شراء</span>
                            </div>
                            <div className="flex items-center justify-center gap-0.5 w-full">
                              <span className="text-green-400 font-black text-lg leading-none">{buyR ? formatNum(buyR, { decimals: 0 }) : '—'}</span>
                              {buyR > 0 && <span className="text-green-400/70 text-xs leading-none font-semibold">ل.س</span>}
                            </div>
                          </div>
                          <div style={{ width: 1, alignSelf: 'stretch', background: 'var(--pc-divider)', flexShrink: 0 }} />
                          <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
                            <div className="flex items-center justify-center gap-1 w-full">
                              <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                <ChevronDown className="w-2.5 h-2.5 text-white" />
                              </div>
                              <span className="text-[10px] text-red-400 font-bold">بيع</span>
                            </div>
                            <div className="flex items-center justify-center gap-0.5 w-full">
                              <span className="text-red-400 font-black text-lg leading-none">{sellR ? formatNum(sellR, { decimals: 0 }) : '—'}</span>
                              {sellR > 0 && <span className="text-red-400/70 text-xs leading-none font-semibold">ل.س</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            };

            const showMoreBtn = (
              <button
                type="button"
                onClick={() => setGlobalExtraCount(prev => Math.min(prev + 10, extraCurrencies.length))}
                className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-2xl border transition-all active:scale-95 mt-1"
                style={{ borderColor: 'var(--pc-divider)', color: 'var(--pc-text-muted)' }}
              >
                <span className="text-[11px] font-bold">عرض المزيد</span>
                <ChevronDown className="w-4 h-4" />
              </button>
            );

            return (
              <div className="flex flex-col gap-4">
                {/* Fixed currencies: USD (big), SAR, AED (small) — always shown */}
                {fixedCurrencies.map(renderCurrencyCard)}

                {/* "عرض المزيد" button after fixed currencies if there are extras */}
                {extraCurrencies.length > 0 && shownExtra.length === 0 && showMoreBtn}

                {/* Extra currencies revealed per batch */}
                {shownExtra.map(renderCurrencyCard)}

                {/* Show button again after each revealed batch if more remain */}
                {shownExtra.length > 0 && hasMoreExtra && showMoreBtn}
              </div>
            );
          })()}
          </>
        ) : null}
      </section>


      {/* Gold Prices */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Gem className="w-4 h-4 text-yellow-500 dark:text-yellow-400" /> {t('goldPrices')}
          </h2>
          <LiveBadge />
        </div>

        {loadingGold ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-3">
              {[1,2].map(i => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
            </div>
          </div>
        ) : goldData ? (() => {
          type KaratItem = NonNullable<(typeof goldData.karats)[number]>;
          const bigKarat = (goldData.karats ?? []).find((k: KaratItem) => k.karat === 21);
          const smallKaratNums = [24, 18, 14];
          const smallKarats = smallKaratNums.map(n => (goldData.karats ?? []).find((k: KaratItem) => k.karat === n)).filter(Boolean) as KaratItem[];
          return (
            <div className="flex flex-col gap-3">
              {/* Big card — karat 21 */}
              {bigKarat && (
                <motion.div variants={itemVariants}>
                  <Link href="/app/gold/21">
                    <div className="rounded-2xl overflow-hidden shadow-lg cursor-pointer price-card">
                      <div className="p-4 flex flex-col gap-3">
                        {/* Top row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-col items-start gap-2 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(74,222,128,0.18)', border: '1px solid rgba(74,222,128,0.30)' }}>
                                <motion.span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0"
                                  animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.5, repeat: Infinity }}
                                  style={{ boxShadow: '0 0 4px #4ade80' }} />
                                <span className="text-green-400 text-[10px] font-bold">مباشر</span>
                              </div>
                              {goldData.isManual && <ManualBadge updatedAt={goldData.updatedAt ?? undefined} />}
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(245,158,11,0.22)', color: '#fbbf24' }}>
                                {(bigKarat.purity * 100).toFixed(0)}% نقاء
                              </span>
                            </div>
                            <p className="font-black text-lg" style={{ color: 'var(--pc-text)' }}>ذهب عيار 21 🥇</p>
                          </div>
                          <div className="flex flex-col items-center gap-2 flex-shrink-0">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center price-card-icon-bg">
                              <Gem className="w-6 h-6 text-yellow-400" />
                            </div>
                            <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--pc-text-muted)' }} />
                          </div>
                        </div>
                        {/* سعر الغرام label + USD button */}
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold flex-1" style={{ color: 'var(--pc-text)' }}>
                            {showGoldUSD ? 'سعر الغرام / دولار أمريكي' : 'سعر الغرام / ليرة سورية'}
                          </p>
                          <button
                            type="button"
                            onClick={handleShowGoldUSD}
                            className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-extrabold transition-all active:scale-95"
                            style={{ background: 'rgba(255,255,255,0.13)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.22)' }}
                          >
                            <span>$</span>
                            <span>{showGoldUSD ? 'عرض بالليرة' : 'عرض بالدولار'}</span>
                          </button>
                        </div>

                        {/* Main price */}
                        <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 10 }}>
                          {showGoldUSD ? (
                            <>
                              <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>
                                {formatNum(bigKarat.pricePerGramUSD ?? (usdToSyp > 0 ? bigKarat.pricePerGramSYP / usdToSyp : 0), { decimals: 2 })}
                              </span>
                              <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>USD</span>
                            </>
                          ) : (
                            <>
                              <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{formatNum(bigKarat.pricePerGramSYP, { decimals: 0 })}</span>
                              <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
                            </>
                          )}
                          <div style={{ width: 1, height: 22, background: 'var(--pc-divider)', flexShrink: 0 }} />
                          <span className="text-[11px]" style={{ color: 'var(--pc-text)' }}>متوسط السعر</span>
                        </div>

                        {/* Buy / sell */}
                        <div style={{ height: 1, background: 'var(--pc-divider)' }} />
                        <div className="flex items-stretch gap-0">
                          {/* Buy — arrow at far right in RTL */}
                          <div className="flex-1 flex flex-col gap-1 pl-1 pr-0">
                            <span className="text-green-400 text-xs font-bold text-right">سعر الشراء</span>
                            <div className="flex items-center justify-between">
                              <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                <ChevronUp className="w-3.5 h-3.5 text-white" />
                              </div>
                              <div className="flex items-baseline gap-0.5 min-w-0">
                                <span className="text-green-400 font-black text-xl leading-none">
                                  {showGoldUSD
                                    ? formatNum(usdToSyp > 0 ? getBuyRate(bigKarat.pricePerGramSYP) / usdToSyp : 0, { decimals: 2 })
                                    : formatNum(getBuyRate(bigKarat.pricePerGramSYP), { decimals: 0 })}
                                </span>
                                <span className="text-green-400/70 text-sm font-semibold flex-shrink-0">
                                  {showGoldUSD ? ' $' : ' ل.س'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div style={{ width: 1, background: 'var(--pc-divider)', flexShrink: 0 }} />
                          {/* Sell — arrow at far left in RTL */}
                          <div className="flex-1 flex flex-col gap-1 pr-1 pl-0">
                            <span className="text-red-400 text-xs font-bold text-left">سعر البيع</span>
                            <div className="flex items-center justify-between">
                              <div className="flex items-baseline gap-0.5 min-w-0">
                                <span className="text-red-400 font-black text-xl leading-none">
                                  {showGoldUSD
                                    ? formatNum(usdToSyp > 0 ? getSellRate(bigKarat.pricePerGramSYP) / usdToSyp : 0, { decimals: 2 })
                                    : formatNum(getSellRate(bigKarat.pricePerGramSYP), { decimals: 0 })}
                                </span>
                                <span className="text-red-400/70 text-sm font-semibold flex-shrink-0">
                                  {showGoldUSD ? ' $' : ' ل.س'}
                                </span>
                              </div>
                              <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                <ChevronDown className="w-3.5 h-3.5 text-white" />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              )}
              {/* Small cards — karats 24 / 18 / 14 — horizontal full-width, stacked, mini version of big card */}
              <div className="flex flex-col gap-3">
                {smallKarats.map(karat => {
                  const buyG = getBuyRate(karat.pricePerGramSYP);
                  const sellG = getSellRate(karat.pricePerGramSYP);
                  const isUSD = smallGoldUSD.has(karat.karat);
                  const karatUsdToSyp = usdToSyp > 0 ? usdToSyp : 1;
                  return (
                    <motion.div key={karat.karat} variants={itemVariants}>
                      {/* Modal per-karat */}
                      {smallGoldModal === karat.karat && (
                        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm">
                          <div className="bg-card border border-border rounded-2xl shadow-2xl px-8 py-7 flex flex-col items-center gap-4 max-w-xs w-full mx-4">
                            <div className="flex gap-2 items-end h-8">
                              {[0, 1, 2].map(i => (
                                <span key={i} className="block w-3 h-3 rounded-full bg-amber-500"
                                  style={{ animation: `locationDot 0.9s ease-in-out ${i * 0.2}s infinite` }} />
                              ))}
                            </div>
                            <p className="text-sm font-bold text-center leading-relaxed text-foreground">
                              جارِ تبديل عرض السعر الى الدولار الأمريكي
                            </p>
                          </div>
                        </div>
                      )}
                      <Link href={`/app/gold/${karat.karat}`}>
                        <div className="rounded-2xl overflow-hidden shadow-md cursor-pointer price-card">
                          <div className="px-3.5 pt-3 pb-3 flex flex-col gap-2">

                            {/* ── Top row: badges + name + icon ── */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-col items-start gap-1.5 flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(245,158,11,0.22)', color: '#fbbf24' }}>
                                    {(karat.purity * 100).toFixed(0)}% نقاء
                                  </span>
                                </div>
                                <p className="font-black text-base leading-none" style={{ color: 'var(--pc-text)' }}>ذهب عيار {karat.karat}</p>
                              </div>
                              <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center price-card-icon-bg">
                                  <Gem className="w-5 h-5 text-yellow-400" />
                                </div>
                                <ExternalLink className="w-3 h-3" style={{ color: 'var(--pc-text-muted)' }} />
                              </div>
                            </div>
                            {/* ── سعر الغرام label + USD button ── */}
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold flex-1" style={{ color: 'var(--pc-text)' }}>
                                {isUSD ? 'سعر الغرام / دولار أمريكي' : 'سعر الغرام / ليرة سورية'}
                              </p>
                              <button
                                type="button"
                                onClick={e => handleSmallGoldUSD(e, karat.karat)}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all active:scale-95"
                                style={{ background: 'rgba(255,255,255,0.13)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.22)' }}
                              >
                                <span>$</span>
                                <span>{isUSD ? 'عرض بالليرة' : 'عرض بالدولار'}</span>
                              </button>
                            </div>

                            {/* ── Main avg price ── */}
                            <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 8 }}>
                              {isUSD ? (
                                <>
                                  <span className="font-black text-2xl" style={{ color: 'var(--pc-text)' }}>
                                    {formatNum(karat.pricePerGramUSD ?? karat.pricePerGramSYP / karatUsdToSyp, { decimals: 2 })}
                                  </span>
                                  <span className="text-xs font-semibold" style={{ color: 'var(--pc-text-dim)' }}>USD</span>
                                </>
                              ) : (
                                <>
                                  <span className="font-black text-2xl" style={{ color: 'var(--pc-text)' }}>{formatNum(karat.pricePerGramSYP, { decimals: 0 })}</span>
                                  <span className="text-xs font-semibold" style={{ color: 'var(--pc-text-dim)' }}>ل.س</span>
                                </>
                              )}
                              <div style={{ width: 1, height: 18, background: 'var(--pc-divider)', flexShrink: 0 }} />
                              <span className="text-[10px]" style={{ color: 'var(--pc-text)' }}>متوسط السعر</span>
                            </div>

                            {/* ── Buy / Sell ── */}
                            <div style={{ height: 1, background: 'var(--pc-divider)' }} />
                            <div className="flex items-stretch gap-0">
                              {/* Buy — arrow at far right in RTL */}
                              <div className="flex-1 flex flex-col gap-1 pl-2.5 pr-0">
                                <span className="text-green-400 text-xs font-bold text-right">سعر الشراء</span>
                                <div className="flex items-center justify-between">
                                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                                    <ChevronUp className="w-3 h-3 text-white" />
                                  </div>
                                  <div className="flex items-baseline gap-0.5 min-w-0">
                                    <span className="text-green-400 font-black text-lg leading-none">
                                      {isUSD
                                        ? formatNum(buyG / karatUsdToSyp, { decimals: 2 })
                                        : formatNum(buyG, { decimals: 0 })}
                                    </span>
                                    <span className="text-green-400/70 text-xs font-semibold flex-shrink-0">
                                      {isUSD ? ' $' : ' ل.س'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div style={{ width: 1, background: 'var(--pc-divider)', flexShrink: 0 }} />
                              {/* Sell — arrow at far left in RTL */}
                              <div className="flex-1 flex flex-col gap-1 pr-2.5 pl-0">
                                <span className="text-red-400 text-xs font-bold text-left">سعر البيع</span>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-baseline gap-0.5 min-w-0">
                                    <span className="text-red-400 font-black text-lg leading-none">
                                      {isUSD
                                        ? formatNum(sellG / karatUsdToSyp, { decimals: 2 })
                                        : formatNum(sellG, { decimals: 0 })}
                                    </span>
                                    <span className="text-red-400/70 text-xs font-semibold flex-shrink-0">
                                      {isUSD ? ' $' : ' ل.س'}
                                    </span>
                                  </div>
                                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#dc2626' }}>
                                    <ChevronDown className="w-3 h-3 text-white" />
                                  </div>
                                </div>
                              </div>
                            </div>

                          </div>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          );
        })() : null}
      </section>

      {/* News */}
      <section className="mb-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-accent" /> {t('latestNews')}
          </h2>
        </div>

        <div className="relative mb-4">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder={t('searchNews')}
            value={newsSearch}
            onChange={e => handleNewsSearch(e.target.value)}
            className="pr-9 h-10 rounded-xl bg-secondary/50 border-border"
          />
          {newsSearch && (
            <button type="button"
              onClick={() => { setNewsSearch(''); setDebouncedSearch(''); }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
            >✕</button>
          )}
        </div>

        {loadingNews ? (
          <div className="flex flex-col gap-4">
            {[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
          </div>
        ) : newsData && newsData.length > 0 ? (
          (() => {
            const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
            const RELEVANT_CATS = ['currency', 'gold', 'crypto', 'economy', 'market', 'business', 'finance'];
            const typedNews = newsData as Array<{ id: string | number; title?: string; source?: string; publishedAt?: string; url?: string; description?: string; summary?: string; category?: string }>;
            const filteredNews = debouncedSearch
              ? typedNews
              : typedNews.filter(n => {
                  if (n.publishedAt) {
                    const age = Date.now() - new Date(n.publishedAt).getTime();
                    if (age > THREE_DAYS_MS) return false;
                  }
                  if (n.category && !RELEVANT_CATS.includes(n.category)) return false;
                  return true;
                });
            return (
          <div className="flex flex-col gap-4">
            {debouncedSearch && (
              <p className="text-xs text-foreground/70 dark:text-white px-1">
                {language === 'ar' ? `نتائج "${debouncedSearch}": ${filteredNews.length}` : `Results for "${debouncedSearch}": ${filteredNews.length}`}
              </p>
            )}
            {filteredNews.length === 0 && !debouncedSearch && (
              <p className="text-xs text-muted-foreground text-center py-4">لا توجد أخبار حديثة الآن — تحقق لاحقاً</p>
            )}
            {filteredNews.map((news) => (
              <motion.div key={news.id} variants={itemVariants}>
                <Card
                  className="border-border shadow-sm hover:border-primary/30 transition-colors cursor-pointer"
                  onClick={() => (news as unknown as { url?: string }).url && window.open((news as unknown as { url: string }).url, '_blank')}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-1.5">
                      <Badge variant="outline" className="bg-secondary text-secondary-foreground text-[9px] px-1.5">
                        {news.category === 'currency'
                          ? (language === 'ar' ? 'عملات' : 'Currencies')
                          : news.category === 'gold'
                            ? (language === 'ar' ? 'ذهب' : 'Gold')
                            : news.category === 'crypto'
                              ? (language === 'ar' ? 'كريبتو' : 'Crypto')
                              : (language === 'ar' ? 'اقتصاد' : 'Economy')}
                      </Badge>
                      <div className="flex items-center gap-1 text-[9px] text-foreground/60 dark:text-white/60">
                        <span>{news.publishedAt ? formatRelativeTime(news.publishedAt) : ''}</span>
                        {(news as unknown as { url?: string }).url && <ExternalLink className="w-2.5 h-2.5" />}
                      </div>
                    </div>
                    <h3 className="font-bold text-xs mb-1 leading-snug line-clamp-2">{news.title}</h3>
                    <p className="text-[10px] text-foreground/70 dark:text-white/80 line-clamp-2">{news.summary}</p>
                    {news.source && (
                      <p className="text-[9px] text-primary/70 mt-1 font-medium">{news.source}</p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
            );
          })()
        ) : (
          <div className="text-center py-6 text-foreground/70 dark:text-white text-sm">
            {debouncedSearch
              ? (language === 'ar' ? `لا نتائج لـ "${debouncedSearch}"` : `No results for "${debouncedSearch}"`)
              : (language === 'ar' ? 'جارٍ تحميل الأخبار...' : 'Loading news...')}
          </div>
        )}
      </section>

    </motion.div>

    {/* Services Coming Soon Modal */}
    <AnimatePresence>
      {showServicesModal && (

        <motion.div
          className="fixed inset-0 z-[400] flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setShowServicesModal(false)}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <motion.div
            className="relative w-full max-w-md rounded-t-3xl overflow-hidden"
            style={{ background: '#fff' }}
            initial={{ y: 200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 200, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
            onClick={e => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-border" />
            </div>

            <div className="flex flex-col items-center gap-4 px-6 pt-4 pb-10">
              {/* Icon */}
              <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #D20073, #ff3d8f)' }}>
                <Store className="w-10 h-10 text-white" />
              </div>

              {/* Text */}
              <div className="flex flex-col items-center gap-2 text-center">
                <h2 className="text-xl font-black" style={{ color: '#D20073' }}>
                  الخدمات المحلية
                </h2>
                <div className="flex items-center gap-2 px-4 py-1.5 rounded-full"
                  style={{ background: 'rgba(210,0,115,0.08)' }}>
                  <Clock className="w-3.5 h-3.5" style={{ color: '#D20073' }} />
                  <span className="text-sm font-bold" style={{ color: '#D20073' }}>قيد التطوير</span>
                </div>
                <p className="text-sm font-semibold text-neutral-900 dark:text-white/90 leading-relaxed mt-1">
                  سيتم الإعلان عن موعد الإطلاق قريباً. ترقّب التحديثات!
                </p>
              </div>

              {/* Close button */}
              <button
                type="button"
                onClick={() => setShowServicesModal(false)}
                className="w-full h-11 rounded-2xl font-bold text-sm mt-2 transition-colors"
                style={{ background: 'rgba(210,0,115,0.1)', color: '#D20073' }}
              >
                حسناً، شكراً
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
