import React from 'react';

/* ─── Scalloped seal path ─── */
function sealPath(cx: number, cy: number, outerR: number, innerR: number, points: number): string {
  const parts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    parts.push(`${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(angle)).toFixed(3)},${(cy + r * Math.sin(angle)).toFixed(3)}`);
  }
  return parts.join(' ') + 'Z';
}

const SEAL  = sealPath(50, 50, 43, 36, 12);
const CHECK = 'M 36,51 L 45.5,62 L 65,39';

/*
 * ─── FireEmbers ──────────────────────────────────────────────────────────────
 * Uses SVG SMIL <animate> elements — perfectly smooth infinite loop with
 * zero jump-on-reset, no Framer Motion dependency.
 *
 * 4 glowing balls float upward with horizontal drift + shrink + fade.
 * 3 thin streaks rise alongside them, bending gently.
 *
 * Props:
 *   c1   = bright / core colour   (balls at even index)
 *   c2   = body colour            (balls at odd index)
 *   sc   = streak colour
 *   glow = drop-shadow colour
 * ─────────────────────────────────────────────────────────────────────────────
 */

interface BallCfg { x: number; dxPeak: number; dxEnd: number; y0: number; r: number; dur: number; delay: number; }
interface StreakCfg { x: number; dxPeak: number; y0: number; h: number; dur: number; delay: number; }

const BALLS: BallCfg[] = [
  { x: 37, dxPeak:  3.5, dxEnd: -1.5, y0: 79, r: 4.5, dur: 2.8, delay: 0.00 },
  { x: 50, dxPeak: -3.0, dxEnd:  1.5, y0: 81, r: 5.8, dur: 3.1, delay: 0.75 },
  { x: 63, dxPeak:  2.5, dxEnd: -1.5, y0: 79, r: 4.5, dur: 2.8, delay: 1.50 },
  { x: 44, dxPeak: -2.0, dxEnd:  1.0, y0: 75, r: 3.2, dur: 2.6, delay: 2.25 },
];

const STREAKS: StreakCfg[] = [
  { x: 47, dxPeak:  1.2, y0: 78, h: 8,  dur: 2.15, delay: 0.38 },
  { x: 54, dxPeak: -1.5, y0: 80, h: 7,  dur: 2.00, delay: 1.13 },
  { x: 41, dxPeak:  1.0, y0: 76, h: 8,  dur: 2.20, delay: 1.88 },
];

const RISE = 92; /* total upward travel in viewBox units */

function FireEmbers({ c1, c2, sc, glow }: { c1: string; c2: string; sc: string; glow: string }) {
  return (
    <>
      {/* ── Balls ── */}
      {BALLS.map((b, i) => (
        <circle
          key={`b${i}`}
          cx={b.x} cy={b.y0} r={b.r}
          fill={i % 2 === 0 ? c1 : c2}
          opacity={0}
          style={{ filter: `drop-shadow(0 0 ${(b.r * 0.9).toFixed(1)}px ${glow})` }}
        >
          {/* Float upward */}
          <animate
            attributeName="cy"
            from={b.y0} to={b.y0 - RISE}
            dur={`${b.dur}s`}
            begin={`${b.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.20 0 0.60 1"
          />
          {/* Horizontal drift — graceful S-curve */}
          <animate
            attributeName="cx"
            values={`${b.x};${b.x + b.dxPeak};${b.x + b.dxEnd}`}
            dur={`${b.dur}s`}
            begin={`${b.delay}s`}
            repeatCount="indefinite"
            keyTimes="0;0.55;1"
            calcMode="spline"
            keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
          />
          {/* Opacity: appear → sustain → fade */}
          <animate
            attributeName="opacity"
            values="0;0.92;0.88;0"
            keyTimes="0;0.10;0.78;1"
            dur={`${b.dur}s`}
            begin={`${b.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.1 0 0.3 1;0.2 0 0.8 1;0.3 0 0.7 1"
          />
          {/* Shrink as it rises */}
          <animate
            attributeName="r"
            from={b.r} to={0.4}
            dur={`${b.dur}s`}
            begin={`${b.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.30 0 0.70 1"
          />
        </circle>
      ))}
      {/* ── Streaks ── */}
      {STREAKS.map((s, i) => (
        <rect
          key={`s${i}`}
          x={s.x - 0.6} y={s.y0 - s.h}
          width={1.2} height={s.h}
          fill={sc}
          rx={0.6}
          opacity={0}
          style={{ filter: `drop-shadow(0 0 1.5px ${glow})` }}
        >
          <animate
            attributeName="y"
            from={s.y0 - s.h} to={s.y0 - s.h - RISE}
            dur={`${s.dur}s`}
            begin={`${s.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.25 0 0.55 1"
          />
          <animate
            attributeName="x"
            values={`${s.x - 0.6};${s.x - 0.6 + s.dxPeak};${s.x - 0.6 - s.dxPeak * 0.5}`}
            dur={`${s.dur}s`}
            begin={`${s.delay}s`}
            repeatCount="indefinite"
            keyTimes="0;0.60;1"
            calcMode="spline"
            keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
          />
          <animate
            attributeName="opacity"
            values="0;0.70;0.60;0"
            keyTimes="0;0.12;0.75;1"
            dur={`${s.dur}s`}
            begin={`${s.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.1 0 0.3 1;0.2 0 0.8 1;0.3 0 0.7 1"
          />
          <animate
            attributeName="height"
            from={s.h} to={0.5}
            dur={`${s.dur}s`}
            begin={`${s.delay}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keyTimes="0;1"
            keySplines="0.30 0 0.70 1"
          />
        </rect>
      ))}
    </>
  );
}

/* ══════════════════════════════════════════════════════
   1. BlueBadge — مستخدم عادي موثّق
   Solid blue · white checkmark · optional blue fire
══════════════════════════════════════════════════════ */
export const BlueBadge = React.memo(function BlueBadge({
  size = 20,
  showGlow = false,
}: { size?: number; showGlow?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1, width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }} aria-label="موثّق">
        <path d={SEAL} fill="#2563EB" />
        <path d={CHECK} fill="none" stroke="white" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
        {showGlow && <FireEmbers c1="#BFDBFE" c2="#3B82F6" sc="#60A5FA" glow="#93C5FD" />}
      </svg>
    </span>
  );
});

/* ══════════════════════════════════════════════════════
   2. GoldenBadge — تاجر موثّق
   Deep gold (#FF9304) · white checkmark · fire embers (default ON)
══════════════════════════════════════════════════════ */
export const GoldenBadge = React.memo(function GoldenBadge({
  size = 20,
  showGlow = true,
}: { size?: number; showGlow?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1, width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }} aria-label="تاجر موثّق">
        <path d={SEAL} fill="#FF9304" />
        <path d={CHECK} fill="none" stroke="white" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
        {showGlow && <FireEmbers c1="#FFE566" c2="#FF9200" sc="#FFA820" glow="#FFB300" />}
      </svg>
    </span>
  );
});

/* ══════════════════════════════════════════════════════
   3. AdminBadge — فريق الدعم
   Solid purple · white checkmark · purple fire embers (default ON)
══════════════════════════════════════════════════════ */
export const AdminBadge = React.memo(function AdminBadge({
  size = 20,
  showGlow = true,
}: { size?: number; showGlow?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1, width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }} aria-label="فريق الدعم">
        <path d={SEAL} fill="#6D28D9" />
        <path d={CHECK} fill="none" stroke="white" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
        {showGlow && <FireEmbers c1="#EDE9FE" c2="#8B5CF6" sc="#9F7AEA" glow="#A78BFA" />}
      </svg>
    </span>
  );
});

