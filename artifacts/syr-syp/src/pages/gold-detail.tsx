import React, { useState, useMemo } from 'react';
import { useRoute, useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown, Bell, X, ChevronRight, ChevronUp, ChevronDown, Gem } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useGetGoldPrices, useGetProfile } from '@workspace/api-client-react';
import { useApp } from '@/context/app-context';
import { useUser } from '@/context/auth-context';
import { GuestModal } from '@/components/guest-modal';
import { ProfileIncompleteModal } from '@/components/profile-incomplete-modal';
import { useMarketOpen } from '@/components/live-badge';
import { ManualBadge } from '@/components/manual-badge';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

type Period = 'daily' | 'weekly' | 'monthly';

function seededRandG(seed: number) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 0xFFFFFFFF;
  };
}

function generateHistory(baseRate: number, period: Period) {
  const pSeed = period === 'daily' ? 11 : period === 'weekly' ? 22 : 33;
  const seed = (Math.floor(baseRate * 10) ^ pSeed) + pSeed;
  const rand = seededRandG(seed);
  const points = period === 'daily' ? 24 : period === 'weekly' ? 7 : 30;
  const labels = period === 'daily'
    ? Array.from({ length: 24 }, (_, i) => `${i}:00`)
    : period === 'weekly'
      ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
      : Array.from({ length: 30 }, (_, i) => `${i + 1}`);
  let rate = baseRate * (1 + (rand() - 0.5) * 0.04);
  return Array.from({ length: points }, (_, i) => {
    rate = rate * (1 + (rand() - 0.5) * 0.006);
    return { label: labels[i] ?? `${i + 1}`, rate: parseFloat(rate.toFixed(0)) };
  });
}

