import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/auth-context';
import { useLocation } from 'wouter';
import { ChevronLeft, ChevronRight, MapPin, Phone, Store, Shield, Loader2, Building2, Edit3, CheckCircle, Camera, ChevronDown, Trash2, Link2, Edit2, X as XIcon, Trash, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { GoldenBadge, VendorBadge } from '@/components/golden-badge';
import { useApp } from '@/context/app-context';

// ─── Social platform config ────────────────────────────────────────────────────
type SocialPlatform = 'whatsapp' | 'facebook' | 'instagram' | 'x' | 'tiktok';
interface SocialLinkData { username?: string; url: string; }
type SocialLinks = Partial<Record<SocialPlatform, SocialLinkData>>;

const SOCIAL_PLATFORMS: { id: SocialPlatform; label: string; color: string; darkColor: string; placeholder: string; urlHint: string }[] = [
  { id: 'whatsapp',  label: 'واتساب',    color: '#25D366', darkColor: '#25D366', placeholder: 'ادخل الاسم او رقم الهاتف', urlHint: 'https://wa.me/963XXXXXXXXX' },
  { id: 'facebook',  label: 'فيسبوك',   color: '#1877F2', darkColor: '#1877F2', placeholder: 'username',      urlHint: 'https://facebook.com/username' },
  { id: 'instagram', label: 'إنستغرام', color: '#E1306C', darkColor: '#E1306C', placeholder: '@username',     urlHint: 'https://instagram.com/username' },
  { id: 'x',         label: 'إكس',       color: '#000000', darkColor: '#e2e8f0', placeholder: '@username',     urlHint: 'https://x.com/username' },
  { id: 'tiktok',    label: 'تيك توك',  color: '#000000', darkColor: '#e2e8f0', placeholder: '@username',     urlHint: 'https://tiktok.com/@username' },
];

function SocialIcon({ platform, size = 22 }: { platform: SocialPlatform; size?: number }) {
  if (platform === 'whatsapp') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
    </svg>
  );
  if (platform === 'facebook') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
    </svg>
  );
  if (platform === 'instagram') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
    </svg>
  );
  if (platform === 'x') return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  );
  // TikTok
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V9.15a8.16 8.16 0 004.77 1.52V7.23a4.85 4.85 0 01-1-.54z"/>
    </svg>
  );
}

// ─── TrustMeter ────────────────────────────────────────────────────────────────
function TrustMeter({ score }: { score: number }) {
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="font-bold text-foreground/80 dark:text-foreground/70">نسبة الموثوقية</span>
        <span className="font-black" style={{ color }}>{score}%</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <motion.div className="h-full rounded-full" style={{ background: color }}
          initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1, ease: 'easeOut' }} />
      </div>
    </div>
  );
}

interface VendorProfile {
  id: number;
  businessName: string;
  category: string;
  governorate: string;
  city: string;
  address?: string;
  phone?: string;
  logoUrl?: string;
  description?: string;
  isGolden?: boolean;
  badge_type?: string;
}

interface VendorStats {
  trustScore: number;
  totalPrices: number;
  activePrices: number;
  totalViews: number;
}

const CATEGORIES: Record<string, string> = {
  currency: 'صرافة', gold: 'ذهب', metals: 'معادن',
  commodities: 'بضائع', fuel: 'وقود', real_estate: 'عقارات',
  electronics: 'إلكترونيات', food: 'مواد غذائية', other: 'أخرى',
};

