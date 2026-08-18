import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'wouter';
import {
  ChevronLeft, Plus, Edit3, Trash2, Eye, TrendingUp, Star, BarChart2,
  MapPin, Loader2, CheckCircle, Check, X, AlertCircle, XCircle, RefreshCw, ExternalLink,
  Building2, Shield, ShieldOff, ChevronDown, ChevronUp, DollarSign, Camera, MessageCircle, Timer,
  Users, Megaphone, ArrowLeft, UserCheck, BadgeCheck, Clock, Share2, Download, Copy, Palette, RotateCcw
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-context';
import { useApp } from '@/context/app-context';
import { toast } from 'sonner';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { toPng } from 'html-to-image';
import QRCodeStyling from 'qr-code-styling';
import { VendorLogoCenter } from '@/components/vendor-logo-center';

// Each gradient: 2 or 3 color stops. Three-stop entries give richer mid-tone blends.
const QR_GRADIENTS: string[][] = [
  // ── Two-stop rich darks ──
  ['#003C32', '#0a7c54'],          // Emerald Forest
  ['#0a0e27', '#1a3a8a'],          // Midnight Blue
  ['#1a0533', '#6d28d9'],          // Deep Violet
  ['#0a1f35', '#0ea5e9'],          // Ocean Depth
  ['#3b0764', '#c026d3'],          // Neon Fuchsia
  ['#7f1d1d', '#dc2626'],          // Crimson Blaze
  // ── Three-stop vivid gradients ──
  ['#0f172a', '#1d4ed8', '#06b6d4'],   // Cosmic Blue → Cyan
  ['#14532d', '#16a34a', '#4ade80'],   // Forest Rain
  ['#450a0a', '#dc2626', '#fbbf24'],   // Fire Sunrise
  ['#1e1b4b', '#7c3aed', '#c084fc'],   // Galaxy Purple
  ['#831843', '#db2777', '#fb7185'],   // Rose Bloom
  ['#052e16', '#15803d', '#a3e635'],   // Jungle Green
  ['#1c1917', '#b45309', '#fbbf24'],   // Desert Gold
  ['#082f49', '#0369a1', '#38bdf8'],   // Arctic Sky
  ['#0c4a6e', '#0891b2', '#67e8f9'],   // Aqua Breeze
  ['#27272a', '#71717a', '#e4e4e7'],   // Silver Steel
  ['#2d1b69', '#7c3aed', '#38ef7d'],   // Nebula
  ['#1a1a2e', '#e94560', '#f5a623'],   // Sunset Neon
];

/** حساب اللمعان النسبي للون (WCAG) */
function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** لون الشعار: إذا كان لون QR فاتحاً → شعار أسود، وإلا → نفس اللون (داكن على أبيض = مرئي) */
function getLogoColor(qrColor: string): string {
  return getRelativeLuminance(qrColor) > 0.35 ? '#1a1a1a' : qrColor;
}

// ─── Social QR types & helpers ───────────────────────────────────────────────
type SocialQrPlatform = 'whatsapp' | 'facebook' | 'instagram' | 'x' | 'tiktok';
interface SocialQrLinkData { username?: string; url: string; }
type SocialQrLinks = Partial<Record<SocialQrPlatform, SocialQrLinkData>>;
const SOCIAL_QR_PLATFORMS: { id: SocialQrPlatform; label: string }[] = [
  { id: 'whatsapp', label: 'واتساب' },
  { id: 'facebook', label: 'فيسبوك' },
  { id: 'instagram', label: 'إنستغرام' },
  { id: 'x', label: 'إكس' },
  { id: 'tiktok', label: 'تيك توك' },
];
function SocialQrIcon({ platform, size = 20, color }: { platform: SocialQrPlatform; size?: number; color?: string }) {
  const s = color ? { color } : undefined;
  if (platform === 'whatsapp') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={s}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>;
  if (platform === 'facebook') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={s}><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>;
  if (platform === 'instagram') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={s}><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>;
  if (platform === 'x') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={s}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={s}><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V9.15a8.16 8.16 0 004.77 1.52V7.23a4.85 4.85 0 01-1-.54z"/></svg>;
}

function buildLpLogoDataUri(color: string): string {
  const c = color.replace(/"/g, "'");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1986 2048">
<path fill="white" d="M 953.511 8.38349 C 955.415 8.0529 958.657 7.98193 960.663 7.91367 C 1151.59 2.44421 1339.94 53.0172 1502.45 153.387 C 1599.55 213.994 1683.47 287.437 1754.32 377.311 C 1863.6 515.645 1935.89 679.504 1964.4 853.473 C 2015.84 1167.24 1920.6 1505.52 1699.09 1736.35 C 1569.14 1873.12 1402.52 1969.54 1219.18 2014.06 C 1162.52 2028.18 1091 2039.61 1032.25 2040.68 C 1009.02 2040.7 985.486 2041.07 962.291 2040.65 C 746.119 2036.76 525.254 1949.23 361.93 1809.81 C 158.025 1633.92 31.2013 1385.1 8.6787 1116.75 C -15.8732 839.787 70.9385 564.452 249.91 351.655 C 390.109 186.961 580.91 73.3413 792.507 28.5463 C 851.481 16.3055 894.955 12.9743 953.511 8.38349 z"/>
<path fill="${c}" d="M 965.103 30.5572 C 996.843 28.3194 1051.76 31.2422 1083.66 34.2916 C 1239.62 49.2001 1395.98 101.502 1525.14 191.167 C 1554.19 211.336 1588.29 238.412 1610.88 265.576 C 1597.9 257.581 1585.02 248.085 1571.88 240.056 C 1554.48 229.422 1536.7 219.511 1518.64 210.032 C 1395.13 145.818 1258.47 110.94 1119.29 108.105 C 862.923 105.663 615.702 203.262 430.138 380.172 C 254.305 551.131 147.269 776.705 143.982 1023.65 C 142.173 1218.48 203.116 1408.72 317.798 1566.23 C 345.357 1603.66 375.612 1639.02 408.32 1672.04 C 524.659 1790.55 671.456 1875.98 828.72 1927.66 C 638.543 1930.13 466.24 1859.5 326.318 1731.52 C 142.011 1560.06 32.7569 1322.84 22.2675 1071.34 C 12.4229 802.893 108.654 541.364 290.145 343.322 C 464.196 152.923 707.322 40.2625 965.103 30.5572 z"/>
<path fill="${c}" d="M 756.924 634.952 L 1066.9 634.939 L 1162.5 634.925 C 1205.62 634.911 1244.66 633.771 1287.04 643.861 C 1336.85 655.205 1382.57 680.064 1419.16 715.705 C 1468.83 764.819 1496.92 831.668 1497.26 901.517 C 1497.69 974.677 1472.66 1040.76 1420.38 1092.89 C 1400.7 1112.35 1378 1128.49 1353.15 1140.68 C 1278.95 1177.4 1211.1 1172.09 1130.98 1172.1 L 965.939 1172.19 L 965.943 1393.94 C 964.291 1397.13 926.056 1395.84 920.475 1395.83 L 801.652 1395.78 L 801.836 1025.8 C 897.06 1024.45 995.478 1025.73 1090.97 1025.78 L 1165.94 1025.76 C 1215.1 1025.65 1257.28 1026.28 1295.27 989.212 C 1317.5 967.231 1330.1 937.318 1330.28 906.052 C 1330.91 843.246 1288.75 794.485 1227.35 783.596 C 1205.59 779.738 1182.58 780.802 1160.53 780.8 L 1075.3 780.804 L 756.784 780.694 L 756.924 634.952 z"/>
<path fill="${c}" d="M 660.936 394.027 C 662.568 397.799 661.654 537.376 661.654 550.138 L 661.655 1155.24 L 661.648 1341.21 L 661.636 1394.62 C 661.596 1420.68 659.133 1448.59 679.87 1468.18 C 701.745 1488.84 736.86 1484.75 764.601 1484.7 L 845.106 1484.68 L 1139.47 1484.76 C 1128.78 1499.55 1106.23 1524.54 1093.38 1539.76 L 999.799 1650.84 L 970.88 1650.84 L 759.714 1650.71 C 708.721 1650.67 653.12 1654.07 603.379 1643.78 C 536.841 1630.01 495.135 1577.99 495.618 1510.27 C 495.822 1481.83 495.408 1451.84 495.393 1422.95 L 495.388 1217.58 L 495.44 534.251 C 549.967 486.762 605.138 440.017 660.936 394.027 z"/>
<path fill="${c}" d="M 1077.19 163.444 C 1164.57 160.482 1251.9 170.53 1336.31 193.259 C 1555.4 253.684 1722.59 397.646 1834.35 593.783 C 1959.43 813.307 1985.79 1059.78 1918.67 1302.46 C 1846.35 1555.87 1676.62 1770.34 1446.62 1898.96 C 1434.54 1905.37 1420.37 1913.32 1407.89 1918.31 C 1434.95 1897.39 1457.24 1880.92 1483.57 1857.81 C 1700.5 1666.64 1833.72 1397.95 1854.54 1109.55 C 1871.91 874.09 1795.03 641.374 1640.8 462.608 C 1510.79 313.976 1334.14 213.921 1139.81 178.843 C 1100.81 171.919 1065.05 169.352 1025.7 166.858 C 1042.85 164.636 1059.93 164.161 1077.19 163.444 z"/>
<path fill="${c}" d="M 1711.75 1494.99 L 1712.38 1496.29 C 1711.67 1498.09 1710.92 1499.88 1710.15 1501.66 C 1622.71 1703.84 1442.8 1887.67 1237.07 1969.11 C 1042.82 2046.04 825.823 2041.79 634.742 1957.3 C 619.479 1950.72 604.543 1943.4 589.988 1935.37 C 708.432 1965.64 822.989 1975.83 944.205 1959.01 C 1225.71 1919.95 1485.43 1767.51 1667.56 1550.9 C 1682.91 1532.64 1697.26 1513.94 1711.75 1494.99 z"/>
<path fill="${c}" d="M 1502.16 1268.86 L 1503.54 1269.98 L 1503.59 1478.9 C 1503.6 1542.24 1504.25 1606.78 1503.36 1670.02 C 1459.85 1706.54 1404.18 1743.78 1355.73 1773.02 C 1354.77 1773.74 1355.41 1773.46 1353.67 1773.27 C 1352.61 1768.83 1353.16 1749.56 1353.16 1743.91 L 1353.15 1674.36 L 1353.11 1377.08 C 1367.42 1367.95 1388.41 1351.66 1402.47 1341.34 C 1435.54 1316.95 1468.77 1292.79 1502.16 1268.86 z"/>
<path fill="${c}" d="M 1700.99 1095.8 L 1701.74 1095.93 C 1703.81 1098.19 1702.91 1204.65 1702.91 1219.36 L 1702.92 1458.25 C 1696.14 1469.02 1682.06 1485.61 1673.88 1496.33 C 1639.6 1541.26 1601.96 1579.32 1561.71 1618.63 L 1560.21 1618.08 L 1560.13 1196.71 C 1604.97 1164.98 1655.94 1125.38 1700.99 1095.8 z"/>
<path fill="${c}" d="M 1295.67 1473.97 C 1298.22 1477.52 1296.86 1775.41 1296.83 1806.52 C 1245.82 1832.01 1203.12 1851.71 1149.1 1870.87 C 1146.53 1867.6 1147.95 1608.29 1148.02 1580.54 C 1195.82 1545.47 1247.14 1507.87 1295.67 1473.97 z"/>
<path fill="${c}" d="M 1514.29 455.631 C 1515.87 459.279 1516.55 472.174 1516.93 476.665 C 1522.38 541.059 1554.82 549.159 1611.23 554.619 C 1588.48 559.994 1564.27 558.428 1543.98 572.774 C 1516.47 592.216 1520.14 626.826 1514.51 654.603 C 1511.6 649.591 1511.54 634.895 1510.44 628.534 C 1505.67 601.073 1498.66 576.64 1470.21 565.646 C 1451.65 558.476 1435.42 558.476 1416.44 555.01 C 1469.79 548.018 1503.31 544.045 1510.29 481.933 C 1511.09 474.844 1512.24 462.06 1514.29 455.631 z"/>
</svg>`;
  try {
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }
}

function StyledQrCode({ value, color, size = 150 }: { value: string; color: string; size?: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    const opts = {
      width: size,
      height: size,
      type: 'svg' as const,
      data: value,
      margin: 4,
      qrOptions: { errorCorrectionLevel: 'H' as const },
      dotsOptions: { color, type: 'dots' as const },
      cornersSquareOptions: { color, type: 'extra-rounded' as const },
      cornersDotOptions: { color, type: 'dot' as const },
      backgroundOptions: { color: '#ffffff' },
    };
    if (containerRef.current) containerRef.current.innerHTML = '';
    qrRef.current = new QRCodeStyling(opts);
    if (containerRef.current) qrRef.current.append(containerRef.current);
  }, [value, color, size]);

  const logoColor = getLogoColor(color);
  const logoSize = Math.round(size * 0.24);

  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-block' }}>
      <div ref={containerRef} style={{ width: size, height: size }} />
      <div style={{
        position: 'absolute',
        top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: logoSize, height: logoSize,
        borderRadius: '50%',
        overflow: 'hidden',
        background: '#ffffff',
        boxShadow: '0 0 0 3px #ffffff',
      }}>
        <VendorLogoCenter color={logoColor} size={logoSize} />
      </div>
    </div>
  );
}

function LpLogoQr({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="30" cy="30" r="30" fill="white" />
      <path d="M 30 3 A 27 27 0 0 0 3 30 A 27 27 0 0 0 30 57 A 27 27 0 0 0 52 47" stroke="#1a5c3a" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M 52 47 A 27 27 0 0 0 57 30 A 27 27 0 0 0 30 3" stroke="#c9972b" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M 9 12 L 9 36 L 21 36" stroke="#1a5c3a" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 24 12 L 24 36" stroke="#c9972b" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M 24 12 Q 44 12 44 22 Q 44 32 24 32" stroke="#c9972b" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="25" y="41" width="4" height="10" rx="1.5" fill="#c9972b" />
      <rect x="31" y="37" width="4" height="14" rx="1.5" fill="#c9972b" />
      <rect x="37" y="33" width="4" height="18" rx="1.5" fill="#c9972b" />
    </svg>
  );
}

function EmptyRobotIcon() {
  const [gazeX, setGazeX] = useState(0);
  const [gazeY, setGazeY] = useState(0);
  const [eyeH, setEyeH] = useState(14);
  const cancelRef = useRef(false);

  useEffect(() => {
    cancelRef.current = false;
    const delay = (ms: number) => new Promise<void>(res => setTimeout(res, ms));

    const GAZES = [
      [0, 3], [3, 0], [-3, 0], [0, -2], [2, 2], [-2, 2],
      [2, -1], [-2, -1], [3, 1], [-3, 1], [0, 0],
    ];

    const blink = async (type: 'fast' | 'smooth' = 'fast') => {
      if (type === 'smooth') {
        setEyeH(6); await delay(55);
        setEyeH(2); await delay(80);
        setEyeH(6); await delay(55);
        setEyeH(14);
      } else {
        setEyeH(3); await delay(70);
        setEyeH(14); await delay(55);
      }
    };

    const run = async () => {
      while (!cancelRef.current) {
        // Reset to center
        setGazeX(0); setGazeY(0);
        await delay(700 + Math.random() * 500);
        if (cancelRef.current) break;

        // First gaze
        const g1 = GAZES[Math.floor(Math.random() * GAZES.length)];
        setGazeX(g1[0]); setGazeY(g1[1]);
        await delay(900 + Math.random() * 1400);
        if (cancelRef.current) break;

        // Maybe a second gaze
        if (Math.random() > 0.4) {
          const g2 = GAZES[Math.floor(Math.random() * GAZES.length)];
          setGazeX(g2[0]); setGazeY(g2[1]);
          await delay(700 + Math.random() * 1100);
          if (cancelRef.current) break;
        }

        // Return to center briefly before blinking
        setGazeX(0); setGazeY(0);
        await delay(180 + Math.random() * 200);
        if (cancelRef.current) break;

        // Choose blink type randomly
        const r = Math.random();
        if (r < 0.40) {
          await blink('fast');
        } else if (r < 0.68) {
          // double blink
          await blink('fast');
          await delay(90 + Math.random() * 60);
          if (cancelRef.current) break;
          await blink('fast');
        } else {
          await blink('smooth');
        }
        if (cancelRef.current) break;

        // Random idle pause before next cycle
        await delay(2200 + Math.random() * 4500);
      }
    };

    void run();
    return () => { cancelRef.current = true; };
  }, []);

  const eyeY = 29 + (14 - eyeH) / 2;

  return (
    <svg width="48" height="48" viewBox="0 0 72 72" style={{ filter: 'drop-shadow(0 4px 16px rgba(0,180,90,0.45))' }} aria-hidden="true">
      <defs>
        <linearGradient id="erBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%">
            <animate attributeName="stop-color"
              values="hsl(162,100%,10%);hsl(162,85%,28%);hsl(162,75%,44%);hsl(162,85%,28%);hsl(162,100%,10%)"
              dur="4s" repeatCount="indefinite" />
          </stop>
          <stop offset="55%" stopColor="rgba(0,200,120,0.96)" />
          <stop offset="100%">
            <animate attributeName="stop-color"
              values="hsl(162,75%,46%);hsl(162,90%,58%);hsl(162,100%,12%);hsl(162,90%,58%);hsl(162,75%,46%)"
              dur="4s" repeatCount="indefinite" />
          </stop>
        </linearGradient>
        <filter id="erEyeGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2" result="blur" />
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <rect x="8" y="8" width="56" height="56" rx="12" fill="url(#erBodyGrad)" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
      <rect x="8" y="8" width="56" height="14" rx="12" fill="rgba(255,255,255,0.15)" />
      <rect x="16" y="22" width="40" height="28" rx="7" fill="rgba(2,14,8,0.94)" />
      <rect x="16" y="22" width="40" height="28" rx="7" fill="none" stroke="rgba(0,220,110,0.50)" strokeWidth="0.8" />
      <g transform={`translate(${gazeX}, ${gazeY})`} style={{ transition: 'transform 0.55s ease-in-out' }}>
        <rect x="22" y={eyeY} width="10" height={eyeH} rx="3" fill="white" opacity="0.96" filter="url(#erEyeGlow)" />
        <rect x="40" y={eyeY} width="10" height={eyeH} rx="3" fill="white" opacity="0.96" filter="url(#erEyeGlow)" />
      </g>
    </svg>
  );
}

const POLICY_SECTIONS = [
  {
    title: 'إذا تم تحديد خِيار السعر متغير بفترات متفاوتة يومياً تقريباً',
    bullets: [
      'يتم عرض ومشاركة مصدر الأسعار لكل سعر تضيفه من الفئات المحددة لمدة يومين.',
      'إذا لم تحدث سعرك، بعد 24 ساعة من نشره يكتب على بطاقة المصدر الخاصة بك: "غير محدث".',
      'إذا لم تحدث سعرك، بعد 48 ساعة من نشره يتم تعطيل عرض مصدرك ويتم إزالة سعرك واسم النشاط تلقائياً من قائمة المصدر مؤقتاً حتى تقوم بتحديث السعر.',
      'عند تحديثك للسعر يتم تفعيل عرض مصدرك بشكل تلقائي.',
    ],
  },
  {
    title: 'إذا تم تحديد خِيار السعر متغير بفترات متفاوتة أسبوعياً تقريباً',
    bullets: [
      'يتم عرض ومشاركة مصدر الأسعار لكل سعر تضيفه من الفئات المحددة لمدة 7 أيام.',
      'إذا لم تحدث سعرك، بعد 5 أيام من نشره يكتب على بطاقة المصدر: "غير محدث".',
      'إذا لم تحدث سعرك، بعد 7 أيام من نشره يتم تعطيل عرض مصدرك وإزالة سعرك واسم النشاط تلقائياً مؤقتاً.',
      'عند تحديثك للسعر يتم تفعيل عرض مصدرك بشكل تلقائي.',
    ],
  },
  {
    title: 'إذا تم تحديد خِيار السعر متغير بفترات متفاوتة شهرياً تقريباً',
    bullets: [
      'يتم عرض ومشاركة مصدر الأسعار لكل سعر تضيفه من الفئات المحددة لمدة 30 يوم.',
      'إذا لم تحدث سعرك، بعد 15 يوم من نشره يكتب على بطاقة المصدر: "غير محدث".',
      'إذا لم تحدث سعرك، بعد 30 يوم يتم تعطيل عرض مصدرك وإزالة سعرك واسم النشاط تلقائياً مؤقتاً.',
      'عند تحديثك للسعر يتم تفعيل عرض مصدرك بشكل تلقائي.',
    ],
  },
  {
    title: 'لماذا نقوم بإضافة هذه السياسات',
    bullets: [
      'نحن نريد ضمان عرض الأسعار بشكل دقيق ومحدث بانتظام لكي يطلع عليها المواطن السوري بشكل موثوق.',
      'هدفنا تسهيل اطلاع المواطن على جميع الأسعار بشكل سريع وسهل وموثوق حسب موقعه أو المحافظة المحددة من خلال مساهمتكم في نشر وتحديث الأسعار.',
      'عندما تقوم بالمساهمة في نشر الأسعار بشكل دقيق ومحدث دورياً، اعلم أن مساهمتك تعم بالفائدة إلى المجتمع السوري ولك أيضاً. وفقاً لدراساتنا هناك نسبة كبيرة جداً في الحصول على عملاء محتملين.',
    ],
  },
  {
    title: 'ميزة قيد الدراسة',
    bullets: [
      'نحن نقوم بدراسة جدوى ميزة جديدة لمزودي الأسعار قد تحقق لهم دخلاً إضافياً من خلال مساهمتهم.',
      'ملاحظة: الميزة قيد الدراسة وقد تكون غير مضمونة.',
      'لمزيد من المعلومات حول السياسات يرجى قراءة سياسة الخصوصية لمزودي الأسعار.',
    ],
  },
];

function PriceCountdownRow({ price }: { price: { expiresAt?: string; isExpired?: boolean; isStale?: boolean; updateFrequency?: string } }) {
  const [ms, setMs] = useState<number>(() => {
    if (!price.expiresAt) return 0;
    return Math.max(0, new Date(price.expiresAt).getTime() - Date.now());
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!price.expiresAt) return;
    const tick = () => setMs(Math.max(0, new Date(price.expiresAt!).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [price.expiresAt]);

  const days  = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const mins  = Math.floor((ms % 3600000) / 60000);
  const secs  = Math.floor((ms % 60000) / 1000);

  const isExpired  = !!price.isExpired || ms === 0;
  const isWithin3h = ms > 0 && ms <= 10800000;
  const isStale    = !isExpired && !!price.isStale;
  const numColor   = isExpired ? '#ef4444' : isWithin3h ? '#ef4444' : isStale ? '#f97316' : '#22c55e';

  return (
    <div className="flex flex-col items-start gap-0.5 px-0.5 mt-0.5">
      <div className="flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
        <span className="text-[10px] text-orange-500 font-bold">فترة عرض مصدر السعر المتبقية</span>
        <span className="text-[11px] font-black tabular-nums" style={{ color: numColor }} dir="ltr">
          {`${String(days).padStart(2,'0')}:${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`}
        </span>
        <button type="button" onClick={() => setOpen(v => !v)} className="p-0.5 text-muted-foreground hover:text-foreground transition-colors">
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>
      {open && (
        <p className="text-[10px] text-muted-foreground pr-1">عند تحديث السعر يعاد ضبط الفترة الزمنية</p>
      )}
    </div>
  );
}

function PolicyModal({ onAccept, onAccept7Days, onClose }: {
  onAccept: () => void;
  onAccept7Days: () => void;
  onClose: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const [, navigate] = useLocation();
  return (
    <motion.div
      className="fixed inset-0 z-[120] flex items-end justify-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="relative w-full max-w-md bg-card rounded-t-3xl shadow-2xl flex flex-col max-h-[92vh]"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 24, stiffness: 360, mass: 0.9 }}
      >
        {/* Header */}
        <div className="sticky top-0 bg-card px-4 pt-4 pb-3 border-b border-border rounded-t-3xl flex-shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: '#f59e0b18' }}>
              <AlertCircle className="w-5 h-5" style={{ color: '#f59e0b' }} />
            </div>
            <div className="flex-1">
              <h3 className="font-black text-sm leading-tight">يرجى قراءة هذه الصفحة بعناية قبل إضافة الأسعار</h3>
              <p className="text-[11px] text-foreground/75 font-semibold mt-0.5">لضمان بقاء عرض أسعارك نشطة وموثوقة، يجب تحديثها بانتظام وفقاً للجدول الزمني التالي</p>
            </div>
            <button type="button" onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto flex-1 px-4 py-3 flex flex-col gap-4">
          {POLICY_SECTIONS.map((sec, i) => (
            <div key={i} className="rounded-2xl border border-border/60 p-3 flex flex-col gap-2">
              <h4 className="text-xs font-black text-foreground flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white flex-shrink-0" style={{ background: '#D20073' }}>{i + 1}</span>
                {sec.title}
              </h4>
              <ul className="flex flex-col gap-2 pr-2">
                {sec.bullets.map((b, bi) => {
                  const isNote = b.startsWith('ملاحظة');
                  return (
                    <li key={bi} className="flex items-start gap-1.5">
                      <span className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5" style={{ background: isNote ? '#ef4444' : '#f97316' }} />
                      <span className={`text-sm font-bold leading-relaxed ${isNote ? 'text-red-500 dark:text-red-400' : 'text-foreground/85'}`}>{b}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {/* Privacy notice */}
          <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-4 text-sm font-medium text-amber-800 dark:text-amber-200 leading-relaxed border border-amber-200 dark:border-amber-800/40">
            بصفتك عضواً لدينا في تزويد الأسعار يجب عليك الموافقة والإقرار بسياسة الخصوصية لدينا والالتزام بها قبل المساهمة في إضافة الأسعار.
          </div>

          {/* Privacy policy link + checkbox */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => { navigate('/app/privacy?vendor=1'); onClose(); }}
              className="flex items-center gap-1.5 text-sm font-bold text-primary underline underline-offset-2 text-right"
            >
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              سياسة الخصوصية لمزودي الأسعار
            </button>

            <button
              type="button"
              onClick={() => setAgreed(v => !v)}
              className="flex items-start gap-2.5 text-right w-full"
            >
              <div className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${agreed ? 'bg-primary border-primary' : 'border-muted-foreground/60'}`}>
                {agreed && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
              </div>
              <p className="text-xs leading-relaxed text-foreground">
                أقر بأنني قرأت وفهمت سياسة الخصوصية لمزودي الأسعار وأوافق على الالتزام بها
              </p>
            </button>
          </div>
        </div>

        {/* Footer buttons */}
        <div className="flex-shrink-0 px-4 pb-4 pt-3 border-t border-border flex flex-col gap-2">
          <Button
            onClick={onAccept}
            disabled={!agreed}
            className="w-full h-11 font-black rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Check className="w-4 h-4 ml-2" strokeWidth={3} />
            القبول والمتابعة
          </Button>
          <button
            type="button"
            onClick={onAccept7Days}
            disabled={!agreed}
            className="w-full h-10 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
          >
            عدم العرض لمدة 7 أيام
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function hasArabicChars(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

const CATEGORIES: Record<string, string> = {
  currency: 'العملات والصرافة', gold: 'الذهب والمجوهرات', fuel: 'المحروقات',
  construction: 'مواد البناء', agriculture: 'المحاصيل الزراعية', vegetables: 'الخضار والفواكه',
  food: 'المواد الغذائية', feed: 'الأعلاف والثروة الحيوانية', meat: 'اللحوم',
  transport: 'النقل والشحن', electronics: 'الأجهزة والإلكترونيات',
};

const CURRENCY_LIST = [
  { code: 'USD', nameAr: 'دولار أمريكي',    flag: '🇺🇸' },
  { code: 'EUR', nameAr: 'يورو',             flag: '🇪🇺' },
  { code: 'TRY', nameAr: 'ليرة تركية',      flag: '🇹🇷' },
  { code: 'SAR', nameAr: 'ريال سعودي',      flag: '🇸🇦' },
  { code: 'AED', nameAr: 'درهم إماراتي',    flag: '🇦🇪' },
  { code: 'GBP', nameAr: 'جنيه إسترليني',  flag: '🇬🇧' },
  { code: 'CAD', nameAr: 'دولار كندي',      flag: '🇨🇦' },
  { code: 'CHF', nameAr: 'فرنك سويسري',    flag: '🇨🇭' },
  { code: 'JPY', nameAr: 'ين ياباني',       flag: '🇯🇵' },
  { code: 'JOD', nameAr: 'دينار أردني',     flag: '🇯🇴' },
  { code: 'EGP', nameAr: 'جنيه مصري',       flag: '🇪🇬' },
  { code: 'IQD', nameAr: 'دينار عراقي',     flag: '🇮🇶' },
  { code: 'KWD', nameAr: 'دينار كويتي',     flag: '🇰🇼' },
  { code: 'QAR', nameAr: 'ريال قطري',       flag: '🇶🇦' },
  { code: 'LBP', nameAr: 'ليرة لبنانية',    flag: '🇱🇧' },
  { code: 'SYP', nameAr: 'ليرة سورية',      flag: '🇸🇾' },
];
const FUEL_TYPES = ['بنزين أوكتان 95', 'بنزين أوكتان 90', 'ديزل', 'مازوت منزلي', 'غاز منزلي (LPG)'];
const GOLD_KARATS = ['14 قيراط', '16 قيراط', '18 قيراط', '21 قيراط', '24 قيراط'];
const CRYPTO_COINS = ['Bitcoin (BTC)', 'Ethereum (ETH)', 'Tether (USDT)', 'BNB', 'Ripple (XRP)', 'Solana (SOL)'];
const WEIGHT_UNITS = ['كغ', 'غرام', 'طن', 'قنطار', 'صندوق', 'كيس', 'قطعة', 'دزينة', 'رأس'];
const BUILD_UNITS = ['طن', 'م3', 'م2', 'متر', 'قطعة', 'حبة', 'كغ'];

interface VendorProfile {
  id: number;
  supabaseId?: string;
  businessName: string;
  category: string;
  governorate: string;
  city: string;
  trustScore: number;
  isActive: boolean;
  isGolden?: boolean;
  badge_type?: string;
  logoUrl?: string;
  isRestricted?: boolean;
  restrictedUntil?: string | null;
  restrictReason?: string;
}

interface VendorPrice {
  id: string;
  productNameAr: string;
  price: number;
  priceBuy: number | null;
  priceSell: number | null;
  unit: string;
  currency: string;
  governorate: string | null;
  notes: string | null;
  quantity: string | null;
  isActive: boolean;
  updatedAt: string;
  views: number;
  updateFrequency?: string;
  isStale?: boolean;
  isExpired?: boolean;
  expiresAt?: string;
}

interface VendorStats {
  trustScore: number;
  totalPrices: number;
  activePrices: number;
  needsUpdatePrices: number;
  disabledPrices: number;
  totalViews: number;
  businessName: string;
  category: string;
  governorate: string;
}

interface FollowerItem {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  followedAt: string;
}


function TrustMeter({ score }: { score: number }) {
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">نسبة الموثوقية</span>
        <span className="font-black" style={{ color }}>{score}%</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <motion.div className="h-full rounded-full" style={{ background: color }}
          initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1, ease: 'easeOut' }} />
      </div>
    </div>
  );
}

function SimpleSelect({ value, onChange, options, placeholder }: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none flex items-center justify-between gap-2 text-right">
        <span className={value ? 'text-foreground' : 'text-muted-foreground'}>{value || placeholder}</span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-[200] top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden max-h-48 overflow-y-auto">
            {options.map(opt => (
              <button key={opt} type="button" onClick={() => { onChange(opt); setOpen(false); }}
                className={`w-full text-right px-3 py-2 text-sm transition-colors hover:bg-secondary ${value === opt ? 'bg-primary/10 font-bold text-primary' : ''}`}>
                {opt}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CurrencySelectWithFlag({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = CURRENCY_LIST.find(c => `${c.nameAr} (${c.code})` === value);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none flex items-center justify-between gap-2 text-right">
        {selected
          ? <span className="flex items-center gap-2"><span className="text-lg leading-none">{selected.flag}</span><span>{selected.nameAr} ({selected.code})</span></span>
          : <span className="text-muted-foreground">{placeholder}</span>}
        <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-[200] top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto">
            {CURRENCY_LIST.map(c => {
              const opt = `${c.nameAr} (${c.code})`;
              return (
                <button key={c.code} type="button" onClick={() => { onChange(opt); setOpen(false); }}
                  className={`w-full text-right px-3 py-2 text-sm transition-colors hover:bg-secondary flex items-center gap-2 ${value === opt ? 'bg-primary/10 font-bold text-primary' : ''}`}>
                  <span className="text-lg leading-none">{c.flag}</span>
                  <span>{c.nameAr}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{c.code}</span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MetalCategorySelect({ value, onChange }: { value: 'gold' | 'silver'; onChange: (v: 'gold' | 'silver') => void }) {
  const [open, setOpen] = useState(false);
  const options: { val: 'gold' | 'silver'; label: string; emoji: string }[] = [
    { val: 'gold', label: 'الذهب', emoji: '🥇' },
    { val: 'silver', label: 'الفضة', emoji: '🥈' },
  ];
  const current = options.find(o => o.val === value)!;
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full border-2 border-primary/30 rounded-xl px-3 py-2.5 text-sm bg-primary/5 focus:outline-none flex items-center justify-between gap-2 text-right font-bold">
        <span className="flex items-center gap-2"><span>{current.emoji}</span><span>{current.label}</span></span>
        <ChevronDown className={`w-4 h-4 text-primary flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.1 }}
            className="absolute z-[200] top-full mt-1 w-full bg-card border-2 border-primary/20 rounded-xl shadow-xl overflow-hidden">
            {options.map(opt => (
              <button key={opt.val} type="button" onClick={() => { onChange(opt.val); setOpen(false); }}
                className={`w-full text-right px-3 py-3 text-sm transition-colors hover:bg-primary/10 flex items-center gap-2 font-bold ${value === opt.val ? 'bg-primary/10 text-primary' : ''}`}>
                <span>{opt.emoji}</span><span>{opt.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PriceFormModal({
  onClose, onSave, editData, category,
}: {
  onClose: () => void;
  onSave: (data: Record<string, string>) => Promise<void>;
  editData?: VendorPrice | null;
  category: string;
}) {
  const isCurrency = category === 'currency';
  const isGold = category === 'gold';
  const isFuel = category === 'fuel';
  const isCrypto = category === 'crypto';
  const isConstruction = category === 'construction';
  const isGenericGoods = ['agriculture', 'vegetables', 'food', 'feed', 'meat'].includes(category);
  const isTransport = category === 'transport';
  const isElectronics = category === 'electronics';

  const [fromCurrency, setFromCurrency] = useState(editData?.productNameAr?.split(' / ')?.[0] ?? '');
  const [toCurrency, setToCurrency] = useState(editData?.productNameAr?.split(' / ')?.[1] ?? 'ليرة سورية (SYP)');
  const [goldKarat, setGoldKarat] = useState(editData?.productNameAr?.replace('ذهب عيار ', '').replace('فضة عيار ', '') ?? '');
  const [silverKarat, setSilverKarat] = useState('');
  const [metalCategory, setMetalCategory] = useState<'gold' | 'silver'>(() => {
    if (editData?.productNameAr?.startsWith('فضة')) return 'silver';
    return 'gold';
  });
  const [fuelType, setFuelType] = useState(isFuel ? (editData?.productNameAr ?? '') : '');
  const [cryptoCoin, setCryptoCoin] = useState(isCrypto ? (editData?.productNameAr ?? '') : '');

  const [form, setForm] = useState({
    productNameAr: editData?.productNameAr ?? '',
    price: editData?.price.toString() ?? '',
    priceBuy: editData?.priceBuy?.toString() ?? '',
    priceSell: editData?.priceSell?.toString() ?? '',
    unit: editData?.unit ?? '',
    notes: editData?.notes ?? '',
    quantity: editData?.quantity ?? '',
  });
  const [updateFrequency, setUpdateFrequency] = useState<'daily' | 'weekly' | 'monthly'>(
    (editData as (VendorPrice & { updateFrequency?: string }) | null | undefined)?.updateFrequency as 'daily' | 'weekly' | 'monthly' ?? 'daily'
  );
  const [saving, setSaving] = useState(false);

  // Auto-compute متوسط السعر for currency when buy+sell are set
  useEffect(() => {
    if (!isCurrency) return;
    const buy = parseFloat(form.priceBuy);
    const sell = parseFloat(form.priceSell);
    if (!isNaN(buy) && !isNaN(sell) && buy > 0 && sell > 0) {
      setForm(f => { const avg = (buy + sell) / 2; return { ...f, price: avg % 1 === 0 ? String(avg) : avg.toFixed(1) }; });
    }
  }, [form.priceBuy, form.priceSell, isCurrency]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalName = form.productNameAr;
    let finalUnit = form.unit;

    if (isCurrency) {
      if (!fromCurrency) { toast.error('اختر العملة المصدر'); return; }
      finalName = `${fromCurrency} / ${toCurrency}`;
      finalUnit = toCurrency.includes('(') ? toCurrency.split('(')[0].trim() : toCurrency;
    } else if (isGold) {
      if (metalCategory === 'silver') {
        const karat = silverKarat.trim();
        if (!karat) { toast.error('أدخل عيار الفضة'); return; }
        finalName = `فضة عيار ${karat}`;
      } else {
        if (!goldKarat) { toast.error('اختر العيار'); return; }
        finalName = `ذهب عيار ${goldKarat}`;
      }
      finalUnit = 'غرام';
      if (!form.priceBuy) { toast.error('سعر الغرام بالدولار مطلوب'); return; }
    } else if (isFuel) {
      if (!fuelType) { toast.error('اختر نوع الوقود'); return; }
      finalName = fuelType;
      if (!finalUnit) finalUnit = fuelType.includes('غاز') ? 'أسطوانة' : 'لتر';
    } else if (isCrypto) {
      if (!cryptoCoin) { toast.error('اختر العملة الرقمية'); return; }
      finalName = cryptoCoin;
      finalUnit = finalUnit || 'دولار';
    }

    if (!finalName || !form.price) { toast.error('يرجى تعبئة الحقول المطلوبة'); return; }
    setSaving(true);
    await onSave({ ...form, productNameAr: finalName, unit: finalUnit, updateFrequency });
    setSaving(false);
  };

  const inp = (label: string, key: keyof typeof form, placeholder: string, type = 'text', required = false) => (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-black text-foreground/80">{label}{required && ' *'}</label>
      <input type={type} value={form[key]} onChange={set(key)} placeholder={placeholder}
        className="border border-border rounded-xl px-3 py-3 text-base bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
    </div>
  );

  return (
    <motion.div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div className="w-full max-w-md bg-card rounded-t-3xl shadow-2xl max-h-[88vh] flex flex-col"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 22, stiffness: 380, mass: 0.8 }}>
        <div className="sticky top-0 bg-card px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0">
          <h3 className="font-black text-sm">{editData ? 'تعديل السعر' : 'إضافة سعر جديد'}</h3>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-secondary rounded-lg"><X className="w-4 h-4" /></button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col overflow-y-auto">
          <div className="p-4 flex flex-col gap-3" dir="rtl">

            {/* Frequency selector — always at top */}
            {!editData && (
              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-foreground/70">تكرار التحديث *</label>
                <p className="text-[10px] font-bold" style={{ color: '#f97316' }}>⚠ اختر الخيار الذي يتوافق مع تكرار تغيُّر السعر الفعلي لديك</p>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { val: 'daily',   label: 'يومياً',   sub: '48 ساعة' },
                    { val: 'weekly',  label: 'أسبوعياً', sub: '7 أيام' },
                    { val: 'monthly', label: 'شهرياً',   sub: '30 يوماً' },
                  ] as const).map(opt => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setUpdateFrequency(opt.val)}
                      className={`flex flex-col items-center py-2 px-1 rounded-xl border-2 text-center transition-all ${
                        updateFrequency === opt.val
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:border-primary/50'
                      }`}
                    >
                      <span className="text-xs font-black">{opt.label}</span>
                      <span className="text-[9px] opacity-70">{opt.sub}</span>
                    </button>
                  ))}
                </div>
                {/* Description below selected option */}
                <p className="text-sm text-muted-foreground bg-secondary/50 rounded-xl px-3 py-2.5 leading-relaxed font-medium">
                  {updateFrequency === 'daily'
                    ? 'السعر متغير بفترات متفاوتة يومياً تقريباً'
                    : updateFrequency === 'weekly'
                    ? 'السعر متغير بفترات متفاوتة أسبوعياً تقريباً'
                    : 'السعر متغير بفترات متفاوتة شهرياً تقريباً'}
                </p>
              </div>
            )}

            {/* CURRENCY EXCHANGE */}
            {isCurrency && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">من عملة *</label>
                  <CurrencySelectWithFlag value={fromCurrency} onChange={setFromCurrency} placeholder="اختر العملة المصدر" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">إلى عملة</label>
                  <CurrencySelectWithFlag value={toCurrency} onChange={setToCurrency} placeholder="اختر العملة الهدف" />
                </div>
                {inp('سعر الشراء', 'priceBuy', '0', 'number')}
                {inp('سعر البيع', 'priceSell', '0', 'number')}
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-black text-foreground/80">متوسط السعر <span className="text-[10px] font-normal text-muted-foreground">(يُحسب تلقائياً)</span></label>
                  <input type="number" value={form.price} readOnly placeholder="يُحسب من شراء + بيع"
                    className="border border-border rounded-xl px-3 py-3 text-base bg-secondary/40 text-primary font-black focus:outline-none cursor-default" />
                </div>
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* GOLD / SILVER */}
            {isGold && (
              <>
                {/* Category selector */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">اختيار الفئة *</label>
                  <MetalCategorySelect value={metalCategory} onChange={setMetalCategory} />
                </div>

                {metalCategory === 'gold' ? (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-bold text-foreground/70">العيار *</label>
                      <SimpleSelect value={goldKarat} onChange={setGoldKarat} options={GOLD_KARATS} placeholder="اختر العيار" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-bold text-foreground/70">العيار *</label>
                      <input
                        type="text"
                        value={silverKarat}
                        onChange={e => setSilverKarat(e.target.value)}
                        placeholder="مثال: 925"
                        className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                      />
                    </div>
                  </>
                )}

                {/* SYP price */}
                {inp('سعر الغرام ليرة سورية *', 'price', '0', 'number', true)}
                {/* USD price — required */}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">سعر الغرام بدولار *</label>
                  <input
                    type="number"
                    value={form.priceBuy}
                    onChange={set('priceBuy')}
                    placeholder="0.00"
                    step="0.001"
                    className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* FUEL */}
            {isFuel && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">نوع الوقود *</label>
                  <SimpleSelect value={fuelType} onChange={setFuelType} options={FUEL_TYPES} placeholder="اختر نوع الوقود" />
                </div>
                {inp('السعر *', 'price', '0', 'number', true)}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">الوحدة</label>
                  <SimpleSelect value={form.unit} onChange={v => setForm(f => ({ ...f, unit: v }))} options={['لتر', 'أسطوانة', 'طن']} placeholder="لتر" />
                </div>
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* CRYPTO */}
            {isCrypto && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">العملة الرقمية *</label>
                  <SimpleSelect value={cryptoCoin} onChange={setCryptoCoin} options={CRYPTO_COINS} placeholder="اختر العملة" />
                </div>
                {inp('السعر (دولار) *', 'price', '0', 'number', true)}
                {inp('سعر الشراء', 'priceBuy', '0', 'number')}
                {inp('سعر البيع', 'priceSell', '0', 'number')}
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* CONSTRUCTION / METALS */}
            {isConstruction && (
              <>
                {inp('نوع المادة *', 'productNameAr', 'مثال: حديد تسليح 12', 'text', true)}
                {inp('السعر *', 'price', '0', 'number', true)}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">الوحدة</label>
                  <SimpleSelect value={form.unit} onChange={v => setForm(f => ({ ...f, unit: v }))} options={BUILD_UNITS} placeholder="اختر الوحدة" />
                </div>
                {inp('الكمية المتاحة', 'quantity', 'مثال: 10 طن')}
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* GENERIC GOODS */}
            {isGenericGoods && (
              <>
                {inp('اسم المنتج *', 'productNameAr', 'مثال: طماطم، برتقال...', 'text', true)}
                {inp('السعر *', 'price', '0', 'number', true)}
                {inp('سعر الجملة (اختياري)', 'priceBuy', '0', 'number')}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-foreground/70">الوحدة</label>
                  <SimpleSelect value={form.unit} onChange={v => setForm(f => ({ ...f, unit: v }))} options={WEIGHT_UNITS} placeholder="اختر الوحدة" />
                </div>
                {inp('الكمية المتاحة', 'quantity', 'مثال: 500 كغ')}
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* TRANSPORT */}
            {isTransport && (
              <>
                {inp('الوجهة / الخدمة *', 'productNameAr', 'مثال: دمشق ← حلب', 'text', true)}
                {inp('السعر *', 'price', '0', 'number', true)}
                {inp('الوحدة', 'unit', 'مثال: رحلة، طن/كم')}
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            {/* ELECTRONICS */}
            {isElectronics && (
              <>
                {inp('اسم المنتج *', 'productNameAr', 'مثال: شاشة Samsung 55"', 'text', true)}
                {inp('السعر *', 'price', '0', 'number', true)}
                {inp('ملاحظات', 'notes', 'الحالة، الضمان، الإمكانيات...')}
              </>
            )}

            {/* FALLBACK */}
            {!isCurrency && !isGold && !isFuel && !isCrypto && !isConstruction && !isGenericGoods && !isTransport && !isElectronics && (
              <>
                {inp('اسم المنتج / الخدمة *', 'productNameAr', 'مثال: منتج أو خدمة', 'text', true)}
                {inp('متوسط السعر *', 'price', '0', 'number', true)}
                {inp('سعر الشراء (اختياري)', 'priceBuy', '0', 'number')}
                {inp('سعر البيع (اختياري)', 'priceSell', '0', 'number')}
                {inp('الوحدة', 'unit', 'مثال: قطعة، كغ')}
                {inp('الكمية المتاحة', 'quantity', 'مثال: 100 قطعة')}
                {inp('ملاحظات', 'notes', 'معلومات إضافية...')}
              </>
            )}

            <Button type="submit" disabled={saving}
              className="w-full h-12 font-black gap-2 rounded-2xl mt-2 mb-2 bg-primary text-primary-foreground hover:bg-primary/90">
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الحفظ...</> : <><CheckCircle className="w-4 h-4" /> حفظ السعر</>}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default function VendorDashboard() {
  const { getToken, user } = useAuth();
  const userId = user?.id;
  const { formatNum } = useApp();
  const [, navigate] = useLocation();
  const [showForm, setShowForm] = useState(false);
  const [editPrice, setEditPrice] = useState<VendorPrice | null>(null);
  const [activeTab, setActiveTab] = useState<'prices' | 'stats'>('prices');
  const [priceStatusFilter, setPriceStatusFilter] = useState<'all' | 'active' | 'needsUpdate' | 'disabled'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [logoViewOpen, setLogoViewOpen] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoImgLoaded, setLogoImgLoaded] = useState(false);
  const [localLogoUrl, setLocalLogoUrl] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleteLogoConfirm, setDeleteLogoConfirm] = useState(false);
  const [showViewsModal, setShowViewsModal] = useState(false);
  const [activePage, setActivePage] = useState<'dashboard' | 'followers' | 'ads'>('dashboard');
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [qrGradientIdx, setQrGradientIdx] = useState(0);
  const [customQrColors, setCustomQrColors] = useState<string[] | null>(null);
  const [showCustomColorPicker, setShowCustomColorPicker] = useState(false);
  const [activeColorSlot, setActiveColorSlot] = useState(0);
  const [socialQrLinks, setSocialQrLinks] = useState<SocialQrLinks>({});
  const [selectedSocialQrPlatform, setSelectedSocialQrPlatform] = useState<SocialQrPlatform | null>(null);
  const [activeQrSocialPlatform, setActiveQrSocialPlatform] = useState<SocialQrPlatform | null>(null);
  const qrCanvasRef = useRef<HTMLDivElement>(null);

  const authFetch = useCallback(async (url: string, opts?: RequestInit) => {
    const token = await getToken();
    return fetch(url, { ...opts, headers: { ...(opts?.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
  }, [getToken]);

  // جلب روابط وسائل التواصل للـ QR عند فتح المودال
  useEffect(() => {
    if (!showShareModal) {
      setSelectedSocialQrPlatform(null);
      setActiveQrSocialPlatform(null);
      return;
    }
    void getToken().then(token =>
      fetch('/api/vendor/social-links', { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() as Promise<SocialQrLinks> : {})
        .then(d => setSocialQrLinks(d as SocialQrLinks))
        .catch(() => {})
    );
  }, [showShareModal, getToken]);

  const { data: dashData, isLoading: loading, isError: dashError, refetch: loadAll } = useQuery({
    queryKey: ['vendor-dashboard', userId],
    queryFn: async () => {
      const profileRes = await authFetch('/api/vendor/profile');
      if (profileRes.status === 403) return { notVendor: true as const, profile: null as VendorProfile | null, stats: null as VendorStats | null, prices: [] as VendorPrice[], followers: [] as FollowerItem[] };
      if (!profileRes.ok) throw new Error(`فشل تحميل بيانات لوحة التحكم (${profileRes.status})`);
      const profile = await profileRes.json() as VendorProfile;
      try { localStorage.setItem('syp-is-vendor', '1'); } catch { /**/ }

      const [statsRes, pricesRes, followersRes] = await Promise.all([
        authFetch('/api/vendor/stats'),
        authFetch('/api/vendor/prices'),
        authFetch('/api/vendor/my-followers'),
      ]);
      if (!statsRes.ok) throw new Error(`فشل تحميل الإحصائيات (${statsRes.status})`);
      if (!pricesRes.ok) throw new Error(`فشل تحميل الأسعار (${pricesRes.status})`);
      if (!followersRes.ok) throw new Error(`فشل تحميل المتابعين (${followersRes.status})`);
      const stats     = await statsRes.json()     as VendorStats;
      const prices    = await pricesRes.json()    as VendorPrice[];
      const followers = await followersRes.json() as FollowerItem[];
      return { notVendor: false as const, profile, stats, prices, followers };
    },
    enabled: !!userId,
    staleTime: 0,
    retry: false,
  });

  const profile   = dashData?.profile   ?? null;
  const stats     = dashData?.stats     ?? null;
  const prices    = dashData?.prices    ?? [];
  const priceStatusRank = (p: VendorPrice) => {
    const isExpired = !!p.isExpired;
    const isStale = !isExpired && !!p.isStale;
    if (isExpired) return 2;
    if (isStale) return 1;
    return 0;
  };
  const filteredPrices = priceStatusFilter === 'all'
    ? [...prices].sort((a, b) => priceStatusRank(a) - priceStatusRank(b))
    : prices.filter(p => {
        const isExpired = !!p.isExpired;
        const isStale = !isExpired && !!p.isStale;
        if (priceStatusFilter === 'disabled') return isExpired;
        if (priceStatusFilter === 'needsUpdate') return isStale;
        return !isExpired && !isStale;
      });
  const followers = dashData?.followers ?? [];
  const followersLoading = loading;
  const notVendor = dashData?.notVendor ?? false;

  // Manage suspension flag:
  // - When suspended and first time → mark as seen, show notice
  // - When suspended and already seen → redirect to home
  // - When re-activated → clear the flag so the notice shows again if banned in future
  useEffect(() => {
    if (!profile) return;
    const key = `syp-vendor-suspended-${profile.id}`;
    const restrictKey = `syp-vendor-restricted-${profile.id}`;
    if (!profile.isActive) {
      try {
        if (localStorage.getItem(key)) {
          // Navigate to /app/home (not /) to avoid triggering VendorAwareRedirect
          // which would loop them back to /app/vendor again.
          navigate('/app/home');
        } else {
          localStorage.setItem(key, '1');
        }
      } catch { /**/ }
    } else {
      // Account is active — clear any stale suspension flag
      try { localStorage.removeItem(key); } catch { /**/ }
    }
    // Clear restriction flag when vendor is no longer restricted
    if (!profile.isRestricted) {
      try { localStorage.removeItem(restrictKey); } catch { /**/ }
    }
  }, [profile?.isActive, profile?.isRestricted, profile?.id, navigate]);

  const handleLogoUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast.error('يرجى اختيار ملف صورة'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('الصورة كبيرة جداً (الحد 5MB)'); return; }
    setUploadingLogo(true);
    try {
      const token = await getToken();
      // API expects JSON with base64 dataUrl, not FormData
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      if (res.ok) {
        const { url } = await res.json() as { url: string };
        setLocalLogoUrl(url);
        setLogoImgLoaded(false);
        const patchRes = await authFetch('/api/vendor/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logoUrl: url }),
        });
        if (!patchRes.ok) {
          toast.error('تم رفع الصورة ولكن فشل حفظها، حاول مرة أخرى');
          setUploadingLogo(false);
          return;
        }
        toast.success('تم تحديث صورة النشاط');
        void loadAll();
      } else {
        const err = await res.json().catch(() => ({})) as { error?: string };
        toast.error(err.error ?? 'فشل رفع الصورة');
      }
    } catch { toast.error('خطأ في الاتصال'); }
    setUploadingLogo(false);
  };

  const handleLogoDelete = async () => {
    setDeleteLogoConfirm(false);
    setUploadingLogo(true);
    try {
      const patchRes = await authFetch('/api/vendor/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logoUrl: null }),
      });
      if (patchRes.ok) {
        setLocalLogoUrl(null);
        setLogoImgLoaded(false);
        toast.success('تم حذف الصورة');
        void loadAll();
      } else {
        toast.error('فشل حذف الصورة');
      }
    } catch { toast.error('خطأ في الاتصال'); }
    setUploadingLogo(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadAll();
    await new Promise(r => setTimeout(r, 300));
    setIsRefreshing(false);
  };

  const handleSavePrice = async (data: Record<string, string>) => {
    if (!editPrice) {
      const isDuplicate = prices.some(
        p => p.productNameAr.trim().toLowerCase() === data.productNameAr.trim().toLowerCase()
      );
      if (isDuplicate) {
        toast.error('هذا السعر مضاف مسبقاً');
        return;
      }
    }
    try {
      const body = {
        productNameAr: data.productNameAr,
        productName: data.productNameAr,
        price: Number(data.price),
        priceBuy: data.priceBuy ? Number(data.priceBuy) : null,
        priceSell: data.priceSell ? Number(data.priceSell) : null,
        unit: data.unit || 'وحدة',
        notes: data.notes || null,
        quantity: data.quantity || null,
        updateFrequency: data.updateFrequency || 'daily',
      };
      const res = await authFetch(
        editPrice ? `/api/vendor/prices/${editPrice.id}` : '/api/vendor/prices',
        { method: editPrice ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      );
      if (res.ok) {
        toast.success(editPrice ? 'تم تحديث السعر' : 'تمت إضافة السعر');
        setShowForm(false);
        setEditPrice(null);
        await loadAll();
      } else {
        const err = await res.json().catch(() => ({})) as { error?: string };
        toast.error(err.error ?? 'فشل الحفظ');
      }
    } catch { toast.error('خطأ في الاتصال'); }
  };

  const handleDelete = (id: string) => { setDeleteConfirmId(id); };
  const confirmDelete = async () => {
    if (!deleteConfirmId) return;
    const res = await authFetch(`/api/vendor/prices/${deleteConfirmId}`, { method: 'DELETE' });
    if (res.ok) { toast.success('تم الحذف بنجاح'); void loadAll(); }
    else toast.error('فشل الحذف');
    setDeleteConfirmId(null);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">جاري التحميل...</p>
    </div>
  );

  if (dashError) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-900/20">
        <AlertCircle className="w-7 h-7 text-red-500" />
      </div>
      <h2 className="font-black text-base text-red-600 dark:text-red-400">فشل تحميل لوحة التحكم</h2>
      <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
        تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وأعد المحاولة.
      </p>
      <button
        type="button"
        onClick={() => void loadAll()}
        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-95"
      >
        <RefreshCw className="w-4 h-4" /> إعادة المحاولة
      </button>
    </div>
  );

  if (notVendor) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-amber-50 dark:bg-amber-900/20">
        <Shield className="w-8 h-8 text-amber-500" />
      </div>
      <h2 className="font-black text-lg">غير مصرح لك بالوصول</h2>
      <p className="text-muted-foreground text-sm leading-relaxed">
        هذه الصفحة مخصصة للتجار ومدخلي الأسعار المعتمدين فقط.<br />
        يمكنك التقدم للانضمام من خلال صفحة طلب العضوية.
      </p>
      <Link href="/app/membership">
        <Button className="font-bold gap-2 rounded-2xl" style={{ background: 'linear-gradient(135deg, #D20073, #a8005a)' }}>
          <Star className="w-4 h-4" /> اطلب العضوية
        </Button>
      </Link>
    </div>
  );

  if (profile && profile.isActive && profile.isRestricted) {
    const restrictKey = `syp-vendor-restricted-${profile.id}`;
    let alreadySeenRestrict = false;
    try { alreadySeenRestrict = !!localStorage.getItem(restrictKey); } catch { /**/ }

    if (alreadySeenRestrict) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-background">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      );
    }

    const handleSupportContactRestricted = () => {
      try {
        localStorage.setItem('syp-support-prefill', 'فتح تذكرة دعم');
        localStorage.setItem('syp-support-disable-ai', '1');
      } catch { /**/ }
      navigate('/app/support');
    };
    const untilDate = profile.restrictedUntil ? (() => { const d = new Date(profile.restrictedUntil!); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })() : null;

    try { localStorage.setItem(restrictKey, '1'); } catch { /**/ }

    return (
      <div className="flex flex-col min-h-screen bg-background" dir="rtl">
        <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center">
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            className="w-16 h-16 rounded-2xl flex items-center justify-center bg-amber-50 dark:bg-amber-900/20"
          >
            <Timer className="w-8 h-8 text-amber-500" />
          </motion.div>
          <h2 className="font-black text-lg text-amber-600 dark:text-amber-400">حسابك التجاري مقيّد مؤقتاً</h2>
          <p className="text-muted-foreground text-sm leading-relaxed max-w-xs">
            {profile.restrictReason
              ? <>السبب: <span className="font-bold text-foreground">{profile.restrictReason}</span><br /></>
              : null}
            {untilDate
              ? <>تم تقييد حسابك حتى تاريخ <span className="font-bold text-amber-600">{untilDate}</span>.<br /></>
              : 'تم تقييد حسابك التجاري مؤقتاً من قِبَل الإدارة.'}
            <span className="block mt-1">للاستفسار أو تقديم طلب استئناف، تواصل مع الدعم الفني.</span>
          </p>
          <div className="flex flex-col gap-2 w-full max-w-xs">
            <Button
              variant="outline"
              onClick={handleSupportContactRestricted}
              className="w-full font-bold gap-2 rounded-2xl border-amber-200 text-amber-600 hover:bg-amber-50"
            >
              <MessageCircle className="w-4 h-4" /> تواصل مع الدعم
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (profile && !profile.isActive) {
    const suspendKey = `syp-vendor-suspended-${profile.id}`;
    let alreadySeen = false;
    try { alreadySeen = !!localStorage.getItem(suspendKey); } catch { /**/ }

    if (alreadySeen) {
      // useEffect will redirect — show a brief redirecting state rather than blank
      return (
        <div className="flex items-center justify-center min-h-screen bg-background">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      );
    }

    const handleSupportContact = () => {
      try {
        localStorage.setItem('syp-support-prefill', 'فتح تذكرة دعم');
        localStorage.setItem('syp-support-disable-ai', '1');
      } catch { /**/ }
      navigate('/app/support');
    };

    // First time — show the notice (useEffect will record this visit)
    return (
      <div className="flex flex-col min-h-screen bg-background" dir="rtl">
        <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-900/20">
            <ShieldOff className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="font-black text-lg text-red-600 dark:text-red-400">حسابك التجاري معطّل</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            تم إيقاف حسابك التجاري مؤقتاً من قِبَل الإدارة.<br />
            للاستفسار أو تقديم طلب استئناف، تواصل مع الدعم الفني.
          </p>
          <div className="flex flex-col gap-2 w-full max-w-xs">
            <Button
              variant="outline"
              onClick={handleSupportContact}
              className="w-full font-bold gap-2 rounded-2xl border-red-200 text-red-600 hover:bg-red-50"
            >
              <MessageCircle className="w-4 h-4" /> تواصل مع الدعم
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col pb-28 min-h-screen bg-background" dir="rtl">
      {/* Header */}
      <div className="sticky top-14 z-40 bg-background/95 backdrop-blur-xl border-b border-border/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {activePage !== 'dashboard' ? (
            <button type="button" onClick={() => setActivePage('dashboard')} className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <Link href="/app/home">
              <button type="button" className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
                <ChevronLeft className="w-5 h-5 rotate-180" />
              </button>
            </Link>
          )}
          <span className="font-black text-sm">
            {activePage === 'followers' ? 'المتابعون' : activePage === 'ads' ? 'الإعلانات' : 'لوحة التحكم'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button"
            onClick={() => setShowShareModal(true)}
            className="flex items-center gap-1 px-2.5 py-2 hover:bg-pink-50 dark:hover:bg-pink-900/20 rounded-xl transition-colors"
          >
            <Share2 className="w-4 h-4" style={{ color: '#D20073' }} />
            <span className="text-[11px] font-bold" style={{ color: '#D20073' }}>مشاركة</span>
          </button>
          <button type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="p-2 hover:bg-secondary rounded-xl transition-colors disabled:opacity-60"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 text-muted-foreground transition-transform ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Full skeleton overlay during refresh */}
      {isRefreshing && (
        <div className="px-4 pt-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            {[1,2].map(i => (
              <Card key={i} className="border-none shadow-sm">
                <CardContent className="p-3 flex items-center gap-2">
                  <Skeleton className="w-9 h-9 rounded-xl flex-shrink-0" />
                  <div className="flex-1 flex flex-col gap-1.5">
                    <Skeleton className="h-6 w-12 rounded" />
                    <Skeleton className="h-2.5 w-20 rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[1,2,3].map(i => (
              <Card key={i} className="border-none shadow-sm">
                <CardContent className="p-3 flex flex-col gap-2 items-center">
                  <Skeleton className="w-9 h-9 rounded-xl" />
                  <Skeleton className="h-5 w-10 rounded" />
                  <Skeleton className="h-2.5 w-14 rounded" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="border-none shadow-sm">
            <CardContent className="p-4 flex gap-3 items-center">
              <Skeleton className="w-14 h-14 rounded-2xl flex-shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-3 w-28 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            </CardContent>
          </Card>
          {[1,2,3,4].map(i => (
            <Card key={i} className="border-none shadow-sm">
              <CardContent className="p-4 flex gap-3 items-start">
                <Skeleton className="w-9 h-9 rounded-xl flex-shrink-0" />
                <div className="flex-1 flex flex-col gap-2">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-3 w-44 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className={`px-4 pt-4 flex flex-col gap-4 ${isRefreshing ? 'hidden' : ''}`}>
        {/* Total prices card */}
        <Card
          className={`border-none shadow-sm ${(stats?.totalPrices ?? 0) > 0 ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''} ${priceStatusFilter === 'all' ? 'ring-2' : ''}`}
          style={{ boxShadow: '0 0 0 1.5px #003C3235, 0 2px 8px #003C3215' }}
          onClick={(stats?.totalPrices ?? 0) > 0 ? () => { setActivePage('dashboard'); setPriceStatusFilter('all'); setActiveTab('prices'); setTimeout(() => { document.getElementById('prices-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); } : undefined}
        >
          <CardContent className="p-3 flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#003C3218' }}>
              <BarChart2 className="w-4 h-4 text-green-800 dark:text-green-400" />
            </div>
            <div className="flex-1 min-w-0">
              {isRefreshing ? (
                <div className="w-10 h-6 bg-secondary rounded animate-pulse mb-0.5" />
              ) : (
                <p className="text-xl font-black text-green-800 dark:text-green-400">{formatNum(stats?.totalPrices ?? 0, { decimals: 0 })}</p>
              )}
              <p className="text-[11px] text-foreground/75 truncate">إجمالي الأسعار المضافة</p>
            </div>
            {(stats?.totalPrices ?? 0) > 0 && <ChevronLeft className="w-3.5 h-3.5 flex-shrink-0 text-green-800 dark:text-green-400" />}
          </CardContent>
        </Card>

        {/* Stats row */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'أسعار نشطة', value: stats?.activePrices ?? 0, icon: DollarSign, color: '#22c55e', clickable: true, filter: 'active' as const },
            { label: 'تحتاج تحديث', value: stats?.needsUpdatePrices ?? 0, icon: AlertCircle, color: '#f97316', clickable: true, filter: 'needsUpdate' as const },
            { label: 'معطلة', value: stats?.disabledPrices ?? 0, icon: XCircle, color: '#ef4444', clickable: true, filter: 'disabled' as const },
            { label: 'إجمالي المشاهدات', value: stats?.totalViews ?? 0, icon: Eye, color: '#0284c7', clickable: false, filter: 'all' as const, isViews: true },
          ].map(s => (
            <Card key={s.label}
              className={`border-none shadow-sm transition-all ${'isViews' in s && s.isViews ? 'cursor-pointer active:scale-[0.97]' : s.clickable ? 'cursor-pointer active:scale-[0.97]' : ''} ${priceStatusFilter === s.filter && s.clickable ? 'ring-2' : ''}`}
              style={{ boxShadow: `0 0 0 1.5px ${s.color}35, 0 2px 8px ${s.color}15` }}
              onClick={'isViews' in s && s.isViews ? () => setShowViewsModal(true) : s.clickable ? () => { setActivePage('dashboard'); setPriceStatusFilter(s.filter); setActiveTab('prices'); setTimeout(() => { document.getElementById('prices-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); } : undefined}
            >
              <CardContent className="p-3 flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: s.color + '18' }}>
                  <s.icon className="w-4 h-4" style={{ color: s.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  {isRefreshing ? (
                    <div className="w-10 h-6 bg-secondary rounded animate-pulse mb-0.5" />
                  ) : (
                    <p className="text-xl font-black" style={{ color: s.color }}>{formatNum(s.value, { decimals: 0 })}</p>
                  )}
                  <p className="text-[11px] text-foreground/75 truncate">{s.label}</p>
                </div>
                {(s.clickable || ('isViews' in s && s.isViews))
                  ? <ChevronLeft className="w-3.5 h-3.5 flex-shrink-0" style={{ color: s.color }} />
                  : null}
              </CardContent>
            </Card>
          ))}
        </div>
        {/* Second row: Followers + Ads */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="border-none shadow-sm cursor-pointer active:scale-[0.98] transition-transform ring-1 ring-violet-200/60 dark:ring-violet-800/30"
            onClick={() => setActivePage('followers')}>
            <CardContent className="p-3 flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#7c3aed18' }}>
                <Users className="w-4 h-4" style={{ color: '#7c3aed' }} />
              </div>
              <div className="flex-1 min-w-0">
                {followersLoading ? (
                  <div className="w-8 h-6 bg-violet-100 dark:bg-violet-900/30 rounded animate-pulse mb-0.5" />
                ) : (
                  <p className="text-xl font-black" style={{ color: '#7c3aed' }}>{formatNum(followers.length, { decimals: 0 })}</p>
                )}
                <p className="text-[11px] text-foreground/75">المتابعون</p>
              </div>
              <ChevronLeft className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
            </CardContent>
          </Card>
          <Card className="border-none shadow-sm cursor-pointer active:scale-[0.98] transition-transform ring-1 ring-red-200/60 dark:ring-red-800/30"
            onClick={() => setActivePage('ads')}>
            <CardContent className="p-3 flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#ef444418' }}>
                <Megaphone className="w-4 h-4" style={{ color: '#ef4444' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xl font-black" style={{ color: '#ef4444' }}>—</p>
                <p className="text-[11px] text-foreground/75">الإعلانات</p>
              </div>
              <ChevronLeft className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
            </CardContent>
          </Card>
        </div>

        {/* ── Followers page ──────────────────────────────────────────── */}
        {activePage === 'followers' && (
          <div className="flex flex-col gap-3">
            {followersLoading ? (
              <div className="flex items-center justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : followers.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-violet-50 dark:bg-violet-900/20">
                  <Users className="w-8 h-8 text-violet-400" />
                </div>
                <p className="font-bold text-sm text-foreground">لا يوجد متابعون بعد</p>
                <p className="text-xs text-muted-foreground">سيظهر المتابعون هنا بمجرد بدء الناس بمتابعتك</p>
              </div>
            ) : (
              <Card className="border-none shadow-sm">
                <CardContent className="p-0">
                  {followers.map((f, i) => (
                    <div key={f.id} className={`flex items-center gap-3 px-4 py-3 ${i < followers.length - 1 ? 'border-b border-border/40' : ''}`}>
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {f.avatarUrl ? <img src={f.avatarUrl} className="w-full h-full object-cover" alt="" /> : <Users className="w-5 h-5 text-primary/60" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm truncate">{f.displayName}</span>
                          {f.isVerified && <BadgeCheck className="w-4 h-4 text-blue-500 flex-shrink-0" />}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {(() => { const d = new Date(f.followedAt); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })()}
                        </span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ── Ads page ────────────────────────────────────────────────── */}
        {activePage === 'ads' && (
          <div className="flex flex-col items-center gap-4 py-12 text-center px-4">
            <motion.div animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
              className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: '#ef444418' }}>
              <Megaphone className="w-8 h-8" style={{ color: '#ef4444' }} />
            </motion.div>
            <p className="font-black text-base">الإعلانات</p>
            <p className="text-sm text-muted-foreground leading-relaxed">هذه الخاصية قيد التطوير<br />ستتمكن قريباً من نشر إعلاناتك هنا</p>
            <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full font-bold">قريباً</span>
          </div>
        )}

        {/* ── Dashboard content ────────────────────────────────────────── */}
        {activePage === 'dashboard' && (<>

        {/* Business profile card */}
        <Card className="border-none shadow-sm cursor-pointer active:scale-[0.99] transition-transform" onClick={() => navigate('/app/vendor/profile')}>
          <CardContent className="p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-sm flex items-center gap-2 text-primary">
                <Building2 className="w-4 h-4" />
                الملف الشخصي للنشاط / الشركة
              </h3>
              <ChevronLeft className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex items-center gap-3">
              {/* Logo avatar */}
              <div className="relative flex-shrink-0" onClick={e => e.stopPropagation()}>
                <div
                  className={`w-14 h-14 rounded-2xl border-2 border-border bg-secondary flex items-center justify-center overflow-hidden ${(localLogoUrl || profile?.logoUrl) ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}`}
                  onClick={() => (localLogoUrl || profile?.logoUrl) && setLogoViewOpen(true)}
                  title={(localLogoUrl || profile?.logoUrl) ? 'انقر لعرض الشعار' : undefined}
                >
                  {(localLogoUrl || profile?.logoUrl) ? (
                    <>
                      {!logoImgLoaded && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
                        </div>
                      )}
                      <img
                        src={localLogoUrl ?? profile?.logoUrl}
                        alt="شعار النشاط"
                        className={`w-full h-full object-cover transition-opacity duration-200 ${logoImgLoaded ? 'opacity-100' : 'opacity-0'}`}
                        onLoad={() => setLogoImgLoaded(true)}
                        onError={() => setLogoImgLoaded(true)}
                      />
                    </>
                  ) : (
                    <Building2 className="w-6 h-6 text-muted-foreground" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); logoInputRef.current?.click(); }}
                  disabled={uploadingLogo}
                  className="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-card border border-border flex items-center justify-center shadow-sm hover:bg-secondary transition-colors disabled:opacity-60"
                  title="تغيير الشعار"
                >
                  {uploadingLogo ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Camera className="w-2.5 h-2.5 text-foreground/70" />}
                </button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void handleLogoUpload(f); e.target.value = ''; }}
                />
              </div>
              {/* Business info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-0.5 flex-wrap">
                  <span className="font-bold text-sm text-blue-600 dark:text-blue-400 truncate">{profile?.businessName}</span>
                  <VendorBadge badgeType={profile?.badge_type} isGolden={profile?.isGolden} showGlow={!!(profile?.isGolden)} size={16} />
                </div>
                <span className="text-[10px] text-muted-foreground">{CATEGORIES[profile?.category ?? ''] ?? profile?.category}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); navigate(`/app/vendor-profile/${profile?.supabaseId ?? ''}`); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors w-full justify-center mt-0.5"
              style={{ background: '#D2007318', color: '#D20073' }}
            >
              <Eye className="w-3.5 h-3.5" />
              عرض كما يظهر للمستخدمين
            </button>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <MapPin className="w-3 h-3" />
              <span>{profile?.governorate} — {profile?.city}</span>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <div className="flex gap-2 bg-secondary/60 rounded-2xl p-1">
          {[
            { id: 'prices', label: 'أسعاري', icon: DollarSign },
            { id: 'stats', label: 'الإحصائيات', icon: BarChart2 },
          ].map(tab => (
            <button type="button" key={tab.id} onClick={() => setActiveTab(tab.id as 'prices' | 'stats')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === tab.id ? 'bg-card shadow text-foreground' : 'text-muted-foreground'}`}>
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'prices' && (
          <>
            <div className="flex items-center gap-2">
              <Button onClick={() => {
                const policyTs = (() => { try { return localStorage.getItem('syp-price-policy-ts'); } catch { return null; } })();
                const sevenDays = 7 * 24 * 60 * 60 * 1000;
                const needsPolicy = !policyTs || (Date.now() - parseInt(policyTs)) > sevenDays;
                if (needsPolicy) { setShowPolicyModal(true); }
                else { setEditPrice(null); setShowForm(true); }
              }}
                className="flex-1 h-12 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90">
                <Plus className="w-5 h-5" /> إضافة سعر جديد
              </Button>
              {priceStatusFilter !== 'all' && (
                <button type="button"
                  onClick={() => setPriceStatusFilter('all')}
                  title="إعادة تعيين الفلتر وعرض كل الأسعار"
                  className="h-12 w-12 flex-shrink-0 flex items-center justify-center rounded-2xl bg-secondary hover:bg-secondary/80 transition-colors"
                >
                  <RotateCcw className="w-[18px] h-[18px] text-foreground/70" />
                </button>
              )}
            </div>

            {priceStatusFilter !== 'all' && (
              <div className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-secondary/60 text-muted-foreground">
                <span>
                  {priceStatusFilter === 'active' ? 'عرض الأسعار النشطة فقط' : priceStatusFilter === 'needsUpdate' ? 'عرض الأسعار التي تحتاج تحديث فقط' : 'عرض الأسعار المعطلة فقط'}
                </span>
              </div>
            )}

            {filteredPrices.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <EmptyRobotIcon />
                <p className="text-muted-foreground text-sm">{prices.length === 0 ? 'لا توجد أسعار مُضافة بعد' : 'لا توجد أسعار مطابقة لهذا الفلتر'}</p>
                <p className="text-xs text-muted-foreground/60">{prices.length === 0 ? 'اضغط على "إضافة سعر جديد" للبدء' : 'جرّب إعادة تعيين الفلتر'}</p>
              </div>
            ) : (
              <div id="prices-list" className="flex flex-col gap-2">
                {filteredPrices.map(p => {
                  const isDisabled = !p.isActive;
                  const isExpired = !!p.isExpired;
                  const isStale   = !isDisabled && !isExpired && !!p.isStale;
                  const statusColor = isDisabled ? '#ef4444' : isExpired ? '#ef4444' : isStale ? '#f97316' : '#22c55e';
                  const statusLabel = isDisabled ? 'معطل' : isExpired ? 'منتهي' : isStale ? 'يجب تحديثه' : 'نشط';
                  return (
                    <motion.div key={p.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col">
                      {/* Countdown timer above card (outside) */}
                      {p.expiresAt && <PriceCountdownRow price={p} />}
                      {/* Card with colored border by status */}
                      <Card className="shadow-sm overflow-hidden" style={{ border: `1.5px solid ${statusColor}55` }}>
                        <CardContent className="p-0">
                          <div className="p-3 flex flex-col gap-2">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm">{p.productNameAr}</span>
                                {!p.isActive && <span className="text-[9px] bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 px-1.5 py-0.5 rounded-full font-bold">غير نشط</span>}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button type="button" onClick={() => {
                                  if (!p.isActive) { toast.error('تم حظرك من تحديث هذا السعر'); return; }
                                  setEditPrice(p); setShowForm(true);
                                }}
                                  className="flex items-center gap-1 px-2 py-1 hover:bg-primary/10 rounded-lg transition-colors">
                                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                                  <span className="text-xs font-bold text-primary">تحديث</span>
                                </button>
                                <button type="button" onClick={() => handleDelete(p.id)}
                                  className="p-1.5 hover:bg-destructive/10 rounded-xl transition-colors">
                                  <Trash2 className="w-[18px] h-[18px] text-destructive" />
                                </button>
                              </div>
                            </div>
                            {/* Price display */}
                            {p.priceBuy && (p.productNameAr.includes('ذهب') || p.productNameAr.includes('فضة')) ? (
                              <div className="flex flex-wrap gap-1.5 items-center">
                                <span className="text-base font-black bg-primary/10 text-primary px-2.5 py-1 rounded-lg">
                                  {formatNum(p.price, { decimals: 0 })} {p.unit}
                                </span>
                                <span className="text-sm font-bold bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 px-2.5 py-1 rounded-lg">
                                  ${formatNum(p.priceBuy, { decimals: 3 })} / غ
                                </span>
                              </div>
                            ) : (p.priceBuy || p.priceSell) ? (
                              <div className="grid grid-cols-3 gap-1.5 rounded-xl overflow-hidden">
                                <div className="flex flex-col items-center bg-secondary/60 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-muted-foreground font-bold">متوسط</span>
                                  <span className="text-sm font-black text-primary tabular-nums">{p.price % 1 === 0 ? formatNum(p.price, { decimals: 0 }) : formatNum(p.price, { decimals: 1 })}</span>
                                </div>
                                <div className="flex flex-col items-center bg-green-50 dark:bg-green-900/20 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-green-600 dark:text-green-400 font-bold">شراء</span>
                                  <span className="text-sm font-black text-green-700 dark:text-green-300 tabular-nums">{p.priceBuy ? formatNum(p.priceBuy, { decimals: 0 }) : '—'}</span>
                                </div>
                                <div className="flex flex-col items-center bg-red-50 dark:bg-red-900/20 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-red-600 dark:text-red-400 font-bold">بيع</span>
                                  <span className="text-sm font-black text-red-700 dark:text-red-300 tabular-nums">{p.priceSell ? formatNum(p.priceSell, { decimals: 0 }) : '—'}</span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 items-center">
                                <span className="text-base font-black bg-primary/10 text-primary px-2.5 py-1 rounded-lg">
                                  {formatNum(p.price, { decimals: 0 })} {p.unit}
                                </span>
                              </div>
                            )}
                            {/* Views/quantity/notes row + status badge */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                                {p.quantity && <span>الكمية: {p.quantity}</span>}
                                {p.notes && <span className="truncate max-w-[120px]">{p.notes}</span>}
                              </div>
                              {/* Status badge — bottom-left (start in RTL) */}
                              {p.updateFrequency && (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full flex-shrink-0"
                                  style={{ color: statusColor, background: statusColor + '18', border: `1px solid ${statusColor}40` }}>
                                  {statusLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {activeTab === 'stats' && (
          <div className="flex flex-col gap-3">
            <Card className="border-none shadow-sm">
              <CardContent className="p-4 flex flex-col gap-4">
                <h3 className="font-black text-sm">إحصائياتك</h3>
                {[
                  { label: 'إجمالي الأسعار', value: stats?.totalPrices ?? 0, color: 'text-green-700 dark:text-green-400' },
                  { label: 'الأسعار النشطة', value: stats?.activePrices ?? 0, color: 'text-green-500 dark:text-green-400' },
                  { label: 'تحتاج تحديث', value: stats?.needsUpdatePrices ?? 0, color: 'text-orange-500' },
                  { label: 'المعطلة', value: stats?.disabledPrices ?? 0, color: 'text-red-500' },
                  { label: 'إجمالي المشاهدات', value: stats?.totalViews ?? 0, color: 'text-sky-600 dark:text-sky-400' },
                  { label: 'عدد المتابعين', value: followers.length, color: 'text-violet-600 dark:text-violet-400' },
                  { label: 'نسبة الموثوقية', value: `${stats?.trustScore ?? 50}%`, color: 'text-amber-500' },
                ].map(s => (
                  <div key={s.label} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                    <span className="text-sm text-muted-foreground">{s.label}</span>
                    <span className={`font-black text-lg ${s.color}`}>{typeof s.value === 'number' ? formatNum(s.value, { decimals: 0 }) : s.value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
        </> )}
        {/* End activePage === dashboard */}
      </div>

      {/* Policy Modal */}
      <AnimatePresence>
        {showPolicyModal && (
          <PolicyModal
            onAccept={() => { setShowPolicyModal(false); setEditPrice(null); setShowForm(true); }}
            onAccept7Days={() => {
              try { localStorage.setItem('syp-price-policy-ts', String(Date.now())); } catch { /**/ }
              setShowPolicyModal(false);
              setEditPrice(null);
              setShowForm(true);
            }}
            onClose={() => setShowPolicyModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setDeleteConfirmId(null)} />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-900/20">
                  <Trash2 className="w-7 h-7 text-red-500" />
                </div>
                <h3 className="font-black text-base">حذف السعر</h3>
                <p className="text-sm text-muted-foreground">هل أنت متأكد من حذف هذا السعر؟ لا يمكن التراجع عن هذه العملية.</p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 py-3 rounded-2xl bg-secondary text-foreground font-bold text-sm active:scale-95 transition-transform"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDelete()}
                  className="flex-1 py-3 rounded-2xl bg-red-500 text-white font-black text-sm active:scale-95 transition-transform"
                >
                  حذف
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Views Modal */}
      <AnimatePresence>
        {showViewsModal && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowViewsModal(false)}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
              dir="rtl"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-center pt-1 pb-1">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: '#0284c718' }}>
                  <Eye className="w-7 h-7" style={{ color: '#0284c7' }} />
                </div>
              </div>
              <div className="flex flex-col items-center gap-2.5 text-center">
                <h3 className="font-black text-base">إجمالي المشاهدات</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  هذه الخاصية قيد التطوير وسيتم طرحها قريباً
                </p>
                <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full font-bold">
                  قريباً
                </span>
              </div>
              <button type="button"
                onClick={() => setShowViewsModal(false)}
                className="w-full py-2.5 rounded-2xl border border-border font-bold text-sm hover:bg-secondary transition-colors"
              >
                حسناً
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Price Form Modal */}
      <AnimatePresence>
        {showForm && (
          <PriceFormModal
            onClose={() => { setShowForm(false); setEditPrice(null); }}
            onSave={handleSavePrice}
            editData={editPrice}
            category={profile?.category ?? ''}
          />
        )}
      </AnimatePresence>

      {/* Hidden to keep imports */}
      <span className="hidden"><TrendingUp className="w-0 h-0" /></span>

      {/* QR Share Modal */}
      <AnimatePresence>
        {showShareModal && profile && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowShareModal(false)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              className="relative w-full max-w-sm bg-card rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
              dir="rtl"
              style={{ maxHeight: '90vh' }}
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 340, mass: 0.85 }}
              onClick={e => e.stopPropagation()}
            >
              {/* Drag handle */}
              <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
                <div className="w-10 h-1 rounded-full bg-border" />
              </div>
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-border flex-shrink-0">
                <p className="font-black text-sm">مشاركة الملف الشخصي</p>
                <button type="button" onClick={() => setShowShareModal(false)} className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-secondary">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div className="overflow-y-auto">
                {/* Social QR platform selector */}
                {(() => {
                  const linkedSocials = SOCIAL_QR_PLATFORMS.filter(p => !!socialQrLinks[p.id]);
                  if (linkedSocials.length === 0) return null;
                  return (
                    <div className="px-4 pt-3 pb-2 border-b border-border/40">
                      <p className="text-[11px] font-bold text-muted-foreground mb-2.5">مشاركة وسائل التواصل الاجتماعي</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        {linkedSocials.map(p => {
                          const isSelected = selectedSocialQrPlatform === p.id;
                          const isActive = activeQrSocialPlatform === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedSocialQrPlatform(prev => prev === p.id ? null : p.id)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 transition-all text-xs font-bold ${
                                isActive ? 'bg-primary text-primary-foreground border-primary' :
                                isSelected ? 'border-primary/60 bg-primary/10 text-primary' :
                                'border-border/40 text-foreground hover:border-primary/40'
                              }`}
                            >
                              <SocialQrIcon platform={p.id} size={14} />
                              {p.label}
                            </button>
                          );
                        })}
                        {activeQrSocialPlatform && (
                          <button
                            type="button"
                            onClick={() => { setActiveQrSocialPlatform(null); setSelectedSocialQrPlatform(null); }}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-xl border border-border/40 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                          >
                            ← الملف الشخصي
                          </button>
                        )}
                      </div>
                      {selectedSocialQrPlatform && selectedSocialQrPlatform !== activeQrSocialPlatform && (
                        <button
                          type="button"
                          onClick={() => setActiveQrSocialPlatform(selectedSocialQrPlatform)}
                          className="mt-2.5 w-full py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                        >
                          تأكيد — توليد رمز QR لـ {SOCIAL_QR_PLATFORMS.find(p => p.id === selectedSocialQrPlatform)?.label}
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* QR Card Preview */}
                <div className="p-4 flex flex-col items-center gap-4">
                  {(() => {
                    const activeColors = customQrColors ?? QR_GRADIENTS[qrGradientIdx];
                    const primaryColor = activeColors[0];
                    const gradientCss = `linear-gradient(135deg, ${activeColors.join(', ')})`;
                    const socialData = activeQrSocialPlatform ? socialQrLinks[activeQrSocialPlatform] : null;
                    const qrValue = socialData?.url
                      ? socialData.url
                      : `${typeof window !== 'undefined' ? window.location.origin : ''}/app/vendor-profile/${profile.supabaseId ?? profile.id}`;
                    const qrBottomText = socialData
                      ? (socialData.username ?? '')
                      : (profile.businessName ?? '');
                    return (
                      <div
                        ref={qrCanvasRef}
                        className="relative w-full rounded-3xl px-8 pt-10 pb-10 flex flex-col items-center justify-center gap-3 shadow-xl overflow-hidden"
                        style={{ background: gradientCss, aspectRatio: '3 / 4.3' }}
                      >
                        {/* Glossy sheen overlay */}
                        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.05) 30%, rgba(255,255,255,0) 55%)' }} />
                        {/* White card: QR + names */}
                        <div className="relative bg-white rounded-2xl px-3 pt-10 pb-5 flex flex-col items-center gap-3 shadow-2xl w-[82%] max-w-[220px]">
                          <StyledQrCode
                            value={qrValue}
                            color={primaryColor}
                            size={140}
                          />
                          <div className="w-full border-t pt-2 flex flex-col items-center gap-0.5" style={{ borderColor: `${primaryColor}20` }}>
                            <span className="text-sm" style={{ color: primaryColor, fontFamily: "'Orbitron', sans-serif", fontWeight: 900, letterSpacing: '0.03em' }}>LiraPro</span>
                            {(() => {
                              const isAr = hasArabicChars(qrBottomText);
                              return (
                                <span className="text-xs text-center leading-snug" style={{
                                  color: primaryColor,
                                  fontFamily: isAr ? "'Cairo', 'Noto Sans Arabic', sans-serif" : "'Orbitron', sans-serif",
                                  fontWeight: 900,
                                  letterSpacing: isAr ? '0' : '0.03em',
                                  direction: isAr ? 'rtl' : 'ltr',
                                }}>{qrBottomText}</span>
                              );
                            })()}
                            {activeQrSocialPlatform && (
                              <div className="mt-0.5" style={{ color: primaryColor }}>
                                <SocialQrIcon platform={activeQrSocialPlatform} size={15} color={primaryColor} />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Color gradient presets */}
                  <div className="w-full flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Palette className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-[11px] text-muted-foreground font-bold">لون البطاقة</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {QR_GRADIENTS.map((colors, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => { setQrGradientIdx(idx); setCustomQrColors(null); }}
                          className={`w-8 h-8 rounded-full flex-shrink-0 shadow-sm transition-all ${!customQrColors && qrGradientIdx === idx ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-105'}`}
                          style={{ background: `linear-gradient(135deg, ${colors.join(', ')})` }}
                        />
                      ))}
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setShowCustomColorPicker(v => !v)}
                          className={`w-8 h-8 rounded-full flex-shrink-0 shadow-sm transition-all flex items-center justify-center border-2 border-dashed border-muted-foreground/40 ${customQrColors ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-105'}`}
                          style={customQrColors ? { background: `linear-gradient(135deg, ${customQrColors.join(', ')})`, border: 'none' } : undefined}
                        >
                          {!customQrColors && <Palette className="w-3.5 h-3.5 text-muted-foreground" />}
                        </button>
                        {showCustomColorPicker && (
                          <span className="text-[9px] text-primary font-bold whitespace-nowrap">تخصيص اللون</span>
                        )}
                      </div>
                    </div>
                    {showCustomColorPicker && (() => {
                      const COLOR_PRESETS = [
                        '#ef4444','#dc2626','#b91c1c','#f97316','#ea580c','#c2410c',
                        '#f59e0b','#d97706','#eab308','#22c55e','#16a34a','#15803d',
                        '#10b981','#059669','#06b6d4','#0891b2','#3b82f6','#2563eb',
                        '#1d4ed8','#8b5cf6','#7c3aed','#a855f7','#ec4899','#db2777',
                        '#be185d','#f43f5e','#e11d48','#14b8a6','#0d9488','#003C32',
                        '#0a7c54','#c9972b','#831843','#4a044e','#1e3a5f','#1a1a1a',
                        '#374151','#6b7280','#d1d5db','#ffffff',
                      ];
                      const slot = activeColorSlot;
                      const current = customQrColors ?? ['#831843', '#be185d', '#ff6b9d'];
                      return (
                        <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-secondary/60 mt-1">
                          {/* اختيار الفتحة النشطة */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-muted-foreground">اختر:</span>
                            {[0, 1, 2].map(s => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setActiveColorSlot(s)}
                                className={`w-9 h-9 rounded-full flex-shrink-0 border-2 transition-all ${slot === s ? 'border-white dark:border-primary scale-110 shadow-md' : 'border-border/40 hover:scale-105 opacity-70'}`}
                                style={{ background: current[s] ?? '#888' }}
                              />
                            ))}
                            <span className="text-[9px] text-muted-foreground font-bold mr-1">
                              {slot === 0 ? 'اللون ١' : slot === 1 ? 'اللون ٢' : 'اللون ٣'}
                            </span>
                          </div>
                          {/* شبكة الألوان */}
                          <div className="grid grid-cols-10 gap-1">
                            {COLOR_PRESETS.map(color => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => {
                                  const cols = [...current];
                                  cols[slot] = color;
                                  setCustomQrColors(cols);
                                }}
                                className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 ${current[slot] === color ? 'border-white scale-110 shadow-md' : 'border-border/20'}`}
                                style={{ background: color }}
                              />
                            ))}
                          </div>
                          {/* إدخال Hex */}
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full border-2 border-border flex-shrink-0" style={{ background: current[slot] ?? '#888' }} />
                            <input
                              type="text"
                              defaultValue={current[slot] ?? ''}
                              key={current[slot]}
                              onBlur={e => {
                                const val = e.target.value.trim();
                                if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                                  const cols = [...current]; cols[slot] = val; setCustomQrColors(cols);
                                }
                              }}
                              onChange={e => {
                                const val = e.target.value.trim();
                                if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                                  const cols = [...current]; cols[slot] = val; setCustomQrColors(cols);
                                }
                              }}
                              className="flex-1 text-xs font-mono bg-background border border-border rounded-lg px-2 py-1.5 text-foreground"
                              placeholder="#000000"
                              dir="ltr"
                              maxLength={7}
                            />
                            <button type="button" onClick={() => setShowCustomColorPicker(false)} className="text-[11px] font-bold text-primary px-2 py-1 rounded-lg bg-primary/10">تم</button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Action buttons */}
                  <div className="w-full grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!qrCanvasRef.current) return;
                        try {
                          const png = await toPng(qrCanvasRef.current, { quality: 1, pixelRatio: 3 });
                          const a = document.createElement('a');
                          a.href = png;
                          a.download = `${profile.businessName}-qr.png`;
                          a.click();
                          toast.success('تم تنزيل بطاقة QR');
                        } catch { toast.error('فشل التنزيل'); }
                      }}
                      className="flex flex-col items-center gap-1.5 py-3 rounded-2xl bg-secondary hover:bg-secondary/80 transition-colors"
                    >
                      <Download className="w-4.5 h-4.5 text-primary" />
                      <span className="text-[10px] font-bold">تنزيل PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const url = `${window.location.origin}/app/vendor-profile/${profile.supabaseId ?? profile.id}`;
                        await navigator.clipboard.writeText(url);
                        toast.success('تم نسخ الرابط');
                      }}
                      className="flex flex-col items-center gap-1.5 py-3 rounded-2xl bg-secondary hover:bg-secondary/80 transition-colors"
                    >
                      <Copy className="w-4.5 h-4.5 text-primary" />
                      <span className="text-[10px] font-bold">نسخ الرابط</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const url = `${window.location.origin}/app/vendor-profile/${profile.supabaseId ?? profile.id}`;
                        if (navigator.share) {
                          await navigator.share({ title: profile.businessName, text: `تابع ${profile.businessName} على LiraPro`, url }).catch(() => {});
                        } else {
                          await navigator.clipboard.writeText(url);
                          toast.success('تم نسخ الرابط');
                        }
                      }}
                      className="flex flex-col items-center gap-1.5 py-3 rounded-2xl bg-pink-600 hover:bg-pink-700 transition-colors shadow-md"
                    >
                      <Share2 className="w-4.5 h-4.5 text-white" />
                      <span className="text-[10px] font-bold text-white">مشاركة</span>
                    </button>
                  </div>
                  <div className="pb-4" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Logo action sheet */}
      <AnimatePresence>
        {logoViewOpen && (localLogoUrl || profile?.logoUrl) && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLogoViewOpen(false)}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-5 flex flex-col gap-3 shadow-2xl mx-auto"
              dir="rtl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-center pt-1 pb-2">
                <div className="w-10 h-1 rounded-full bg-border" />
              </div>
              <div className="flex justify-center mb-1">
                <img
                  src={localLogoUrl ?? profile?.logoUrl}
                  alt="شعار النشاط"
                  className="w-28 h-28 rounded-2xl object-cover shadow-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => { setLogoViewOpen(false); setTimeout(() => logoInputRef.current?.click(), 100); }}
                className="w-full flex items-center gap-3 py-3.5 px-4 rounded-2xl bg-secondary/60 hover:bg-secondary transition-colors active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                  <Camera className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <span className="font-bold text-sm">تعديل الصورة</span>
              </button>
              <button
                type="button"
                onClick={() => { setLogoViewOpen(false); setDeleteLogoConfirm(true); }}
                className="w-full flex items-center gap-3 py-3.5 px-4 rounded-2xl bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-4 h-4 text-red-500" />
                </div>
                <span className="font-bold text-sm text-red-600 dark:text-red-400">حذف الصورة</span>
              </button>
              <button
                type="button"
                onClick={() => setLogoViewOpen(false)}
                className="w-full py-3 rounded-2xl border border-border font-bold text-sm text-muted-foreground hover:bg-secondary transition-colors"
              >
                إلغاء
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete logo confirm */}
      <AnimatePresence>
        {deleteLogoConfirm && (
          <motion.div
            className="fixed inset-0 z-[210] flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteLogoConfirm(false)} />
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', damping: 26, stiffness: 380 }}
              className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 flex flex-col gap-4 shadow-2xl mx-auto"
              dir="rtl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-900/20">
                  <Trash2 className="w-7 h-7 text-red-500" />
                </div>
                <h3 className="font-black text-base">حذف صورة النشاط</h3>
                <p className="text-sm text-muted-foreground">هل أنت متأكد من حذف الصورة؟ يمكنك رفع صورة جديدة لاحقاً.</p>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setDeleteLogoConfirm(false)}
                  className="flex-1 py-3 rounded-2xl bg-secondary text-foreground font-bold text-sm active:scale-95 transition-transform">
                  إلغاء
                </button>
                <button type="button" onClick={() => void handleLogoDelete()} disabled={uploadingLogo}
                  className="flex-1 py-3 rounded-2xl bg-red-500 text-white font-black text-sm active:scale-95 transition-transform disabled:opacity-60">
                  {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'حذف'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