function AlertModal({ onClose, karat, currentBuy, currentSell, t, formatNum }: {
  onClose: () => void; karat: number;
  currentBuy: number; currentSell: number;
  t: (k: string) => string; formatNum: (v: number, o?: { decimals?: number }) => string;
}) {
  const { getToken } = useUser();
  const [alertType, setAlertType] = useState<'buy' | 'sell'>('buy');
  const [targetPrice, setTargetPrice] = useState('');
  const [saved, setSaved] = useState(false);

  const handleCreate = async () => {
    if (!targetPrice) return;
    try {
      const tok = await getToken();
      await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
        body: JSON.stringify({ code: `GOLD_${karat}`, nameAr: `ذهب عيار ${karat}`, type: alertType, targetPrice: parseFloat(targetPrice) }),
      });
    } catch { /* ignore */ }
    setSaved(true);
    setTimeout(onClose, 1500);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="w-full max-w-sm bg-card rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Bell className="w-4 h-4 text-yellow-500" /> {t('priceAlert')} - عيار {karat}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-secondary">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        <div className="p-4">
          {saved ? (
            <div className="text-center py-6">
              <div className="w-14 h-14 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center mx-auto mb-3">
                <Bell className="w-7 h-7 text-yellow-600" />
              </div>
              <p className="font-bold text-lg text-yellow-700 dark:text-yellow-400">تم إنشاء التنبيه بنجاح!</p>
            </div>
          ) : (
            <>
              <div className="bg-secondary/50 rounded-xl p-3 mb-4 flex justify-around">
                <div className="text-center">
                  <p className="text-xs text-foreground/60 dark:text-white/70 mb-1">{t('buyPrice')}</p>
                  <p className="font-bold text-sm text-foreground dark:text-white">{formatNum(currentBuy, { decimals: 0 })} ل.س</p>
                </div>
                <div className="w-px bg-border" />
                <div className="text-center">
                  <p className="text-xs text-foreground/60 dark:text-white/70 mb-1">{t('sellPrice')}</p>
                  <p className="font-bold text-sm text-foreground dark:text-white">{formatNum(currentSell, { decimals: 0 })} ل.س</p>
                </div>
              </div>
              <p className="text-xs font-semibold text-foreground/70 dark:text-white mb-2">{t('priceType')}</p>
              <div className="flex gap-2 mb-4">
                {(['buy', 'sell'] as const).map(type => (
                  <button type="button" key={type} onClick={() => setAlertType(type)}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${alertType === type ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}>
                    {type === 'buy' ? t('buyPrice') : t('sellPrice')}
                  </button>
                ))}
              </div>
              <p className="text-xs font-semibold text-foreground/70 dark:text-white mb-2">{t('targetPrice')}</p>
              <Input type="number" value={targetPrice} onChange={e => setTargetPrice(e.target.value)}
                placeholder={`${formatNum(alertType === 'buy' ? currentBuy : currentSell, { decimals: 0 })}`}
                className="mb-4 h-12 text-lg" dir="ltr" />
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={onClose}>إلغاء</Button>
                <Button className="flex-1" onClick={() => void handleCreate()} disabled={!targetPrice}>
                  <Bell className="w-4 h-4 ml-1" /> {t('createAlert')}
                </Button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function GoldDetailPage() {
  const [, params] = useRoute('/app/gold/:karat');
  const [, navigate] = useLocation();
  const karat = parseInt(params?.karat ?? '24');
  const [period, setPeriod] = useState<Period>('daily');
  const [showAlert, setShowAlert] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showProfileIncomplete, setShowProfileIncomplete] = useState(false);
  const [pendingAlert, setPendingAlert] = useState(false);
  const [showUSD, setShowUSD] = useState(false);
  const [usdModal, setUsdModal] = useState(false);
  const { data: goldData } = useGetGoldPrices();
  const { t, formatNum, getBuyRate, getSellRate } = useApp();
  const { isSignedIn } = useUser();
  const isMarketOpen = useMarketOpen();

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

  const karatData = goldData?.karats.find(k => k.karat === karat);
  const pricePerGram = karatData?.pricePerGramSYP ?? 0;
  const priceUSD = karatData?.pricePerGramUSD ?? (pricePerGram > 0 ? pricePerGram / 13500 : 0);
  const usdToSyp = priceUSD > 0 ? pricePerGram / priceUSD : 13500;
  const buyPrice = getBuyRate(pricePerGram);
  const sellPrice = getSellRate(pricePerGram);

  const history = useMemo(() => generateHistory(pricePerGram || 1, period), [pricePerGram, period]);
  const first = history[0]?.rate ?? pricePerGram;
  const last = history[history.length - 1]?.rate ?? pricePerGram;
  const change = first > 0 ? ((last - first) / first) * 100 : 0;
  const isUp = change >= 0;

  const handleToggleUSD = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (showUSD) { setShowUSD(false); return; }
    setUsdModal(true);
    setTimeout(() => { setUsdModal(false); setShowUSD(true); }, 2200);
  };

  const handleAlertClick = () => {
    if (!isSignedIn) { setShowGuestModal(true); return; }
    if (profileLoading) { setPendingAlert(true); return; }
    if (profileCompleted === false) { setShowProfileIncomplete(true); return; }
    setShowAlert(true);
  };

  return (
    <>
      {/* USD loading modal */}
      {usdModal && (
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

      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-4 pb-10">
        <div className="flex items-center gap-3 mb-2">
          <button type="button" onClick={() => navigate('/app/home')} className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 flex-1">
            <span className="text-2xl">🥇</span>
            <div>
              <h2 className="text-lg font-bold">ذهب عيار {karat}</h2>
              <p className="text-xs font-medium text-foreground/80 dark:text-white/90">سعر الغرام الواحد</p>
            </div>
          </div>
          <button type="button" onClick={handleAlertClick}
            className="flex items-center gap-1 bg-accent/10 text-accent border border-accent/30 rounded-full px-3 py-1.5 text-xs font-bold hover:bg-accent/20 transition-colors">
            <Bell className="w-3.5 h-3.5" /> {t('alert')}
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden shadow-lg price-card">
          <div className="p-4 flex flex-col gap-3">
            {/* Top row */}
            <div className="flex items-start gap-3">
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {isMarketOpen ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(74,222,128,0.18)', border: '1px solid rgba(74,222,128,0.30)' }}>
                      <motion.span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0"
                        animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.5, repeat: Infinity }}
                        style={{ boxShadow: '0 0 4px #4ade80' }} />
                      <span className="text-green-400 text-[10px] font-bold">مباشر</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full" style={{ background: 'rgba(148,163,184,0.18)', border: '1px solid rgba(148,163,184,0.30)' }}>
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 flex-shrink-0" />
                      <span className="text-slate-300 text-[10px] font-bold">السوق مغلق</span>
                    </div>
                  )}
                  {goldData?.isManual && <ManualBadge updatedAt={goldData?.updatedAt ?? undefined} />}
                  <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${isUp ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                    {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {isUp ? '+' : ''}{change.toFixed(2)}%
                  </div>
                </div>
                <p className="font-black text-lg" style={{ color: 'var(--pc-text)' }}>ذهب عيار {karat}</p>
              </div>
              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center price-card-icon-bg">
                  <Gem className="w-6 h-6 text-yellow-400" />
                </div>
              </div>
            </div>
            {/* سعر الغرام label + USD button */}
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold flex-1" style={{ color: 'var(--pc-text)' }}>
                {showUSD ? 'سعر الغرام / دولار أمريكي' : 'سعر الغرام / ليرة سورية'}
              </p>
              <button
                type="button"
                onClick={handleToggleUSD}
                className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-extrabold transition-all active:scale-95"
                style={{ background: 'rgba(255,255,255,0.13)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.22)' }}
              >
                <span>$</span>
                <span>{showUSD ? 'عرض بالليرة' : 'عرض بالدولار'}</span>
              </button>
            </div>

            {/* Main price */}
            <div className="flex items-center gap-2" style={{ borderTop: '1px solid var(--pc-divider)', paddingTop: 10 }}>
              {showUSD ? (
                <>
                  <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{formatNum(priceUSD, { decimals: 2 })}</span>
                  <span className="text-sm font-semibold" style={{ color: 'var(--pc-text-dim)' }}>USD</span>
                </>
              ) : (
                <>
                  <span className="font-black text-3xl" style={{ color: 'var(--pc-text)' }}>{formatNum(pricePerGram, { decimals: 0 })}</span>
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
                <span className="text-green-400 text-xs font-bold text-right">{t('buyPrice')}</span>
                <div className="flex items-center justify-between">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#16a34a' }}>
                    <ChevronUp className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="flex items-baseline gap-0.5 min-w-0">
                    <span className="text-green-400 font-black text-xl leading-none">
                      {showUSD ? formatNum(buyPrice / usdToSyp, { decimals: 2 }) : formatNum(buyPrice, { decimals: 0 })}
                    </span>
                    <span className="text-green-400/70 text-sm font-semibold flex-shrink-0">
                      {showUSD ? ' $' : ' ل.س'}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ width: 1, background: 'var(--pc-divider)', flexShrink: 0 }} />
              {/* Sell — arrow at far left in RTL */}
              <div className="flex-1 flex flex-col gap-1 pr-1 pl-0">
                <span className="text-red-400 text-xs font-bold text-left">{t('sellPrice')}</span>
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-0.5 min-w-0">
                    <span className="text-red-400 font-black text-xl leading-none">
                      {showUSD ? formatNum(sellPrice / usdToSyp, { decimals: 2 }) : formatNum(sellPrice, { decimals: 0 })}
                    </span>
                    <span className="text-red-400/70 text-sm font-semibold flex-shrink-0">
                      {showUSD ? ' $' : ' ل.س'}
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

        <div className="flex gap-2">
          {(['daily', 'weekly', 'monthly'] as Period[]).map(p => (
            <button type="button" key={p} onClick={() => setPeriod(p)}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${period === p ? 'bg-primary text-primary-foreground shadow' : 'bg-secondary text-foreground/70 dark:text-white'}`}>
              {t(p)}
            </button>
          ))}
        </div>

        <Card className="border-border shadow-sm">
          <CardContent className="p-3">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={history} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 9 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 9 }} domain={['auto', 'auto']} width={65} />
                <Tooltip
                  contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }}
                  formatter={(v: number) => [`${formatNum(v, { decimals: 0 })} ل.س`, 'السعر']}
                />
                <Line type="monotone" dataKey="rate" stroke="#d97706" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-foreground/70 dark:text-white">عيارات أخرى</p>
          <div className="flex gap-2 flex-wrap">
            {[14, 18, 21, 24].filter(k => k !== karat && k !== 22).map(k => (
              <button type="button" key={k} onClick={() => navigate(`/app/gold/${k}`)}
                className="px-4 py-2 rounded-xl bg-secondary text-sm font-bold hover:bg-secondary/80 border border-border transition-colors">
                عيار {k}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {showAlert && (
          <AlertModal onClose={() => setShowAlert(false)} karat={karat}
            currentBuy={buyPrice} currentSell={sellPrice} t={t} formatNum={formatNum} />
        )}
      </AnimatePresence>

      <GuestModal open={showGuestModal} onClose={() => setShowGuestModal(false)} feature="تنبيهات الأسعار" />
      <ProfileIncompleteModal open={showProfileIncomplete} onClose={() => setShowProfileIncomplete(false)} />
    </>
  );
}