// Reactive dark-mode social icons grid (avoids stale IIFE isDark)
function SocialIconsGrid({ socialLinks, openSocialEdit }: {
  socialLinks: SocialLinks;
  openSocialEdit: (platform: SocialPlatform) => void;
}) {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setIsDark(el.classList.contains('dark')));
    obs.observe(el, { attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return (
    <div className="flex items-center gap-3 justify-around">
      {SOCIAL_PLATFORMS.map(p => {
        const linked = !!socialLinks[p.id];
        const iconColor = linked ? (isDark ? p.darkColor : p.color) : '#9ca3af';
        return (
          <div key={p.id} className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => openSocialEdit(p.id)}
              className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all active:scale-90"
              style={{ background: linked ? (isDark ? p.darkColor : p.color) + '22' : undefined, border: linked ? `2px solid ${isDark ? p.darkColor : p.color}40` : '2px solid transparent' }}
              title={p.label}
            >
              <span style={{ color: iconColor }}>
                <SocialIcon platform={p.id} size={22} />
              </span>
            </button>
            <span className="text-[9px] text-muted-foreground font-medium">
              {linked ? <span className="text-emerald-500 font-bold">مرتبط ✓</span> : p.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function BusinessProfilePage() {
  const { getToken } = useAuth();
  const [, navigate] = useLocation();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // ── Social links state ────────────────────────────────────────────────────
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
  const [socialLoading, setSocialLoading] = useState(true);
  const [editingPlatform, setEditingPlatform] = useState<SocialPlatform | null>(null);
  const [platformForm, setPlatformForm] = useState({ username: '', url: '' });
  const [savingSocial, setSavingSocial] = useState(false);
  const socialSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getToken().then(async (token) => {
      try {
        const res = await fetch('/api/vendor/social-links', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setSocialLinks(await res.json() as SocialLinks);
      } catch {}
      setSocialLoading(false);
    });
  }, [getToken]);

  const openSocialEdit = (platform: SocialPlatform) => {
    const existing = socialLinks[platform];
    setPlatformForm({ username: existing?.username ?? '', url: existing?.url ?? '' });
    setEditingPlatform(platform);
  };

  const handleSaveSocial = async () => {
    if (!editingPlatform) return;
    setSavingSocial(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/vendor/social-links', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [editingPlatform]: { username: platformForm.username.trim() || undefined, url: platformForm.url.trim() } }),
      });
      if (res.ok) {
        setSocialLinks(await res.json() as SocialLinks);
        setEditingPlatform(null);
        toast.success('تم حفظ الرابط');
      } else {
        toast.error('فشل الحفظ');
      }
    } catch { toast.error('خطأ في الاتصال'); }
    setSavingSocial(false);
  };

  const handleDeleteSocial = async (platform: SocialPlatform) => {
    try {
      const token = await getToken();
      const res = await fetch(`/api/vendor/social-links/${platform}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) { setSocialLinks(await res.json() as SocialLinks); toast.success('تم حذف الرابط'); }
    } catch {}
    setEditingPlatform(null);
  };
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoImgLoaded, setLogoImgLoaded] = useState(false);
  const [lightboxImgLoaded, setLightboxImgLoaded] = useState(false);
  const [editData, setEditData] = useState({ businessName: '', phone: '', address: '', description: '', governorate: '', city: '', logoUrl: '' });
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  const GOVERNORATES = ['إدلب','دمشق','ريف دمشق','حلب','حمص','حماة','اللاذقية','طرطوس','دير الزور','الرقة','الحسكة','درعا','السويداء','القنيطرة'];
  const [govOpen, setGovOpen] = useState(false);
  const [logoViewOpen, setLogoViewOpen] = useState(false);

  const { data: vendorData, isLoading: loading, isError: profileError, refetch: loadData } = useQuery({
    queryKey: ['vendor-profile'],
    queryFn: async () => {
      const token = await getToken();
      const h = { Authorization: `Bearer ${token}` };
      const [profileRes, statsRes] = await Promise.all([
        fetch('/api/vendor/profile', { headers: h }),
        fetch('/api/vendor/stats', { headers: h }),
      ]);
      if (profileRes.status === 403) return { notVendor: true as const, profile: null as VendorProfile | null, stats: null as VendorStats | null };
      if (!profileRes.ok) throw new Error(`vendor_profile_fetch_failed:${profileRes.status}`);
      const profile = await profileRes.json() as VendorProfile;
      const stats   = statsRes.ok ? await statsRes.json() as VendorStats : null;
      return { notVendor: false as const, profile, stats };
    },
    staleTime: 30_000,
  });

  const profile  = vendorData?.profile  ?? null;
  const stats    = vendorData?.stats    ?? null;
  const notVendor = vendorData?.notVendor ?? false;

  const [prevEditProfile, setPrevEditProfile] = useState<VendorProfile | null>(null);
  if (profile !== prevEditProfile) {
    setPrevEditProfile(profile);
    if (profile && !editing) {
      setEditData({ businessName: profile.businessName || '', phone: profile.phone || '', address: profile.address || '', description: profile.description || '', governorate: profile.governorate || '', city: profile.city || '', logoUrl: profile.logoUrl || '' });
    }
  }

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    setLogoImgLoaded(false);
    try {
      const reader = new FileReader();
      reader.onload = async ev => {
        const dataUrl = ev.target?.result as string;
        try {
          const token = await getToken();
          const res = await fetch('/api/profile/avatar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ dataUrl }),
          });
          if (res.ok) {
            const { url } = await res.json() as { url: string };
            setEditData(d => ({ ...d, logoUrl: url }));
            setLogoImgLoaded(false);
            void loadData();
            toast.success('تم رفع الصورة');
          } else {
            const err = await res.json().catch(() => ({})) as { error?: string };
            toast.error(err.error ?? 'فشل رفع الصورة');
          }
        } catch {
          toast.error('خطأ في رفع الصورة');
        }
        setUploadingLogo(false);
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error('خطأ في قراءة الصورة');
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/vendor/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(editData),
      });
      if (res.ok) {
        toast.success('تم تحديث الملف الشخصي');
        setEditing(false);
        void loadData();
      } else {
        const err = await res.json().catch(() => ({})) as { error?: string };
        toast.error(err.error ?? 'فشل الحفظ');
      }
    } catch { toast.error('خطأ في الاتصال'); }
    setSaving(false);
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3" dir="rtl">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">جاري التحميل...</p>
    </div>
  );

  if (profileError) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <AlertCircle className="w-12 h-12 text-red-400" />
      <h2 className="font-black text-lg">تعذّر تحميل الملف الشخصي</h2>
      <p className="text-sm text-muted-foreground">تحقق من اتصالك بالإنترنت وأعد المحاولة</p>
      <Button onClick={() => void loadData()} variant="outline" className="rounded-2xl font-bold flex items-center gap-2">
        <AlertCircle className="w-4 h-4" /> إعادة المحاولة
      </Button>
    </div>
  );

  if (notVendor) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center" dir="rtl">
      <Shield className="w-12 h-12 text-amber-500" />
      <h2 className="font-black text-lg">غير مصرح لك بالوصول</h2>
      <Button onClick={() => navigate('/app/membership')} className="rounded-2xl font-bold">اطلب العضوية</Button>
    </div>
  );

  return (
    <>
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 pb-10" dir="rtl">

      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <button type="button" onClick={() => navigate('/app/vendor')} className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-black">الملف الشخصي للنشاط</h1>
      </div>

      {/* Logo + name banner */}
      <Card className="border-none shadow-sm">
        <div className="h-20 bg-gradient-to-br from-primary to-primary/70 overflow-hidden" />
        <CardContent className="p-4 flex flex-col gap-3 relative">
          <div className="absolute -top-10 right-4">
            <div className="relative">
              {(editData.logoUrl || profile?.logoUrl) ? (
                <div className="relative w-20 h-20">
                  {!logoImgLoaded && (
                    <div className="absolute inset-0 rounded-2xl bg-primary/10 border-4 border-card flex items-center justify-center z-10">
                      <Loader2 className="w-6 h-6 text-primary animate-spin" />
                    </div>
                  )}
                  <img
                    src={editData.logoUrl || profile?.logoUrl}
                    alt="Logo"
                    className={`w-20 h-20 rounded-2xl object-cover border-4 border-card shadow-lg cursor-pointer hover:opacity-90 transition-all duration-200 ${logoImgLoaded ? "opacity-100" : "opacity-0"}`}
                    onClick={() => !editing && setLogoViewOpen(true)}
                    title={editing ? undefined : 'عرض الصورة'}
                    onLoad={() => setLogoImgLoaded(true)}
                    onError={() => setLogoImgLoaded(true)}
                  />
                </div>
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-primary/10 border-4 border-card shadow-lg flex items-center justify-center">
                  <Building2 className="w-10 h-10 text-primary" />
                </div>
              )}
              <button type="button"
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadingLogo}
                className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-white dark:bg-card flex items-center justify-center shadow-md border border-border hover:bg-secondary transition-colors disabled:opacity-60"
                title="تغيير الشعار"
              >
                {uploadingLogo ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> : <Camera className="w-3.5 h-3.5 text-foreground/70" />}
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void handleLogoUpload(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="pt-10 flex items-start justify-between" dir="rtl">
            <div>
              <div className="flex items-center gap-0.5" dir="rtl">
                <h2 className="font-black text-base text-blue-600 dark:text-blue-400">{profile?.businessName}</h2>
                <VendorBadge badgeType={profile?.badge_type} isGolden={profile?.isGolden} size={20} />
              </div>
              <p className="text-[13px] font-bold text-foreground/80 dark:text-foreground/70 mt-0.5">
                {CATEGORIES[profile?.category ?? ''] ?? profile?.category}
              </p>
            </div>
          </div>

          <TrustMeter score={stats?.trustScore ?? 50} />
        </CardContent>
      </Card>

      {/* Business info */}
      <Card className="border-none shadow-sm">
        <CardContent className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">معلومات النشاط</h3>
            {editing ? (
              <div className="flex gap-2">
                <button type="button" onClick={() => { setEditing(false); setGovOpen(false); if (profile) setEditData({ businessName: profile.businessName || '', phone: profile.phone || '', address: profile.address || '', description: profile.description || '', governorate: profile.governorate || '', city: profile.city || '', logoUrl: profile.logoUrl || '' }); }}
                  className="flex items-center gap-1 text-xs font-bold text-red-500 hover:opacity-70 transition-opacity">
                  إلغاء
                </button>
                <button type="button" onClick={handleSave} disabled={saving}
                  className="flex items-center gap-1 text-xs font-bold text-green-600 hover:opacity-70 transition-opacity disabled:opacity-60">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />} حفظ
                </button>
              </div>
            ) : (
              <button type="button"
                onClick={() => setEditing(true)}
                className="flex items-center gap-1 text-xs font-bold text-primary hover:opacity-70 transition-opacity"
              >
                <Edit3 className="w-3.5 h-3.5" /> تعديل
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {/* Business name */}
            <div className="flex items-center gap-2 text-sm">
              <Store className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              {editing ? (
                <Input value={editData.businessName} onChange={e => setEditData(d => ({ ...d, businessName: e.target.value }))} className="h-9 flex-1" placeholder="اسم النشاط التجاري" />
              ) : (
                <span className="font-bold">{profile?.businessName}</span>
              )}
            </div>

            {/* Phone */}
            <div className="flex items-center gap-2 text-sm">
              <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              {editing ? (
                <Input value={editData.phone} onChange={e => setEditData(d => ({ ...d, phone: e.target.value }))} className="h-9 flex-1" dir="ltr" placeholder="+963..." />
              ) : profile?.phone ? (
                <div className="flex items-center gap-1.5">
                  <a href={`tel:${profile.phone}`} className="text-primary font-bold" dir="ltr">{profile.phone}</a>
                  <ChevronRight className="w-3.5 h-3.5 text-primary/50 flex-shrink-0" />
                </div>
              ) : (
                <span className="text-muted-foreground">لم يُضاف رقم هاتف</span>
              )}
            </div>

            {/* Governorate + city */}
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              {editing ? (
                <div className="flex-1 flex flex-col gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setGovOpen(v => !v)}
                      className="w-full flex items-center justify-between border border-border rounded-xl px-3 py-2 text-sm bg-background text-right"
                    >
                      <span className={editData.governorate ? 'text-foreground' : 'text-muted-foreground'}>
                        {editData.governorate || 'اختر المحافظة'}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${govOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {govOpen && (
                      <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-card border border-border rounded-xl shadow-xl overflow-hidden">
                        <div className="max-h-40 overflow-y-auto py-1">
                          {GOVERNORATES.map(g => (
                            <button key={g} type="button"
                              onClick={() => { setEditData(d => ({ ...d, governorate: g })); setGovOpen(false); }}
                              className={`w-full text-right px-4 py-2 text-sm transition-colors hover:bg-secondary ${editData.governorate === g ? 'bg-primary/10 text-primary font-bold' : ''}`}
                            >{g}</button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <Input value={editData.city} onChange={e => setEditData(d => ({ ...d, city: e.target.value }))} className="h-9" placeholder="المدينة / الحي" />
                </div>
              ) : (
                <span className="font-bold">{profile?.governorate}{profile?.city ? ` — ${profile.city}` : ''}</span>
              )}
            </div>

            {/* Address */}
            <div className="flex items-center gap-2 text-sm">
              <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              {editing ? (
                <Input value={editData.address} onChange={e => setEditData(d => ({ ...d, address: e.target.value }))} className="h-9 flex-1" placeholder="الحي، الشارع، رقم المحل..." />
              ) : profile?.address ? (
                <span className="font-bold">{profile.address}</span>
              ) : (
                <span className="text-muted-foreground">لم يُضاف عنوان تفصيلي</span>
              )}
            </div>

            {/* Description */}
            <div className="flex items-start gap-2 text-sm">
              <Edit3 className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              {editing ? (
                <Input value={editData.description} onChange={e => setEditData(d => ({ ...d, description: e.target.value }))} className="h-9 flex-1" placeholder="وصف مختصر عن نشاطك..." />
              ) : profile?.description ? (
                <p className="text-xs text-muted-foreground leading-relaxed">{profile.description}</p>
              ) : (
                <span className="text-xs text-muted-foreground">لا يوجد وصف للنشاط</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Social media card */}
      <Card className="border-none shadow-sm">
        <CardContent className="p-4 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-primary flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm">ربط وسائل التواصل الاجتماعي</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">أضف روابط حساباتك على وسائل التواصل الاجتماعي</p>
            </div>
          </div>

          {socialLoading ? (
            <div className="flex gap-4 justify-center py-2">
              {[1,2,3,4,5].map(i => <div key={i} className="w-11 h-11 rounded-2xl bg-secondary animate-pulse" />)}
            </div>
          ) : (
            <SocialIconsGrid socialLinks={socialLinks} openSocialEdit={openSocialEdit} />
          )}
        </CardContent>
      </Card>

    </motion.div>

    {/* Social media edit sheet */}
    <AnimatePresence>
      {editingPlatform && (
        <motion.div className="fixed inset-0 z-[200] flex items-end justify-center"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => !savingSocial && setEditingPlatform(null)} />
          <motion.div
            ref={socialSheetRef}
            className="relative w-full max-w-sm bg-card rounded-t-3xl p-6 pb-8 flex flex-col gap-4 shadow-2xl"
            initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
          >
            <div className="flex items-center gap-3 mb-1">
              {(() => {
                const p = SOCIAL_PLATFORMS.find(x => x.id === editingPlatform)!;
                return (
                  <>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: p.color + '22' }}>
                      <span style={{ color: p.color }}><SocialIcon platform={editingPlatform} size={20} /></span>
                    </div>
                    <div className="flex-1">
                      <p className="font-black text-sm">{p.label}</p>
                      <p className="text-[11px] text-muted-foreground">{p.urlHint}</p>
                    </div>
                  </>
                );
              })()}
              <button type="button" onClick={() => setEditingPlatform(null)}
                className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">
                  {editingPlatform === 'whatsapp' ? 'اسم المستخدم أو رقم الهاتف (اختياري)' : 'اسم المستخدم (اختياري)'}
                </label>
                <input
                  value={platformForm.username}
                  onChange={e => setPlatformForm(d => ({ ...d, username: e.target.value }))}
                  placeholder={SOCIAL_PLATFORMS.find(p => p.id === editingPlatform)?.placeholder ?? ''}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-secondary/30 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">رابط الحساب <span className="text-red-500">*</span></label>
                <input
                  value={platformForm.url}
                  onChange={e => setPlatformForm(d => ({ ...d, url: e.target.value }))}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl border border-border bg-secondary/30 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-1">
              {socialLinks[editingPlatform] && (
                <button type="button"
                  onClick={() => void handleDeleteSocial(editingPlatform)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-500 font-bold text-sm transition-colors hover:bg-red-100 dark:hover:bg-red-900/30"
                >
                  <Trash className="w-4 h-4" /> حذف
                </button>
              )}
              <button type="button"
                onClick={() => void handleSaveSocial()}
                disabled={savingSocial || !platformForm.url.trim()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-primary text-primary-foreground font-black text-sm disabled:opacity-60 transition-opacity"
              >
                {savingSocial ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                حفظ الرابط
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Logo preview lightbox */}
    {logoViewOpen && (editData.logoUrl || profile?.logoUrl) && (
      <div
        className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm"
        onClick={() => setLogoViewOpen(false)}
      >
        <div className="relative max-w-[90vw] max-h-[90vh] flex flex-col items-center gap-3" onClick={e => e.stopPropagation()}>
          <div className="relative">
            {!lightboxImgLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-2xl z-10 min-w-[120px] min-h-[120px]">
                <Loader2 className="w-10 h-10 text-white animate-spin" />
              </div>
            )}
            <img
              src={editData.logoUrl || profile?.logoUrl}
              alt="شعار النشاط"
              className={`max-w-[80vw] max-h-[80vh] rounded-2xl object-contain shadow-2xl border-2 border-white/20 transition-opacity duration-300 ${lightboxImgLoaded ? "opacity-100" : "opacity-0"}`}
              onLoad={() => setLightboxImgLoaded(true)}
              onError={() => setLightboxImgLoaded(true)}
            />
          </div>
          <button type="button"
            onClick={() => setLogoViewOpen(false)}
            className="absolute -top-3 -left-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center text-lg hover:bg-black/80 transition-colors"
          >
            ×
          </button>
          <div className="flex gap-2 w-full">
            <button type="button"
              onClick={() => { setLogoViewOpen(false); logoInputRef.current?.click(); }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold transition-colors backdrop-blur-sm"
            >
              <Camera className="w-4 h-4" /> تغيير الشعار
            </button>
            <button type="button"
              onClick={() => {
                setLogoViewOpen(false);
                setEditData(d => ({ ...d, logoUrl: '' }));
                void (async () => {
                  try {
                    const token = await getToken();
                    const res = await fetch('/api/vendor/profile', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ ...editData, logoUrl: '' }),
                    });
                    if (res.ok) { toast.success('تم حذف الشعار'); void loadData(); }
                    else toast.error('فشل حذف الشعار');
                  } catch { toast.error('خطأ في الاتصال'); }
                })();
              }}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-red-500/70 hover:bg-red-500/90 text-white text-sm font-bold transition-colors backdrop-blur-sm"
            >
              <Trash2 className="w-4 h-4" /> حذف الشعار
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