/* ══════════════════════════════════════════════════════
   4. RainbowBadge — الإدارة
   Solid red · white checkmark · red fire embers (default ON)
══════════════════════════════════════════════════════ */
export const RainbowBadge = React.memo(function RainbowBadge({
  size = 20,
  showGlow = true,
}: { size?: number; showGlow?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1, width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }} aria-label="الإدارة">
        <path d={SEAL} fill="#DC2626" />
        <path d={CHECK} fill="none" stroke="white" strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
        {showGlow && <FireEmbers c1="#FFD0D0" c2="#EF4444" sc="#FF7070" glow="#FF5252" />}
      </svg>
    </span>
  );
});

/* ══════════════════════════════════════════════════════
   5. ChatBadge — chat interface avatar
   'legendary' → red   |   'cyberpunk' → purple
══════════════════════════════════════════════════════ */
export const ChatBadge = React.memo(function ChatBadge({
  size = 20,
  badge = 'cyberpunk',
}: { size?: number; badge?: string }) {
  const seal     = sealPath(50, 50, 40, 33, 10);
  const isRed    = badge === 'legendary';
  const bgFill   = isRed ? '#DC2626' : '#6D28D9';
  const iconFill = isRed ? '#F87171' : '#A78BFA';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1, width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="إدارة">
        <path d={seal} fill={bgFill} />
        <circle cx={50} cy={50} r={22} fill="rgba(0,0,0,0.22)" />
        <path
          d="M36,46 Q36,38 50,38 Q64,38 64,46 Q64,54 57,56 L57,62 L50,56 Q36,56 36,46Z"
          fill={iconFill}
        />
        <circle cx="43" cy="47" r="2.2" fill="white" />
        <circle cx="50" cy="47" r="2.2" fill="white" />
        <circle cx="57" cy="47" r="2.2" fill="white" />
      </svg>
    </span>
  );
});

/* ══════════════════════════════════════════════════════
   6. VendorBadge — smart renderer
   Picks the right badge from badge_type / isGolden fallback.
   Renders null when no badge applies.
   showGlow controls fire embers visibility.
══════════════════════════════════════════════════════ */
export function VendorBadge({
  badgeType,
  isGolden,
  size,
  showGlow,
}: {
  badgeType?: string | null;
  isGolden?: boolean;
  size: number;
  showGlow?: boolean;
}): React.ReactElement | null {
  const t = (badgeType && badgeType !== 'none') ? badgeType : (isGolden ? 'gold' : 'none');
  if (t === 'gold'   || t === 'golden') return <GoldenBadge  size={size} showGlow={showGlow} />;
  if (t === 'blue')                      return <BlueBadge    size={size} showGlow={showGlow} />;
  if (t === 'purple')                    return <AdminBadge   size={size} showGlow={showGlow} />;
  if (t === 'red')                       return <RainbowBadge size={size} showGlow={showGlow} />;
  return null;
}
