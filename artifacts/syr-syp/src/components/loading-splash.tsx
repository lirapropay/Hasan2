import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface LoadingSplashProps {
  onDone: (preloaded: { onceUrl?: string; persistentUrl?: string; introImageUrl?: string; introImageDuration?: number }) => void;
  /** الحد الأدنى لمدة شاشة التحميل بالملي ثانية */
  minDuration?: number;
}

/** يحمّل URL الفيديو ويبدأ التحميل المسبق في الخلفية */
async function preloadVideo(url: string): Promise<void> {
  return new Promise(resolve => {
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    v.src = url;
    v.oncanplaythrough = () => resolve();
    v.onerror = () => resolve();
    setTimeout(resolve, 3000);
    v.load();
  });
}

/* ─── Progress Ring SVG ───────────────────────────────────────────── */
function ProgressRing({ progress, size = 96 }: { progress: number; size?: number }) {
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - progress / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={5} />
      <motion.circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke="url(#ring-grad)"
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={circ}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.12, ease: 'linear' }}
      />
      <defs>
        <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function LoadingSplash({ onDone, minDuration = 2800 }: LoadingSplashProps) {
  const [progress, setProgress] = useState(0);
  const doneCalled = useRef(false);
  const dataReadyRef = useRef(false);
  const timerDoneRef = useRef(false);
  const preloadedRef = useRef<{ onceUrl?: string; persistentUrl?: string; introImageUrl?: string; introImageDuration?: number }>({});

  const tryFinish = () => {
    if (doneCalled.current) return;
    if (!dataReadyRef.current || !timerDoneRef.current) return;
    doneCalled.current = true;
    onDone(preloadedRef.current);
  };

  useEffect(() => {
    const fetchAndPreload = async () => {
      try {
        const [onceRes, persistentRes, imageRes] = await Promise.allSettled([
          fetch('/api/settings/intro-video').then(r => r.json()),
          fetch('/api/settings/persistent-video').then(r => r.json()),
          fetch('/api/settings/intro-image').then(r => r.json()),
        ]);

        const once = onceRes.status === 'fulfilled' ? onceRes.value as { enabled?: boolean; url?: string; fileExists?: boolean } : null;
        const persistent = persistentRes.status === 'fulfilled' ? persistentRes.value as { enabled?: boolean; url?: string; fileExists?: boolean } : null;
        const image = imageRes.status === 'fulfilled' ? imageRes.value as { enabled?: boolean; url?: string; fileExists?: boolean; duration?: number } : null;

        const preloads: Promise<void>[] = [];

        if (once?.enabled && once?.fileExists && once?.url) {
          preloadedRef.current.onceUrl = once.url;
          preloads.push(preloadVideo(once.url));
        }
        if (persistent?.enabled && persistent?.fileExists && persistent?.url) {
          preloadedRef.current.persistentUrl = persistent.url;
          preloads.push(preloadVideo(persistent.url));
        }
        if (image?.enabled && image?.fileExists && image?.url) {
          preloadedRef.current.introImageUrl = image.url;
          preloadedRef.current.introImageDuration = image.duration ?? 4;
          const img = new Image();
          img.src = image.url;
          preloads.push(new Promise(r => { img.onload = () => r(); img.onerror = () => r(); setTimeout(r, 2000); }));
        }

        await Promise.race([
          Promise.all(preloads),
          new Promise(r => setTimeout(r, 2000)),
        ]);
      } catch {
        // استمر بدون بيانات
      } finally {
        dataReadyRef.current = true;
        tryFinish();
      }
    };

    void fetchAndPreload();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const start = Date.now();
    let raf: number;

    const tick = () => {
      const elapsed = Date.now() - start;
      const raw = elapsed / minDuration;
      const eased = 1 - Math.pow(1 - Math.min(raw, 1), 2.2);
      const p = Math.min(100, Math.round(eased * 100));
      setProgress(p);

      if (p < 100) {
        raf = requestAnimationFrame(tick);
      } else if (!timerDoneRef.current) {
        timerDoneRef.current = true;
        setTimeout(() => tryFinish(), 200);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minDuration]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center overflow-hidden"
      dir="rtl"
      style={{ background: 'linear-gradient(160deg, #0c0c18 0%, #0f0f20 55%, #080810 100%)' }}
    >
      {/* خلفية توهج */}
      <div
        className="absolute pointer-events-none"
        style={{
          top: '50%', left: '50%',
          transform: 'translate(-50%, -60%)',
          width: 520, height: 520,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(99,102,241,0.18) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute pointer-events-none"
        style={{
          bottom: '10%', right: '10%',
          width: 260, height: 260,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(167,139,250,0.10) 0%, transparent 70%)',
        }}
      />

      {/* ─── القسم العلوي: الشعار والاسم ─── */}
      <motion.div
        className="flex flex-col items-center gap-5 mb-12"
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* حلقة توهج + أيقونة */}
        <motion.div
          className="relative flex items-center justify-center"
          animate={{ filter: ['drop-shadow(0 0 18px rgba(99,102,241,0.35))', 'drop-shadow(0 0 38px rgba(99,102,241,0.65))', 'drop-shadow(0 0 18px rgba(99,102,241,0.35))'] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* دائرة متوهجة */}
          <div
            className="absolute rounded-full"
            style={{
              width: 88, height: 88,
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              opacity: 0.18,
              filter: 'blur(16px)',
            }}
          />
          {/* حاوية الأيقونة */}
          <div
            className="relative w-[72px] h-[72px] rounded-[22px] flex items-center justify-center"
            style={{
              background: 'linear-gradient(145deg, #1e1e3a 0%, #252542 100%)',
              border: '1.5px solid rgba(99,102,241,0.35)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)',
            }}
          >
            {/* رمز الليرة السورية */}
            <svg viewBox="0 0 52 52" width="40" height="40" fill="none">
              {/* ل (Lam) stylized */}
              <text
                x="26" y="38"
                textAnchor="middle"
                fontSize="34"
                fontWeight="900"
                fill="url(#lp-grad)"
                fontFamily="'Cairo', 'Segoe UI', sans-serif"
              >
                ل.س
              </text>
              <defs>
                <linearGradient id="lp-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </motion.div>

        {/* اسم التطبيق */}
        <div className="flex flex-col items-center gap-1.5">
          <motion.p
            className="text-[28px] font-black tracking-[0.15em]"
            style={{
              fontFamily: "'Orbitron', 'Cairo', sans-serif",
              background: 'linear-gradient(90deg, #c4b5fd 0%, #a5b4fc 50%, #818cf8 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
            animate={{ opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            LiraPro
          </motion.p>
          <motion.p
            className="text-xs tracking-widest"
            style={{ color: 'rgba(255,255,255,0.35)', fontFamily: "'Cairo', sans-serif" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
          >
            سعر الليرة السورية
          </motion.p>
        </div>
      </motion.div>

      {/* ─── القسم السفلي: دائرة التقدم ─── */}
      <motion.div
        className="flex flex-col items-center gap-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.5 }}
      >
        {/* حلقة مع رقم مئوي في المنتصف */}
        <div className="relative flex items-center justify-center" style={{ width: 96, height: 96 }}>
          <ProgressRing progress={progress} size={96} />
          <motion.span
            className="absolute text-sm font-black tabular-nums"
            style={{
              fontFamily: "'Orbitron', sans-serif",
              color: 'rgba(255,255,255,0.85)',
            }}
            key={progress}
          >
            {progress}%
          </motion.span>
        </div>

        <p className="text-[11px] tracking-widest" style={{ color: 'rgba(255,255,255,0.28)', fontFamily: "'Cairo', sans-serif" }}>
          جارِ التحميل...
        </p>
      </motion.div>
    </motion.div>
  );
}
