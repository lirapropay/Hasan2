import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Send, Bell, Trash2, RefreshCw, LogIn, Edit3, X, Users,
  AlertTriangle, TrendingUp, Settings, Eye, EyeOff, DollarSign, Star,
  Check, UserCheck, FileX, Building2, User, CheckCircle2, XCircle, Plus, Loader2,
  Phone, Mail, MapPin, Ban, Search, Activity, Globe, Database, Save,
  LayoutDashboard, Clock, BarChart2, ChevronDown, ChevronRight,
  ChevronUp, ChevronLeft, CalendarDays, Hash, Info, Wifi, BadgeCheck,
  ShieldCheck, MessageCircle, AlertOctagon, Coins as CoinsIcon, Tag, Timer, Mic,
  Image as ImageIcon, Paperclip, LifeBuoy, TicketCheck, Flag,
  ThumbsUp, ThumbsDown, UserX, Smartphone,
  PersonStanding, Store, Inbox, ClipboardList, ClipboardCheck,
  Megaphone, Radio, Camera, CheckSquare, Download, Video, UploadCloud, Power,
} from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useGetExchangeRates, useGetGoldPrices } from '@workspace/api-client-react';
import { AdminBadge, RainbowBadge, GoldenBadge, BlueBadge, ChatBadge, VendorBadge } from '@/components/golden-badge';
import { useQuery, useQueryClient } from '@tanstack/react-query';

// ─── Constants ────────────────────────────────────────────────────────────────

const ADMIN_TOKEN_KEY = 'syp-admin-token';
const DEFAULT_TOKEN = 'SYRSYP2026ADMIN';
const MAIN_CURRENCIES = ['USD', 'EUR', 'TRY', 'GBP', 'SAR', 'AED', 'EGP', 'IQD', 'KWD', 'QAR', 'JOD', 'LBP'];
const CURRENCY_NAMES: Record<string, string> = {
  USD: 'دولار أمريكي', EUR: 'يورو', TRY: 'ليرة تركية', GBP: 'جنيه إسترليني',
  SAR: 'ريال سعودي', AED: 'درهم إماراتي', EGP: 'جنيه مصري', IQD: 'دينار عراقي',
  KWD: 'دينار كويتي', QAR: 'ريال قطري', JOD: 'دينار أردني', LBP: 'ليرة لبنانية',
};

const TABS = [
  { id: 'dashboard', label: 'لوحة', icon: LayoutDashboard },
  { id: 'analytics', label: 'التحليلات', icon: BarChart2 },
  { id: 'users', label: 'المستخدمون', icon: Users },
  { id: 'vendors', label: 'التجار', icon: Building2 },
  { id: 'categories', label: 'الفئات', icon: Tag },
  { id: 'applications', label: 'الطلبات', icon: FileX },
  { id: 'requests', label: 'الحذف/التوثيق', icon: Trash2 },
  { id: 'support', label: 'الدعم', icon: MessageCircle },
  { id: 'tickets', label: 'التذاكر', icon: LifeBuoy },
  { id: 'notifications', label: 'الإشعارات', icon: Bell },
  { id: 'errors', label: 'الأخطاء', icon: AlertOctagon },
  { id: 'system', label: 'النظام', icon: Settings },
  { id: 'suspicious', label: 'مشبوه', icon: AlertTriangle },
  { id: 'intro-video', label: 'فيديو المقدمة', icon: Video },
];

const VENDOR_CATEGORIES_AR: Record<string, string> = {
  currency: 'العملات والصرافة', gold: 'الذهب والمجوهرات', fuel: 'المحروقات',
  construction: 'مواد البناء', agriculture: 'المحاصيل الزراعية', vegetables: 'الخضار والفواكه',
  food: 'المواد الغذائية', feed: 'الأعلاف والثروة الحيوانية', meat: 'اللحوم',
  oils: 'الزيوت', transport: 'النقل والشحن',
  electronics: 'الأجهزة والإلكترونيات',
};

const APP_CATEGORIES = [
  { id: 'currency', label: 'العملات والصرافة' }, { id: 'gold', label: 'الذهب والمجوهرات' },
  { id: 'fuel', label: 'المحروقات' }, { id: 'construction', label: 'مواد البناء' },
  { id: 'agriculture', label: 'المحاصيل الزراعية' }, { id: 'vegetables', label: 'الخضار والفواكه' },
  { id: 'food', label: 'المواد الغذائية' }, { id: 'feed', label: 'الأعلاف والثروة الحيوانية' },
  { id: 'meat', label: 'اللحوم' }, { id: 'oils', label: 'الزيوت' },
  { id: 'transport', label: 'النقل والشحن' }, { id: 'electronics', label: 'الأجهزة والإلكترونيات' },
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface AdminStats {
  totalUsers: number;
  privateUsers: number;
  providers: number;
  bannedUsers: number;
  activeUsers: number;
  pendingRequests: number;
  handledRequests: number;
  totalVisits: number;
  todayVisits: number;
}

interface RegisteredUser {
  id: string;
  walletId: string;
  supabaseId?: string;
  accountType: 'private' | 'provider';
  isVendor?: boolean;
  ispType?: string;
  fullName?: string;
  businessName?: string;
  fatherName?: string;
  gender?: string;
  address?: string;
  phone?: string;
  email?: string;
  dob?: string;
  province?: string;
  city?: string;
  coverageAreas?: string[];
  registeredAt: string;
  lastSeen?: string;
  hasPIN?: boolean;
  banned?: boolean;
  banReason?: string;
  bannedAt?: string;
  restricted?: boolean;
  restrictedUntil?: string;
  softDeleted?: boolean;
  deletedAt?: string | null;
  permanentlyDeleted?: boolean;
  permanentlyDeletedAt?: string;
  profilePhoto?: string | null;
  lastIp?: string | null;
  lastDevice?: string | null;
  lastBrowser?: string | null;
  lastOs?: string | null;
  lastSeenVia?: string | null;
  hasPushSubscription?: boolean;
}

interface DeletionRequest {
  id: string;
  walletId?: string;
  fullName?: string;
  email?: string;
  accountType?: string;
  reason?: string;
  status: 'pending' | 'handled' | 'rejected';
  requestedAt: string;
  handledAt?: string;
}

interface BuySellOverride {
  code: string;
  buyPrice?: number;
  sellPrice?: number;
  updatedAt?: string;
}

interface SypNotification {
  id: number;
  title: string;
  body: string;
  type: string;
  sender?: string;
  recipient?: 'all' | 'specific';
  targetName?: string;
  targetWalletId?: string;
  createdAt: string;
}

interface VerifyRequest {
  id: string;
  supabaseId: string;
  lphId: string;
  fullName: string;
  email: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: string;
}

interface LoggedErrorOccurrence {
  id: string;
  ts: string;
  message: string;
  stack?: string;
  context?: string;
}

interface LoggedError {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  page?: string;
  url: string;
  message: string;
  stack?: string;
  meta?: unknown;
  status: 'new' | 'investigating' | 'resolved';
  autoResolved?: boolean;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
  count: number;
  occurrences: LoggedErrorOccurrence[];
}

const GOVERNORATES = ['إدلب','دمشق','ريف دمشق','حلب','حمص','حماة','اللاذقية','طرطوس','دير الزور','الرقة','الحسكة','درعا','السويداء','القنيطرة'];

// ─── Notification Templates ────────────────────────────────────────────────────
const NOTIF_TEMPLATES_KEY = 'syp-admin-notif-templates';

interface NotifTemplate { title: string; body: string; }
interface NotifTemplates {
  sender: 'LiraPro' | 'فريق LiraPro';
  vendorApproved: NotifTemplate;
  vendorRejected: NotifTemplate;
  vendorDeleted: NotifTemplate;
  deletionApproved: NotifTemplate;
  deletionRejected: NotifTemplate;
  verifyApproved: NotifTemplate;
  verifyRejected: NotifTemplate;
}

interface AutoNotifTemplates {
  accountRestrict: NotifTemplate;
  accountUnrestrict: NotifTemplate;
  accountSuspend: NotifTemplate;
  accountRestore: NotifTemplate;
  verifyRequestApproved: NotifTemplate;
  verifyRequestRejected: NotifTemplate;
  supportReply: NotifTemplate;
  vendorBanned: NotifTemplate;
  vendorActivated: NotifTemplate;
  vendorRestrict: NotifTemplate;
  vendorUnrestrict: NotifTemplate;
}

const DEFAULT_NOTIF_TEMPLATES: NotifTemplates = {
  sender: 'LiraPro',
  vendorApproved: {
    title: 'تم قبول طلبك ✅',
    body: 'مرحباً! تم قبول طلب انضمامك كتاجر في منصة LiraPro.',
  },
  vendorRejected: {
    title: 'بشأن طلب انضمامك',
    body: 'شكراً لتقديمك. نأسف، لم تكتمل متطلبات القبول في هذه المرة.',
  },
  vendorDeleted: {
    title: 'تم حذف حساب التاجر',
    body: 'تم حذف حسابك التجاري من منصة LiraPro. للاستفسار تواصل مع فريق الدعم.',
  },
  deletionApproved: {
    title: 'تم قبول طلب الحذف',
    body: 'تم معالجة طلب حذف حسابك بنجاح. شكراً لاستخدامك منصة LiraPro.',
  },
  deletionRejected: {
    title: 'بشأن طلب حذف حسابك',
    body: 'تم مراجعة طلب حذف حسابك ورفضه. حسابك لا يزال نشطاً. للاستفسار تواصل معنا.',
  },
  verifyApproved: {
    title: 'تم توثيق حسابك ✓',
    body: 'تهانينا! تم قبول طلب توثيق حسابك. ستظهر علامة التوثيق بجانب اسمك الآن.',
  },
  verifyRejected: {
    title: 'بشأن طلب التوثيق',
    body: 'تم مراجعة طلب التوثيق الخاص بك ورفضه في هذه المرحلة. يمكنك إعادة التقديم لاحقاً.',
  },
};

const DEFAULT_AUTO_TEMPLATES: AutoNotifTemplates = {
  accountRestrict: {
    title: 'تم تقييد حسابك لمدة {days} يوم',
    body: 'تم تقييد حسابك على منصة LiraPro مؤقتاً لمدة {days} يوماً. {reason}للاستفسار تواصل مع الدعم.',
  },
  accountUnrestrict: {
    title: 'تم رفع التقييد عن حسابك ✓',
    body: 'تم رفع التقييد عن حسابك على منصة LiraPro. يمكنك الآن استخدام جميع مزايا المنصة بشكل طبيعي.',
  },
  accountSuspend: {
    title: 'تم تعليق حسابك',
    body: 'تم تعليق حسابك على منصة LiraPro. {reason}تواصل مع فريق الدعم للمزيد من المعلومات.',
  },
  accountRestore: {
    title: 'تم استرجاع حسابك ✓',
    body: 'تم استرجاع حسابك على منصة LiraPro بنجاح. يمكنك الآن تسجيل الدخول واستخدام جميع الخدمات.',
  },
  verifyRequestApproved: {
    title: 'تم قبول طلب التحقق ✓',
    body: 'تهانينا! تم التحقق من هويتك بنجاح.',
  },
  verifyRequestRejected: {
    title: 'تم رفض طلب التحقق',
    body: 'تم رفض طلب التحقق. يرجى مراجعة البيانات وإعادة المحاولة.',
  },
  supportReply: {
    title: 'رد جديد من فريق الدعم',
    body: 'لديك رد جديد من فريق دعم LiraPro على محادثتك. اضغط للاطلاع على الرد.',
  },
  vendorBanned: {
    title: 'تم إيقاف حسابك التجاري',
    body: 'تم إيقاف حساب {businessName} على منصة LiraPro مؤقتاً من قِبَل الإدارة. للاستفسار تواصل مع فريق الدعم.',
  },
  vendorActivated: {
    title: 'تم تفعيل حسابك التجاري ✓',
    body: 'أهلاً! تم إعادة تفعيل حساب {businessName} على منصة LiraPro. يمكنك الآن رفع أسعارك ومزاولة نشاطك التجاري بشكل طبيعي.',
  },
  vendorRestrict: {
    title: 'تم تقييد حسابك التجاري لمدة {days} يوم',
    body: 'تم تقييد حساب {businessName} على منصة LiraPro مؤقتاً لمدة {days} يوماً. {reason}للاستفسار تواصل مع فريق الدعم.',
  },
  vendorUnrestrict: {
    title: 'تم رفع التقييد عن حسابك التجاري ✓',
    body: 'تم رفع التقييد عن حساب {businessName} على منصة LiraPro. يمكنك الآن مزاولة نشاطك التجاري بشكل طبيعي.',
  },
};

function loadNotifTemplates(): NotifTemplates {
  try {
    const stored = localStorage.getItem(NOTIF_TEMPLATES_KEY);
    if (!stored) return DEFAULT_NOTIF_TEMPLATES;
    return { ...DEFAULT_NOTIF_TEMPLATES, ...(JSON.parse(stored) as Partial<NotifTemplates>) };
  } catch {
    return DEFAULT_NOTIF_TEMPLATES;
  }
}

// ─── AdminSelect ──────────────────────────────────────────────────────────────

function AdminSelect({ value, onChange, options, placeholder, className }: {
  value: string;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className={`relative ${className ?? ''}`} style={{ isolation: 'isolate' }}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all hover:bg-secondary/30"
      >
        <span className={selected ? 'text-foreground font-medium' : 'text-muted-foreground text-sm'}>
          {selected ? selected.label : (placeholder ?? 'اختر...')}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform flex-shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.12 }}
            className="absolute top-full mt-1 w-full bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
            style={{ zIndex: 9999 }}
          >
            <div className="max-h-64 overflow-y-auto py-1">
              {options.map(o => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`w-full text-right px-4 py-2.5 text-sm transition-colors hover:bg-secondary/60 ${
                    value === o.value ? 'bg-primary/10 text-primary font-bold' : 'text-foreground'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m} د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h} س`;
  const d = Math.floor(h / 24);
  return `منذ ${d} يوم`;
}

function StatCard({ label, value, icon: Icon, color, sub, onClick }: { label: string; value: string | number; icon: React.ElementType; color: string; sub?: string; onClick?: () => void }) {
  return (
    <Card
      className={`border-none shadow-md overflow-hidden ${onClick ? 'cursor-pointer transition-transform active:scale-95 hover:shadow-lg' : ''}`}
      onClick={onClick}
    >
      <CardContent className="p-0">
        <div className="p-4 flex flex-col gap-1" style={{ background: color + '12' }}>
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: color + '20' }}>
              <Icon className="w-4.5 h-4.5" style={{ color, width: 18, height: 18 }} />
            </div>
            <span className="text-[10px] text-foreground/50 dark:text-white/50">{label}</span>
          </div>
          <p className="text-2xl font-black mt-1" style={{ color }}>{value}</p>
          {sub && <p className="text-[10px] text-foreground/50 dark:text-white/50">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Login Gate ───────────────────────────────────────────────────────────────

function LoginGate({ onLogin }: { onLogin: (token: string) => void }) {
  const [token, setToken] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!token.trim()) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { 'X-Admin-Token': token.trim() },
      });
      if (res.ok) {
        sessionStorage.setItem(ADMIN_TOKEN_KEY, token.trim());
        onLogin(token.trim());
      } else {
        setError('كلمة السر غير صحيحة');
      }
    } catch {
      setError('خطأ في الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary to-primary/80" dir="rtl">
      <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-3xl bg-white/20 flex items-center justify-center mx-auto mb-4 shadow-2xl">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white">لوحة التحكم</h1>
          <p className="text-white/60 text-sm mt-1">LiraPro Admin Panel</p>
        </div>
        <Card className="border-none shadow-2xl">
          <CardContent className="p-6 flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-foreground/60 mb-2 block">كلمة سر المدير</label>
              <div className="relative">
                <Input type={show ? 'text' : 'password'} value={token}
                  onChange={e => setToken(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && void handleLogin()}
                  placeholder="أدخل كلمة السر..."
                  className="h-12 text-center text-lg font-bold tracking-widest" />
                <button type="button" onClick={() => setShow(s => !s)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <AnimatePresence>
                {error && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="text-xs text-destructive mt-1 font-medium">{error}</motion.p>
                )}
              </AnimatePresence>
            </div>
            <Button onClick={() => void handleLogin()} disabled={loading || !token.trim()} className="h-12 font-bold text-base gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <LogIn className="w-5 h-5" />}
              {loading ? 'جاري التحقق...' : 'دخول'}
            </Button>
            <p className="text-[11px] text-muted-foreground text-center">
              للحصول على كلمة السر تواصل مع مسؤول النظام
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

// ─── Support Ticket Types + Helpers ───────────────────────────────────────────

interface SupportTicketAdmin {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  subject: string;
  createdAt: string | number;
  updatedAt?: string;
  status: 'open' | 'in_progress' | 'closed';
  closedAt?: string | number;
  closedNote?: string;
  closedBy?: string;
  lastMessageAt?: string;
  messageCount?: number;
  unreadAdmin?: number;
  priority?: 'low' | 'normal' | 'high';
}

function getAdminToken(): string {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
}

async function fetchAdminTickets(): Promise<SupportTicketAdmin[]> {
  try {
    const res = await fetch('/api/support/tickets', {
      headers: { 'X-Admin-Token': getAdminToken() },
    });
    if (!res.ok) return [];
    return (await res.json()) as SupportTicketAdmin[];
  } catch { return []; }
}

async function closeAdminTicket(id: string, note?: string): Promise<void> {
  try {
    await fetch(`/api/support/tickets/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': getAdminToken() },
      body: JSON.stringify({ status: 'closed', closedNote: note, closedBy: 'فريق دعم LiraPro' }),
    });
  } catch {}
}

async function deleteAdminTicket(id: string): Promise<void> {
  try {
    await fetch(`/api/support/tickets/${id}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Token': getAdminToken() },
    });
  } catch {}
}

async function bulkDeleteAdminTickets(ids: string[]): Promise<void> {
  try {
    await fetch('/api/support/tickets/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': getAdminToken() },
      body: JSON.stringify({ ids }),
    });
  } catch {}
}

// ─── Admin Tickets Panel ───────────────────────────────────────────────────────

function AdminTicketsPanel({ onOpenConv, openConfirm }: { onOpenConv?: (userId: string) => void; openConfirm: (opts: { title: string; body: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean; alertOnly?: boolean; onConfirm?: () => void | Promise<void> }) => void }) {
  const { data: tickets = [], isFetching: loading, refetch } = useQuery({
    queryKey: ['admin-tickets'],
    queryFn: fetchAdminTickets,
    refetchInterval: 6000,
  });
  const refresh = refetch;
  const [selId, setSelId] = React.useState<string | null>(null);
  const [closeNote, setCloseNote] = React.useState('');
  const [filter, setFilter] = React.useState<'all' | 'open' | 'in_progress' | 'closed'>('all');
  const [selectedTicketIds, setSelectedTicketIds] = React.useState<Set<string>>(new Set());
  const [ticketSelectMode, setTicketSelectMode] = React.useState(false);

  const _selTicket = selId ? tickets.find(t => t.id === selId) ?? null : null;

  const filtered = tickets.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'open') return t.status === 'open' || t.status === 'in_progress';
    return t.status === filter;
  });

  const openCount = tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
  const unreadCount = tickets.reduce((s, t) => s + (t.unreadAdmin ?? 0), 0);

  const handleClose = async () => {
    if (!selId) return;
    await closeAdminTicket(selId, closeNote.trim() || undefined);
    setCloseNote('');
    setSelId(null);
    void refresh();
  };

  const bulkDeleteTickets = async () => {
    const ids = [...selectedTicketIds];
    await bulkDeleteAdminTickets(ids);
    setSelectedTicketIds(new Set());
    setTicketSelectMode(false);
    setSelId(null);
    void refresh();
  };

  const getStatusLabel = (status: string) => {
    if (status === 'open') return 'مفتوحة';
    if (status === 'in_progress') return 'قيد المعالجة';
    if (status === 'closed') return 'مغلقة';
    return status;
  };

  const getStatusColor = (status: string) => {
    if (status === 'open') return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
    if (status === 'in_progress') return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400';
  };

  const getDotColor = (status: string) => {
    if (status === 'open') return 'bg-green-500';
    if (status === 'in_progress') return 'bg-blue-500';
    return 'bg-gray-400';
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <Card className="border-border shadow-sm overflow-hidden">
        <div className="px-4 py-3 flex items-center gap-2 flex-wrap" style={{ background: '#0891b210' }}>
          <LifeBuoy className="w-4 h-4 flex-shrink-0" style={{ color: '#0891b2' }} />
          <span className="font-bold text-sm flex-1">تذاكر الدعم</span>
          {loading && <span className="text-[9px] text-muted-foreground">جاري التحميل...</span>}
          {openCount > 0 && !ticketSelectMode && (
            <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">{openCount} مفتوحة</span>
          )}
          {unreadCount > 0 && !ticketSelectMode && (
            <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">{unreadCount} غير مقروءة</span>
          )}
          {ticketSelectMode && selectedTicketIds.size > 0 && (
            <button type="button" onClick={() => openConfirm({ title: 'حذف التذاكر', body: `هل أنت متأكد من حذف ${selectedTicketIds.size} تذكرة؟ لا يمكن التراجع عن هذه العملية.`, confirmLabel: 'حذف', destructive: true, onConfirm: () => void bulkDeleteTickets() })}
              className="text-[9px] font-bold px-2.5 py-1 rounded-full bg-red-500 text-white flex items-center gap-1">
              <Trash2 className="w-2.5 h-2.5" /> حذف ({selectedTicketIds.size})
            </button>
          )}
          <button type="button" onClick={() => void refresh()} className="text-[9px] px-2 py-1 rounded-full bg-secondary/60 text-muted-foreground hover:bg-secondary flex items-center gap-1">
            <RefreshCw className="w-2.5 h-2.5" />
          </button>
          {ticketSelectMode && (
            <button type="button"
              onClick={() => setSelectedTicketIds(new Set(filtered.map(t => t.id)))}
              className="text-[9px] font-bold px-2.5 py-1 rounded-full bg-secondary/80 text-muted-foreground hover:bg-secondary transition-colors">
              الكل
            </button>
          )}
          <button type="button"
            onClick={() => { setTicketSelectMode(v => !v); setSelectedTicketIds(new Set()); setSelId(null); }}
            className={`text-[9px] font-bold px-2.5 py-1 rounded-full transition-colors ${ticketSelectMode ? 'bg-primary text-white' : 'bg-secondary/80 text-muted-foreground hover:bg-secondary'}`}
          >
            {ticketSelectMode ? 'إلغاء' : 'تحديد'}
          </button>
        </div>
        <CardContent className="p-3 flex gap-2">
          {(['all', 'open', 'closed'] as const).map(f => (
            <button type="button"
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${filter === f ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}
            >
              {f === 'all' ? 'الكل' : f === 'open' ? 'مفتوحة' : 'مغلقة'}
            </button>
          ))}
        </CardContent>
      </Card>

      {tickets.length === 0 && !loading ? (
        <div className="text-center py-10 text-muted-foreground text-sm">لا توجد تذاكر</div>
      ) : filtered.length === 0 && !loading ? (
        <div className="text-center py-10 text-muted-foreground text-sm">لا توجد تذاكر في هذه الفئة</div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map(ticket => (
            <Card
              key={ticket.id}
              onClick={() => ticketSelectMode
                ? setSelectedTicketIds(prev => { const next = new Set(prev); if (next.has(ticket.id)) next.delete(ticket.id); else next.add(ticket.id); return next; })
                : setSelId(selId === ticket.id ? null : ticket.id)}
              className={`border-border shadow-sm cursor-pointer transition-all ${
                ticketSelectMode && selectedTicketIds.has(ticket.id) ? 'ring-2 ring-primary bg-primary/5' : selId === ticket.id ? 'ring-2 ring-primary' : ''
              }`}
            >
              <CardContent className="p-3">
                <div className="flex items-start gap-3">
                  {ticketSelectMode
                    ? <div className={`w-4 h-4 rounded border-2 flex-shrink-0 mt-0.5 transition-colors ${selectedTicketIds.has(ticket.id) ? 'bg-primary border-primary' : 'border-muted-foreground/40'}`} />
                    : <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${getDotColor(ticket.status)}`} />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-xs font-black truncate">{ticket.userName}</span>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {(ticket.unreadAdmin ?? 0) > 0 && (
                          <span className="bg-red-500 text-white text-[8px] font-black px-1 py-0.5 rounded-full">{ticket.unreadAdmin}</span>
                        )}
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(ticket.createdAt).toLocaleDateString('ar-SY')}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2">{ticket.subject}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${getStatusColor(ticket.status)}`}>
                        {getStatusLabel(ticket.status)}
                      </span>
                      <span className="text-[9px] text-muted-foreground">#{ticket.id.slice(-8)}</span>
                      {(ticket.messageCount ?? 0) > 0 && (
                        <span className="text-[9px] text-muted-foreground">{ticket.messageCount} رسالة</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded actions */}
                <AnimatePresence>
                  {selId === ticket.id && ticket.status !== 'closed' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 pt-3 border-t border-border flex flex-col gap-2">
                        <input
                          value={closeNote}
                          onChange={e => setCloseNote(e.target.value)}
                          onClick={e => e.stopPropagation()}
                          placeholder="ملاحظة الإغلاق (اختياري)"
                          className="w-full text-sm px-3 py-2 rounded-xl border border-border bg-background outline-none focus:ring-1 focus:ring-primary"
                        />
                        {onOpenConv && (
                          <Button
                            size="sm"
                            onClick={e => { e.stopPropagation(); onOpenConv(ticket.userId); }}
                            className="w-full h-9 text-xs font-bold"
                            variant="outline"
                          >
                            <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                            فتح المحادثة
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={e => { e.stopPropagation(); void handleClose(); }}
                          className="w-full h-9 text-xs font-bold"
                          variant="destructive"
                        >
                          <TicketCheck className="w-3.5 h-3.5 ml-1.5" />
                          إغلاق التذكرة
                        </Button>
                      </div>
                    </motion.div>
                  )}
                  {selId === ticket.id && ticket.status === 'closed' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 pt-3 border-t border-border flex flex-col gap-2">
                        {ticket.closedNote && (
                          <p className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg px-3 py-2">
                            ملاحظة الإغلاق: {ticket.closedNote}
                          </p>
                        )}
                        {ticket.closedBy && (
                          <p className="text-[10px] text-muted-foreground">أُغلق بواسطة: {ticket.closedBy}</p>
                        )}
                        {onOpenConv && (
                          <Button
                            size="sm"
                            onClick={e => { e.stopPropagation(); onOpenConv(ticket.userId); }}
                            className="w-full h-9 text-xs font-bold"
                            variant="outline"
                          >
                            <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                            عرض المحادثة
                          </Button>
                        )}
                        <Button
                          size="sm"
                          onClick={e => { e.stopPropagation(); openConfirm({ title: 'حذف التذكرة', body: 'هل أنت متأكد من حذف هذه التذكرة؟ لا يمكن التراجع.', confirmLabel: 'حذف', destructive: true, onConfirm: () => void deleteAdminTicket(ticket.id).then(() => { setSelId(null); void refresh(); }) }); }}
                          className="w-full h-9 text-xs font-bold"
                          variant="ghost"
                        >
                          <Trash2 className="w-3.5 h-3.5 ml-1.5" />
                          حذف التذكرة
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Admin Support Panel Types + Helpers ─────────────────────────────────────

interface SupportMsgAdmin {
  id: string;
  role: 'user' | 'bot' | 'admin';
  text: string;
  timestamp: number;
  read?: boolean;
  attachment?: { type: 'image' | 'file' | 'voice'; name: string; duration?: number; audioUrl?: string; imageUrl?: string };
  agentName?: string;
  agentBadge?: 'cyberpunk' | 'legendary';
}

interface SupportConvAdmin {
  userId: string;
  userName: string;
  msgs: SupportMsgAdmin[];
  closedAt?: number;
  lastUpdated: number;
}

interface SupportAgent {
  id: string;
  name: string;
  badge: 'cyberpunk' | 'legendary';
}

const DEFAULT_AGENT: SupportAgent = { id: 'default', name: 'فريق دعم LiraPro', badge: 'cyberpunk' };
const AGENTS_KEY = 'syp-support-agents';
const ACTIVE_AGENT_KEY = 'syp-support-active-agent';

function getAgents(): SupportAgent[] {
  try { return [DEFAULT_AGENT, ...JSON.parse(localStorage.getItem(AGENTS_KEY) ?? '[]')]; }
  catch { return [DEFAULT_AGENT]; }
}
function saveAgentsData(agents: SupportAgent[]) {
  localStorage.setItem(AGENTS_KEY, JSON.stringify(agents.filter(a => a.id !== 'default')));
}
function getAllConvsLocal(): SupportConvAdmin[] {
  const convs: SupportConvAdmin[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('syp-conv-')) {
      try { convs.push(JSON.parse(localStorage.getItem(key)!) as SupportConvAdmin); } catch {}
    }
  }
  return convs.sort((a, b) => b.lastUpdated - a.lastUpdated);
}

async function fetchConvsFromServer(token: string): Promise<SupportConvAdmin[]> {
  try {
    const res = await fetch('/api/support/convs', { headers: { 'X-Admin-Token': token } });
    if (res.ok) return (await res.json()) as SupportConvAdmin[];
  } catch {}
  return [];
}

async function syncConvToServer(conv: SupportConvAdmin, adminToken: string, notifyUser = false): Promise<void> {
  try {
    await fetch('/api/support/convs/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify(notifyUser ? { ...conv, _notifyUser: true } : conv),
    });
  } catch {}
}

function AgentBadgePill({ agent }: { agent: SupportAgent }) {
  return (
    <span className="flex items-center gap-1">
      {agent.badge === 'legendary' ? <RainbowBadge size={12} /> : <AdminBadge size={12} />}
      <span className="text-[10px] font-bold">{agent.name}</span>
    </span>
  );
}

function playAdminRecBeep() {
  try {
    type WinAudio = Window & { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? (window as WinAudio).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.25);
    setTimeout(() => { try { void ctx.close(); } catch {} }, 400);
  } catch {}
}

function AdminSupportPanel({ initUserId, onImageClick, openConfirm, token, supportReplyTemplate }: { initUserId?: string | null; onImageClick?: (src: string) => void; openConfirm: (opts: { title: string; body: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean; alertOnly?: boolean; onConfirm?: () => void | Promise<void> }) => void; token?: string | null; supportReplyTemplate?: { title: string; body: string } }) {
  const [selUserId, setSelUserId] = React.useState<string | null>(initUserId ?? null);
  const [replyText, setReplyText] = React.useState('');
  const [agents, setAgents] = React.useState<SupportAgent[]>(getAgents);
  const [activeAgentId, setActiveAgentId] = React.useState<string>(
    () => localStorage.getItem(ACTIVE_AGENT_KEY) ?? 'default'
  );
  const [showAddAgent, setShowAddAgent] = React.useState(false);
  const [selectedConvIds, setSelectedConvIds] = React.useState<Set<string>>(new Set());
  const [convSelectMode, setConvSelectMode] = React.useState(false);
  const [newAgentName, setNewAgentName] = React.useState('');
  const [newAgentBadge, setNewAgentBadge] = React.useState<'cyberpunk' | 'legendary'>('cyberpunk');
  const adminFileRef = React.useRef<HTMLInputElement>(null);
  const adminImgRef = React.useRef<HTMLInputElement>(null);
  const adminMrRef = React.useRef<MediaRecorder | null>(null);
  const adminChunksRef = React.useRef<Blob[]>([]);
  const [adminRec, setAdminRec] = React.useState(false);
  const [adminRecSecs, setAdminRecSecs] = React.useState(0);
  const adminTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  const qcConvs = useQueryClient();
  const { data: convs = [] } = useQuery({
    queryKey: ['admin-support-convs', token],
    queryFn: async () => {
      if (token) {
        const serverConvs = await fetchConvsFromServer(token);
        if (serverConvs.length > 0) {
          // Merge server convs into localStorage for offline continuity
          serverConvs.forEach(c => {
            try {
              const key = `syp-conv-${c.userId}`;
              const local = localStorage.getItem(key);
              const localConv = local ? JSON.parse(local) as SupportConvAdmin : null;
              if (!localConv || c.lastUpdated >= localConv.lastUpdated) {
                localStorage.setItem(key, JSON.stringify(c));
              }
            } catch {}
          });
          return serverConvs;
        }
      }
      return getAllConvsLocal();
    },
    refetchInterval: 5000,
  });
  const loadConvs = React.useCallback(
    () => void qcConvs.invalidateQueries({ queryKey: ['admin-support-convs'] }),
    [qcConvs],
  );

  React.useEffect(() => {
    if (selUserId) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, [selUserId, convs.length]);

  const activeAgent = agents.find(a => a.id === activeAgentId) ?? DEFAULT_AGENT;
  const selConv = selUserId ? convs.find(c => c.userId === selUserId) ?? null : null;
  const unreadTotal = convs.reduce((s, c) => s + c.msgs.filter(m => m.role === 'user' && !m.read).length, 0);

  const markRead = React.useCallback((userId: string) => {
    const key = `syp-conv-${userId}`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const conv: SupportConvAdmin = JSON.parse(raw);
    conv.msgs = conv.msgs.map(m => ({ ...m, read: true }));
    localStorage.setItem(key, JSON.stringify(conv));
    if (token) void syncConvToServer(conv, token);
    loadConvs();
  }, [loadConvs, token]);

  const openConv = (userId: string) => { setSelUserId(userId); markRead(userId); };

  const sendReply = React.useCallback((text?: string, attach?: SupportMsgAdmin['attachment']) => {
    if (!selUserId) return;
    const content = (text ?? replyText).trim();
    if (!content && !attach) return;
    const key = `syp-conv-${selUserId}`;

    // Use React state (selConv) as fallback when localStorage is missing on this device
    const raw = localStorage.getItem(key);
    const base: SupportConvAdmin = raw
      ? (JSON.parse(raw) as SupportConvAdmin)
      : (selConv ?? { userId: selUserId, userName: '', msgs: [], lastUpdated: 0 });

    const conv: SupportConvAdmin = {
      ...base,
      msgs: [...base.msgs, {
        id: Date.now().toString(),
        role: 'admin',
        text: content,
        timestamp: Date.now(),
        read: true,
        agentName: activeAgent.name,
        agentBadge: activeAgent.badge,
        ...(attach ? { attachment: attach } : {}),
      }],
      lastUpdated: Date.now(),
    };

    localStorage.setItem(key, JSON.stringify(conv));
    // notifyUser=true → server fires emitNotification directly (same as ticket-close path)
    if (token) void syncConvToServer(conv, token, true);
    setReplyText('');
    loadConvs();
  }, [selUserId, selConv, replyText, activeAgent, loadConvs, token]);

  const closeTicket = () => {
    if (!selUserId || selConv?.closedAt) return;
    const key = `syp-conv-${selUserId}`;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const conv: SupportConvAdmin = JSON.parse(raw);
    conv.closedAt = Date.now();
    conv.msgs = [...conv.msgs, {
      id: Date.now().toString() + 'c',
      role: 'admin',
      text: 'تم إغلاق تذكرة الدعم. شكراً لتواصلك مع فريق LiraPro.',
      timestamp: Date.now(),
      read: true,
      agentName: activeAgent.name,
      agentBadge: activeAgent.badge,
    }];
    conv.lastUpdated = Date.now();
    localStorage.setItem(key, JSON.stringify(conv));
    if (token) void syncConvToServer(conv, token);
    loadConvs();
  };

  const addAgent = () => {
    if (!newAgentName.trim()) return;
    const ag: SupportAgent = { id: Date.now().toString(), name: newAgentName.trim(), badge: newAgentBadge };
    const updated = [...agents.filter(a => a.id !== 'default'), ag];
    saveAgentsData(updated);
    setAgents([DEFAULT_AGENT, ...updated]);
    setNewAgentName(''); setShowAddAgent(false);
  };

  const adminRecSecsRef = React.useRef(0);
  React.useEffect(() => { adminRecSecsRef.current = adminRecSecs; }, [adminRecSecs]);

  const startAdminRec = async () => {
    try {
      playAdminRecBeep();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      const mr = new MediaRecorder(stream, { mimeType });
      adminMrRef.current = mr;
      adminChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) adminChunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const secs = adminRecSecsRef.current;
        const chunks = adminChunksRef.current;
        adminChunksRef.current = [];
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeType });
          const reader = new FileReader();
          reader.onload = () => {
            const audioUrl = reader.result as string;
            sendReply('', { type: 'voice', name: `voice_${Date.now()}.webm`, duration: secs, audioUrl });
          };
          reader.readAsDataURL(blob);
        }
        setAdminRecSecs(0);
      };
      mr.start(200); setAdminRec(true);
      adminTimerRef.current = setInterval(() => setAdminRecSecs(s => s + 1), 1000);
    } catch { /* permission denied */ }
  };

  const stopAdminRec = (send = true) => {
    if (adminTimerRef.current) { clearInterval(adminTimerRef.current); adminTimerRef.current = null; }
    if (adminMrRef.current?.state === 'recording') {
      if (!send) { adminMrRef.current.ondataavailable = null; adminMrRef.current.onstop = null; }
      adminMrRef.current.stream?.getTracks().forEach(t => t.stop());
      adminMrRef.current.stop();
    }
    setAdminRec(false); setAdminRecSecs(0);
  };

  const handleAdminFile = (e: React.ChangeEvent<HTMLInputElement>, isImg: boolean) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = '';
    sendReply(isImg ? `[صورة: ${f.name}]` : `[ملف: ${f.name}]`, { type: isImg ? 'image' : 'file', name: f.name });
  };

  const fmtTime = (ts: number) => new Date(ts).toLocaleString('ar-SY', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const fmtSecs = (s: number) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;

  return (
    <div className="flex flex-col gap-4">
      <Card className="border-border shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 flex items-center gap-2 bg-primary/5 border-b border-border flex-wrap gap-y-2">
          <MessageCircle className="w-4 h-4 text-primary flex-shrink-0" />
          <span className="font-bold text-sm flex-1">محادثات الدعم</span>
          {unreadTotal > 0 && !convSelectMode && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500 text-white font-black">{unreadTotal} جديد</span>}
          {selUserId && (
            <button type="button" onClick={() => setSelUserId(null)} className="text-[10px] px-2 py-1 rounded-lg bg-secondary/60 text-muted-foreground hover:text-primary flex items-center gap-1">
              <X className="w-3 h-3" /> رجوع
            </button>
          )}
          {selUserId && !selConv?.closedAt && (
            <button type="button" onClick={closeTicket} className="text-[10px] px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <Check className="w-3 h-3" /> إغلاق التذكرة
            </button>
          )}
          {!selUserId && (
            <>
              {convSelectMode && selectedConvIds.size > 0 && (
                <button type="button"
                  onClick={async () => {
                    const uids = Array.from(selectedConvIds);
                    uids.forEach(uid => localStorage.removeItem(`syp-conv-${uid}`));
                    setSelectedConvIds(new Set()); setConvSelectMode(false);
                    if (token) {
                      await Promise.all(uids.map(uid =>
                        fetch(`/api/support/convs/${uid}`, { method: 'DELETE', headers: { 'X-Admin-Token': token } }).catch(() => {})
                      ));
                    }
                    loadConvs();
                  }}
                  className="text-[9px] font-bold px-2.5 py-1 rounded-full bg-red-500 text-white flex items-center gap-1">
                  <Trash2 className="w-2.5 h-2.5" /> حذف ({selectedConvIds.size})
                </button>
              )}
              <button type="button"
                onClick={() => { setConvSelectMode(v => !v); setSelectedConvIds(new Set()); }}
                className={`text-[10px] px-2 py-1 rounded-lg flex items-center gap-1 transition-colors ${convSelectMode ? 'bg-primary text-white' : 'bg-secondary/60 text-muted-foreground'}`}
              >
                {convSelectMode ? <><X className="w-3 h-3" /> إلغاء</> : 'تحديد'}
              </button>
              <button type="button" onClick={() => setShowAddAgent(v => !v)} className="text-[10px] px-2 py-1 rounded-lg bg-primary/10 text-primary flex items-center gap-1">
                <Plus className="w-3 h-3" /> موظف دعم
              </button>
            </>
          )}
        </div>

        {/* Add agent form */}
        {showAddAgent && (
          <div className="px-4 py-3 border-b border-border bg-secondary/20 flex flex-col gap-2">
            <p className="text-xs font-bold text-foreground/60">إضافة موظف دعم جديد</p>
            <div className="flex gap-2 flex-wrap">
              <input
                value={newAgentName}
                onChange={e => setNewAgentName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addAgent()}
                placeholder="اسم الموظف..."
                className="flex-1 h-8 px-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-1 focus:ring-primary min-w-[120px]"
              />
              <div className="flex gap-1">
                {(['cyberpunk', 'legendary'] as const).map(b => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setNewAgentBadge(b)}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition-all ${
                      newAgentBadge === b
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-card border-border text-foreground hover:bg-secondary'
                    }`}
                  >
                    {b === 'legendary' ? <RainbowBadge size={11} /> : <AdminBadge size={11} />}
                    {b === 'cyberpunk' ? 'Cyberpunk' : 'Legendary'}
                  </button>
                ))}
              </div>
              <Button size="sm" onClick={addAgent} disabled={!newAgentName.trim()} className="h-8 px-3 text-xs">إضافة</Button>
            </div>
          </div>
        )}

        {/* Agent selector */}
        <div className="px-4 py-2 border-b border-border bg-secondary/10 flex items-center gap-2 flex-wrap">
          <span className="text-[10px] text-muted-foreground font-medium flex-shrink-0">الرد بوصفك:</span>
          <div className="flex gap-1.5 flex-wrap">
            {agents.map(ag => (
              <button type="button"
                key={ag.id}
                onClick={() => { setActiveAgentId(ag.id); localStorage.setItem(ACTIVE_AGENT_KEY, ag.id); }}
                className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-full border transition-colors ${
                  activeAgentId === ag.id ? 'bg-primary text-primary-foreground border-primary' : 'bg-secondary/60 border-border text-foreground hover:bg-primary/10'
                }`}
              >
                {ag.badge === 'legendary' ? <RainbowBadge size={11} /> : <AdminBadge size={11} />}
                {ag.name}
              </button>
            ))}
          </div>
        </div>

        <CardContent className="p-0">
          {!selUserId ? (
            convs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <MessageCircle className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-sm">لا توجد محادثات دعم حالياً</p>
                <p className="text-xs mt-1 opacity-60">ستظهر هنا رسائل المستخدمين</p>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {convs.map(conv => {
                  const unread = conv.msgs.filter(m => m.role === 'user' && !m.read).length;
                  const last = conv.msgs[conv.msgs.length - 1];
                  const isSelected = selectedConvIds.has(conv.userId);
                  return (
                    <button type="button"
                      key={conv.userId}
                      onClick={() => convSelectMode
                        ? setSelectedConvIds(prev => { const next = new Set(prev); if (next.has(conv.userId)) next.delete(conv.userId); else next.add(conv.userId); return next; })
                        : openConv(conv.userId)}
                      className={`flex items-center gap-3 px-4 py-3 text-right hover:bg-secondary/30 transition-colors w-full ${convSelectMode && isSelected ? 'bg-primary/5' : ''}`}
                    >
                      {convSelectMode
                        ? <div className={`w-5 h-5 rounded border-2 flex-shrink-0 transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground/40'}`} />
                        : <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${unread > 0 ? 'bg-primary/10' : 'bg-secondary'}`}>
                            <User className="w-4 h-4 text-muted-foreground" />
                          </div>}
                      <div className="flex-1 min-w-0 text-right">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold truncate">{conv.userName}</span>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {conv.closedAt && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">مغلقة</span>}
                            {unread > 0 && <span className="min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center px-1">{unread}</span>}
                          </div>
                        </div>
                        {last && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {last.attachment?.type === 'voice'
                              ? `🎤 رسالة صوتية${last.attachment.duration != null ? ` · ${Math.floor(last.attachment.duration/60).toString().padStart(2,'0')}:${String(last.attachment.duration%60).padStart(2,'0')}` : ''}`
                              : last.attachment?.type === 'image' ? `📷 ${last.attachment.name}`
                              : last.text.slice(0, 55)}
                          </p>
                        )}
                        <p className="text-[9px] text-muted-foreground/60 mt-0.5 font-mono" dir="ltr">{conv.userId.startsWith('guest-') ? `زائر · ${conv.userId.slice(-6)}` : `مسجّل · ${conv.userId.slice(-8)}`}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="flex flex-col">
              {/* Conv title */}
              <div className="px-4 py-2 bg-secondary/20 border-b border-border flex items-center justify-between">
                <p className="text-xs font-bold">{selConv?.userName ?? '...'}</p>
                <div className="flex items-center gap-1.5">
                  {selConv?.closedAt && <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600">مغلقة</span>}
                  <button type="button" onClick={() => openConfirm({
                    title: 'حذف المحادثة',
                    body: `هل أنت متأكد من حذف محادثة ${selConv?.userName ?? ''}؟`,
                    destructive: true,
                    confirmLabel: 'حذف',
                    onConfirm: async () => {
                      const uid = selUserId;
                      localStorage.removeItem(`syp-conv-${uid}`);
                      setSelUserId(null);
                      if (token && uid) {
                        try { await fetch(`/api/support/convs/${uid}`, { method: 'DELETE', headers: { 'X-Admin-Token': token } }); } catch {}
                      }
                      loadConvs();
                    },
                  })} className="text-[9px] px-1.5 py-0.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-0.5 transition-colors">
                    <Trash2 className="w-2.5 h-2.5" /> حذف
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex flex-col divide-y divide-border max-h-72 overflow-y-auto">
                {(selConv?.msgs ?? []).map(msg => (
                  <div key={msg.id} className={`flex items-start gap-2.5 px-4 py-2.5 ${msg.role === 'user' && !msg.read ? 'bg-primary/5' : ''}`} style={{ overflow: 'visible' }}>
                    {msg.role === 'admin' ? (
                      <div className="flex-shrink-0 flex items-center justify-center mt-0.5" style={{ width: 24, height: 24, overflow: 'visible' }}>
                        <ChatBadge badge={msg.agentBadge === 'legendary' ? 'legendary' : 'cyberpunk'} size={20} />
                      </div>
                    ) : (
                      <div className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5 ${
                        msg.role === 'bot' ? 'bg-primary/10' : 'bg-secondary'
                      }`}>
                        {msg.role === 'bot' && <span className="text-[7px] font-black text-primary">Bot</span>}
                        {msg.role === 'user' && <User className="w-3 h-3 text-muted-foreground" />}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                        <span className="text-[10px] font-bold">
                          {msg.role === 'bot' ? 'مساعد التطبيق' : msg.role === 'admin' ? (msg.agentName ?? 'الإدارة') : (selConv?.userName ?? 'المستخدم')}
                        </span>
                        {msg.role === 'admin' && msg.agentBadge && (
                          <span style={{ overflow: 'visible', display: 'inline-flex' }}>
                            <ChatBadge badge={msg.agentBadge === 'legendary' ? 'legendary' : 'cyberpunk'} size={12} />
                          </span>
                        )}
                        {msg.role === 'user' && !msg.read && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                        <span className="text-[9px] text-muted-foreground mr-auto">{fmtTime(msg.timestamp)}</span>
                      </div>
                      {msg.attachment && (
                        <div className="mb-1">
                          {msg.attachment.type === 'voice' && msg.attachment.audioUrl ? (
                            <audio
                              src={msg.attachment.audioUrl}
                              controls
                              className="h-8 w-full max-w-[220px] rounded-lg"
                              style={{ accentColor: 'hsl(var(--primary))' }}
                            />
                          ) : msg.attachment.type === 'image' && (msg.attachment.imageUrl ?? msg.attachment.audioUrl) ? (
                            <img
                              src={msg.attachment.imageUrl ?? msg.attachment.audioUrl}
                              alt={msg.attachment.name}
                              className="max-h-32 max-w-[180px] rounded-xl object-cover border border-border cursor-pointer hover:opacity-90 transition-opacity"
                              onClick={() => { const s = msg.attachment!.imageUrl ?? msg.attachment!.audioUrl; if (s) onImageClick?.(s); }}
                            />
                          ) : (
                            <div className={`text-[10px] flex items-center gap-1 ${msg.attachment.type === 'voice' ? 'text-primary' : msg.attachment.type === 'image' ? 'text-blue-500' : 'text-muted-foreground'}`}>
                              {msg.attachment.type === 'voice' ? <Mic className="w-3 h-3 flex-shrink-0" /> : msg.attachment.type === 'image' ? <ImageIcon className="w-3 h-3 flex-shrink-0" /> : <Paperclip className="w-3 h-3 flex-shrink-0" />}
                              <span className="truncate max-w-[160px]">{msg.attachment.name}</span>
                            </div>
                          )}
                        </div>
                      )}
                      <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              {/* Admin reply */}
              {!selConv?.closedAt ? (
                <div className="flex flex-col gap-2 px-4 py-3 border-t border-border bg-secondary/10">
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <span>ترد بوصفك:</span>
                    <AgentBadgePill agent={activeAgent} />
                  </div>
                  {adminRec && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-800/50">
                      <motion.div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" animate={{ opacity: [1,0.3,1] }} transition={{ duration:0.8, repeat: Infinity }} />
                      <span className="text-xs font-bold text-red-600 flex-1">جارٍ التسجيل... {fmtSecs(adminRecSecs)}</span>
                      <button type="button" onClick={() => stopAdminRec(false)} className="text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => adminImgRef.current?.click()} className="w-7 h-7 rounded-lg bg-secondary/60 flex items-center justify-center hover:bg-primary/10 transition-colors text-muted-foreground hover:text-primary" title="صورة"><ImageIcon className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => adminFileRef.current?.click()} className="w-7 h-7 rounded-lg bg-secondary/60 flex items-center justify-center hover:bg-primary/10 transition-colors text-muted-foreground hover:text-primary" title="ملف"><Paperclip className="w-3.5 h-3.5" /></button>
                      {!adminRec ? (
                        <button type="button" onClick={startAdminRec} className="w-7 h-7 rounded-lg bg-secondary/60 flex items-center justify-center hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="تسجيل صوتي">
                          <Mic className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button type="button" onClick={() => stopAdminRec(true)} className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                      placeholder="اكتب رداً..."
                      className="flex-1 h-9 px-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <Button size="sm" onClick={() => sendReply()} disabled={!replyText.trim()} className="h-9 px-3">
                      <Send className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="px-4 py-2 text-center text-xs text-amber-600 dark:text-amber-400 border-t border-border bg-amber-50 dark:bg-amber-900/10">
                  التذكرة مغلقة · لا يمكن الرد
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <input ref={adminImgRef} type="file" accept="image/*" className="hidden" onChange={e => handleAdminFile(e, true)} />
      <input ref={adminFileRef} type="file" accept="*/*" className="hidden" onChange={e => handleAdminFile(e, false)} />
    </div>
  );
}


// ─── AdminVendorFollowersInline: count-only display (no modal) ───────────────
function AdminVendorFollowersInline({ supabaseId, token }: { supabaseId: string; token: string | null }) {
  const { data: count } = useQuery<number>({
    queryKey: ['admin-vendor-followers-count', supabaseId, token],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendors/${supabaseId}/followers-count`, { headers: { 'X-Admin-Token': token! } });
      if (!res.ok) return 0;
      const d = await res.json() as { count: number };
      return d.count ?? 0;
    },
    enabled: !!supabaseId && !!token,
    staleTime: 60_000,
  });
  return <p className="font-black text-white text-sm leading-none mb-0.5">{count ?? '—'}</p>;
}

// ─── AdminVendorFollowersCount: followers modal/page ─────────────────────────
interface AdminFollower { id: string; userId: string; displayName: string; followedAt: string; status: string; }
function AdminVendorFollowersCount({ supabaseId, token, onViewUser, externalOpen, onExternalClose, hideButton }: {
  supabaseId: string; token: string | null; onViewUser?: (userId: string) => void;
  externalOpen?: boolean; onExternalClose?: () => void; hideButton?: boolean;
}) {
  const queryClient = useQueryClient();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [followersTab, setFollowersTab] = React.useState<'active' | 'removed' | 'blocked'>('active');
  const [actionTarget, setActionTarget] = React.useState<AdminFollower | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<{ follower: AdminFollower; action: 'removed' | 'blocked' } | null>(null);

  const isControlled = externalOpen !== undefined;
  const modalOpen = isControlled ? externalOpen : internalOpen;
  const closeModal = React.useCallback(() => {
    if (isControlled) { onExternalClose?.(); }
    else setInternalOpen(false);
    setSearch(''); setActionTarget(null); setPendingAction(null);
  }, [isControlled, onExternalClose]);

  const { data: count } = useQuery<number>({
    queryKey: ['admin-vendor-followers-count', supabaseId, token],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendors/${supabaseId}/followers-count`, { headers: { 'X-Admin-Token': token! } });
      if (!res.ok) return 0;
      const d = await res.json() as { count: number };
      return d.count ?? 0;
    },
    enabled: !!supabaseId && !!token,
    staleTime: 60_000,
  });
  const { data: followersList = [], isFetching: followersLoading, refetch: refetchFollowers } = useQuery<AdminFollower[]>({
    queryKey: ['admin-vendor-followers-list', supabaseId, token],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendors/${supabaseId}/followers`, { headers: { 'X-Admin-Token': token! } });
      if (!res.ok) return [];
      return res.json() as Promise<AdminFollower[]>;
    },
    enabled: !!supabaseId && !!token && modalOpen,
    staleTime: 0,
  });

  const activeFollowers = followersList.filter(f => f.status === 'active');
  const removedFollowers = followersList.filter(f => f.status === 'removed');
  const blockedFollowers = followersList.filter(f => f.status === 'blocked');

  const filterFollowers = (list: AdminFollower[]) => !search.trim() ? list :
    list.filter(f => f.displayName.toLowerCase().includes(search.toLowerCase()) || f.userId.toLowerCase().includes(search.toLowerCase()));

  const doAction = async (follower: AdminFollower, action: 'removed' | 'blocked' | 'restore') => {
    setActionLoading(true);
    try {
      if (action === 'restore') {
        await fetch(`/api/admin/vendors/${supabaseId}/follower-actions/${follower.userId}`, {
          method: 'DELETE', headers: { 'X-Admin-Token': token ?? '' }
        });
      } else {
        await fetch(`/api/admin/vendors/${supabaseId}/follower-actions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
          body: JSON.stringify({ userId: follower.userId, action }),
        });
      }
      await refetchFollowers();
      void queryClient.invalidateQueries({ queryKey: ['admin-vendor-followers-count', supabaseId, token] });
    } finally {
      setActionLoading(false);
      setActionTarget(null);
    }
  };

  const exportCSV = () => {
    const rows = [['الاسم', 'معرف المستخدم', 'تاريخ المتابعة', 'الحالة']];
    followersList.forEach(f => rows.push([f.displayName, f.userId, new Date(f.followedAt).toLocaleDateString('ar-SY'), f.status]));
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `followers-${supabaseId.slice(0,8)}.csv`; a.click();
  };

  const currentList = followersTab === 'active' ? filterFollowers(activeFollowers)
    : followersTab === 'removed' ? filterFollowers(removedFollowers)
    : filterFollowers(blockedFollowers);

  return (
    <>
      {!hideButton && (
        <button type="button" onClick={() => { setInternalOpen(true); setFollowersTab('active'); setSearch(''); setActionTarget(null); }}
          className="flex-1 bg-white/10 hover:bg-white/20 rounded-xl px-1.5 py-1.5 text-center min-w-0 transition-colors active:scale-[.97]">
          <p className="font-black text-white text-xs leading-none mb-0.5">{count ?? '—'}</p>
          <p className="text-white/50 text-[8px]">متابع</p>
        </button>
      )}

      <AnimatePresence>
        {modalOpen && (
          <motion.div className="fixed inset-0 z-[500] flex flex-col bg-background"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ willChange: 'transform' }}
            dir="rtl">

              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-border flex-shrink-0 bg-card">
                <div className="flex items-center gap-2.5">
                  <button type="button" onClick={closeModal}
                    className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div>
                    <p className="font-black text-sm">المتابعون</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{activeFollowers.length} نشط · {removedFollowers.length} محذوف · {blockedFollowers.length} محظور</p>
                  </div>
                </div>
                {followersList.length > 0 && (
                  <button type="button" onClick={exportCSV}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 transition-colors">
                    <Download className="w-3 h-3" /> CSV
                  </button>
                )}
              </div>

              {/* Tabs */}
              <div className="flex gap-1 px-4 py-2 border-b border-border flex-shrink-0">
                {([
                  { id: 'active', label: 'متابعون', count: activeFollowers.length, color: 'bg-emerald-500 text-white' },
                  { id: 'removed', label: 'محذوفون', count: removedFollowers.length, color: 'bg-amber-500 text-white' },
                  { id: 'blocked', label: 'محظورون', count: blockedFollowers.length, color: 'bg-red-500 text-white' },
                ] as const).map(tab => (
                  <button type="button" key={tab.id}
                    onClick={() => { setFollowersTab(tab.id); setSearch(''); setActionTarget(null); }}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                      followersTab === tab.id ? tab.color : 'text-muted-foreground hover:bg-secondary/70'
                    }`}>
                    {tab.label}
                    {tab.count > 0 && <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${followersTab === tab.id ? 'bg-white/20' : 'bg-secondary'}`}>{tab.count}</span>}
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="px-4 py-2 border-b border-border flex-shrink-0">
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="بحث بالاسم أو المعرّف..."
                  className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto min-h-0">
                {followersLoading ? (
                  <div className="flex items-center justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
                ) : currentList.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    {search ? 'لا نتائج للبحث' :
                      followersTab === 'active' ? 'لا يوجد متابعون نشطون' :
                      followersTab === 'removed' ? 'لا يوجد متابعون محذوفون' :
                      'لا يوجد متابعون محظورون'}
                  </div>
                ) : (
                  <>
                  {/* Pending action confirmation */}
                  {pendingAction && (
                    <div className="mx-3 mt-3 mb-1 p-3 rounded-2xl border border-red-200 dark:border-red-800/40 bg-red-50 dark:bg-red-900/20">
                      <p className="text-[11px] font-black text-red-700 dark:text-red-400">
                        {pendingAction.action === 'removed' ? 'إزالة' : 'حظر'} {pendingAction.follower.displayName}؟
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {pendingAction.action === 'removed' ? 'سيتم إزالة هذا المتابع من القائمة' : 'سيتم حظر هذا المستخدم ومنعه من المتابعة مجدداً'}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button type="button" disabled={actionLoading}
                          onClick={async () => { await doAction(pendingAction.follower, pendingAction.action); setPendingAction(null); }}
                          className={`flex-1 h-7 rounded-xl text-[11px] font-black text-white transition-colors disabled:opacity-50 ${pendingAction.action === 'blocked' ? 'bg-red-500 hover:bg-red-600' : 'bg-amber-500 hover:bg-amber-600'}`}>
                          {actionLoading ? '...' : 'تأكيد'}
                        </button>
                        <button type="button" onClick={() => setPendingAction(null)}
                          className="flex-1 h-7 rounded-xl text-[11px] font-bold bg-secondary hover:bg-secondary/80 transition-colors">
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="divide-y divide-border">
                    {currentList.map(f => (
                      <div key={f.id} className={`px-4 py-3 ${actionTarget?.id === f.id ? 'bg-secondary/40' : ''}`}>
                        <div className="flex items-center gap-2.5">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                            f.status === 'blocked' ? 'bg-red-500' :
                            f.status === 'removed' ? 'bg-amber-500' :
                            'bg-primary'
                          }`}>
                            <span className="text-sm font-black text-white">{f.displayName.charAt(0)}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-black text-sm truncate">{f.displayName}</p>
                              {f.status !== 'active' && (
                                <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                                  f.status === 'blocked' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'
                                }`}>{f.status === 'blocked' ? 'محظور' : 'محذوف'}</span>
                              )}
                            </div>
                            <p className="text-[9px] text-muted-foreground font-mono" dir="ltr">{f.userId}</p>
                            <p className="text-[9px] text-muted-foreground">{new Date(f.followedAt).toLocaleDateString('ar-SY')}</p>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {onViewUser && (
                              <button type="button" style={{ touchAction: 'manipulation' }}
                                onClick={() => { closeModal(); onViewUser(f.userId); }}
                                className="text-[10px] px-2 py-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-bold">
                                عرض
                              </button>
                            )}
                            {f.status === 'active' && (<>
                              <button type="button" disabled={actionLoading} style={{ touchAction: 'manipulation' }}
                                onClick={() => { setActionTarget(f); setPendingAction({ follower: f, action: 'removed' }); }}
                                className="text-[10px] px-2 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-bold disabled:opacity-50">
                                إزالة
                              </button>
                              <button type="button" disabled={actionLoading} style={{ touchAction: 'manipulation' }}
                                onClick={() => { setActionTarget(f); setPendingAction({ follower: f, action: 'blocked' }); }}
                                className="text-[10px] px-2 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 font-bold disabled:opacity-50">
                                حظر
                              </button>
                            </>)}
                            {(f.status === 'removed' || f.status === 'blocked') && (
                              <button type="button" disabled={actionLoading} style={{ touchAction: 'manipulation' }}
                                onClick={() => doAction(f, 'restore')}
                                className="text-[10px] px-2 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-bold disabled:opacity-50">
                                استعادة
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  </>
                )}
              </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ─── AdminSessionCity: fetches geo city from IP on first render ───────────────
function AdminSessionCity({ ip }: { ip: string }) {
  const [info, setInfo] = useState<string | null>(null);
  useEffect(() => {
    if (!ip || ip === '127.0.0.1' || ip.startsWith('192.168') || ip.startsWith('10.') || ip.startsWith('::1')) return;
    let cancelled = false;
    fetch(`https://ip-api.com/json/${ip}?fields=city,country&lang=ar`)
      .then(r => r.json())
      .then((d: { city?: string; country?: string }) => {
        if (!cancelled) setInfo([d.city, d.country].filter(Boolean).join('، '));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [ip]);
  return (
    <div className="flex items-center gap-1 mt-0.5 flex-wrap">
      <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-secondary text-muted-foreground font-mono" dir="ltr">IP: {ip}</span>
      {info && (
        <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-medium">📍 {info}</span>
      )}
    </div>
  );
}

// ─── Image Lightbox (standalone — must live outside AdminPage to obey Rules of Hooks) ───

function AdminImageLightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const dragStart = useRef({ mx: 0, my: 0, px: 0, py: 0 });
  const clamp = (z: number) => Math.min(4, Math.max(1, z));

  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); }
      else if (e.key === '+' || e.key === '=') setZoom(z => clamp(z + 0.3));
      else if (e.key === '-') setZoom(z => clamp(z - 0.3));
      else if (e.key === '0') { setZoom(1); setPan({ x: 0, y: 0 }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  const onWheel = (e: React.WheelEvent) => { e.preventDefault(); setZoom(z => clamp(z - e.deltaY * 0.002)); };
  const onMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setDragging(true);
    dragStart.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setPan({ x: dragStart.current.px + e.clientX - dragStart.current.mx, y: dragStart.current.py + e.clientY - dragStart.current.my });
  };
  const onMouseUp = () => { setDragging(false); };
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = { dist: Math.hypot(dx, dy), zoom };
    }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      setZoom(clamp(pinchRef.current.zoom * (Math.hypot(dx, dy) / pinchRef.current.dist)));
    }
  };
  const onTouchEnd = () => { pinchRef.current = null; };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/88 backdrop-blur-sm" onClick={onClose}>
      <div className="relative flex flex-col items-center gap-3" style={{ maxWidth: '92vw', maxHeight: '92vh' }} onClick={e => e.stopPropagation()}>
        {/* Close */}
        <button type="button" onClick={onClose} className="absolute -top-3 -right-3 z-20 w-8 h-8 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur text-white flex items-center justify-center transition-colors">
          <X className="w-4 h-4" />
        </button>
        {/* Zoom bar */}
        <div className="absolute -top-3 left-0 z-20 flex items-center gap-1 bg-black/55 backdrop-blur rounded-full px-2 py-1">
          <button type="button" onClick={() => setZoom(z => clamp(z - 0.3))} className="w-6 h-6 rounded-full text-white/80 hover:text-white flex items-center justify-center text-sm font-black">−</button>
          <span className="text-[10px] text-white/70 font-mono w-8 text-center">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom(z => clamp(z + 0.3))} className="w-6 h-6 rounded-full text-white/80 hover:text-white flex items-center justify-center text-sm font-black">+</button>
          {zoom !== 1 && (
            <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="w-5 h-5 rounded-full text-white/60 hover:text-white flex items-center justify-center transition-colors">
              <X className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
        {/* Image viewport */}
        <div
          className="overflow-hidden rounded-2xl shadow-2xl"
          style={{ maxWidth: '88vw', maxHeight: '78vh', cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in' }}
          onWheel={onWheel}
          onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
          onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        >
          <img
            src={src} alt="عرض الصورة" draggable={false}
            className="object-contain select-none"
            style={{
              maxWidth: '88vw', maxHeight: '78vh',
              transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
              transition: dragging ? 'none' : 'transform 0.12s ease',
              userSelect: 'none', WebkitUserSelect: 'none',
            }}
          />
        </div>
        {/* Footer */}
        <div className="flex items-center gap-3">
          <a href={src} download onClick={e => e.stopPropagation()} className="text-[10px] text-white/60 hover:text-white underline transition-colors">تحميل الصورة</a>
          <span className="text-white/30 text-[10px]">·</span>
          <span className="text-[9px] text-white/40">Esc للإغلاق · عجلة الماوس للتكبير · اسحب للتحريك</span>
        </div>
      </div>
    </div>
  );
}

// ─── Shared interfaces (used by module-level fetch functions) ─────────────────

interface VendorProfileAdmin {
  id: number; supabaseId: string; businessName: string; fullName: string;
  email: string; phone: string; governorate: string; city: string;
  address?: string; category: string; trustScore: number; isActive: boolean;
  isGolden?: boolean; isRestricted?: boolean; logoUrl?: string; createdAt: string; badgeType?: string;
}
interface VendorApplication {
  id: string; businessName: string; fullName: string; email: string;
  phone: string; governorate: string; city: string; address: string;
  category: string; status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string; createdAt: string; userId?: string;
}
interface AdminMessage { id: number; user_id: string; title: string; body: string; type: string; read: boolean; created_at: string; }
interface BroadcastData { text: string; textColor?: string; speed?: string; countdownSecs?: number; countdownColor?: string; startedAt: string; endsAt?: string; }

// ─── Module-level fetch functions ─────────────────────────────────────────────

async function adminFetchStats(token: string) {
  const res = await fetch('/api/admin/stats', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل إحصائيات لوحة التحكم (${res.status})`);
  return res.json() as Promise<AdminStats>;
}
async function adminFetchUsers(token: string) {
  const res = await fetch('/api/admin/users', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل بيانات المستخدمين (${res.status})`);
  return res.json() as Promise<RegisteredUser[]>;
}
async function adminFetchDeletionRequests(token: string) {
  const res = await fetch('/api/admin/deletion-requests', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل طلبات الحذف (${res.status})`);
  return res.json() as Promise<DeletionRequest[]>;
}
async function adminFetchBuySellOverrides() {
  const res = await fetch('/api/admin/rate-overrides');
  if (!res.ok) return {} as Record<string, BuySellOverride>;
  return res.json() as Promise<Record<string, BuySellOverride>>;
}
async function adminFetchNotifications() {
  const res = await fetch('/api/notifications');
  if (!res.ok) return [] as SypNotification[];
  return res.json() as Promise<SypNotification[]>;
}
async function adminFetchBroadcast() {
  const res = await fetch('/api/broadcast');
  if (!res.ok) return null;
  return res.json() as Promise<BroadcastData | null>;
}
async function adminFetchSypRate() {
  const res = await fetch('/api/settings/syp-rate');
  if (!res.ok) return null;
  return res.json() as Promise<{ rate: number; isManual: boolean; updatedAt: string } | null>;
}
async function adminFetchGoldOverride() {
  const res = await fetch('/api/settings/gold-rate');
  if (!res.ok) return null;
  return res.json() as Promise<{ isManual: boolean; override?: { pricePerGramSYP: number; updatedAt: string } } | null>;
}
async function adminFetchMetalRates() {
  const res = await fetch('/api/settings/metal-rates');
  if (!res.ok) return {} as Record<string, { priceSYP: number; updatedAt: string; isManual: boolean }>;
  return res.json() as Promise<Record<string, { priceSYP: number; updatedAt: string; isManual: boolean }>>;
}
async function adminFetchVendors(token: string): Promise<VendorProfileAdmin[]> {
  const res = await fetch('/api/admin/vendors', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل بيانات التجار (${res.status})`);
  const raw = await res.json() as Record<string, unknown>[];
  return raw.map(v => ({
    id: v.id as number,
    supabaseId: (v.user_id ?? v.supabaseId ?? v.id) as string,
    businessName: (v.business_name ?? v.businessName) as string,
    fullName: (v.owner_name ?? v.fullName ?? '') as string,
    email: (v.email ?? (v.profiles as Record<string, unknown> | undefined)?.email ?? '') as string,
    phone: (v.phone ?? (v.profiles as Record<string, unknown> | undefined)?.phone ?? '') as string,
    governorate: (v.governorate ?? '') as string,
    city: (v.city ?? '') as string,
    address: v.address as string | undefined,
    category: (Array.isArray(v.category_ids) ? (v.category_ids as string[])[0] : (v.category ?? '')) as string,
    trustScore: ((v.trust_score ?? v.trustScore ?? 5) as number) * (typeof v.trust_score === 'number' && v.trust_score <= 10 ? 10 : 1),
    isActive: (v.is_active ?? v.isActive ?? true) as boolean,
    isGolden: (v.is_golden ?? v.isGolden ?? false) as boolean,
    isRestricted: (v.isRestricted ?? false) as boolean,
    badgeType: (v.badge_type ?? v.badgeType ?? 'none') as string,
    logoUrl: (v.logo_url ?? v.logoUrl) as string | undefined,
    createdAt: (v.created_at ?? v.createdAt) as string,
  }));
}
async function adminFetchVendorApplications(token: string): Promise<VendorApplication[]> {
  const res = await fetch('/api/admin/vendor-applications', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل طلبات التجار (${res.status})`);
  const raw = await res.json() as Record<string, unknown>[];
  return raw.map(a => ({
    id: String(a.id),
    businessName: (a.business_name ?? a.businessName) as string,
    fullName: (a.owner_name ?? a.ownerName ?? a.fullName ?? '') as string,
    email: (a.email ?? (a.profiles as Record<string, unknown> | undefined)?.email ?? '') as string,
    phone: (a.phone ?? '') as string,
    governorate: (a.governorate ?? '') as string,
    city: (a.city ?? '') as string,
    address: (a.address ?? '') as string,
    category: (a.category ?? '') as string,
    status: (a.status ?? 'pending') as 'pending' | 'approved' | 'rejected',
    adminNotes: (a.reject_reason ?? a.rejectReason ?? a.adminNotes) as string | undefined,
    createdAt: (a.created_at ?? a.createdAt) as string,
    userId: (a.user_id ?? a.userId) as string | undefined,
  }));
}
async function adminFetchAdminMessages(token: string) {
  const res = await fetch('/api/admin/messages', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) return [] as AdminMessage[];
  return res.json() as Promise<AdminMessage[]>;
}
async function adminFetchVerifyRequests(token: string) {
  const res = await fetch('/api/admin/verify-requests', { headers: { 'X-Admin-Token': token } });
  if (!res.ok) throw new Error(`فشل تحميل طلبات التوثيق (${res.status})`);
  const all = await res.json() as VerifyRequest[];
  return all.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
}
async function adminFetchErrors(token: string): Promise<LoggedError[]> {
  try {
    const res = await fetch('/api/admin/errors', { headers: { 'X-Admin-Token': token } });
    if (!res.ok) return [];
    return res.json() as Promise<LoggedError[]>;
  } catch {
    return [];
  }
}
async function adminUpdateErrorStatus(token: string, id: string, status: LoggedError['status']) {
  const res = await fetch(`/api/admin/errors/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
    body: JSON.stringify({ status }),
  });
  return res.ok;
}
// ─── Admin Price Countdown Row ───────────────────────────────────────────────
function AdminPriceCountdownRow({ price }: { price: { expiresAt?: string; isExpired?: boolean; isStale?: boolean; updateFrequency?: string } }) {
  const [ms, setMs] = React.useState<number>(() => {
    if (!price.expiresAt) return 0;
    return Math.max(0, new Date(price.expiresAt).getTime() - Date.now());
  });
  const [open, setOpen] = React.useState(false);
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
  const isWithin3h = ms > 0 && ms <= 10800000;
  const numColor = (!!price.isExpired || ms === 0) ? '#ef4444' : isWithin3h ? '#ef4444' : (!!price.isStale) ? '#f97316' : '#22c55e';
  return (
    <div className="flex flex-col items-start gap-0.5 px-0.5 mt-0.5 mb-1">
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
      {open && <p className="text-[10px] text-muted-foreground pr-1">عند تحديث السعر يعاد ضبط الفترة الزمنية</p>}
    </div>
  );
}

async function adminFetchVendorPrices(supabaseId: string, token: string) {
  const res = await fetch(`/api/admin/vendors/${supabaseId}/prices`, { headers: { 'X-Admin-Token': token } });
  if (!res.ok) return [];
  const d = await res.json();
  return Array.isArray(d) ? d as Array<{id:number;itemName:string;itemNameEn:string|null;categoryId:string;buyPrice:number|null;sellPrice:number|null;unit:string;notes:string|null;isActive:boolean;updatedAt:string;updateFrequency:string;expiresAt:string;isExpired:boolean;isStale:boolean}> : [];
}

// ─── Intro Video Tab ──────────────────────────────────────────────────────────

function IntroVideoTab({ adminToken }: { adminToken: string }) {
  const [status, setStatus] = useState<{ enabled: boolean; url: string; fileExists: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const headers = { 'x-admin-token': adminToken, 'Content-Type': 'application/json' };

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/settings/intro-video');
      const d = await r.json() as { enabled: boolean; url: string; fileExists: boolean };
      setStatus(d);
    } catch { setMsg('❌ فشل تحميل البيانات'); }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const toggle = async () => {
    if (!status) return;
    setSaving(true);
    setMsg('');
    try {
      await fetch('/api/settings/intro-video', { method: 'POST', headers, body: JSON.stringify({ enabled: !status.enabled, url: status.url }) });
      setStatus(s => s ? { ...s, enabled: !s.enabled } : s);
      setMsg(!status.enabled ? '✅ تم تفعيل الفيديو' : '✅ تم تعطيل الفيديو');
    } catch { setMsg('❌ فشل التحديث'); }
    setSaving(false);
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setMsg('');
    try {
      const buf = await file.arrayBuffer();
      const r = await fetch('/api/settings/intro-video/upload', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken, 'Content-Type': 'application/octet-stream' },
        body: buf,
      });
      if (!r.ok) throw new Error('upload failed');
      setMsg('✅ تم رفع الفيديو بنجاح');
      await load();
    } catch { setMsg('❌ فشل رفع الفيديو'); }
    setUploading(false);
  };

  const [confirmDeleteIntroVideo, setConfirmDeleteIntroVideo] = useState(false);
  const handleDelete = async () => {
    setConfirmDeleteIntroVideo(false);
    setDeleting(true);
    setMsg('');
    try {
      await fetch('/api/settings/intro-video', { method: 'DELETE', headers });
      setMsg('✅ تم حذف الفيديو نهائياً وتعطيل شاشة المقدمة');
      await load();
    } catch { setMsg('❌ فشل الحذف'); }
    setDeleting(false);
  };

  return (
    <motion.div key="intro-video" variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 } }}
      initial="hidden" animate="visible" exit="exit" className="flex flex-col gap-4" dir="rtl">

      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-black text-sm flex items-center gap-2">
            <Video className="w-4 h-4 text-primary" />
            فيديو المقدمة
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">يُعرض للمستخدم مرة واحدة عند أول زيارة للموقع</p>
        </div>
        <button type="button" onClick={() => void load()} className="p-2 rounded-xl hover:bg-secondary transition-colors">
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {msg && (
        <div className={`text-xs font-bold px-3 py-2 rounded-xl ${msg.startsWith('✅') ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'}`}>
          {msg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* ── معاينة الفيديو الحالي ── */}
          <Card className="border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-xs font-bold text-foreground/70">معاينة الفيديو الحالي</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${status?.enabled && status?.fileExists ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-secondary text-muted-foreground'}`}>
                {!status?.fileExists ? 'لا يوجد ملف' : status?.enabled ? 'مفعّل' : 'معطّل'}
              </span>
            </div>
            <CardContent className="p-3">
              {status?.fileExists ? (
                <video
                  key={status.url}
                  src={`${status.url}?v=${Date.now()}`}
                  controls
                  muted
                  preload="auto"
                  className="w-full rounded-xl bg-black"
                  style={{ maxHeight: 220 }}
                />
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                  <Video className="w-10 h-10 opacity-30" />
                  <p className="text-xs">لا يوجد فيديو مرفوع حالياً</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── الإجراءات ── */}
          <div className="grid grid-cols-1 gap-3">

            {/* رفع فيديو جديد */}
            <Card className="border-primary/30 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">استبدال الفيديو</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">ارفع ملف MP4 جديداً ليحل محل الفيديو الحالي</p>
                </div>
                <Button size="sm"
                  className="flex items-center gap-1.5 flex-shrink-0"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}>
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  {uploading ? 'جارٍ الرفع...' : 'رفع فيديو'}
                </Button>
                <input ref={fileInputRef} type="file" accept="video/mp4,video/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void handleUpload(f); e.target.value = ''; }} />
              </CardContent>
            </Card>

            {/* تفعيل / تعطيل */}
            <Card className="border-border shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{status?.enabled ? 'تعطيل شاشة المقدمة' : 'تفعيل شاشة المقدمة'}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {status?.enabled ? 'بعد التعطيل لن يرى المستخدمون الفيديو' : 'بعد التفعيل سيظهر الفيديو للزوار الجدد'}
                  </p>
                </div>
                <button type="button" onClick={() => void toggle()} disabled={saving}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${status?.enabled ? 'border-amber-300 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 hover:bg-amber-100' : 'border-green-300 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-100'}`}>
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                  {status?.enabled ? 'تعطيل' : 'تفعيل'}
                </button>
              </CardContent>
            </Card>

            {/* حذف نهائي */}
            <Card className="border-destructive/30 bg-destructive/5 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-destructive">إزالة الفيديو نهائياً</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">يُحذف الملف من الخادم ولا يمكن التراجع</p>
                </div>
                {!confirmDeleteIntroVideo ? (
                  <button type="button" onClick={() => setConfirmDeleteIntroVideo(true)} disabled={deleting || !status?.fileExists}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5" /> حذف نهائي
                  </button>
                ) : (
                  <div className="flex flex-col gap-1 items-end flex-shrink-0">
                    <span className="text-[10px] text-destructive font-bold">هل أنت متأكد؟</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setConfirmDeleteIntroVideo(false)}
                        className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border text-muted-foreground hover:bg-secondary transition-colors">إلغاء</button>
                      <button type="button" onClick={() => void handleDelete()} disabled={deleting}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold bg-destructive text-white hover:bg-destructive/90 disabled:opacity-60">
                        {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                        {deleting ? 'جارٍ...' : 'تأكيد'}
                      </button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* ── فيديو الظهور الدائم ────────────────────────────────── */}
      <div className="mt-2 pt-4 border-t border-border">
        <PersistentVideoCard adminToken={adminToken} />
      </div>

      {/* ── صورة المقدمة ────────────────────────────────────────── */}
      <IntroImageCard adminToken={adminToken} />
    </motion.div>
  );
}

function PersistentVideoCard({ adminToken }: { adminToken: string }) {
  const [status, setStatus] = useState<{ enabled: boolean; url: string; fileExists: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const headers = { 'x-admin-token': adminToken, 'Content-Type': 'application/json' };

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/settings/persistent-video');
      const d = await r.json() as { enabled: boolean; url: string; fileExists: boolean };
      setStatus(d);
    } catch { setMsg('❌ فشل تحميل البيانات'); }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const toggle = async () => {
    if (!status) return;
    setSaving(true); setMsg('');
    try {
      await fetch('/api/settings/persistent-video', { method: 'POST', headers, body: JSON.stringify({ enabled: !status.enabled, url: status.url }) });
      setStatus(s => s ? { ...s, enabled: !s.enabled } : s);
      setMsg(!status.enabled ? '✅ تم تفعيل الفيديو الدائم' : '✅ تم تعطيل الفيديو الدائم');
    } catch { setMsg('❌ فشل التحديث'); }
    setSaving(false);
  };

  const handleUpload = async (file: File) => {
    setUploading(true); setMsg('');
    try {
      const buf = await file.arrayBuffer();
      const r = await fetch('/api/settings/persistent-video/upload', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken, 'Content-Type': 'application/octet-stream' },
        body: buf,
      });
      if (!r.ok) throw new Error('upload failed');
      setMsg('✅ تم رفع الفيديو الدائم بنجاح');
      await load();
    } catch { setMsg('❌ فشل رفع الفيديو'); }
    setUploading(false);
  };

  const [confirmDeletePersistVideo, setConfirmDeletePersistVideo] = useState(false);
  const handleDelete = async () => {
    setConfirmDeletePersistVideo(false);
    setDeleting(true); setMsg('');
    try {
      await fetch('/api/settings/persistent-video', { method: 'DELETE', headers });
      setMsg('✅ تم حذف الفيديو الدائم');
      await load();
    } catch { setMsg('❌ فشل الحذف'); }
    setDeleting(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-black text-sm flex items-center gap-2">
            <Video className="w-4 h-4 text-violet-500" />
            فيديو الظهور الدائم
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">يظهر للمستخدمين المسجلين دائماً، وللضيوف في كل زيارة جديدة</p>
        </div>
        <button type="button" onClick={() => void load()} className="p-2 rounded-xl hover:bg-secondary transition-colors">
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {msg && (
        <div className={`text-xs font-bold px-3 py-2 rounded-xl ${msg.startsWith('✅') ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'}`}>
          {msg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
        </div>
      ) : (
        <>
          <Card className="border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-xs font-bold text-foreground/70">الفيديو الدائم الحالي</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${status?.enabled && status?.fileExists ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400' : 'bg-secondary text-muted-foreground'}`}>
                {!status?.fileExists ? 'لا يوجد ملف' : status?.enabled ? 'مفعّل' : 'معطّل'}
              </span>
            </div>
            <CardContent className="p-3">
              {status?.fileExists ? (
                <video key={status.url} src={`${status.url}?v=${Date.now()}`} controls muted preload="auto" className="w-full rounded-xl bg-black" style={{ maxHeight: 180 }} />
              ) : (
                <div className="flex flex-col items-center justify-center py-6 gap-2 text-muted-foreground">
                  <Video className="w-8 h-8 opacity-30 text-violet-400" />
                  <p className="text-xs">لا يوجد فيديو دائم مرفوع</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-3">
            <Card className="border-violet-200 dark:border-violet-800/40 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">رفع فيديو دائم</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">يُعرض عند كل فتح للتطبيق</p>
                </div>
                <Button size="sm" variant="outline"
                  className="flex items-center gap-1.5 flex-shrink-0 border-violet-300 text-violet-700 dark:border-violet-700 dark:text-violet-300"
                  disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  {uploading ? 'جارٍ الرفع...' : 'رفع فيديو'}
                </Button>
                <input ref={fileInputRef} type="file" accept="video/mp4,video/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void handleUpload(f); e.target.value = ''; }} />
              </CardContent>
            </Card>

            <Card className="border-border shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{status?.enabled ? 'تعطيل الفيديو الدائم' : 'تفعيل الفيديو الدائم'}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {status?.enabled ? 'لن يظهر الفيديو عند الفتح' : 'سيظهر عند كل فتح للتطبيق'}
                  </p>
                </div>
                <button type="button" onClick={() => void toggle()} disabled={saving}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${status?.enabled ? 'border-amber-300 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 hover:bg-amber-100' : 'border-violet-300 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-400 hover:bg-violet-100'}`}>
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                  {status?.enabled ? 'تعطيل' : 'تفعيل'}
                </button>
              </CardContent>
            </Card>

            <Card className="border-destructive/30 bg-destructive/5 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-destructive">إزالة الفيديو الدائم</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">يُحذف الملف نهائياً من الخادم</p>
                </div>
                {!confirmDeletePersistVideo ? (
                  <button type="button" onClick={() => setConfirmDeletePersistVideo(true)} disabled={deleting || !status?.fileExists}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5" /> حذف نهائي
                  </button>
                ) : (
                  <div className="flex flex-col gap-1 items-end flex-shrink-0">
                    <span className="text-[10px] text-destructive font-bold">هل أنت متأكد؟</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setConfirmDeletePersistVideo(false)}
                        className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border text-muted-foreground hover:bg-secondary transition-colors">إلغاء</button>
                      <button type="button" onClick={() => void handleDelete()} disabled={deleting}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold bg-destructive text-white hover:bg-destructive/90 disabled:opacity-60">
                        {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                        {deleting ? 'جارٍ...' : 'تأكيد'}
                      </button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Intro Image Card ────────────────────────────────────────────────────────

function IntroImageCard({ adminToken }: { adminToken: string }) {
  const [status, setStatus] = useState<{ enabled: boolean; url: string; duration: number; fileExists: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState('');
  const [duration, setDuration] = useState(4);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const headers = { 'x-admin-token': adminToken, 'Content-Type': 'application/json' };

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/settings/intro-image');
      const d = await r.json() as { enabled: boolean; url: string; duration: number; fileExists: boolean };
      setStatus(d);
      setDuration(d.duration ?? 4);
    } catch { setMsg('❌ فشل تحميل البيانات'); }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const saveDuration = async () => {
    if (!status) return;
    setSaving(true); setMsg('');
    try {
      await fetch('/api/settings/intro-image', { method: 'POST', headers, body: JSON.stringify({ duration }) });
      setStatus(s => s ? { ...s, duration } : s);
      setMsg('✅ تم حفظ مدة العرض');
    } catch { setMsg('❌ فشل الحفظ'); }
    setSaving(false);
  };

  const toggle = async () => {
    if (!status) return;
    setSaving(true); setMsg('');
    try {
      await fetch('/api/settings/intro-image', { method: 'POST', headers, body: JSON.stringify({ enabled: !status.enabled }) });
      setStatus(s => s ? { ...s, enabled: !s.enabled } : s);
      setMsg(!status.enabled ? '✅ تم تفعيل صورة المقدمة' : '✅ تم تعطيل صورة المقدمة');
    } catch { setMsg('❌ فشل التحديث'); }
    setSaving(false);
  };

  const handleUpload = async (file: File) => {
    setUploading(true); setMsg('');
    try {
      const buf = await file.arrayBuffer();
      const r = await fetch('/api/settings/intro-image/upload', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken, 'Content-Type': file.type || 'image/jpeg' },
        body: buf,
      });
      if (!r.ok) throw new Error('upload failed');
      setMsg('✅ تم رفع صورة المقدمة بنجاح');
      await load();
    } catch { setMsg('❌ فشل رفع الصورة'); }
    setUploading(false);
  };

  const [confirmDeleteIntroImage, setConfirmDeleteIntroImage] = useState(false);
  const handleDelete = async () => {
    setConfirmDeleteIntroImage(false);
    setDeleting(true); setMsg('');
    try {
      await fetch('/api/settings/intro-image', { method: 'DELETE', headers });
      setMsg('✅ تم حذف صورة المقدمة نهائياً');
      await load();
    } catch { setMsg('❌ فشل الحذف'); }
    setDeleting(false);
  };

  return (
    <div className="flex flex-col gap-3 mt-2 pt-4 border-t border-border">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-black text-sm flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-amber-500" />
            صورة المقدمة
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">تُعرض بعد شاشة التحميل لمدة محددة قبل الفيديو أو المحتوى</p>
        </div>
        <button type="button" onClick={() => void load()} className="p-2 rounded-xl hover:bg-secondary transition-colors">
          <RefreshCw className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {msg && (
        <div className={`text-xs font-bold px-3 py-2 rounded-xl ${msg.startsWith('✅') ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'}`}>
          {msg}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
        </div>
      ) : (
        <>
          {/* معاينة الصورة */}
          <Card className="border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-xs font-bold text-foreground/70">معاينة صورة المقدمة</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${status?.enabled && status?.fileExists ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'bg-secondary text-muted-foreground'}`}>
                {!status?.fileExists ? 'لا توجد صورة' : status?.enabled ? 'مفعّل' : 'معطّل'}
              </span>
            </div>
            <CardContent className="p-3">
              {status?.fileExists ? (
                <img
                  src={`${status.url}?t=${Date.now()}`}
                  alt="صورة المقدمة"
                  className="w-full rounded-xl object-cover bg-muted"
                  style={{ maxHeight: 200 }}
                />
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                  <ImageIcon className="w-10 h-10 opacity-30 text-amber-400" />
                  <p className="text-xs">لا توجد صورة مقدمة مرفوعة</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-3">
            {/* مدة العرض */}
            <Card className="border-amber-200 dark:border-amber-800/40 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-sm">مدة العرض</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">عدد الثواني التي تُعرض فيها الصورة</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={duration}
                    onChange={e => setDuration(Number(e.target.value))}
                    className="w-16 text-center border border-border rounded-lg px-2 py-1.5 text-sm font-bold bg-background"
                    dir="ltr"
                  />
                  <span className="text-xs text-muted-foreground">ثانية</span>
                  <button type="button" onClick={() => void saveDuration()} disabled={saving}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 hover:bg-amber-200 transition-all disabled:opacity-50">
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin inline" /> : 'حفظ'}
                  </button>
                </div>
              </CardContent>
            </Card>

            {/* رفع صورة */}
            <Card className="border-amber-200 dark:border-amber-800/40 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">تحميل صورة المقدمة</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">JPG أو PNG أو WebP</p>
                </div>
                <Button size="sm" variant="outline"
                  className="flex items-center gap-1.5 flex-shrink-0 border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300"
                  disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  {uploading ? 'جارٍ الرفع...' : 'رفع صورة'}
                </Button>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) void handleUpload(f); e.target.value = ''; }} />
              </CardContent>
            </Card>

            {/* تفعيل / تعطيل */}
            <Card className="border-border shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{status?.enabled ? 'تعطيل صورة المقدمة' : 'تفعيل صورة المقدمة'}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {status?.enabled ? 'لن تظهر الصورة للمستخدمين' : 'ستظهر عند فتح التطبيق'}
                  </p>
                </div>
                <button type="button" onClick={() => void toggle()} disabled={saving || !status?.fileExists}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all disabled:opacity-40 ${status?.enabled ? 'border-amber-300 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 hover:bg-amber-100' : 'border-green-300 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-100'}`}>
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Power className="w-3.5 h-3.5" />}
                  {status?.enabled ? 'تعطيل' : 'تفعيل'}
                </button>
              </CardContent>
            </Card>

            {/* حذف */}
            <Card className="border-destructive/30 bg-destructive/5 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-destructive">حذف صورة المقدمة</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">يُحذف الملف نهائياً من الخادم</p>
                </div>
                {!confirmDeleteIntroImage ? (
                  <button type="button" onClick={() => setConfirmDeleteIntroImage(true)} disabled={deleting || !status?.fileExists}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 transition-all disabled:opacity-40 flex-shrink-0">
                    <Trash2 className="w-3.5 h-3.5" /> حذف نهائي
                  </button>
                ) : (
                  <div className="flex flex-col gap-1 items-end flex-shrink-0">
                    <span className="text-[10px] text-destructive font-bold">هل أنت متأكد؟</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setConfirmDeleteIntroImage(false)}
                        className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border text-muted-foreground hover:bg-secondary transition-colors">إلغاء</button>
                      <button type="button" onClick={() => void handleDelete()} disabled={deleting}
                        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-bold bg-destructive text-white hover:bg-destructive/90 disabled:opacity-60">
                        {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                        {deleting ? 'جارٍ...' : 'تأكيد'}
                      </button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Main Admin Page ──────────────────────────────────────────────────────────

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(ADMIN_TOKEN_KEY));
  const [activeTab, setActiveTab] = useState('dashboard');
  const [supportInitUserId, setSupportInitUserId] = useState<string | null>(null);
  const [supportSearch, setSupportSearch] = useState('');
  const [supportSearchFocus, setSupportSearchFocus] = useState(false);

  // Data (React Query)
  const queryClient = useQueryClient();
  const { data: stats, isError: statsError, refetch: refetchStats } = useQuery({ queryKey: ['admin-stats', token], queryFn: () => adminFetchStats(token!), enabled: !!token, retry: 1 });
  const { data: users = [], isError: usersError, refetch: refetchUsers } = useQuery({ queryKey: ['admin-users', token], queryFn: () => adminFetchUsers(token!), enabled: !!token, staleTime: 0, refetchInterval: 3000, refetchOnMount: true, retry: 1 });
  const { data: deletionRequests = [], isError: deletionReqsError, refetch: refetchDeletionReqs } = useQuery({ queryKey: ['admin-deletion-reqs', token], queryFn: () => adminFetchDeletionRequests(token!), enabled: !!token, refetchInterval: 15000, staleTime: 15000, refetchOnMount: true, retry: 1 });
  const { data: buySellOverrides = {} } = useQuery({ queryKey: ['admin-buy-sell-overrides'], queryFn: adminFetchBuySellOverrides, enabled: !!token });
  const { data: notifications = [] } = useQuery({ queryKey: ['admin-notifications'], queryFn: adminFetchNotifications, enabled: !!token });
  const { data: broadcastData } = useQuery({ queryKey: ['admin-broadcast'], queryFn: adminFetchBroadcast, enabled: !!token, refetchInterval: 60_000 });
  const broadcastActive = broadcastData ?? null;

  // Real-time new-events counters (polls /api/admin/new-events every 30s)
  const [newEvents, setNewEvents] = useState({ users: 0, applications: 0 });
  const newEventsCheckRef = useRef(new Date().toISOString());

  // Users tab state
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [restrictingUser, setRestrictingUser] = useState<string | null>(null);
  const [deletedSubTab, setDeletedSubTab] = useState<'recoverable' | 'permanent'>('recoverable');
  const [restrictReason, setRestrictReason] = useState('');
  const [restrictDays, setRestrictDays] = useState('');
  const [deletingUser, setDeletingUser] = useState<string | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  // Vendor management state (React Query)
  const { data: vendors = [], isError: vendorsError, refetch: refetchVendors } = useQuery({ queryKey: ['admin-vendors', token], queryFn: () => adminFetchVendors(token!), enabled: !!token, refetchInterval: 15000, staleTime: 15000, refetchOnMount: true, retry: 1 });
  const { data: vendorApplications = [], isError: vendorAppsError, refetch: refetchVendorApps } = useQuery({ queryKey: ['admin-vendor-apps', token], queryFn: () => adminFetchVendorApplications(token!), enabled: !!token, refetchInterval: 10000, refetchOnMount: true, staleTime: 10000, retry: 1 });
  void adminFetchAdminMessages;
  const { data: verifyRequests = [], isError: verifyReqsError, refetch: refetchVerifyReqs } = useQuery({ queryKey: ['admin-verify-reqs', token], queryFn: () => adminFetchVerifyRequests(token!), enabled: !!token, refetchInterval: 15000, staleTime: 15000, refetchOnMount: true, retry: 1 });
  const { data: adminErrors = [] } = useQuery({ queryKey: ['admin-errors', token], queryFn: () => adminFetchErrors(token!), enabled: !!token, refetchInterval: 15000, staleTime: 15000 });
  const { data: adminActivityLogs = [] } = useQuery({
    queryKey: ['admin-activity-logs', token],
    queryFn: async () => {
      const r = await fetch('/api/admin/activity-logs?limit=60', { headers: { 'X-Admin-Token': token! } });
      if (!r.ok) return [];
      return r.json() as Promise<{ id: string; actionType: string; actionLabel: string; targetId?: string; targetLabel?: string; actor?: string; createdAt: string }[]>;
    },
    enabled: !!token, refetchInterval: 20000, staleTime: 20000,
  });
  const { data: adminTicketsForBadge = [] } = useQuery({ queryKey: ['admin-tickets'], queryFn: fetchAdminTickets, enabled: !!token, refetchInterval: 10000, staleTime: 10000 });
  const [errorsFilter, setErrorsFilter] = useState<'all' | 'new' | 'investigating' | 'resolved'>('all');
  const [updatingErrorStatus, setUpdatingErrorStatus] = useState<string | null>(null);
  const [vendorAppFilter, setVendorAppFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [createVendorOpen, setCreateVendorOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState({ supabaseId: '', businessName: '', fullName: '', email: '', phone: '', governorate: '', city: '', address: '', category: '', trustScore: '50', logoUrl: '' });
  const [vendorSaving, setVendorSaving] = useState(false);
  const [vendorMsg, setVendorMsg] = useState('');
  const [notifTemplates, setNotifTemplates] = useState<NotifTemplates>(loadNotifTemplates);
  const [templatesDraft, setTemplatesDraft] = useState<NotifTemplates>(loadNotifTemplates);
  const [templatesSaved, setTemplatesSaved] = useState(false);
  const [autoTemplatesDraft, setAutoTemplatesDraft] = useState<AutoNotifTemplates>(DEFAULT_AUTO_TEMPLATES);
  const [autoTemplatesSaved, setAutoTemplatesSaved] = useState(false);
  const [autoTemplatesSaving, setAutoTemplatesSaving] = useState(false);
  useEffect(() => {
    if (!token) return;
    fetch('/api/admin/auto-notif-templates', { headers: { 'X-Admin-Token': token } })
      .then(r => r.ok ? r.json() as Promise<AutoNotifTemplates> : null)
      .then(data => { if (data) setAutoTemplatesDraft({ ...DEFAULT_AUTO_TEMPLATES, ...data }); })
      .catch(() => {});
  }, [token]);

  // Badge assignments: LiraPro → Legendary (rainbow), فريق LiraPro → Cyberpunk (admin)
  const badgeLira = 'rainbow' as const;
  const badgeTeam = 'admin' as const;

  // Gold/Metals override state (React Query)
  const [goldOverrideEdit, setGoldOverrideEdit] = useState<string | null>(null);
  const [goldOverrideMsg, setGoldOverrideMsg] = useState('');
  const { data: goldOverrideData } = useQuery({ queryKey: ['admin-gold-override'], queryFn: adminFetchGoldOverride, enabled: !!token });
  const goldOverrideActive = goldOverrideData?.isManual ?? false;
  const goldOverrideInput = goldOverrideEdit ?? goldOverrideData?.override?.pricePerGramSYP.toString() ?? '';
  const goldOverrideUpdatedAt = goldOverrideData?.override?.updatedAt ?? null;
  const { data: metalRatesRaw = {} } = useQuery({ queryKey: ['admin-metal-rates'], queryFn: adminFetchMetalRates, enabled: !!token });
  const metalOverrides = useMemo(() => {
    const map: Record<string, number> = {};
    Object.entries(metalRatesRaw).forEach(([sym, v]) => { if (v.isManual) map[sym] = v.priceSYP; });
    return map;
  }, [metalRatesRaw]);
  const metalOverridesDetail = metalRatesRaw;
  const [editMetal, setEditMetal] = useState<string | null>(null);
  const [editMetalVal, setEditMetalVal] = useState('');
  const [metalMsg, setMetalMsg] = useState('');

  // Override history state
  interface OverrideHistoryEntry { id: number; priceType: string; key: string; action: string; priceSYP: number | null; changedBy: string | null; changedAt: string; }
  const [overrideHistory, setOverrideHistory] = useState<OverrideHistoryEntry[]>([]);
  const [overrideHistoryOpen, setOverrideHistoryOpen] = useState(false);
  const [overrideHistoryLoading, setOverrideHistoryLoading] = useState(false);
  const [clearHistoryDialogOpen, setClearHistoryDialogOpen] = useState(false);
  const [clearHistoryDays, setClearHistoryDays] = useState<'all' | '30' | '90'>('all');
  const [clearHistoryLoading, setClearHistoryLoading] = useState(false);

  // Rates tab state (React Query)
  const { data: sypRateData } = useQuery({ queryKey: ['admin-syp-rate'], queryFn: adminFetchSypRate, enabled: !!token });
  const [sypRateEdit, setSypRateEdit] = useState<string | null>(null);
  const sypRateCurrent = sypRateData?.rate ?? 13500;
  const sypRateIsManual = sypRateData?.isManual ?? false;
  const sypRateInput = sypRateEdit ?? sypRateData?.rate.toString() ?? '13500';
  const sypRateUpdatedAt = sypRateData?.updatedAt ?? null;
  const [sypRateSaving, setSypRateSaving] = useState(false);
  const [sypRateMsg, setSypRateMsg] = useState('');
  const [editCurrency, setEditCurrency] = useState<string | null>(null);
  const [editBuyVal, setEditBuyVal] = useState('');
  const [editSellVal, setEditSellVal] = useState('');
  const [rateMsg, setRateMsg] = useState('');

  // Notifications tab state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState('info');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifMsg, setNotifMsg] = useState('');
  const [notifTarget, setNotifTarget] = useState<'all' | 'specific'>('all');
  const [notifUserSearch, setNotifUserSearch] = useState('');
  const [notifSelectedWallet, setNotifSelectedWallet] = useState<string | null>(null);
  const [notifSelectedName, setNotifSelectedName] = useState('');
  const [notifSender, setNotifSender] = useState<'فريق LiraPro' | 'LiraPro'>('LiraPro');
  const [notifLogTab, setNotifLogTab] = useState<'regular' | 'broadcast'>('regular');

  // Vendor detail drawer state
  const [vendorDetail, setVendorDetail] = useState<VendorProfileAdmin | null>(null);
  const [vendorDetailEdit, setVendorDetailEdit] = useState<VendorProfileAdmin | null>(null);
  const [vendorDetailSaving, setVendorDetailSaving] = useState(false);
  const [vendorDetailMsg, setVendorDetailMsg] = useState('');
  const [vendorDeleteConfirm, setVendorDeleteConfirm] = useState(false);
  const [vendorBanConfirm, setVendorBanConfirm] = useState<'ban' | 'activate' | null>(null);
  const [vendorLogoUploading, setVendorLogoUploading] = useState(false);

  const handleAdminLogoDelete = async () => {
    if (!vendorDetail) return;
    setVendorLogoUploading(true);
    try {
      const tok = sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
      const res = await fetch(`/api/admin/vendors/${vendorDetail.id}/logo`, {
        method: 'DELETE',
        headers: { 'x-admin-token': tok },
      });
      if (res.ok) {
        setVendorDetail((v: typeof vendorDetail) => v ? { ...v, logoUrl: undefined } : v);
        setVendorDetailEdit((v: typeof vendorDetailEdit) => v ? { ...v, logoUrl: undefined } : v);
        setAdminLogoImgLoaded(false);
        setVendorDetailMsg('تم حذف الصورة ✓');
        setTimeout(() => setVendorDetailMsg(''), 3000);
      } else {
        setVendorDetailMsg('فشل حذف الصورة ✗');
        setTimeout(() => setVendorDetailMsg(''), 3000);
      }
    } catch {
      setVendorDetailMsg('خطأ في الاتصال ✗');
      setTimeout(() => setVendorDetailMsg(''), 3000);
    }
    setVendorLogoUploading(false);
  };
  const [adminLogoImgLoaded, setAdminLogoImgLoaded] = useState(false);
  // Reset logo loading state when switching between vendors
  useEffect(() => { setAdminLogoImgLoaded(false); }, [vendorDetail?.id]);
  const [vendorBadgeType, setVendorBadgeType] = useState<string>('none');
  const [pendingBadgeType, setPendingBadgeType] = useState<string | null>(null);
  useEffect(() => {
    if (vendorDetail) setVendorBadgeType(vendorDetail.badgeType ?? (vendorDetail.isGolden ? 'gold' : 'none'));
    setPendingBadgeType(null);
  }, [vendorDetail?.id, vendorDetail?.badgeType]);
  const vendorLogoFileRef = useRef<HTMLInputElement>(null);
  const [vendorPersonalDataOpen, setVendorPersonalDataOpen] = useState(false);
  const [vendorRestrictOpen, setVendorRestrictOpen] = useState(false);
  const [vendorTrustOpen, setVendorTrustOpen] = useState(false);
  const [vendorAccountInfoOpen, setVendorAccountInfoOpen] = useState(false);
  const [vendorPricesModalOpen, setVendorPricesModalOpen] = useState(false);
  const [vendorPricesPageOpen, setVendorPricesPageOpen] = useState(false);
  const [adminPriceStatusFilter, setAdminPriceStatusFilter] = useState<'all'|'active'|'needsUpdate'|'disabled'>('all');
  const [vendorFollowersPageOpen, setVendorFollowersPageOpen] = useState(false);
  const [vendorRatingsPageOpen, setVendorRatingsPageOpen] = useState(false);
  const [vendorReportsPageOpen, setVendorReportsPageOpen] = useState(false);
  const [vendorTrustPageOpen, setVendorTrustPageOpen] = useState(false);
  const [vendorBadgeToggleConfirm, setVendorBadgeToggleConfirm] = useState(false);
  const [vendorBadgeGlow, setVendorBadgeGlow] = useState<boolean>(true);
  // Load badge glow state per vendor from localStorage
  useEffect(() => {
    if (!vendorDetail) return;
    const stored = localStorage.getItem(`syp-badge-glow-${vendorDetail.id}`);
    setVendorBadgeGlow(stored === null ? true : stored === 'true');
  }, [vendorDetail?.id]);
  const [vendorPersonalDataEditing, setVendorPersonalDataEditing] = useState(false);
  const [vendorRestrictDays, setVendorRestrictDays] = useState('');
  const [vendorRestrictMsg, setVendorRestrictMsg] = useState('');
  const [adminLightboxSrc, setAdminLightboxSrc] = useState<string | null>(null);
  const { data: vendorDetailPrices = [], isFetching: vendorPricesLoading } = useQuery({
    queryKey: ['admin-vendor-prices', vendorDetail?.supabaseId, token],
    queryFn: () => adminFetchVendorPrices(vendorDetail!.supabaseId, token!),
    enabled: !!vendorDetail?.supabaseId && !!token,
    staleTime: 0,
  });
  const { data: vendorRestriction, refetch: refetchVendorRestriction } = useQuery({
    queryKey: ['vendor-restriction-status', vendorDetailEdit?.supabaseId, token],
    queryFn: async () => {
      if (!vendorDetailEdit?.supabaseId || !token) return null;
      const res = await fetch(`/api/admin/vendors/${vendorDetailEdit.supabaseId}/vendor-restriction-status`, {
        headers: { 'X-Admin-Token': token },
      });
      if (!res.ok) return null;
      return res.json() as Promise<{ isRestricted: boolean; restrictedUntil: string | null; reason: string } | null>;
    },
    enabled: !!vendorDetailEdit?.supabaseId && !!token,
    staleTime: 0,
  });

  const [isRefreshing, setIsRefreshing] = useState(false);


  const toggleVerifiedVendor = async (id: number) => {
    if (!token || !vendorDetail) return;
    // Use vendorDetail.isGolden as source of truth (avoids stale query cache bug)
    const newIsGolden = !vendorDetail.isGolden;
    // Also update badge_type: if turning ON and badge was 'none', set to 'gold'; if turning OFF and badge was 'gold'/'none', set to 'none'
    const currentBadgeType = vendorDetail.badgeType ?? 'none';
    const newBadgeType = newIsGolden
      ? (currentBadgeType === 'none' ? 'gold' : currentBadgeType)
      : (currentBadgeType === 'gold' || currentBadgeType === 'none' ? 'none' : currentBadgeType);
    const upd = { ...vendorDetail, isGolden: newIsGolden, badgeType: newBadgeType };
    setVendorDetail(upd);
    setVendorDetailEdit(upd);
    setVendorBadgeType(newBadgeType);
    queryClient.setQueryData<VendorProfileAdmin[]>(['admin-vendors', token], arr =>
      arr?.map(v => v.id === id ? { ...v, isGolden: newIsGolden, badgeType: newBadgeType } : v) ?? []
    );
    const res = await fetch(`/api/admin/vendors/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
      body: JSON.stringify({ is_golden: newIsGolden }),
    }).catch(() => null);
    if (!res?.ok) {
      // Rollback on failure
      setVendorDetail(vendorDetail);
      setVendorDetailEdit(vendorDetail);
      setVendorBadgeType(currentBadgeType);
    } else {
      // Invalidate profile cache so profile page gets fresh badge data
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['vendor-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['vendor-public'] });
      void queryClient.invalidateQueries({ queryKey: ['vendor-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['market-price-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['my-followings'] });
      void queryClient.invalidateQueries({ queryKey: ['market-prices'] });
    }
  };

  const setBadgeTypeForVendor = async (id: number, type: string) => {
    if (!token) return;
    // Optimistic: update local state immediately
    setVendorBadgeType(type);
    setVendorDetail(v => v ? { ...v, badgeType: type } : v);
    try {
      await fetch(`/api/admin/vendors/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify({ badge_type: type }),
      });
      // Update admin vendor list cache
      queryClient.setQueryData<VendorProfileAdmin[]>(['admin-vendors', token], arr =>
        arr?.map(v => v.id === id ? { ...v, badgeType: type } : v) ?? []
      );
      // Invalidate all vendor-related caches so every page refetches fresh badge data
      void queryClient.invalidateQueries({ queryKey: ['vendor-public'] });
      void queryClient.invalidateQueries({ queryKey: ['market-price-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['my-followings'] });
      void queryClient.invalidateQueries({ queryKey: ['vendor-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['vendor-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['market-prices'] });
    } catch { /* silent */ }
  };

  interface VendorRating { id: string; vendorId: number; userName: string; rating: number; comment: string; createdAt: string; }
  const [vendorRatings, setVendorRatings] = useState<Record<number, VendorRating[]>>(() => {
    try { return JSON.parse(localStorage.getItem('syp-vendor-ratings') ?? '{}') as Record<number, VendorRating[]>; } catch { return {}; }
  });
  const [vendorReports, setVendorReports] = useState<Record<number, Array<{id:string;reporter:string;reason:string;createdAt:string}>>>(() => {
    try { return JSON.parse(localStorage.getItem('syp-vendor-reports') ?? '{}') as Record<number, Array<{id:string;reporter:string;reason:string;createdAt:string}>>; } catch { return {}; }
  });
  const [vendorDrawerPanel, setVendorDrawerPanel] = useState<'edit' | 'ratings' | 'reports'>('edit');
  const [newRatingStars, setNewRatingStars] = useState(5);
  const [newRatingComment, setNewRatingComment] = useState('');
  const [newRatingName, setNewRatingName] = useState('');

  interface DbVendorRating { id: string; rating: number; message: string | null; createdAt: string; userId: string; displayName: string; avatarUrl: string | null; }
  interface DbVendorReport { id: string; rating_id: string; reporter_user_id: string; reason: string; created_at: string; }
  const { data: vendorDbRatings = [], isFetching: dbRatingsLoading } = useQuery<DbVendorRating[]>({
    queryKey: ['admin-vendor-db-ratings', vendorDetail?.supabaseId, token],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendors/${vendorDetail!.supabaseId}/ratings`, { headers: { 'X-Admin-Token': token! } });
      if (!res.ok) return [];
      return res.json() as Promise<DbVendorRating[]>;
    },
    enabled: !!vendorDetail?.supabaseId && !!token,
    staleTime: 0,
  });
  const { data: vendorDbReports = [], isFetching: dbReportsLoading } = useQuery<DbVendorReport[]>({
    queryKey: ['admin-vendor-db-reports', vendorDetail?.supabaseId, token],
    queryFn: async () => {
      const res = await fetch(`/api/admin/vendors/${vendorDetail!.supabaseId}/reports`, { headers: { 'X-Admin-Token': token! } });
      if (!res.ok) return [];
      return res.json() as Promise<DbVendorReport[]>;
    },
    enabled: !!vendorDetail?.supabaseId && !!token,
    staleTime: 0,
  });

  // Notification bulk selection
  const [selectedNotifIds, setSelectedNotifIds] = useState<Set<number>>(new Set());
  const toggleNotifSelect = (id: number) => {
    setSelectedNotifIds(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  // Suspicious prices tab state
  const [suspiciousPrices, setSuspiciousPrices] = useState<Array<{id:number;vendorId:number;vendorName:string;product:string;category:string;price:number;refPrice:number;deviation:number;pct:number}>>([]);
  const [suspiciousLoading, setSuspiciousLoading] = useState(false);
  const [suspiciousReviewed, setSuspiciousReviewed] = useState<Set<number>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem('syp-suspicious-reviewed') ?? '[]') as number[]); } catch { return new Set(); }
  });

  // Expandable request states
  const [expandedDelReqId, setExpandedDelReqId] = useState<string | null>(null);
  const [expandedVerifyReqId, setExpandedVerifyReqId] = useState<string | null>(null);

  // Categories tab state
  const [catView, setCatView] = useState<'categories' | 'vendors'>('categories');
  const [catSelectedId, setCatSelectedId] = useState<string | null>(null);
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorStatusFilter, setVendorStatusFilter] = useState<'all' | 'active' | 'disabled' | 'restricted'>('all');

  // Action notification modal (shared for ban / delete / restrict / requests)
  interface ActionNotifState {
    visible: boolean; walletId?: string; targetName?: string;
    title: string; body: string; type: 'info' | 'success' | 'warning';
    sender: 'LiraPro' | 'فريق LiraPro';
    sending: boolean; msg: string;
  }
  const [actionNotif, setActionNotif] = useState<ActionNotifState | null>(null);

  // Custom confirm/alert modal (replaces window.confirm and window.alert)
  interface ConfirmModalOpts {
    title: string; body: string;
    confirmLabel?: string; cancelLabel?: string;
    destructive?: boolean; alertOnly?: boolean;
    onConfirm?: () => void | Promise<void>;
  }
  const [confirmModal, setConfirmModal] = useState<(ConfirmModalOpts & { open: boolean }) | null>(null);
  const openConfirm = useCallback((opts: ConfirmModalOpts) => setConfirmModal({ ...opts, open: true }), []);
  const closeConfirm = useCallback(() => setConfirmModal(m => m ? { ...m, open: false } : null), []);

  // Badge sender assignment (system tab)
  const [badgeAssignedSender, setBadgeAssignedSender] = useState<string>(() => {
    try { return localStorage.getItem('admin-badge-sender') ?? 'LiraPro'; } catch { return 'LiraPro'; }
  });
  const _changeBadgeSender = (name: string) => {
    setBadgeAssignedSender(name);
    try { localStorage.setItem('admin-badge-sender', name); } catch { /**/ }
  };

  // Verification requests state (via useQuery above)
  const [verifySubTab, setVerifySubTab] = useState<'deletion' | 'verification'>('deletion');

  // User LPH / verify maps (derived via useMemo — see below)

  // Accept application panel
  const [acceptingApp, setAcceptingApp] = useState<VendorApplication | null>(null);
  const [acceptUserId, setAcceptUserId] = useState('');
  const [acceptTrustScore, setAcceptTrustScore] = useState('50');
  const [_acceptLphId, setAcceptLphId] = useState('');
  const [acceptSaving, setAcceptSaving] = useState(false);
  const [acceptMsg, setAcceptMsg] = useState('');

  // Reject application panel
  const [rejectingApp, setRejectingApp] = useState<VendorApplication | null>(null);
  const [rejectSaving, setRejectSaving] = useState(false);
  const [rejectMsg, setRejectMsg] = useState('');

  // Bulk selection state
  const [selectedApps, setSelectedApps] = useState<Set<string>>(new Set());
  const [selectedDeletionReqs, setSelectedDeletionReqs] = useState<Set<string>>(new Set());
  const [selectedPermUsers, setSelectedPermUsers] = useState<Set<string>>(new Set());
  const [selectedVerifyReqs, setSelectedVerifyReqs] = useState<Set<string>>(new Set());
  const [bulkDeletingApps, setBulkDeletingApps] = useState(false);
  const [bulkDeletingReqs, setBulkDeletingReqs] = useState(false);
  const [bulkDeletingPermUsers, setBulkDeletingPermUsers] = useState(false);
  const [bulkDeletingVerifyReqs, setBulkDeletingVerifyReqs] = useState(false);

  // Real-time clock for online user counter (updates every 2s)
  const [nowTs, setNowTs] = useState(() => Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  // Admin toast feedback
  const [adminToast, setAdminToast] = useState<{ text: string; ok: boolean } | null>(null);
  const showAdminToast = useCallback((text: string, ok = true) => {
    setAdminToast({ text, ok });
    setTimeout(() => setAdminToast(null), 1800);
  }, []);

  // Karat gold overrides (derived from metalRatesRaw)
  const karatOverrides = useMemo(() => {
    const map: Record<string, number> = {};
    Object.entries(metalRatesRaw).forEach(([sym, v]) => { if (sym.startsWith('GOLD_') && v.isManual) map[sym] = v.priceSYP; });
    return map;
  }, [metalRatesRaw]);
  const karatOverridesDetail = useMemo(() => {
    const detail: Record<string, { priceSYP: number; updatedAt: string; isManual: boolean }> = {};
    Object.entries(metalRatesRaw).forEach(([sym, v]) => { if (sym.startsWith('GOLD_')) detail[sym] = v; });
    return detail;
  }, [metalRatesRaw]);
  const [editKarat, setEditKarat] = useState<string | null>(null);
  const [editKaratVal, setEditKaratVal] = useState('');
  const [karatMsg, setKaratMsg] = useState('');

  // System info editing
  const [sysInfoEditing, setSysInfoEditing] = useState(false);
  const [sysInfoPassword, setSysInfoPassword] = useState('');
  const [sysInfoEdits, setSysInfoEdits] = useState({ appName: 'LiraPro', version: 'v3.0 Pro', currencies: '150+', pricesProvider: 'MetalPriceAPI', cacheInterval: '8 ساعات' });
  const [sysInfoMsg, setSysInfoMsg] = useState('');

  // Expanded notification in history
  const [expandedNotifId, setExpandedNotifId] = useState<number | null>(null);

  // Live Broadcast state
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastTextColor, setBroadcastTextColor] = useState('#ffffff');
  const [broadcastCountdownEnabled, setBroadcastCountdownEnabled] = useState(false);
  const [broadcastCountdownSecs, setBroadcastCountdownSecs] = useState('60');
  const [broadcastCountdownColor, setBroadcastCountdownColor] = useState('#ff4444');
  const [broadcastSpeed, setBroadcastSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [broadcastDir, setBroadcastDir] = useState<'rtl' | 'ltr'>('rtl');
  const [broadcastElapsed, setBroadcastElapsed] = useState(0);
  const [broadcastRemaining, setBroadcastRemaining] = useState(0);
  const [broadcastStarting, setBroadcastStarting] = useState(false);
  const [viewedNotifId, setViewedNotifId] = useState<number | null>(null);
  const [notifViewers, setNotifViewers] = useState<{ count: number; viewers: { walletId: string; viewedAt: string }[] } | null>(null);
  const [loadingViewers, setLoadingViewers] = useState(false);

  const fetchNotifViewers = useCallback(async (id: number) => {
    setLoadingViewers(true);
    setNotifViewers(null);
    try {
      const res = await fetch(`/api/notifications/${id}/viewers`, { headers: { 'X-Admin-Token': token ?? '' } });
      if (res.ok) setNotifViewers(await res.json() as { count: number; viewers: { walletId: string; viewedAt: string }[] });
    } catch {}
    setLoadingViewers(false);
  }, [token]);
  // Notification inline editing
  const [editingNotifId, setEditingNotifId] = useState<number | null>(null);
  const [editNotifTitle, setEditNotifTitle] = useState('');
  const [editNotifBody, setEditNotifBody] = useState('');
  const [savingNotif, setSavingNotif] = useState(false);

  // Expanded application cards (for approved/rejected)
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);

  // User inline editing
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [userEditForm, setUserEditForm] = useState({ fullName: '', phone: '', email: '', fatherName: '', gender: '', address: '', province: '', city: '', dob: '' });
  const [userEditSaving, setUserEditSaving] = useState(false);
  const [userEditResult, setUserEditResult] = useState<'ok' | 'err' | null>(null);

  // API data
  const { data: ratesData, refetch: refetchRates } = useGetExchangeRates();
  const { data: goldData, refetch: refetchGold } = useGetGoldPrices();
  const rates = ratesData?.rates ?? {};
  const usdToSyp = sypRateIsManual ? sypRateCurrent : (ratesData?.usd_to_syp ?? 13500);
  const goldKarat24 = goldData?.karats.find(k => k.karat === 24);
  const tabRef = useRef<HTMLDivElement>(null);

  // ── Action handlers ─────────────────────────────────────────────────────────

  const startBroadcast = async () => {
    if (!broadcastText.trim() || !token) return;
    setBroadcastStarting(true);
    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify({
          text: broadcastText,
          textColor: broadcastTextColor,
          speed: broadcastSpeed,
          dir: broadcastDir,
          ...(broadcastCountdownEnabled && parseInt(broadcastCountdownSecs) > 0 ? {
            countdown: parseInt(broadcastCountdownSecs),
            countdownColor: broadcastCountdownColor,
          } : {}),
        }),
      });
      if (res.ok) {
        const data = await res.json() as BroadcastData;
        queryClient.setQueryData<BroadcastData | null>(['admin-broadcast'], data);
        setBroadcastElapsed(0);
        if (data.endsAt) setBroadcastRemaining(Math.max(0, Math.floor((new Date(data.endsAt).getTime() - Date.now()) / 1000)));
        setBroadcastText('');
      }
    } catch {} finally { setBroadcastStarting(false); }
  };

  const stopBroadcast = async () => {
    if (!token) return;
    await fetch('/api/broadcast', { method: 'DELETE', headers: { 'X-Admin-Token': token } });
    queryClient.setQueryData<BroadcastData | null>(['admin-broadcast'], null);
    setBroadcastElapsed(0);
    setBroadcastRemaining(0);
  };




  const saveVendor = async () => {
    if (!vendorForm.businessName || !vendorForm.category) {
      setVendorMsg('اسم النشاط والفئة مطلوبان'); return;
    }
    setVendorSaving(true);
    try {
      const res = await fetch('/api/admin/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          user_id: vendorForm.supabaseId || null,
          business_name: vendorForm.businessName,
          owner_name: vendorForm.fullName || '',
          email: vendorForm.email || '',
          phone: vendorForm.phone || '',
          governorate: vendorForm.governorate || '',
          city: vendorForm.city || '',
          address: vendorForm.address || '',
          category_ids: vendorForm.category ? [vendorForm.category] : [],
          trust_score: Math.min(10, Math.max(1, Math.round(Number(vendorForm.trustScore) / 10))),
        }),
      });
      if (res.ok) {
        setVendorMsg('تم إنشاء حساب التاجر بنجاح');
        setCreateVendorOpen(false);
        setVendorForm({ supabaseId: '', businessName: '', fullName: '', email: '', phone: '', governorate: '', city: '', address: '', category: '', trustScore: '50', logoUrl: '' });
        void queryClient.invalidateQueries({ queryKey: ['admin-vendors', token] });
        document.dispatchEvent(new CustomEvent('syp-vendor-approved'));
        setTimeout(() => setVendorMsg(''), 4000);
      } else { const d = await res.json() as { error?: string }; setVendorMsg(`${d.error ?? 'فشل الإنشاء'}`); }
    } catch { setVendorMsg('خطأ في الاتصال'); }
    setVendorSaving(false);
  };

  const updateAppStatus = async (id: string, status: 'approved' | 'rejected', adminNotes?: string) => {
    if (status === 'approved') {
      const app = vendorApplications.find(a => a.id === id);
      if (app) {
        setAcceptingApp(app);
        setAcceptUserId(app.userId ?? '');
        setAcceptTrustScore('50');
        setAcceptLphId('');
        setAcceptMsg('');
        return;
      }
    }
    await fetch(`/api/admin/vendor-applications/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
      body: JSON.stringify({ status, reject_reason: adminNotes }),
    });
    void queryClient.invalidateQueries({ queryKey: ['admin-vendor-apps', token] });
  };

  const confirmAcceptApp = async () => {
    if (!acceptingApp) return;
    if (!acceptUserId.trim()) { setAcceptMsg('يرجى إدخال Supabase ID'); return; }
    setAcceptSaving(true);
    try {
      const targetUser = users.find(u => u.supabaseId === acceptUserId.trim());
      const targetWalletId = targetUser?.walletId;
      await fetch(`/api/admin/vendor-applications/${acceptingApp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          status: 'approved',
          ...(targetWalletId ? {
            notifyWalletId: targetWalletId,
            notifyTitle: notifTemplates.vendorApproved.title,
            notifyBody: notifTemplates.vendorApproved.body,
            notifyType: 'success',
            notifyCategory: 'vendors',
          } : {}),
        }),
      });
      await fetch('/api/admin/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          user_id: acceptUserId.trim() || null,
          business_name: acceptingApp.businessName,
          owner_name: acceptingApp.fullName,
          email: acceptingApp.email,
          phone: acceptingApp.phone,
          governorate: acceptingApp.governorate,
          city: acceptingApp.city,
          address: acceptingApp.address,
          category_ids: acceptingApp.category ? [acceptingApp.category] : [],
          trust_score: Math.min(10, Math.max(1, Math.round(Number(acceptTrustScore) / 10))),
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-vendor-apps', token] });
      void queryClient.invalidateQueries({ queryKey: ['admin-vendors', token] });
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
      setAcceptingApp(null);
      document.dispatchEvent(new CustomEvent('syp-vendor-approved'));
    } catch { setAcceptMsg('خطأ في الاتصال'); }
    setAcceptSaving(false);
  };

  const confirmRejectApp = async () => {
    if (!rejectingApp) return;
    setRejectSaving(true);
    try {
      const targetUser = users.find(u =>
        u.email?.toLowerCase() === rejectingApp.email?.toLowerCase()
      );
      const targetWalletId = targetUser?.walletId;
      await fetch(`/api/admin/vendor-applications/${rejectingApp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          status: 'rejected',
          ...(targetWalletId ? {
            notifyWalletId: targetWalletId,
            notifyTitle: notifTemplates.vendorRejected.title,
            notifyBody: notifTemplates.vendorRejected.body,
            notifyType: 'warning',
            notifyCategory: 'vendors',
          } : {}),
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-vendor-apps', token] });
      setRejectingApp(null);
    } catch { setRejectMsg('خطأ في الاتصال'); }
    setRejectSaving(false);
  };

  const _deleteVendor = (id: number) => {
    openConfirm({
      title: 'حذف التاجر',
      body: 'هل أنت متأكد من حذف هذا التاجر؟ سيتم إعادة دوره لمستخدم عادي.',
      destructive: true,
      confirmLabel: 'حذف',
      onConfirm: async () => {
        await fetch(`/api/admin/vendors/${id}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
          body: JSON.stringify({
            notifyTitle: notifTemplates.vendorDeleted.title,
            notifyBody: notifTemplates.vendorDeleted.body,
            notifyType: 'warning',
            notifyCategory: 'account',
          }),
        });
        // Immediately downgrade the vendor user to private in the cache
        const vendorObj = vendors.find(v => v.id === id);
        if (vendorObj?.supabaseId) {
          queryClient.setQueryData<RegisteredUser[]>(['admin-users', token], old =>
            (old ?? []).map(u => u.supabaseId === vendorObj.supabaseId ? { ...u, accountType: 'private' as const } : u)
          );
        }
        void queryClient.invalidateQueries({ queryKey: ['admin-vendors', token] });
        // Delay admin-users refetch to avoid race: Supabase update must propagate first
        setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ['admin-users', token] }); }, 1500);
        document.dispatchEvent(new CustomEvent('syp-vendor-deleted'));
      },
    });
  };

  const fetchOverrideHistory = useCallback(async () => {
    setOverrideHistoryLoading(true);
    try {
      const res = await fetch('/api/admin/override-history?limit=50', {
        headers: { 'X-Admin-Token': token ?? '' },
      });
      if (res.ok) {
        const data = await res.json() as OverrideHistoryEntry[];
        setOverrideHistory(data);
      }
    } catch {} finally {
      setOverrideHistoryLoading(false);
    }
  }, [token]);

  const handleClearHistory = useCallback(async () => {
    setClearHistoryLoading(true);
    try {
      const url = clearHistoryDays === 'all'
        ? '/api/admin/override-history'
        : `/api/admin/override-history?olderThanDays=${clearHistoryDays}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: { 'X-Admin-Token': token ?? '' },
      });
      if (res.ok) {
        setClearHistoryDialogOpen(false);
        setOverrideHistory([]);
        await fetchOverrideHistory();
      }
    } catch {} finally {
      setClearHistoryLoading(false);
    }
  }, [token, clearHistoryDays, fetchOverrideHistory]);



  const saveGoldOverride = async () => {
    const price = parseFloat(goldOverrideInput.replace(/,/g, ''));
    if (isNaN(price) || price <= 0) { setGoldOverrideMsg('يرجى إدخال رقم صحيح'); return; }
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch('/api/settings/gold-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ pricePerGramSYP: price }),
      });
      if (res.ok) {
        void queryClient.invalidateQueries({ queryKey: ['admin-gold-override'] });
        setGoldOverrideEdit(null);
        setGoldOverrideMsg('تم حفظ سعر الذهب اليدوي');
        refetchGold();
        setTimeout(() => setGoldOverrideMsg(''), 3000);
      }
    } catch { setGoldOverrideMsg('فشل الحفظ'); }
  };

  const clearGoldOvr = async () => {
    try {
      const sbToken = await getSupabaseToken();
      await fetch('/api/settings/gold-rate', { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) } });
      void queryClient.invalidateQueries({ queryKey: ['admin-gold-override'] });
      setGoldOverrideMsg('تم إلغاء التجاوز، سيعود للسعر التلقائي');
      refetchGold();
      setTimeout(() => setGoldOverrideMsg(''), 3000);
    } catch {}
  };

  const reactivateMetalOvr = async (symbol: string) => {
    const detail = metalOverridesDetail[symbol];
    if (!detail) return;
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch(`/api/settings/metal-rates/${symbol}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ priceSYP: detail.priceSYP }),
      });
      if (res.ok) {
        setMetalMsg('تم تفعيل السعر المحفوظ');
        void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
        setTimeout(() => setMetalMsg(''), 3000);
      }
    } catch {}
  };

  const saveMetalOverride = async (symbol: string) => {
    const price = parseFloat(editMetalVal.replace(/,/g, ''));
    if (isNaN(price) || price <= 0) { setMetalMsg('يرجى إدخال رقم صحيح'); return; }
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch(`/api/settings/metal-rates/${symbol}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ priceSYP: price }),
      });
      if (res.ok) {
        setEditMetal(null);
        setEditMetalVal('');
        setMetalMsg('تم حفظ السعر');
        void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
        setTimeout(() => setMetalMsg(''), 3000);
      }
    } catch { setMetalMsg('فشل الحفظ'); }
  };

  const clearMetalOvr = async (symbol: string) => {
    try {
      const sbToken = await getSupabaseToken();
      await fetch(`/api/settings/metal-rates/${symbol}`, { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) } });
      void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
    } catch {}
  };



  /** Returns the current Supabase access token to send as Authorization header. */
  const getSupabaseToken = useCallback(async (): Promise<string> => {
    try {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? '';
    } catch {
      return '';
    }
  }, []);

  // Poll for new user registrations and vendor applications every 30s
  useEffect(() => {
    if (!token) return;
    let alive = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/admin/new-events?since=${encodeURIComponent(newEventsCheckRef.current)}`, {
          headers: { 'X-Admin-Token': token },
        });
        if (res.ok && alive) {
          const data = await res.json() as { newUsers: number; newApplications: number; checkedAt: string };
          newEventsCheckRef.current = data.checkedAt;
          setNewEvents({ users: data.newUsers, applications: data.newApplications });
        }
      } catch { /* silent */ }
    };
    void poll();
    const id = setInterval(() => void poll(), 30_000);
    return () => { alive = false; clearInterval(id); };
  }, [token]);

  // Broadcast: live elapsed + countdown timers
  useEffect(() => {
    if (!broadcastActive) return;
    const interval = setInterval(() => {
      setBroadcastElapsed(Math.floor((Date.now() - new Date(broadcastActive.startedAt).getTime()) / 1000));
      if (broadcastActive.endsAt) {
        const rem = Math.max(0, Math.floor((new Date(broadcastActive.endsAt).getTime() - Date.now()) / 1000));
        setBroadcastRemaining(rem);
        if (rem === 0) {
          queryClient.setQueryData<BroadcastData | null>(['admin-broadcast'], null);
          clearInterval(interval);
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [broadcastActive, queryClient]);

  // Compute AI rating stats from all stored conversations
  const aiRatingStats = useMemo(() => {
    const dailyMap: Record<string, { up: number; down: number }> = {};
    let totalUp = 0, totalDown = 0;
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith('syp-conv-')) continue;
      try {
        const conv = JSON.parse(localStorage.getItem(key) ?? '');
        for (const msg of (conv?.msgs ?? [])) {
          if (!msg.rating) continue;
          const day = new Date(msg.timestamp).toISOString().slice(0, 10);
          if (!dailyMap[day]) dailyMap[day] = { up: 0, down: 0 };
          if (msg.rating === 'up') { totalUp++; dailyMap[day].up++; }
          else if (msg.rating === 'down') { totalDown++; dailyMap[day].down++; }
        }
      } catch {}
    }
    const daily = Object.entries(dailyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([date, counts]) => ({ date, ...counts }));
    return { totalUp, totalDown, daily };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ── Supabase Real-Time Subscriptions ──────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
        void queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendor_applications' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-vendor-apps', token] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendors' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-vendors', token] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bans' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
        void queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delete_requests' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['admin-deletion-reqs', token] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [token, queryClient]);


  const userLphIds = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach(u => { if (u.supabaseId) { const lph = localStorage.getItem(`syp-lph-${u.supabaseId}`); if (lph) map[u.supabaseId] = lph; } });
    return map;
  }, [users]);
  const [verifyStatusOverride, setVerifyStatusOverride] = useState<Record<string, string>>({});
  const userVerifyStatus = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach(u => {
      if (u.supabaseId) {
        const v = localStorage.getItem(`syp-verify-status-${u.supabaseId}`);
        // Seed from actual backend accountType when no localStorage override exists
        map[u.supabaseId] = v ?? (u.accountType === 'provider' ? 'approved' : 'rejected');
      }
    });
    return { ...map, ...verifyStatusOverride };
  }, [users, verifyStatusOverride]);

  // ── Action handlers ────────────────────────────────────────────────────────

  const handleRestrictUser = async (walletId: string) => {
    const u = users.find(u => u.walletId === walletId);
    const days = parseInt(restrictDays);
    if (!days || days < 1) return;
    try {
      const res = await fetch(`/api/admin/users/${walletId}/restrict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({ reason: restrictReason || 'تم التقييد من قبل المدير', days }),
      });
      setRestrictReason('');
      setRestrictDays('');
      setRestrictingUser(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
      if (res.ok) {
        showAdminToast(`تم تقييد ${u?.fullName || u?.businessName || walletId} لمدة ${days} يوم`);
        const tmpl = autoTemplatesDraft.vendorRestrict;
        const name = u?.fullName || u?.businessName || '';
        const fillV = (s: string) => s.replace(/{businessName}/g, name).replace(/{days}/g, String(days)).replace(/{reason}/g, restrictReason ? `${restrictReason}. ` : '');
        fetch('/api/notifications/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
          body: JSON.stringify({ walletId, title: fillV(tmpl?.title ?? 'تقييد الحساب'), body: fillV(tmpl?.body ?? `تم تقييد حسابك لمدة ${days} يوم.`), type: 'warning', skipDedup: true }),
        }).catch(() => {});
      } else showAdminToast('فشل تطبيق التقييد', false);
    } catch { showAdminToast('خطأ في الاتصال', false); }
  };

  const handleUnrestrictUser = async (walletId: string) => {
    const u = users.find(u => u.walletId === walletId);
    try {
      const res = await fetch(`/api/admin/users/${walletId}/unrestrict`, {
        method: 'POST',
        headers: { 'X-Admin-Token': token ?? '' },
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
      if (res.ok) {
        showAdminToast(`تم رفع التقييد عن ${u?.fullName || u?.businessName || walletId}`);
        const tmpl = autoTemplatesDraft.vendorUnrestrict;
        const name = u?.fullName || u?.businessName || '';
        const fillV = (s: string) => s.replace(/{businessName}/g, name);
        fetch('/api/notifications/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
          body: JSON.stringify({ walletId, title: fillV(tmpl?.title ?? 'رفع التقييد'), body: fillV(tmpl?.body ?? 'تم رفع التقييد عن حسابك.'), type: 'success', skipDedup: true }),
        }).catch(() => {});
      } else showAdminToast('فشل رفع التقييد', false);
    } catch { showAdminToast('خطأ في الاتصال', false); }
  };

  const handleSoftDeleteUser = async (walletId: string) => {
    const u = users.find(u => u.walletId === walletId);
    try {
      await fetch(`/api/admin/users/${walletId}/soft-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({ reason: deleteReason || 'تم حذف الحساب من قبل المدير' }),
      });
      setDeleteReason('');
      setDeletingUser(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
    } catch {}
  };

  const handleUndeleteUser = async (walletId: string) => {
    const u = users.find(u => u.walletId === walletId);
    try {
      const res = await fetch(`/api/admin/users/${walletId}/undelete`, {
        method: 'POST',
        headers: { 'X-Admin-Token': token ?? '' },
      });
      if (!res.ok) return;
      setDeletingUser(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
    } catch {}
  };

  const handleDeleteUser = (walletId: string) => {
    const u = users.find(u => u.walletId === walletId);
    openConfirm({
      title: 'حذف المستخدم نهائياً',
      body: `هل أنت متأكد من حذف ${u?.fullName || u?.email || walletId}؟ سيُحذف من قاعدة البيانات وحساب Supabase بشكل دائم لا يمكن التراجع عنه.`,
      destructive: true,
      confirmLabel: 'حذف نهائياً',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/users/${walletId}`, {
            method: 'DELETE',
            headers: { 'X-Admin-Token': token ?? '' },
          });
          setExpandedUser(null);
          await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
          await queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
          if (res.ok) showAdminToast(`تم حذف ${u?.fullName || u?.email || walletId} نهائياً`);
          else showAdminToast('فشل حذف المستخدم', false);
        } catch { showAdminToast('خطأ في الاتصال', false); }
      },
    });
  };

  const handleDeletionRequest = async (id: string, req: DeletionRequest) => {
    queryClient.setQueryData<DeletionRequest[]>(['admin-deletion-reqs', token], prev =>
      prev?.map(r => r.id === id ? { ...r, status: 'handled' } : r) ?? []
    );
    try {
      await fetch(`/api/admin/deletion-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          status: 'handled',
          ...(req.walletId ? {
            notifyWalletId: req.walletId,
            notifyTitle: notifTemplates.deletionApproved.title,
            notifyBody: notifTemplates.deletionApproved.body,
            notifyType: 'info',
            notifyCategory: 'account',
          } : {}),
        }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-deletion-reqs', token] });
      void queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
    } catch {
      void queryClient.invalidateQueries({ queryKey: ['admin-deletion-reqs', token] });
    }
  };

  const handleDeletionReject = async (id: string, req: DeletionRequest) => {
    try {
      await fetch(`/api/admin/deletion-requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({
          status: 'rejected',
          ...(req.walletId ? {
            notifyWalletId: req.walletId,
            notifyTitle: notifTemplates.deletionRejected.title,
            notifyBody: notifTemplates.deletionRejected.body,
            notifyType: 'warning',
            notifyCategory: 'account',
          } : {}),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-deletion-reqs', token] });
      await queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
    } catch {}
  };

  const saveBuySellOverride = async (code: string) => {
    const buyPrice = editBuyVal ? parseFloat(editBuyVal) : undefined;
    const sellPrice = editSellVal ? parseFloat(editSellVal) : undefined;
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch('/api/admin/rate-overrides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ code, buyPrice, sellPrice }),
      });
      if (res.ok) {
        setRateMsg('تم حفظ السعر بنجاح');
        setEditCurrency(null);
        setEditBuyVal('');
        setEditSellVal('');
        await queryClient.invalidateQueries({ queryKey: ['admin-buy-sell-overrides'] });
        setTimeout(() => setRateMsg(''), 3000);
      }
    } catch {}
  };

  const deleteBuySellOverride = async (code: string) => {
    try {
      const sbToken = await getSupabaseToken();
      await fetch(`/api/admin/rate-overrides/${code}`, {
        method: 'DELETE',
        headers: { 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-buy-sell-overrides'] });
    } catch {}
  };

  const saveSypRate = async (newIsManual: boolean) => {
    if (!token) return;
    setSypRateSaving(true);
    const rate = parseFloat(sypRateInput.replace(/,/g, ''));
    if (isNaN(rate) || rate <= 0) { setSypRateMsg('يرجى إدخال رقم صحيح'); setSypRateSaving(false); return; }
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch('/api/settings/syp-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token, ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ rate, isManual: newIsManual }),
      });
      if (res.ok) {
        const data = await res.json() as { rate: number; isManual: boolean; updatedAt: string };
        void queryClient.invalidateQueries({ queryKey: ['admin-syp-rate'] });
        setSypRateEdit(null);
        setSypRateMsg(data.isManual ? 'تم تفعيل السعر اليدوي بنجاح' : 'تم الرجوع للسعر التلقائي بنجاح');
        refetchRates(); refetchGold();
        setTimeout(() => setSypRateMsg(''), 4000);
      } else {
        setSypRateMsg('فشل الحفظ، حاول مجدداً');
      }
    } catch { setSypRateMsg('خطأ في الاتصال'); }
    setSypRateSaving(false);
  };

  const sendNotification = async () => {
    if (!notifTitle || !notifBody || !token) return;
    if (notifTarget === 'specific' && !notifSelectedWallet) {
      setNotifMsg('يرجى اختيار مستخدم محدد');
      return;
    }
    setSendingNotif(true);
    try {
      if (notifTarget === 'specific' && notifSelectedWallet) {
        const res = await fetch('/api/notifications/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
          body: JSON.stringify({
            walletId: notifSelectedWallet,
            title: notifTitle, body: notifBody, type: notifType,
            ...(notifSender ? { sender: notifSender } : {}),
            ...(notifSelectedName ? { targetName: notifSelectedName } : {}),
          }),
        });
        if (res.ok) {
          setNotifMsg('تم إرسال الإشعار الشخصي بنجاح');
          setNotifTitle(''); setNotifBody('');
          setNotifSelectedWallet(null); setNotifSelectedName(''); setNotifUserSearch('');
          setTimeout(() => setNotifMsg(''), 3000);
        } else { setNotifMsg('فشل إرسال الإشعار الشخصي'); }
      } else {
        const res = await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
          body: JSON.stringify({
            title: notifTitle, body: notifBody, type: notifType,
            ...(notifSender ? { sender: notifSender } : {}),
          }),
        });
        if (res.ok) {
          setNotifMsg('تم الإرسال لجميع المستخدمين بنجاح');
          setNotifTitle(''); setNotifBody('');
          await queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
          await queryClient.invalidateQueries({ queryKey: ['admin-stats', token] });
          setTimeout(() => setNotifMsg(''), 3000);
        } else { setNotifMsg('فشل الإرسال، حاول مجدداً'); }
      }
    } catch { setNotifMsg('خطأ في الاتصال، حاول مجدداً'); }
    setSendingNotif(false);
  };

  const saveVendorDetail = async () => {
    if (!vendorDetailEdit || !token) return;
    setVendorDetailSaving(true);
    try {
      const res = await fetch(`/api/admin/vendors/${vendorDetailEdit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify({
          businessName: vendorDetailEdit.businessName,
          fullName: vendorDetailEdit.fullName,
          email: vendorDetailEdit.email,
          phone: vendorDetailEdit.phone,
          governorate: vendorDetailEdit.governorate,
          city: vendorDetailEdit.city,
          category: vendorDetailEdit.category,
          trustScore: vendorDetailEdit.trustScore,
          isActive: vendorDetailEdit.isActive,
        }),
      });
      if (res.ok) {
        await res.json();
        const saved = { ...vendorDetailEdit };
        setVendorDetail(saved);
        setVendorDetailEdit(saved);
        queryClient.setQueryData<VendorProfileAdmin[]>(['admin-vendors', token], v => v?.map(x => x.id === saved.id ? saved : x) ?? []);
        setVendorDetailMsg('تم الحفظ بنجاح ✓');
        setTimeout(() => setVendorDetailMsg(''), 3000);
      } else { setVendorDetailMsg('فشل الحفظ'); }
    } catch { setVendorDetailMsg('خطأ في الاتصال'); }
    setVendorDetailSaving(false);
  };

  const toggleVendorBan = async () => {
    if (!vendorDetailEdit || !token) return;
    const newIsActive = !vendorDetailEdit.isActive;
    const saved = { ...vendorDetailEdit, isActive: newIsActive };
    const tmpl = newIsActive ? autoTemplatesDraft.vendorActivated : autoTemplatesDraft.vendorBanned;
    const fillTmpl = (s: string) => s.replace(/\{businessName\}/g, saved.businessName);
    try {
      const res = await fetch(`/api/admin/vendors/${vendorDetailEdit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify({
          isActive: newIsActive,
          notifyTitle: fillTmpl(tmpl?.title ?? (newIsActive ? 'تم تفعيل حسابك التجاري ✓' : 'تم إيقاف حسابك التجاري')),
          notifyBody: fillTmpl(tmpl?.body ?? (newIsActive ? `تم إعادة تفعيل حساب ${saved.businessName} على المنصة.` : `تم إيقاف حساب ${saved.businessName} مؤقتاً من قِبَل الإدارة.`)),
          notifyType: newIsActive ? 'success' : 'warning',
          notifyCategory: 'vendors',
        }),
      });
      if (res.ok) {
        setVendorDetail(saved);
        setVendorDetailEdit(saved);
        queryClient.setQueryData<VendorProfileAdmin[]>(['admin-vendors', token], v => v?.map(x => x.id === saved.id ? saved : x) ?? []);
      }
    } catch { /**/ }
  };

  const deleteVendorFromDetail = () => {
    if (!vendorDetail) return;
    setVendorDeleteConfirm(true);
  };

  const confirmDeleteVendor = async () => {
    if (!vendorDetail || !token) return;
    setVendorDeleteConfirm(false);
    try {
      await fetch(`/api/admin/vendors/${vendorDetail.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify({
          notifyTitle: notifTemplates.vendorDeleted.title,
          notifyBody: notifTemplates.vendorDeleted.body,
          notifyType: 'warning',
          notifyCategory: 'account',
        }),
      });
      queryClient.setQueryData<VendorProfileAdmin[]>(['admin-vendors', token], v => v?.filter(x => x.id !== vendorDetail.id) ?? []);
      // Immediately downgrade the vendor user to private in the users cache
      queryClient.setQueryData<RegisteredUser[]>(['admin-users', token], old =>
        (old ?? []).map(u => u.supabaseId === vendorDetail.supabaseId ? { ...u, accountType: 'private' as const } : u)
      );
      // Delay admin-users refetch to avoid race: Supabase update must propagate first
      setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ['admin-users', token] }); }, 1500);
      document.dispatchEvent(new CustomEvent('syp-vendor-deleted'));
      setVendorDetail(null);
      setVendorDetailEdit(null);
    } catch { /**/ }
  };

  const deleteNotification = async (id: number) => {
    await fetch(`/api/notifications/${id}`, { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '' } });
    setSelectedNotifIds(prev => { const next = new Set(prev); next.delete(id); return next; });
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
  };

  const bulkDeleteNotifications = async () => {
    if (selectedNotifIds.size === 0) return;
    await Promise.all([...selectedNotifIds].map(id =>
      fetch(`/api/notifications/${id}`, { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '' } })
    ));
    setSelectedNotifIds(new Set());
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
  };

  const editNotification = async (id: number) => {
    setSavingNotif(true);
    await fetch(`/api/notifications/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
      body: JSON.stringify({ title: editNotifTitle, body: editNotifBody }),
    });
    setSavingNotif(false);
    setEditingNotifId(null);
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
  };

  const saveKaratOverride = async (karatKey: string) => {
    const price = parseFloat(editKaratVal.replace(/,/g, ''));
    if (isNaN(price) || price <= 0) { setKaratMsg('يرجى إدخال رقم صحيح'); return; }
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch(`/api/settings/metal-rates/${karatKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ priceSYP: price }),
      });
      if (res.ok) {
        setEditKarat(null);
        setEditKaratVal('');
        setKaratMsg('تم حفظ سعر القيراط');
        void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
        setTimeout(() => setKaratMsg(''), 3000);
      }
    } catch { setKaratMsg('فشل الحفظ'); }
  };

  const clearKaratOvr = async (karatKey: string) => {
    try {
      const sbToken = await getSupabaseToken();
      await fetch(`/api/settings/metal-rates/${karatKey}`, { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) } });
      void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
    } catch {}
  };

  const reactivateKaratOvr = async (karatKey: string) => {
    const detail = karatOverridesDetail[karatKey];
    if (!detail) return;
    try {
      const sbToken = await getSupabaseToken();
      const res = await fetch(`/api/settings/metal-rates/${karatKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) },
        body: JSON.stringify({ priceSYP: detail.priceSYP }),
      });
      if (res.ok) {
        setKaratMsg('تم تفعيل السعر المحفوظ');
        void queryClient.invalidateQueries({ queryKey: ['admin-metal-rates'] });
        setTimeout(() => setKaratMsg(''), 3000);
      }
    } catch {}
  };

  const toggleUserVerify = (userId: string) => {
    const current = userVerifyStatus[userId];
    const next = current === 'approved' ? 'rejected' : 'approved';
    const u = users.find(u => u.supabaseId === userId);
    // isVendorUser = has a vendors table entry (for label + which badge path to use).
    // isProvider (accountType='provider') = verified vendor with golden badge.
    // These are now separate: a vendor can exist without the badge after إلغاء التوثيق.
    const isVendorUser = u?.isVendor ?? (u?.accountType === 'provider');

    // Update local state immediately for responsive UI
    localStorage.setItem(`syp-verify-status-${userId}`, next);
    setVerifyStatusOverride(prev => ({ ...prev, [userId]: next }));

    const notifyTitle = next === 'approved' ? notifTemplates.verifyApproved.title : notifTemplates.verifyRejected.title;
    const notifyBody  = next === 'approved' ? notifTemplates.verifyApproved.body  : notifTemplates.verifyRejected.body;
    const notifyType  = next === 'approved' ? 'success' : 'info';

    if (next === 'approved') {
      if (isVendorUser) {
        // تاجر → شارة ذهبية: set accountType = provider in DB
        localStorage.setItem(`syp-user-badge-${userId}`, 'golden');
        // Immediately reflect in cache so badge appears before refetch
        queryClient.setQueryData<RegisteredUser[]>(['admin-users', token], old =>
          old?.map(u2 => u2.supabaseId === userId ? { ...u2, accountType: 'provider', role: 'vendor' } : u2) ?? []
        );
        if (token) {
          fetch(`/api/admin/users/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
            body: JSON.stringify({
              accountType: 'provider', role: 'vendor',
              notifyTitle, notifyBody, notifyType, notifyCategory: 'account',
            }),
          })
            .then(() => setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['admin-users', token] }), 800))
            .catch(() => {});
        }
      } else {
        // شخصي → شارة زرقاء: set verifyRequestStatus = approved in verifyService
        localStorage.removeItem(`syp-user-badge-${userId}`);
        if (token) {
          fetch(`/api/admin/verify-requests/user/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
            body: JSON.stringify({
              status: 'approved', fullName: u?.fullName ?? '', email: u?.email ?? '',
              notifyTitle, notifyBody, notifyType, notifyCategory: 'account',
            }),
          })
            .then(() => void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] }))
            .catch(() => {});
        }
      }
    } else {
      // إلغاء التوثيق — remove badge regardless of type
      localStorage.removeItem(`syp-user-badge-${userId}`);
      if (token) {
        if (isVendorUser) {
          // تاجر → remove golden badge only — set account_type='personal', keep role='vendor'.
          // The vendor stays as "تاجر" (isVendor=true) but loses the golden badge (accountType='private').
          // Do NOT use setQueryData here — avoids blue badge flash (see comment in approval path).
          fetch(`/api/admin/users/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
            body: JSON.stringify({
              accountType: 'personal',
              notifyTitle, notifyBody, notifyType, notifyCategory: 'account',
            }),
          })
            .then(() => setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['admin-users', token] }), 800))
            .catch(() => {});
        } else {
          // شخصي → remove blue badge
          fetch(`/api/admin/verify-requests/user/${userId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
            body: JSON.stringify({
              status: 'rejected',
              notifyTitle, notifyBody, notifyType, notifyCategory: 'account',
            }),
          })
            .then(() => void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] }))
            .catch(() => {});
        }
      }
    }
  };

  const saveUserEdit = async (walletId: string) => {
    setUserEditSaving(true);
    setUserEditResult(null);
    try {
      const res = await fetch(`/api/admin/users/${walletId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify(userEditForm),
      });
      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
        setUserEditResult('ok');
        setTimeout(() => { setEditingUser(null); setUserEditResult(null); }, 1200);
      } else {
        setUserEditResult('err');
      }
    } catch { setUserEditResult('err'); }
    setUserEditSaving(false);
  };


  const handleVerifyApprove = (req: VerifyRequest) => {
    try {
      // PATCH the verify request status only — do NOT change accountType/role here.
      // Verify requests give a BLUE badge (verifyRequestStatus = 'approved' in profile response).
      // Golden badge is a separate flow via toggleUserVerify in the user list.
      // The backend (verify-requests.ts) sends both a notification SSE and profile_updated SSE,
      // so no duplicate notification is needed here.
      fetch(`/api/admin/verify-requests/${req.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({ action: 'approved' }),
      }).then(() => void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] })).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] });
    } catch {}
  };

  const handleVerifyReject = (req: VerifyRequest) => {
    try {
      // Same: backend sends notification + profile_updated SSE — no duplicate needed here.
      fetch(`/api/admin/verify-requests/${req.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
        body: JSON.stringify({ action: 'rejected' }),
      }).then(() => void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] })).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ['admin-verify-reqs', token] });
    } catch {}
  };

  const sendActionNotification = async () => {
    if (!actionNotif || !actionNotif.title || !actionNotif.body || !token) return;
    setActionNotif(s => s ? { ...s, sending: true } : s);
    try {
      // walletId maps to supabaseId for notification targeting
      const targetUser = actionNotif.walletId ? users.find(u => u.walletId === actionNotif.walletId) : null;
      const targetId = targetUser?.supabaseId ?? actionNotif.walletId;
      const endpoint = targetId ? '/api/notifications/user' : '/api/notifications';
      const body = targetId
        ? { walletId: targetId, title: actionNotif.title, body: actionNotif.body, type: actionNotif.type, skipDedup: true, ...(actionNotif.sender ? { sender: actionNotif.sender } : {}) }
        : { title: actionNotif.title, body: actionNotif.body, type: actionNotif.type, skipDedup: true, ...(actionNotif.sender ? { sender: actionNotif.sender } : {}) };
      const res = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        // أرسل إشعار Push للمستخدم المحدد (إضافة على SSE)
        if (targetId) {
          void fetch('/api/push/send-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token },
            body: JSON.stringify({ userId: targetId, title: actionNotif.title, body: actionNotif.body, type: actionNotif.type }),
          });
        }
        setActionNotif(s => s ? { ...s, sending: false, msg: 'تم إرسال الإشعار بنجاح ✓' } : s);
        setTimeout(() => setActionNotif(null), 2000);
      } else {
        setActionNotif(s => s ? { ...s, sending: false, msg: 'فشل الإرسال' } : s);
      }
    } catch {
      setActionNotif(s => s ? { ...s, sending: false, msg: 'خطأ في الاتصال' } : s);
    }
  };

  // ── Filtered users ─────────────────────────────────────────────────────────

  const filteredUsers = useMemo(() => {
    return users
      .filter(u => {
        if (userFilter === 'personal') return u.accountType === 'private' && !u.softDeleted && !u.permanentlyDeleted;
        if (userFilter === 'merchant') return u.accountType === 'provider' && !u.softDeleted && !u.permanentlyDeleted;
        if (userFilter === 'restricted') return !!u.restricted && !u.softDeleted && !u.permanentlyDeleted;
        if (userFilter === 'deleted') return !!u.softDeleted || !!u.permanentlyDeleted;
        return true;
      })
      .filter(u => {
        if (!userSearch) return true;
        const q = userSearch.toLowerCase();
        return (u.fullName ?? '').toLowerCase().includes(q)
          || (u.businessName ?? '').toLowerCase().includes(q)
          || (u.walletId ?? '').toLowerCase().includes(q)
          || (u.phone ?? '').includes(q)
          || (u.email ?? '').toLowerCase().includes(q)
          || (u.province ?? '').includes(q);
      });
  }, [users, userFilter, userSearch]);

  // ── Gate ───────────────────────────────────────────────────────────────────

  if (!token) return <LoginGate onLogin={setToken} />;

  // ── Primary data error gate ────────────────────────────────────────────────
  const primaryDataError = statsError || usersError || deletionReqsError || vendorsError || vendorAppsError || verifyReqsError;
  if (primaryDataError) {
    const retryAll = () => {
      if (statsError) void refetchStats();
      if (usersError) void refetchUsers();
      if (deletionReqsError) void refetchDeletionReqs();
      if (vendorsError) void refetchVendors();
      if (vendorAppsError) void refetchVendorApps();
      if (verifyReqsError) void refetchVerifyReqs();
    };
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background" dir="rtl">
        <div className="flex flex-col items-center gap-4 text-center max-w-xs">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-900/20">
            <AlertTriangle className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="font-black text-base text-red-600 dark:text-red-400">فشل تحميل بيانات لوحة التحكم</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            تعذّر الاتصال بالخادم. تحقق من اتصالك أو صحة كلمة السر وأعد المحاولة.
          </p>
          <div className="flex gap-2 w-full">
            <button
              type="button"
              onClick={retryAll}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-95"
            >
              <RefreshCw className="w-4 h-4" /> إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => { sessionStorage.removeItem(ADMIN_TOKEN_KEY); setToken(null); }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-sm border border-border hover:bg-secondary transition-all active:scale-95"
            >
              <LogIn className="w-4 h-4" /> تسجيل الدخول
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Tab fade variant ───────────────────────────────────────────────────────

  const tabVariants = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
    exit: { opacity: 0, y: -8, transition: { duration: 0.15 } },
  };

  const pendingReqs = deletionRequests.filter(r => r.status === 'pending').length;
  const pendingApps = vendorApplications.filter(a => a.status === 'pending').length;
  const pendingSupportMsgs = (() => {
    try {
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith('syp-conv-')) {
          const conv = JSON.parse(localStorage.getItem(key) ?? '{}');
          count += ((conv.msgs ?? []) as Array<{ role: string; read?: boolean }>)
            .filter(m => m.role === 'user' && !m.read).length;
        }
      }
      return count;
    } catch { return 0; }
  })();

  const pendingTickets = adminTicketsForBadge.filter(
    t => t.status === 'open' || t.status === 'in_progress'
  ).length;

  const pendingErrors = adminErrors.filter(e => e.status === 'new').length;
  const filteredErrors = adminErrors
    .filter(e => errorsFilter === 'all' ? true : e.status === errorsFilter)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const changeErrorStatus = async (errorId: string, status: LoggedError['status']) => {
    if (!token) return;
    setUpdatingErrorStatus(errorId);
    const ok = await adminUpdateErrorStatus(token, errorId, status);
    setUpdatingErrorStatus(null);
    if (ok) {
      queryClient.invalidateQueries({ queryKey: ['admin-errors', token] });
    }
  };

  const deleteError = async (errorId: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/errors/${errorId}`, {
        method: 'DELETE',
        headers: { 'X-Admin-Token': token },
      });
      if (res.ok) {
        queryClient.setQueryData<LoggedError[]>(['admin-errors', token], prev => prev?.filter(e => e.id !== errorId) ?? []);
        showAdminToast('تم حذف الخطأ');
      }
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] dark:bg-background" dir="rtl">

      {/* Admin toast feedback — center of screen */}
      <AnimatePresence>
        {adminToast && (
          <motion.div
            key="admin-toast"
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 20 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] px-8 py-5 rounded-3xl shadow-2xl text-sm font-black text-center max-w-[80vw] pointer-events-none flex flex-col items-center gap-2 border ${adminToast.ok ? 'bg-green-600 text-white border-green-400/50' : 'bg-red-600 text-white border-red-400/50'}`}
          >
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${adminToast.ok ? 'bg-green-500/50' : 'bg-red-500/50'}`}>
              {adminToast.ok
                ? <Check className="w-6 h-6 text-white" />
                : <X className="w-6 h-6 text-white" />}
            </div>
            <span className="leading-snug">{adminToast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 shadow-md bg-gradient-to-l from-primary to-primary/70">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-black text-white text-sm leading-none">لوحة التحكم</p>
              <p className="text-white/50 text-[9px] leading-none mt-0.5">LiraPro Admin</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={isRefreshing} onClick={async () => {
              setIsRefreshing(true);
              const keys = [
                ['admin-stats', token], ['admin-users', token], ['admin-vendors', token],
                ['admin-notifications'], ['admin-deletion-reqs', token], ['admin-verify-reqs', token],
                ['admin-errors', token], ['admin-vendor-apps', token], ['admin-tickets'],
                ['admin-support-convs', token], ['admin-buy-sell-overrides'], ['admin-broadcast'],
                ['admin-gold-override'], ['admin-metal-rates'], ['admin-syp-rate'],
              ];
              await Promise.allSettled(keys.map(k => queryClient.invalidateQueries({ queryKey: k })));
              setIsRefreshing(false);
            }}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors disabled:opacity-60">
              <RefreshCw className={`w-4 h-4 text-white ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <button type="button"
              onClick={() => { sessionStorage.removeItem(ADMIN_TOKEN_KEY); setToken(null); }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors text-white text-xs font-bold">
              خروج
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <div ref={tabRef} className="flex overflow-x-auto scrollbar-hide border-t border-white/10">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const pendingVerify = verifyRequests.filter(r => r.status === 'pending').length;
            const totalRequestsBadge = pendingReqs + pendingVerify;
            const hasBadge = (tab.id === 'requests' && totalRequestsBadge > 0)
              || (tab.id === 'applications' && (pendingApps > 0 || newEvents.applications > 0))
              || (tab.id === 'support' && pendingSupportMsgs > 0)
              || (tab.id === 'tickets' && pendingTickets > 0)
              || (tab.id === 'errors' && pendingErrors > 0)
              || (tab.id === 'users' && newEvents.users > 0);
            const badgeCount = tab.id === 'requests'
              ? totalRequestsBadge
              : tab.id === 'applications'
                ? (pendingApps + newEvents.applications)
                : tab.id === 'support'
                  ? pendingSupportMsgs
                  : tab.id === 'tickets'
                    ? pendingTickets
                    : tab.id === 'errors'
                      ? pendingErrors
                      : tab.id === 'users'
                        ? newEvents.users
                        : 0;
            return (
              <button type="button"
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'users') setNewEvents(e => ({ ...e, users: 0 }));
                  if (tab.id === 'applications') setNewEvents(e => ({ ...e, applications: 0 }));
                  // Auto-switch requests sub-tab to whichever section has pending items.
                  // Prevents "phantom counter" confusion where admin sees a badge but enters
                  // the wrong sub-tab and finds it empty.
                  if (tab.id === 'requests') {
                    if (pendingVerify > 0 && pendingReqs === 0) setVerifySubTab('verification');
                    else setVerifySubTab('deletion');
                  }
                }}
                className={`flex-shrink-0 flex flex-col items-center gap-1 px-4 py-2.5 text-[10px] font-bold transition-all relative ${
                  isActive ? 'text-white' : 'text-white/50 hover:text-white/80'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {hasBadge && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-[8px] font-black text-white flex items-center justify-center">
                      {badgeCount}
                    </span>
                  )}
                </div>
                {tab.label}
                {isActive && (
                  <motion.div layoutId="tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* ── Tab Content ─────────────────────────────────────────────────────── */}
      <div className="max-w-2xl mx-auto p-4 pb-16">
        <AnimatePresence mode="wait">

          {/* ═══════════════════════════════════════════════════════
              TAB 1 — DASHBOARD
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'dashboard' && (
            <motion.div key="dashboard" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {/* Main stats 2x2 — clickable */}
              <div className="grid grid-cols-2 gap-3">
                <StatCard label="إجمالي المستخدمين" value={stats?.totalUsers ?? '—'}
                  icon={Users} color="#0284c7" sub="اضغط لعرض المستخدمين"
                  onClick={() => setActiveTab('users')} />
                <StatCard label="المستخدمون النشطون" value={(() => {
                    const fiveMin = 5 * 60 * 1000;
                    const count = users.filter(u => u.lastSeen && (nowTs - new Date(u.lastSeen).getTime()) < fiveMin && !u.softDeleted && !u.permanentlyDeleted).length;
                    return count > 0 ? `● ${count}` : '—';
                  })()}
                  icon={Activity} color="#16a34a" sub="المستخدمين النشطين الآن"
                  onClick={() => setActiveTab('users')} />
                <StatCard label="زيارات اليوم" value={stats?.todayVisits ?? '—'}
                  icon={Globe} color="#D20073" sub={`إجمالي: ${stats?.totalVisits ?? '—'}`}
                  onClick={() => setActiveTab('system')} />
                <StatCard label="طلبات التوثيق / الحذف" value={(pendingReqs + verifyRequests.filter(r => r.status === 'pending').length) || '—'}
                  icon={FileX} color="#ef4444" sub={`الحذف: ${pendingReqs} · التوثيق: ${verifyRequests.filter(r => r.status === 'pending').length}`}
                  onClick={() => setActiveTab('requests')} />
              </div>

              {/* Active users today */}
              {(() => {
                const now = Date.now();
                const activeToday = users.filter(u =>
                  u.lastSeen && (now - new Date(u.lastSeen).getTime()) < 24 * 60 * 60 * 1000 && !u.softDeleted
                );
                if (activeToday.length === 0) return null;
                return (
                  <Card className="border-border shadow-sm overflow-hidden">
                    <div className="px-4 py-3 flex items-center justify-between border-b border-border" style={{ background: '#0284c710' }}>
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4" style={{ color: '#0284c7' }} />
                        <span className="font-bold text-sm">نشطون اليوم</span>
                        <span className="text-xs font-mono bg-secondary px-1.5 py-0.5 rounded">{activeToday.length}</span>
                      </div>
                      <button type="button" onClick={() => setActiveTab('users')} className="text-[11px] text-primary font-bold hover:underline">عرض الكل</button>
                    </div>
                    <CardContent className="p-3">
                      <div className="flex flex-wrap gap-2">
                        {activeToday.slice(0, 16).map(u => (
                          <button type="button" key={u.id}
                            onClick={() => { setActiveTab('users'); setExpandedUser(u.id); }}
                            className="flex flex-col items-center gap-0.5 hover:scale-110 transition-transform active:scale-95"
                            title={u.fullName || u.businessName || '—'}>
                            <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center font-black text-sm flex-shrink-0"
                              style={{ background: u.accountType === 'provider' ? '#D2007320' : '#003C3220', color: u.accountType === 'provider' ? '#D20073' : '#003C32' }}>
                              {u.profilePhoto
                                ? <img src={u.profilePhoto} alt="" className="w-full h-full object-cover" />
                                : <span>{(u.fullName || u.businessName || '؟').charAt(0).toUpperCase()}</span>
                              }
                            </div>
                            <span className="text-[9px] text-muted-foreground max-w-[36px] truncate leading-tight">
                              {(u.fullName || u.businessName || '؟').split(' ')[0]}
                            </span>
                          </button>
                        ))}
                        {activeToday.length > 16 && (
                          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-bold bg-secondary text-muted-foreground">
                            +{activeToday.length - 16}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })()}

              {/* Mini stats row — clickable */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'شخصي', val: stats?.privateUsers ?? 0, color: '#003C32', tab: 'users', filter: 'personal' },
                  { label: 'تجار', val: stats?.providers ?? 0, color: '#D20073', tab: 'users', filter: 'merchant' },
                  { label: 'مقيّدون', val: users.filter(u => !!u.restricted).length, color: '#f59e0b', tab: 'users', filter: 'restricted' },
                  { label: 'إشعارات', val: notifications.length, color: '#0284c7', tab: 'notifications', filter: '' },
                ].map(s => (
                  <button type="button" key={s.label}
                    onClick={() => { setActiveTab(s.tab); if (s.filter) setUserFilter(s.filter); }}
                    className="bg-card border border-border shadow-sm rounded-xl active:scale-95 transition-transform hover:shadow-md">
                    <div className="p-2.5 text-center">
                      <p className="font-black text-lg" style={{ color: s.color }}>{s.val}</p>
                      <p className="text-[9px] text-muted-foreground mt-0.5">{s.label}</p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Recent users */}
              <Card className="border-border shadow-sm">
                <div className="px-4 py-3 flex items-center justify-between border-b border-border">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <span className="font-bold text-sm">آخر التسجيلات</span>
                  </div>
                  <button type="button" onClick={() => setActiveTab('users')}
                    className="text-[11px] text-primary font-bold hover:underline">عرض الكل</button>
                </div>
                <CardContent className="p-3 flex flex-col gap-2">
                  {users.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">لا يوجد مستخدمون بعد</p>
                  ) : (
                    users.slice(0, 5).map(u => (
                      <div key={u.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-secondary/50 transition-colors">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: u.accountType === 'provider' ? '#D2007315' : '#003C3215' }}>
                          {u.accountType === 'provider'
                            ? <Building2 className="w-4 h-4" style={{ color: '#D20073' }} />
                            : <User className="w-4 h-4" style={{ color: '#003C32' }} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate">{u.fullName || u.businessName || 'مجهول'}</p>
                          <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">{u.walletId}</p>
                        </div>
                        <div className="text-[10px] text-muted-foreground flex-shrink-0">
                          {u.registeredAt ? timeAgo(u.registeredAt) : ''}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Registrations chart */}
              {(() => {
                const days = Array.from({ length: 7 }, (_, i) => {
                  const d = new Date(); d.setDate(d.getDate() - (6 - i));
                  const label = d.toLocaleDateString('ar-SY', { weekday: 'short' });
                  const dateStr = d.toISOString().slice(0, 10);
                  const count = users.filter(u => (u.registeredAt ?? '').startsWith(dateStr)).length;
                  return { label, count };
                });
                const maxVal = Math.max(...days.map(d => d.count), 1);
                return (
                  <Card className="border-border shadow-sm">
                    <div className="px-4 py-3 flex items-center gap-2 border-b border-border">
                      <Activity className="w-4 h-4 text-primary" />
                      <span className="font-bold text-sm">التسجيلات — آخر 7 أيام</span>
                    </div>
                    <CardContent className="p-4">
                      <div className="flex items-end gap-2 h-20">
                        {days.map((d, i) => (
                          <div key={i} className="flex-1 flex flex-col items-center gap-1">
                            <span className="text-[9px] font-bold text-foreground">{d.count || ''}</span>
                            <div className="w-full rounded-t-md transition-all"
                              style={{
                                height: `${Math.max((d.count / maxVal) * 52, d.count > 0 ? 6 : 2)}px`,
                                background: d.count > 0 ? '#003C32' : '#e5e7eb',
                              }} />
                            <span className="text-[8px] text-muted-foreground">{d.label}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })()}

              {/* AI Response Rating Stats */}
              <Card className="border-border shadow-sm">
                <div className="px-4 py-3 flex items-center gap-2 border-b border-border">
                  <BarChart2 className="w-4 h-4 text-primary" />
                  <span className="font-bold text-sm">تقييمات ردود الذكاء الاصطناعي</span>
                  <span className="mr-auto text-[10px] text-muted-foreground">آخر 7 أيام</span>
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex flex-col items-center gap-1 p-3 rounded-2xl bg-green-50 dark:bg-green-900/20 col-span-1">
                      <ThumbsUp className="w-4 h-4 text-green-500" />
                      <p className="text-xl font-black text-green-600 dark:text-green-400">{aiRatingStats.totalUp}</p>
                      <p className="text-[9px] text-muted-foreground">إعجاب</p>
                    </div>
                    <div className="flex flex-col items-center gap-1 p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 col-span-1">
                      <ThumbsDown className="w-4 h-4 text-red-500" />
                      <p className="text-xl font-black text-red-600 dark:text-red-400">{aiRatingStats.totalDown}</p>
                      <p className="text-[9px] text-muted-foreground">عدم إعجاب</p>
                    </div>
                    <div className="flex flex-col items-center gap-1 p-3 rounded-2xl bg-secondary/60 col-span-1">
                      <Activity className="w-4 h-4 text-primary" />
                      <p className="text-xl font-black text-primary">
                        {(aiRatingStats.totalUp + aiRatingStats.totalDown) > 0
                          ? `${Math.round(aiRatingStats.totalUp / (aiRatingStats.totalUp + aiRatingStats.totalDown) * 100)}%`
                          : '—'}
                      </p>
                      <p className="text-[9px] text-muted-foreground">رضا</p>
                    </div>
                  </div>
                  {aiRatingStats.daily.length > 0 ? (
                    <>
                      <div className="flex items-end gap-1.5 h-16">
                        {aiRatingStats.daily.map((d, i) => {
                          const maxVal = Math.max(...aiRatingStats.daily.map(x => x.up + x.down), 1);
                          const total = d.up + d.down;
                          return (
                            <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                              <span className="text-[8px] text-foreground/60">{total || ''}</span>
                              <div className="w-full rounded-t-sm overflow-hidden flex flex-col"
                                style={{ height: `${Math.max((total / maxVal) * 40, total > 0 ? 4 : 2)}px` }}>
                                {d.up > 0 && <div style={{ flex: d.up, background: '#22c55e' }} />}
                                {d.down > 0 && <div style={{ flex: d.down, background: '#ef4444' }} />}
                              </div>
                              <span className="text-[7px] text-muted-foreground">{d.date.slice(5)}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" />إعجاب</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" />عدم إعجاب</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center py-2">لا توجد تقييمات بعد</p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB 2 — USERS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'users' && (
            <motion.div key="users" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-3">

              {/* Stats bar */}
              <div className="grid grid-cols-5 gap-2">
                {[
                  { label: 'الكل', val: users.length, filter: 'all', color: '#003C32' },
                  { label: 'شخصي', val: users.filter(u => u.accountType === 'private' && !u.softDeleted && !u.permanentlyDeleted).length, filter: 'personal', color: '#0284c7' },
                  { label: 'تاجر', val: users.filter(u => u.accountType === 'provider' && !u.softDeleted && !u.permanentlyDeleted).length, filter: 'merchant', color: '#D20073' },
                  { label: 'مقيد', val: users.filter(u => !!u.restricted && !u.softDeleted && !u.permanentlyDeleted).length, filter: 'restricted', color: '#f59e0b' },
                  { label: 'محذوف', val: users.filter(u => !!u.softDeleted || !!u.permanentlyDeleted).length, filter: 'deleted', color: '#6b7280' },
                ].map(s => (
                  <button type="button" key={s.filter} onClick={() => setUserFilter(s.filter)}
                    className={`rounded-xl p-2.5 text-center transition-all ${userFilter === s.filter ? 'shadow-md' : 'bg-card border border-border'}`}
                    style={userFilter === s.filter ? { background: s.color, color: 'white' } : {}}>
                    <p className="font-black text-base">{s.val}</p>
                    <p className="text-[9px] opacity-80 mt-0.5">{s.label}</p>
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input value={userSearch} onChange={e => setUserSearch(e.target.value)}
                  placeholder="البحث عن مستخدم..."
                  className="pr-9 h-11 rounded-xl" />
                {userSearch && (
                  <button type="button" onClick={() => setUserSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Sub-tabs for deleted filter */}
              {userFilter === 'deleted' && (
                <div className="flex gap-1 bg-secondary/40 rounded-xl p-1">
                  <button type="button"
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${deletedSubTab === 'recoverable' ? 'bg-card shadow text-foreground' : 'text-muted-foreground'}`}
                    onClick={() => setDeletedSubTab('recoverable')}>
                    قابل للاسترجاع
                  </button>
                  <button type="button"
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all ${deletedSubTab === 'permanent' ? 'bg-red-600 shadow text-white' : 'text-muted-foreground'}`}
                    onClick={() => setDeletedSubTab('permanent')}>
                    محذوف نهائياً
                  </button>
                </div>
              )}

              {(() => {
                const visibleUsers = userFilter === 'deleted'
                  ? filteredUsers.filter(u => deletedSubTab === 'permanent' ? !!u.permanentlyDeleted : (!!u.softDeleted && !u.permanentlyDeleted))
                  : filteredUsers;
                return visibleUsers.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    {users.length === 0 ? 'لا يوجد مستخدمون مسجلون بعد' : 'لا توجد نتائج مطابقة'}
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-1">
                    {users.length === 0 ? 'سيظهر المستخدمون هنا بعد تسجيل أول حساب' : ''}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 px-1">
                    <p className="text-xs text-muted-foreground flex-1">
                      عرض {visibleUsers.length} من {users.length} مستخدم
                    </p>
                    {userFilter === 'deleted' && deletedSubTab === 'permanent' && visibleUsers.length > 0 && (
                      <>
                        <button type="button"
                          onClick={() => {
                            const allIds = new Set(visibleUsers.map(u => u.walletId ?? u.supabaseId ?? '').filter(Boolean));
                            const allSel = visibleUsers.every(u => selectedPermUsers.has(u.walletId ?? u.supabaseId ?? ''));
                            setSelectedPermUsers(allSel ? new Set() : allIds);
                          }}
                          className={`flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-xl transition-colors border ${
                            visibleUsers.every(u => selectedPermUsers.has(u.walletId ?? u.supabaseId ?? ''))
                              ? 'bg-primary text-white border-primary' : 'bg-secondary border-border'}`}>
                          {visibleUsers.every(u => selectedPermUsers.has(u.walletId ?? u.supabaseId ?? '')) ? 'إلغاء الكل' : `تحديد الكل`}
                        </button>
                        {selectedPermUsers.size > 0 && (
                          <button type="button"
                            disabled={bulkDeletingPermUsers}
                            onClick={() => openConfirm({
                              title: 'حذف المستخدمين المحددين نهائياً',
                              body: `هل أنت متأكد من الحذف النهائي لـ ${selectedPermUsers.size} مستخدم؟ لا يمكن التراجع.`,
                              destructive: true,
                              confirmLabel: 'حذف نهائياً',
                              onConfirm: async () => {
                                setBulkDeletingPermUsers(true);
                                await Promise.all([...selectedPermUsers].map(walletId =>
                                  fetch(`/api/admin/users/${walletId}`, {
                                    method: 'DELETE',
                                    headers: { 'X-Admin-Token': token ?? '' },
                                  }).catch(() => {})
                                ));
                                setSelectedPermUsers(new Set());
                                setBulkDeletingPermUsers(false);
                                await queryClient.invalidateQueries({ queryKey: ['admin-users', token] });
                                showAdminToast('تم الحذف النهائي للمستخدمين المحددين');
                              },
                            })}
                            className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-xl bg-red-600 text-white disabled:opacity-50">
                            <Trash2 className="w-3 h-3" /> حذف ({selectedPermUsers.size})
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {visibleUsers.map(u => {
                    const isExpanded = expandedUser === u.id;
                    const isProvider = u.accountType === 'provider';
                    // isVendorRecord: user has a vendor account (vendors table) — drives label/avatar.
                    // Separate from isProvider (badge) — a vendor can exist without golden badge.
                    const isVendorRecord = u.isVendor ?? isProvider;
                    const permKey = u.walletId ?? u.supabaseId ?? '';
                    const isPermSelected = userFilter === 'deleted' && deletedSubTab === 'permanent' && permKey && selectedPermUsers.has(permKey);
                    return (
                      <Card key={u.id} className={`border-border shadow-sm overflow-hidden ${u.softDeleted || u.permanentlyDeleted ? 'opacity-75' : ''} ${isPermSelected ? 'ring-2 ring-primary/50' : ''}`}>
                        {/* Collapsed header */}
                        <button type="button" className="w-full p-3 flex items-center gap-3 text-right"
                          onClick={() => setExpandedUser(isExpanded ? null : u.id)}>
                          {userFilter === 'deleted' && deletedSubTab === 'permanent' && permKey && (
                            <div className="flex-shrink-0" onClick={e => { e.stopPropagation(); setSelectedPermUsers(prev => { const s = new Set(prev); isPermSelected ? s.delete(permKey) : s.add(permKey); return s; }); }}>
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${isPermSelected ? 'bg-primary border-primary' : 'border-border hover:border-primary'}`}>
                                {isPermSelected && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                              </div>
                            </div>
                          )}
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-base overflow-hidden"
                            style={{
                              background: u.permanentlyDeleted ? '#ef444420' : u.softDeleted ? '#6b728020' : isVendorRecord ? '#D2007320' : '#003C3220',
                              color: u.permanentlyDeleted ? '#ef4444' : u.softDeleted ? '#6b7280' : isVendorRecord ? '#D20073' : '#003C32'
                            }}>
                            {u.permanentlyDeleted
                              ? <Trash2 className="w-5 h-5" />
                              : u.softDeleted
                                ? <Trash2 className="w-5 h-5" />
                                : u.profilePhoto
                                  ? <img src={u.profilePhoto} alt="" className="w-full h-full object-cover" />
                                  : <span>{(u.fullName || u.businessName || '؟').charAt(0).toUpperCase()}</span>
                            }
                          </div>
                          <div className="flex-1 min-w-0 text-right">
                            <div className="flex items-center gap-0.5 flex-wrap">
                              <p className="text-sm font-bold truncate">
                                {u.fullName || u.businessName || 'مجهول'}
                              </p>
                              {(() => {
                                if (!u.supabaseId) return null;
                                const vendorRecord = vendors.find(v => v.supabaseId === u.supabaseId);
                                if (vendorRecord && vendorRecord.badgeType && vendorRecord.badgeType !== 'none') {
                                  return <VendorBadge badgeType={vendorRecord.badgeType} isGolden={vendorRecord.isGolden} size={16} showGlow={vendorRecord.isGolden} />;
                                }
                                if (userVerifyStatus[u.supabaseId] === 'approved') {
                                  return isProvider ? <GoldenBadge size={16} /> : <BlueBadge size={16} />;
                                }
                                return null;
                              })()}
                              {u.hasPushSubscription && (
                                <span title="الإشعارات مفعّلة" className="text-green-500 dark:text-green-400 flex-shrink-0">
                                  <Bell className="w-3 h-3" />
                                </span>
                              )}
                              {/* Clickable status badge — filters list by this status */}
                              <button
                                type="button"
                                onClick={e => { e.stopPropagation(); setUserFilter(u.permanentlyDeleted || u.softDeleted ? 'deleted' : u.restricted ? 'restricted' : isVendorRecord ? 'merchant' : 'personal'); }}
                                className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold flex-shrink-0 cursor-pointer transition-opacity hover:opacity-70 ${
                                  u.permanentlyDeleted ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                                  : u.softDeleted ? 'bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400'
                                  : u.restricted ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                                  : isVendorRecord ? 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300'
                                  : 'bg-primary/10 text-primary'
                                }`}>
                                {u.permanentlyDeleted ? 'محذوف نهائياً' : u.softDeleted ? 'محذوف' : u.restricted ? 'مقيد' : isVendorRecord ? 'تاجر' : 'شخصي'}
                              </button>
                            </div>
                            {u.supabaseId && userLphIds[u.supabaseId] && (
                              <p className="text-[9px] font-mono text-muted-foreground/70" dir="ltr">
                                {userLphIds[u.supabaseId]}
                              </p>
                            )}
                            <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">{u.walletId}</p>
                            {u.email && <p className="text-[10px] text-muted-foreground/70 truncate" dir="ltr">{u.email}</p>}
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {u.lastSeen && (
                              <span className="text-[9px] text-muted-foreground hidden sm:block">{timeAgo(u.lastSeen)}</span>
                            )}
                            {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                          </div>
                        </button>

                        {/* Expanded details */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                              className="overflow-hidden">
                              <div className="px-3 pb-3 border-t border-border pt-3 flex flex-col gap-3">

                                {/* Profile photo — always shown */}
                                <div className="flex items-center gap-3 bg-secondary/30 rounded-xl p-2.5">
                                  {!!(u as unknown as Record<string,unknown>).profilePhoto ? (
                                    <img
                                      src={String((u as unknown as Record<string,unknown>).profilePhoto)}
                                      alt="صورة المستخدم"
                                      className="w-12 h-12 rounded-xl object-cover flex-shrink-0 border-2 border-border"
                                      onError={e => { (e.target as HTMLImageElement).src = ''; (e.target as HTMLImageElement).style.display = 'none'; }}
                                    />
                                  ) : (
                                    <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center flex-shrink-0 border-2 border-border">
                                      <User className="w-5 h-5 text-muted-foreground/50" />
                                    </div>
                                  )}
                                  <div>
                                    <p className="text-[9px] text-muted-foreground">الصورة الشخصية</p>
                                    <p className="text-xs font-bold">{u.fullName || 'المستخدم'}</p>
                                    <p className="text-[9px] text-muted-foreground mt-0.5">
                                      {!!(u as unknown as Record<string,unknown>).profilePhoto ? 'صورة مرفوعة' : 'لا توجد صورة'}
                                    </p>
                                  </div>
                                </div>

                                {/* Info grid */}
                                <div className="grid grid-cols-2 gap-2">
                                  {u.phone && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Phone className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">الهاتف</p>
                                        <p className="text-xs font-bold truncate" dir="ltr">{u.phone}</p>
                                      </div>
                                    </div>
                                  )}
                                  {u.email && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Mail className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">البريد</p>
                                        <p className="text-xs font-bold truncate" dir="ltr">{u.email}</p>
                                      </div>
                                    </div>
                                  )}
                                  {!!(u as unknown as Record<string,unknown>).fatherName && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <User className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">اسم الأب</p>
                                        <p className="text-xs font-bold truncate">{String((u as unknown as Record<string,unknown>).fatherName)}</p>
                                      </div>
                                    </div>
                                  )}

                                  {/* Gender — always shown */}
                                  <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                    <PersonStanding className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[9px] text-muted-foreground">الجنس</p>
                                      <p className="text-xs font-bold truncate">
                                        {(u as unknown as Record<string,unknown>).gender === 'male' ? '♂ ذكر'
                                          : (u as unknown as Record<string,unknown>).gender === 'female' ? '♀ أنثى'
                                          : (u as unknown as Record<string,unknown>).gender
                                          ? String((u as unknown as Record<string,unknown>).gender)
                                          : '—'}
                                      </p>
                                    </div>
                                  </div>

                                  {u.dob && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <CalendarDays className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">تاريخ الميلاد</p>
                                        <p className="text-xs font-bold truncate">{u.dob}</p>
                                      </div>
                                    </div>
                                  )}

                                  {/* Province — always shown */}
                                  <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                    <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[9px] text-muted-foreground">المحافظة / المدينة</p>
                                      <p className="text-xs font-bold truncate">
                                        {u.province || u.city
                                          ? `${u.province ?? ''}${u.city ? ` — ${u.city}` : ''}`
                                          : '—'}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Address — always shown */}
                                  <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                    <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[9px] text-muted-foreground">العنوان الكامل</p>
                                      <p className="text-xs font-bold truncate">
                                        {!!(u as unknown as Record<string,unknown>).address
                                          ? String((u as unknown as Record<string,unknown>).address)
                                          : '—'}
                                      </p>
                                    </div>
                                  </div>

                                  {u.ispType && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Wifi className="w-3.5 h-3.5 text-pink-500 flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">نوع الخدمة</p>
                                        <p className="text-xs font-bold truncate">{u.ispType}</p>
                                      </div>
                                    </div>
                                  )}
                                  {!!(u as unknown as Record<string,unknown>).lastSeenAt && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <CalendarDays className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">آخر نشاط</p>
                                        <p className="text-xs font-bold truncate">{new Date(String((u as unknown as Record<string,unknown>).lastSeenAt)).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                                      </div>
                                    </div>
                                  )}
                                  {!!(u as unknown as Record<string,unknown>).loginProvider && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Wifi className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">طريقة الدخول</p>
                                        <p className="text-xs font-bold truncate">{String((u as unknown as Record<string,unknown>).loginProvider)}</p>
                                      </div>
                                    </div>
                                  )}
                                  {!!(u as unknown as Record<string,unknown>).registeredAt && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <CalendarDays className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">تاريخ التسجيل</p>
                                        <p className="text-xs font-bold truncate">{new Date(String((u as unknown as Record<string,unknown>).registeredAt)).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                                      </div>
                                    </div>
                                  )}
                                  {!!(u as unknown as Record<string,unknown>).latitude && !!(u as unknown as Record<string,unknown>).longitude && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">الإحداثيات</p>
                                        <p className="text-[10px] font-mono truncate" dir="ltr">{Number((u as unknown as Record<string,unknown>).latitude).toFixed(4)}, {Number((u as unknown as Record<string,unknown>).longitude).toFixed(4)}</p>
                                      </div>
                                    </div>
                                  )}
                                  {u.supabaseId && (
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2 col-span-2">
                                      <Hash className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">Supabase ID</p>
                                        <p className="text-[10px] font-mono truncate" dir="ltr">{u.supabaseId}</p>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* Sessions / Devices */}
                                <div className="flex flex-col gap-2 p-3 rounded-2xl border border-border bg-secondary/20">
                                  <div className="flex items-center gap-2">
                                    <Smartphone className="w-3.5 h-3.5 text-muted-foreground" />
                                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wide">الجلسات والأجهزة</p>
                                  </div>
                                  {u.lastDevice || u.lastIp ? (
                                    <div className="flex flex-col gap-1.5">
                                      <div className="flex items-start gap-2 bg-background/70 rounded-xl p-2">
                                        <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                                          <Smartphone className="w-3.5 h-3.5 text-primary" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-[10px] font-bold">{u.lastDevice ?? 'جهاز غير معروف'}</p>
                                          {(u.lastOs || u.lastBrowser) && (
                                            <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                              {u.lastOs && (
                                                <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-secondary text-muted-foreground font-medium">{u.lastOs}</span>
                                              )}
                                              {u.lastBrowser && (
                                                <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium">{u.lastBrowser}</span>
                                              )}
                                            </div>
                                          )}
                                          {u.lastIp && (
                                            <AdminSessionCity ip={u.lastIp} />
                                          )}
                                          {u.lastSeenVia && (
                                            <p className="text-[9px] text-muted-foreground mt-0.5">
                                              آخر نشاط: {new Date(u.lastSeenVia).toLocaleString('ar-SY')}
                                            </p>
                                          )}
                                        </div>
                                        <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold flex-shrink-0">● نشطة</span>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-[10px] text-muted-foreground text-center py-1">لا توجد بيانات جلسة بعد</p>
                                  )}
                                </div>

                                {/* Times */}
                                <div className="flex gap-2 text-[10px] text-muted-foreground">
                                  <div className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>سُجِّل: {new Date(u.registeredAt).toLocaleDateString('ar-SY')}</span>
                                  </div>
                                  {u.lastSeen && (
                                    <div className="flex items-center gap-1">
                                      <Activity className="w-3 h-3" />
                                      <span>آخر ظهور: {timeAgo(u.lastSeen)}</span>
                                    </div>
                                  )}
                                </div>

                                {/* Restricted info */}
                                {u.restricted && !u.softDeleted && !u.permanentlyDeleted && (
                                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl p-2">
                                    <p className="text-[10px] text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
                                      <Timer className="w-3 h-3" /> حساب مقيّد
                                    </p>
                                    {u.bannedAt && (
                                      <p className="text-[9px] text-amber-600/70 dark:text-amber-500/70 mt-0.5">
                                        تاريخ التقييد: {new Date(u.bannedAt).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}
                                      </p>
                                    )}
                                    {u.restrictedUntil && (
                                      <p className="text-[9px] text-amber-600/70 dark:text-amber-500/70 mt-0.5">
                                        ينتهي: {new Date(u.restrictedUntil).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* Soft deleted info */}
                                {u.softDeleted && !u.permanentlyDeleted && (
                                  <div className="bg-gray-50 dark:bg-gray-900/20 border border-gray-200 dark:border-gray-800 rounded-xl p-2">
                                    <p className="text-[10px] text-gray-600 dark:text-gray-400 font-medium flex items-center gap-1">
                                      <Trash2 className="w-3 h-3" /> حساب محذوف (قابل للاسترجاع)
                                    </p>
                                    {u.deletedAt && (
                                      <p className="text-[9px] text-gray-500/70 mt-0.5">
                                        تاريخ الحذف: {new Date(u.deletedAt).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* Permanently deleted info */}
                                {u.permanentlyDeleted && (
                                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-xl p-2">
                                    <p className="text-[10px] text-red-600 dark:text-red-400 font-medium flex items-center gap-1">
                                      <Trash2 className="w-3 h-3" /> محذوف نهائياً من المنصة
                                    </p>
                                    {u.permanentlyDeletedAt && (
                                      <p className="text-[9px] text-red-500/70 mt-0.5">
                                        تاريخ الحذف: {new Date(u.permanentlyDeletedAt).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}
                                      </p>
                                    )}
                                    {u.deletedAt && (
                                      <p className="text-[9px] text-red-500/70 mt-0.5">
                                        تاريخ الطلب: {new Date(u.deletedAt).toLocaleDateString('ar-SY', { year: 'numeric', month: 'short', day: 'numeric' })}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* Action buttons */}
                                {editingUser !== u.id && (
                                  <div className="flex flex-col gap-2">
                                    <div className="flex gap-2">
                                      {u.supabaseId && (
                                        <Button size="sm" variant="outline"
                                          className={`flex-1 gap-1 h-8 text-xs ${
                                            userVerifyStatus[u.supabaseId] === 'approved'
                                              ? 'border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-400'
                                              : 'border-green-300 text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-400'
                                          }`}
                                          onClick={() => { if (!u.supabaseId) return; const isVerified = userVerifyStatus[u.supabaseId] === 'approved'; openConfirm({ title: isVerified ? 'إلغاء التوثيق' : 'توثيق الحساب', body: isVerified ? `هل أنت متأكد من إلغاء توثيق ${u.fullName ?? u.email}؟` : `هل أنت متأكد من توثيق حساب ${u.fullName ?? u.email}؟`, confirmLabel: isVerified ? 'إلغاء التوثيق' : 'توثيق', destructive: isVerified, onConfirm: () => toggleUserVerify(u.supabaseId!) }); }}>
                                          <BadgeCheck className="w-3 h-3" />
                                          {userVerifyStatus[u.supabaseId] === 'approved' ? 'إلغاء التوثيق' : 'توثيق'}
                                        </Button>
                                      )}
                                      <Button size="sm" variant="outline"
                                        className="flex-1 gap-1 h-8 text-xs border-primary/30 text-primary hover:bg-primary/10"
                                        onClick={() => {
                                          setEditingUser(u.id);
                                          setUserEditForm({ fullName: u.fullName ?? '', phone: u.phone ?? '', email: u.email ?? '', fatherName: u.fatherName ?? '', gender: u.gender ?? '', address: u.address ?? '', province: u.province ?? '', city: u.city ?? '', dob: u.dob ?? '' });
                                        }}>
                                        <Edit3 className="w-3 h-3" /> تعديل
                                      </Button>
                                    </div>
                                    {/* Restrict / Unrestrict */}
                                    <div className="flex gap-2">
                                      <Button size="sm" variant="outline"
                                        className="flex-1 gap-1 h-8 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
                                        onClick={() => { setRestrictingUser(restrictingUser === u.id ? null : u.id); setDeletingUser(null); }}>
                                        <Timer className="w-3 h-3" />
                                        {restrictingUser === u.id ? 'إلغاء' : 'تقييد'}
                                      </Button>
                                    </div>

                                    {/* Restrict inline form */}
                                    {restrictingUser === u.id && (
                                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                                        className="flex flex-col gap-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-800">
                                        <p className="text-[10px] font-bold text-amber-700">تقييد حساب: {u.fullName || u.email || u.walletId}</p>
                                        <div className="flex gap-2">
                                          <input type="number" min="1" max="365" placeholder="الأيام"
                                            value={restrictDays} onChange={e => setRestrictDays(e.target.value)}
                                            className="w-20 border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-amber-400" />
                                          <input placeholder="سبب التقييد (اختياري)"
                                            value={restrictReason} onChange={e => setRestrictReason(e.target.value)}
                                            className="flex-1 border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-amber-400" />
                                        </div>
                                        <div className="flex gap-2">
                                          <Button size="sm" className="flex-1 h-7 text-xs bg-amber-500 hover:bg-amber-600"
                                            disabled={!restrictDays}
                                            onClick={() => openConfirm({ title: 'تأكيد التقييد', body: `هل أنت متأكد من تقييد ${u.fullName ?? u.email} لمدة ${restrictDays} يوم؟`, confirmLabel: 'تطبيق التقييد', destructive: true, onConfirm: () => void handleRestrictUser(u.walletId) })}>
                                            تطبيق التقييد
                                          </Button>
                                          <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-green-700 border-green-300"
                                            onClick={() => openConfirm({ title: 'رفع التقييد', body: `هل أنت متأكد من رفع التقييد عن ${u.fullName ?? u.email}؟`, confirmLabel: 'رفع التقييد', destructive: false, onConfirm: () => void handleUnrestrictUser(u.walletId) })}>
                                            رفع التقييد
                                          </Button>
                                        </div>
                                      </motion.div>
                                    )}

                                    {/* Soft delete / undelete */}
                                    <div className="flex gap-2">
                                      <Button size="sm" variant="outline"
                                        className="flex-1 gap-1 h-8 text-xs border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400"
                                        onClick={() => { setDeletingUser(deletingUser === u.id ? null : u.id); setRestrictingUser(null); }}>
                                        <Trash2 className="w-3 h-3" />
                                        {deletingUser === u.id ? 'إلغاء' : 'حذف الحساب'}
                                      </Button>
                                      <Button size="sm" variant="outline"
                                        className="flex-1 gap-1 h-8 text-xs border-destructive/30 text-destructive hover:bg-destructive/10"
                                        onClick={() => handleDeleteUser(u.walletId)}>
                                        <Trash2 className="w-3 h-3" /> حذف نهائي
                                      </Button>
                                    </div>

                                    {/* Soft delete inline form */}
                                    {deletingUser === u.id && (
                                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                                        className="flex flex-col gap-2 bg-gray-50 dark:bg-gray-900/20 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                                        <p className="text-[10px] font-bold text-gray-600">حذف حساب: {u.fullName || u.email || u.walletId}</p>
                                        <input placeholder="سبب الحذف (اختياري)"
                                          value={deleteReason} onChange={e => setDeleteReason(e.target.value)}
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-gray-400" />
                                        <div className="flex gap-2">
                                          <Button size="sm" className="flex-1 h-7 text-xs bg-gray-600 hover:bg-gray-700"
                                            onClick={() => handleSoftDeleteUser(u.walletId)}>
                                            تأكيد الحذف
                                          </Button>
                                          <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-blue-700 border-blue-300"
                                            onClick={() => handleUndeleteUser(u.walletId)}>
                                            استرجاع الحساب
                                          </Button>
                                        </div>
                                      </motion.div>
                                    )}
                                  </div>
                                )}
                                {/* Inline edit form */}
                                {editingUser === u.id && (
                                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                                    className="flex flex-col gap-2 bg-secondary/40 rounded-xl p-3">
                                    <p className="text-[10px] font-bold text-foreground/60">تعديل البيانات</p>
                                    {u.supabaseId && (
                                      <div className="bg-secondary/60 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                                        <span className="text-[9px] text-muted-foreground font-bold">Supabase ID:</span>
                                        <span className="text-[9px] font-mono text-foreground/70 truncate" dir="ltr">{u.supabaseId}</span>
                                      </div>
                                    )}
                                    {[
                                      { label: 'الاسم الكامل', key: 'fullName', dir: 'rtl' as const },
                                      { label: 'اسم الأب', key: 'fatherName', dir: 'rtl' as const },
                                      { label: 'العنوان', key: 'address', dir: 'rtl' as const },
                                      { label: 'الهاتف', key: 'phone', dir: 'ltr' as const },
                                      { label: 'البريد', key: 'email', dir: 'ltr' as const },
                                    ].map(f => (
                                      <div key={f.key}>
                                        <label className="text-[9px] text-muted-foreground">{f.label}</label>
                                        <input
                                          value={userEditForm[f.key as keyof typeof userEditForm]}
                                          onChange={e => setUserEditForm(v => ({ ...v, [f.key]: e.target.value }))}
                                          dir={f.dir}
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary mt-0.5"
                                        />
                                      </div>
                                    ))}
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="text-[9px] text-muted-foreground">الجنس</label>
                                        <select
                                          value={userEditForm.gender}
                                          onChange={e => setUserEditForm(v => ({ ...v, gender: e.target.value }))}
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary mt-0.5"
                                        >
                                          <option value="">غير محدد</option>
                                          <option value="male">ذكر</option>
                                          <option value="female">أنثى</option>
                                        </select>
                                      </div>
                                      <div>
                                        <label className="text-[9px] text-muted-foreground">تاريخ الميلاد</label>
                                        <input
                                          value={userEditForm.dob}
                                          onChange={e => setUserEditForm(v => ({ ...v, dob: e.target.value }))}
                                          placeholder="YYYY/MM/DD"
                                          dir="ltr"
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary mt-0.5"
                                        />
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="text-[9px] text-muted-foreground">المحافظة</label>
                                        <select
                                          value={userEditForm.province}
                                          onChange={e => setUserEditForm(v => ({ ...v, province: e.target.value }))}
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary mt-0.5"
                                        >
                                          <option value="">غير محدد</option>
                                          {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                                        </select>
                                      </div>
                                      <div>
                                        <label className="text-[9px] text-muted-foreground">المدينة / الحي</label>
                                        <input
                                          value={userEditForm.city}
                                          onChange={e => setUserEditForm(v => ({ ...v, city: e.target.value }))}
                                          placeholder="المدينة"
                                          className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary mt-0.5"
                                        />
                                      </div>
                                    </div>
                                    <div className="flex gap-2">
                                      <Button size="sm"
                                        className={`flex-1 h-8 text-xs gap-1 ${userEditResult === 'ok' ? 'bg-green-600 hover:bg-green-700' : userEditResult === 'err' ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary/90'} text-white`}
                                        disabled={userEditSaving} onClick={() => saveUserEdit(u.walletId)}>
                                        {userEditSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : userEditResult === 'ok' ? <Check className="w-3 h-3" /> : userEditResult === 'err' ? <XCircle className="w-3 h-3" /> : <Save className="w-3 h-3" />}
                                        {userEditResult === 'ok' ? 'تم الحفظ' : userEditResult === 'err' ? 'فشل الحفظ' : 'حفظ'}
                                      </Button>
                                      <Button size="sm" variant="outline" className="flex-1 h-8 text-xs"
                                        onClick={() => { setEditingUser(null); setUserEditResult(null); }}>إلغاء</Button>
                                    </div>
                                  </motion.div>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </Card>
                    );
                  })}
                </div>
              );
              })()}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB 3 — RATES
          ═══════════════════════════════════════════════════════ */}
          {false && activeTab === 'rates' && (
            <motion.div key="rates" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {/* SYP Rate Control */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between"
                  style={{ background: '#003C3210' }}>
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4" style={{ color: '#003C32' }} />
                    <span className="font-bold text-sm">سعر الدولار / ليرة سورية</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    sypRateIsManual ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                  }`}>
                    {sypRateIsManual ? '✏ يدوي' : '⚡ تلقائي'}
                  </span>
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  <div className="bg-primary/5 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-muted-foreground mb-0.5">السعر المُطبَّق حالياً</p>
                      <p className="text-3xl font-black text-primary">{usdToSyp.toLocaleString('ar-SY')}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">ليرة سورية لكل دولار</p>
                    </div>
                    {sypRateUpdatedAt && (
                      <div className="text-left">
                        <p className="text-[9px] text-muted-foreground">آخر تحديث</p>
                        <p className="text-[10px] font-bold">{new Date(sypRateUpdatedAt!).toLocaleString('ar-SY')}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input type="number" value={sypRateInput} onChange={e => setSypRateEdit(e.target.value)}
                      className="flex-1 border border-border rounded-xl px-4 py-2.5 text-sm font-bold bg-background focus:outline-none focus:ring-2 focus:ring-primary/40"
                      dir="ltr" placeholder="مثال: 13750" min="1" />
                    <button type="button" onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin-syp-rate'] })}
                      className="p-2.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 transition-colors">
                      <RefreshCw className="w-4 h-4 text-foreground/60" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => saveSypRate(true)} disabled={sypRateSaving}
                      className="flex-1 gap-2 font-bold bg-primary text-primary-foreground hover:bg-primary/90">
                      <Save className="w-4 h-4" /> {sypRateSaving ? 'جاري...' : 'تفعيل يدوي'}
                    </Button>
                    {sypRateIsManual && (
                      <Button variant="outline" onClick={() => saveSypRate(false)} disabled={sypRateSaving}
                        className="flex-1 gap-2 border-destructive/30 text-destructive hover:bg-destructive/10">
                        <X className="w-4 h-4" /> إلغاء
                      </Button>
                    )}
                  </div>
                  {sypRateMsg && (
                    <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                      className="text-sm text-center font-bold">{sypRateMsg}
                    </motion.p>
                  )}
                </CardContent>
              </Card>

              {false && /* Currency Buy/Sell Overrides hidden per admin request */
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#D2007310' }}>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" style={{ color: '#D20073' }} />
                    <span className="font-bold text-sm">تسعير الشراء والبيع</span>
                  </div>
                  {rateMsg && <span className="text-xs font-bold">{rateMsg}</span>}
                </div>
                <CardContent className="p-3 flex flex-col gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    اترك الحقل فارغاً لتطبيق الهامش التلقائي (1.5%). التعديلات تؤثر فوراً على جميع الصفحات.
                  </p>
                  {MAIN_CURRENCIES.map(code => {
                    const rateVsUsd = rates[code];
                    const mid = rateVsUsd ? Math.round(usdToSyp / rateVsUsd) : null;
                    const ovr = buySellOverrides[code];
                    const isEditing = editCurrency === code;
                    return (
                      <div key={code} className={`rounded-xl border p-3 transition-all ${
                        ovr ? 'border-pink-200 dark:border-pink-900/40 bg-pink-50/50 dark:bg-pink-900/10' : 'border-border'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm" dir="ltr">{code}</span>
                            <span className="text-[9px] text-muted-foreground">{CURRENCY_NAMES[code]}</span>
                            {ovr && (
                              <span className="text-[8px] bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300 px-1.5 py-0.5 rounded-full font-bold">
                                مخصص
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {!isEditing ? (
                              <>
                                <button type="button" onClick={() => {
                                  setEditCurrency(code);
                                  setEditBuyVal(ovr?.buyPrice?.toString() ?? '');
                                  setEditSellVal(ovr?.sellPrice?.toString() ?? '');
                                }} className="p-1.5 hover:bg-primary/10 rounded-lg transition-colors">
                                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                                </button>
                                {ovr && (
                                  <button type="button" onClick={() => deleteBuySellOverride(code)}
                                    className="p-1.5 hover:bg-destructive/10 rounded-lg transition-colors">
                                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button type="button" onClick={() => saveBuySellOverride(code)}
                                  className="p-1.5 bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors">
                                  <Check className="w-3.5 h-3.5 text-primary" />
                                </button>
                                <button type="button" onClick={() => setEditCurrency(null)}
                                  className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
                                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {isEditing ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[9px] text-green-600 font-bold block mb-1">سعر الشراء</label>
                              <input type="number" value={editBuyVal} onChange={e => setEditBuyVal(e.target.value)}
                                placeholder={mid ? `تلقائي: ${Math.round(mid * 1.015).toLocaleString()}` : ''}
                                className="w-full text-xs border border-border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                                dir="ltr" />
                            </div>
                            <div>
                              <label className="text-[9px] text-red-500 font-bold block mb-1">سعر البيع</label>
                              <input type="number" value={editSellVal} onChange={e => setEditSellVal(e.target.value)}
                                placeholder={mid ? `تلقائي: ${Math.round(mid * 0.985).toLocaleString()}` : ''}
                                className="w-full text-xs border border-border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                                dir="ltr" />
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-2">
                            <div className="bg-secondary/60 rounded-lg py-2 text-center">
                              <p className="text-[8px] text-muted-foreground mb-0.5">وسط</p>
                              <p className="text-xs font-black" dir="ltr">{mid ? mid.toLocaleString() : '—'}</p>
                            </div>
                            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg py-2 text-center">
                              <p className="text-[8px] text-green-600 mb-0.5">شراء</p>
                              <p className="text-xs font-black text-green-700 dark:text-green-300" dir="ltr">
                                {ovr?.buyPrice ? ovr.buyPrice.toLocaleString() : mid ? Math.round(mid * 1.015).toLocaleString() : '—'}
                              </p>
                            </div>
                            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg py-2 text-center">
                              <p className="text-[8px] text-red-500 mb-0.5">بيع</p>
                              <p className="text-xs font-black text-red-600 dark:text-red-400" dir="ltr">
                                {ovr?.sellPrice ? ovr.sellPrice.toLocaleString() : mid ? Math.round(mid * 0.985).toLocaleString() : '—'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>}

              {/* Gold Price Override */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between"
                  style={{ background: '#b4530910' }}>
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-sm">سعر الذهب اليدوي (24 قيراط)</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    goldOverrideActive ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                  }`}>
                    {goldOverrideActive ? '✏ يدوي' : '⚡ تلقائي'}
                  </span>
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-3 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-muted-foreground mb-0.5">سعر الغرام الحالي (24K)</p>
                      <p className="text-2xl font-black text-amber-700 dark:text-amber-300">
                        {goldKarat24 ? Math.round(goldKarat24?.pricePerGramSYP ?? 0).toLocaleString('ar-SY') : '—'}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">ليرة سورية / غرام</p>
                    </div>
                    {goldOverrideActive && <span className="text-[10px] bg-amber-200 text-amber-800 px-2 py-1 rounded-lg font-bold">مُعدَّل يدوياً</span>}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={goldOverrideInput}
                      onChange={e => setGoldOverrideEdit(e.target.value)}
                      placeholder="سعر الغرام بالليرة السورية..."
                      className="flex-1 border border-border rounded-xl px-4 py-2.5 text-sm font-bold bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      dir="ltr"
                    />
                    <button type="button" onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin-gold-override'] })}
                      className="p-2.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 transition-colors">
                      <RefreshCw className="w-4 h-4 text-foreground/60" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={saveGoldOverride}
                      className="flex-1 gap-2 font-bold" style={{ background: '#b45309' }}>
                      <Save className="w-4 h-4" /> تفعيل السعر اليدوي
                    </Button>
                    {goldOverrideActive && (
                      <Button variant="outline" onClick={clearGoldOvr}
                        className="flex-1 gap-2 border-destructive/30 text-destructive hover:bg-destructive/10">
                        <X className="w-4 h-4" /> إلغاء
                      </Button>
                    )}
                  </div>
                  {goldOverrideMsg && (
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className={`text-sm text-center font-bold ${!goldOverrideMsg.includes('فشل') && !goldOverrideMsg.includes('خطأ') ? 'text-green-600' : 'text-amber-600'}`}>
                      {goldOverrideMsg}
                    </motion.p>
                  )}
                </CardContent>
              </Card>

              {/* Gold Karat Price Override */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#b4530910' }}>
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-sm">تسعير القيراطات يدوياً (14–24)</span>
                  </div>
                  {karatMsg && <span className={`text-xs font-bold ${!karatMsg.includes('فشل') && !karatMsg.includes('خطأ') ? 'text-green-600' : 'text-destructive'}`}>{karatMsg}</span>}
                </div>
                <CardContent className="p-3 flex flex-col gap-2">
                  <p className="text-[11px] text-muted-foreground">اترك فارغاً لحساب السعر تلقائياً من 24 قيراط. التعديلات تؤثر فوراً.</p>
                  {[14, 16, 18, 21, 22, 24].map(k => {
                    const karatKey = `GOLD_${k}`;
                    const isEditing = editKarat === karatKey;
                    const hasOvr = !!karatOverrides[karatKey];
                    const stored = karatOverridesDetail[karatKey];
                    const hasStored = !!stored;
                    const isInactive = hasStored && !stored.isManual;
                    const autoPrice = goldKarat24 ? Math.round(goldKarat24.pricePerGramSYP * k / 24) : null;
                    return (
                      <div key={k} className={`rounded-xl border p-3 transition-all ${hasOvr ? 'border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-900/10' : isInactive ? 'border-dashed border-amber-200/60 dark:border-amber-900/30' : 'border-border'}`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-amber-700 dark:text-amber-400">{k}K</span>
                            <span className="text-[9px] text-muted-foreground">{k} قيراط</span>
                            {hasOvr && <span className="text-[8px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-bold">مخصص</span>}
                            {isInactive && <span className="text-[8px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded-full font-bold">محفوظ</span>}
                          </div>
                          <div className="flex items-center gap-1">
                            {!isEditing ? (
                              <>
                                {isInactive && (
                                  <button type="button" onClick={() => reactivateKaratOvr(karatKey)}
                                    className="text-[9px] font-bold px-2 py-1 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-colors">
                                    تفعيل
                                  </button>
                                )}
                                <button type="button" onClick={() => { setEditKarat(karatKey); setEditKaratVal((stored?.priceSYP ?? karatOverrides[karatKey])?.toString() ?? ''); }}
                                  className="p-1.5 hover:bg-primary/10 rounded-lg transition-colors">
                                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                                </button>
                                {hasOvr && (
                                  <button type="button" onClick={() => clearKaratOvr(karatKey)}
                                    className="p-1.5 hover:bg-destructive/10 rounded-lg transition-colors">
                                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button type="button" onClick={() => saveKaratOverride(karatKey)}
                                  className="p-1.5 bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors">
                                  <Check className="w-3.5 h-3.5 text-primary" />
                                </button>
                                <button type="button" onClick={() => { setEditKarat(null); setEditKaratVal(''); }}
                                  className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
                                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {isEditing ? (
                          <input type="number" value={editKaratVal} onChange={e => setEditKaratVal(e.target.value)}
                            placeholder={autoPrice ? `تلقائي: ${autoPrice.toLocaleString()}` : 'السعر بالليرة السورية...'}
                            className="w-full text-xs border border-border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-amber-400"
                            dir="ltr" autoFocus />
                        ) : (
                          <div className="flex gap-2">
                            <div className={`flex-1 rounded-lg py-1.5 text-center ${hasOvr ? 'bg-amber-50 dark:bg-amber-900/20' : isInactive ? 'bg-secondary/40' : 'bg-secondary/60'}`}>
                              <p className="text-[8px] text-muted-foreground mb-0.5">
                                {hasOvr ? 'السعر اليدوي (ل.س/غ)' : isInactive ? 'آخر سعر محفوظ (ل.س/غ)' : 'السعر (ل.س/غ)'}
                              </p>
                              <p className={`text-xs font-black ${isInactive ? 'text-muted-foreground' : ''}`} dir="ltr">
                                {hasOvr
                                  ? karatOverrides[karatKey].toLocaleString()
                                  : hasStored
                                    ? stored.priceSYP.toLocaleString()
                                    : autoPrice ? autoPrice.toLocaleString() : '—'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              {/* Metals Price Override */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#6d28d910' }}>
                  <div className="flex items-center gap-2">
                    <CoinsIcon className="w-4 h-4 text-purple-600" />
                    <span className="font-bold text-sm">تسعير المعادن يدوياً</span>
                  </div>
                  {metalMsg && <span className={`text-xs font-bold ${!metalMsg.includes('فشل') && !metalMsg.includes('خطأ') ? 'text-green-600' : 'text-destructive'}`}>{metalMsg}</span>}
                </div>
                <CardContent className="p-3 flex flex-col gap-2">
                  <p className="text-[11px] text-muted-foreground">اترك الحقل فارغاً لعرض السعر التلقائي. الأسعار بالليرة السورية.</p>
                  {[
                    { symbol: 'XAU', nameAr: 'الذهب', unit: 'أوقية' },
                    { symbol: 'XAG', nameAr: 'الفضة', unit: 'أوقية' },
                    { symbol: 'XPT', nameAr: 'البلاتين', unit: 'أوقية' },
                    { symbol: 'XPD', nameAr: 'البلاديوم', unit: 'أوقية' },
                    { symbol: 'XCU', nameAr: 'النحاس', unit: 'رطل' },
                  ].map(m => {
                    const isEditing = editMetal === m.symbol;
                    const hasOvr = !!metalOverrides[m.symbol];
                    return (
                      <div key={m.symbol} className={`rounded-xl border p-3 transition-all ${
                        hasOvr ? 'border-purple-200 dark:border-purple-900/40 bg-purple-50/50 dark:bg-purple-900/10' : 'border-border'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm" dir="ltr">{m.symbol}</span>
                            <span className="text-[9px] text-muted-foreground">{m.nameAr}</span>
                            {hasOvr && (
                              <span className="text-[8px] bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 px-1.5 py-0.5 rounded-full font-bold">مخصص</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {!isEditing ? (
                              <>
                                <button type="button" onClick={() => { setEditMetal(m.symbol); setEditMetalVal(metalOverrides[m.symbol]?.toString() ?? ''); }}
                                  className="p-1.5 hover:bg-primary/10 rounded-lg transition-colors">
                                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                                </button>
                                {hasOvr && (
                                  <button type="button" onClick={() => clearMetalOvr(m.symbol)}
                                    className="p-1.5 hover:bg-destructive/10 rounded-lg transition-colors">
                                    <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button type="button" onClick={() => saveMetalOverride(m.symbol)}
                                  className="p-1.5 bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors">
                                  <Check className="w-3.5 h-3.5 text-primary" />
                                </button>
                                <button type="button" onClick={() => { setEditMetal(null); setEditMetalVal(''); }}
                                  className="p-1.5 hover:bg-secondary rounded-lg transition-colors">
                                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {isEditing ? (
                          <input
                            type="number"
                            value={editMetalVal}
                            onChange={e => setEditMetalVal(e.target.value)}
                            placeholder="السعر بالليرة السورية..."
                            className="w-full text-xs border border-border rounded-lg px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                            dir="ltr"
                            autoFocus
                          />
                        ) : (
                          <div className="flex gap-2">
                            <div className="flex-1 bg-secondary/60 rounded-lg py-1.5 text-center">
                              <p className="text-[8px] text-muted-foreground mb-0.5">السعر (ل.س/{m.unit})</p>
                              <p className="text-xs font-black" dir="ltr">
                                {hasOvr ? metalOverrides[m.symbol].toLocaleString() : '—'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB 4 — REQUESTS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'requests' && (
            <motion.div key="requests" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-3">

              {/* Sub-tabs */}
              <div className="flex gap-2 p-1 bg-secondary rounded-2xl">
                <button type="button"
                  onClick={() => setVerifySubTab('deletion')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${verifySubTab === 'deletion' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'}`}
                >
                  <FileX className="w-3.5 h-3.5" />
                  طلبات الحذف
                  {pendingReqs > 0 && (
                    <span className="bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full">{pendingReqs}</span>
                  )}
                </button>
                <button type="button"
                  onClick={() => setVerifySubTab('verification')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${verifySubTab === 'verification' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'}`}
                >
                  <BadgeCheck className="w-3.5 h-3.5" />
                  طلبات التوثيق
                  {verifyRequests.filter(r => r.status === 'pending').length > 0 && (
                    <span className="bg-blue-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full">
                      {verifyRequests.filter(r => r.status === 'pending').length}
                    </span>
                  )}
                </button>
              </div>

              {/* Requests content - conditional on sub-tab */}
              {verifySubTab === 'deletion' ? (
                deletionRequests.length === 0 ? (
                  <div className="text-center py-16">
                    <FileX className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                    <p className="text-sm text-muted-foreground">لا توجد طلبات حذف</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {/* Bulk delete anonymous entries */}
                    {deletionRequests.some(r => !r.fullName) && (
                      <button type="button"
                        onClick={() => {
                          const anon = deletionRequests.filter(r => !r.fullName);
                          openConfirm({
                            title: 'حذف طلبات المجهولين',
                            body: `هل أنت متأكد من حذف ${anon.length} طلب بأسماء مجهولة نهائياً؟`,
                            destructive: true,
                            confirmLabel: 'حذف الكل',
                            onConfirm: async () => {
                              await Promise.all(anon.map(r =>
                                fetch(`/api/admin/deletion-requests/${r.id}`, {
                                  method: 'DELETE',
                                  headers: { 'X-Admin-Token': token ?? '' },
                                }).catch(() => {})
                              ));
                              queryClient.setQueryData<DeletionRequest[]>(['admin-deletion-reqs', token], prev => prev?.filter(r => !!r.fullName) ?? []);
                            },
                          });
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800/40 self-start transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف جميع طلبات المجهولين ({deletionRequests.filter(r => !r.fullName).length})
                      </button>
                    )}
                    {/* Pending bulk-select toolbar */}
                    {(() => {
                      const pendingIds = deletionRequests.filter(r => r.status === 'pending').map(r => r.id);
                      const allSelDel = pendingIds.length > 0 && pendingIds.every(id => selectedDeletionReqs.has(id));
                      return pendingIds.length > 0 ? (
                        <div className="flex items-center gap-2 px-1">
                          <button type="button"
                            onClick={() => setSelectedDeletionReqs(allSelDel ? new Set() : new Set(pendingIds))}
                            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors border ${allSelDel ? 'bg-primary text-white border-primary' : 'bg-secondary border-border'}`}>
                            {allSelDel ? 'إلغاء الكل' : `تحديد الكل (${pendingIds.length})`}
                          </button>
                          {selectedDeletionReqs.size > 0 && (
                            <button type="button"
                              disabled={bulkDeletingReqs}
                              onClick={() => openConfirm({
                                title: 'حذف الطلبات المحددة',
                                body: `حذف ${selectedDeletionReqs.size} طلب معلّق نهائياً؟`,
                                destructive: true,
                                confirmLabel: 'حذف',
                                onConfirm: async () => {
                                  setBulkDeletingReqs(true);
                                  await Promise.all([...selectedDeletionReqs].map(id =>
                                    fetch(`/api/admin/deletion-requests/${id}`, {
                                      method: 'DELETE',
                                      headers: { 'X-Admin-Token': token ?? '' },
                                    }).catch(() => {})
                                  ));
                                  queryClient.setQueryData<DeletionRequest[]>(['admin-deletion-reqs', token], prev =>
                                    prev?.filter(r => !selectedDeletionReqs.has(r.id)) ?? []);
                                  setSelectedDeletionReqs(new Set());
                                  setBulkDeletingReqs(false);
                                  showAdminToast('تم حذف الطلبات المحددة');
                                },
                              })}
                              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-red-600 text-white disabled:opacity-50">
                              <Trash2 className="w-3.5 h-3.5" /> حذف المحدد ({selectedDeletionReqs.size})
                            </button>
                          )}
                        </div>
                      ) : null;
                    })()}
                    {/* Pending first */}
                    {deletionRequests.filter(r => r.status === 'pending').map(req => (
                      <Card key={req.id} className={`border-red-200 dark:border-red-900/40 shadow-sm overflow-hidden ${selectedDeletionReqs.has(req.id) ? 'ring-2 ring-primary/50' : ''}`}>
                        <div className="bg-red-50 dark:bg-red-900/10 p-3 flex flex-col gap-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="flex-shrink-0" onClick={e => { e.stopPropagation(); setSelectedDeletionReqs(prev => { const s = new Set(prev); selectedDeletionReqs.has(req.id) ? s.delete(req.id) : s.add(req.id); return s; }); }}>
                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors cursor-pointer ${selectedDeletionReqs.has(req.id) ? 'bg-primary border-primary' : 'border-red-300 hover:border-primary'}`}>
                                  {selectedDeletionReqs.has(req.id) && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                                </div>
                              </div>
                              <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                                <XCircle className="w-4 h-4 text-red-500" />
                              </div>
                              <div>
                                <p className="text-xs font-bold">{req.fullName || users.find(u => u.walletId === req.walletId || u.supabaseId === req.walletId)?.fullName || 'مجهول'}</p>
                                {req.walletId && (
                                  <p className="text-[10px] font-mono text-muted-foreground" dir="ltr">{req.walletId}</p>
                                )}
                              </div>
                            </div>
                            <span className="text-[9px] bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 px-2 py-0.5 rounded-full font-bold flex-shrink-0">
                              معلّق
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                            {req.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{req.email}</span>}
                            {req.accountType && <span className="flex items-center gap-1"><User className="w-3 h-3" />{req.accountType === 'provider' ? 'مزود خدمة' : 'شخصي'}</span>}
                            {(() => { const u = users.find(u => u.walletId === req.walletId); return u?.phone ? <span className="flex items-center gap-1"><Phone className="w-3 h-3" /><span dir="ltr">{u.phone}</span></span> : null; })()}
                            {(() => { const u = users.find(u => u.walletId === req.walletId); return (u?.province || u?.city) ? <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{u.province}{u.city ? ` — ${u.city}` : ''}</span> : null; })()}
                          </div>
                          {req.reason && (
                            <p className="text-[10px] text-muted-foreground bg-background/60 rounded-lg p-2">{req.reason}</p>
                          )}
                          <p className="text-[9px] text-muted-foreground">{new Date(req.requestedAt).toLocaleString('ar-SY')}</p>
                          <div className="flex gap-2">
                            <Button size="sm"
                              className="flex-1 h-8 text-[10px] gap-1 bg-green-600 hover:bg-green-700"
                              onClick={() => handleDeletionRequest(req.id, req)}>
                              <UserCheck className="w-3 h-3" /> تأكيد المعالجة
                            </Button>
                            <Button size="sm" variant="outline"
                              className="flex-1 h-8 text-[10px] gap-1 border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                              onClick={() => handleDeletionReject(req.id, req)}>
                              <XCircle className="w-3 h-3" /> رفض الطلب
                            </Button>
                          </div>
                        </div>
                    </Card>
                  ))}
                  {/* Processed bulk-select toolbar (handled / rejected) */}
                  {(() => {
                    const processedIds = deletionRequests.filter(r => r.status === 'handled' || r.status === 'rejected').map(r => r.id);
                    const allSelProc = processedIds.length > 0 && processedIds.every(id => selectedDeletionReqs.has(id));
                    return processedIds.length > 0 ? (
                      <div className="flex items-center gap-2 flex-wrap px-1 pt-2 border-t border-border/40">
                        <span className="text-[10px] text-muted-foreground font-bold">الطلبات المُعالَجة والمرفوضة</span>
                        <button type="button"
                          onClick={() => setSelectedDeletionReqs(allSelProc ? new Set() : new Set([...selectedDeletionReqs, ...processedIds]))}
                          className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors border ${allSelProc ? 'bg-primary text-white border-primary' : 'bg-secondary border-border'}`}>
                          {allSelProc ? 'إلغاء الكل' : `تحديد الكل (${processedIds.length})`}
                        </button>
                        {[...selectedDeletionReqs].some(id => processedIds.includes(id)) && (
                          <button type="button"
                            disabled={bulkDeletingReqs}
                            onClick={() => openConfirm({
                              title: 'حذف الطلبات المحددة',
                              body: `حذف ${[...selectedDeletionReqs].filter(id => processedIds.includes(id)).length} طلب مُعالَج نهائياً؟`,
                              destructive: true,
                              confirmLabel: 'حذف',
                              onConfirm: async () => {
                                setBulkDeletingReqs(true);
                                const toDelete = [...selectedDeletionReqs].filter(id => processedIds.includes(id));
                                await Promise.all(toDelete.map(id =>
                                  fetch(`/api/admin/deletion-requests/${id}`, {
                                    method: 'DELETE', headers: { 'X-Admin-Token': token ?? '' },
                                  }).catch(() => {})
                                ));
                                queryClient.setQueryData<DeletionRequest[]>(['admin-deletion-reqs', token], prev =>
                                  prev?.filter(r => !toDelete.includes(r.id)) ?? []);
                                setSelectedDeletionReqs(prev => { const s = new Set(prev); toDelete.forEach(id => s.delete(id)); return s; });
                                setBulkDeletingReqs(false);
                                showAdminToast('تم حذف الطلبات المُعالَجة المحددة');
                              },
                            })}
                            className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-red-600 text-white disabled:opacity-50">
                            <Trash2 className="w-3.5 h-3.5" /> حذف المحدد ({[...selectedDeletionReqs].filter(id => processedIds.includes(id)).length})
                          </button>
                        )}
                      </div>
                    ) : null;
                  })()}
                  {/* Handled / Rejected */}
                  {deletionRequests.filter(r => r.status === 'handled' || r.status === 'rejected').map(req => (
                    <Card key={req.id}
                      className={`border-border shadow-sm cursor-pointer transition-colors ${selectedDeletionReqs.has(req.id) ? 'ring-2 ring-primary/50' : ''} ${req.status === 'rejected' ? 'hover:border-orange-300' : 'hover:border-green-300'}`}
                      onClick={() => setExpandedDelReqId(expandedDelReqId === req.id ? null : req.id)}>
                      <CardContent className="p-3 flex flex-col gap-2">
                        <div className="flex items-center gap-3">
                          {req.status === 'rejected'
                            ? <XCircle className="w-5 h-5 text-orange-500 flex-shrink-0" />
                            : <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold">{req.fullName || users.find(u => u.walletId === req.walletId || u.supabaseId === req.walletId)?.fullName || 'مجهول'}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {new Date(req.requestedAt).toLocaleDateString('ar-SY')}
                              {req.handledAt ? ` · عولج: ${new Date(req.handledAt).toLocaleDateString('ar-SY')}` : ''}
                            </p>
                          </div>
                          {req.status === 'rejected'
                            ? <span className="text-[9px] bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 px-2 py-0.5 rounded-full font-bold flex-shrink-0">مرفوض</span>
                            : <span className="text-[9px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 rounded-full font-bold flex-shrink-0">مُعالَج</span>}
                          <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform flex-shrink-0 ${expandedDelReqId === req.id ? 'rotate-180' : ''}`} />
                        </div>
                        {expandedDelReqId === req.id && (
                          <div className="pt-2 border-t border-border/40 flex flex-col gap-1.5">
                            {req.walletId && <p className="text-[10px] font-mono text-muted-foreground" dir="ltr">{req.walletId}</p>}
                            {req.email && <p className="text-[10px] text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3 flex-shrink-0" />{req.email}</p>}
                            {req.accountType && <p className="text-[10px] text-muted-foreground flex items-center gap-1"><User className="w-3 h-3 flex-shrink-0" />{req.accountType === 'provider' ? 'مزود خدمة' : 'شخصي'}</p>}
                            {req.reason && <p className="text-[10px] bg-secondary rounded-lg p-2 mt-0.5">{req.reason}</p>}
                            <button type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openConfirm({
                                  title: 'حذف الطلب نهائياً',
                                  body: 'هل أنت متأكد من حذف هذا الطلب؟',
                                  destructive: true,
                                  confirmLabel: 'حذف',
                                  onConfirm: async () => {
                                    await fetch(`/api/admin/deletion-requests/${req.id}`, {
                                      method: 'DELETE',
                                      headers: { 'X-Admin-Token': token ?? '' },
                                    }).catch(() => {});
                                    queryClient.setQueryData<DeletionRequest[]>(['admin-deletion-reqs', token], prev => prev?.filter(r => r.id !== req.id) ?? []);
                                  },
                                });
                              }}
                              className="h-7 px-2 rounded-lg text-[10px] font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-1 self-start transition-colors">
                              <Trash2 className="w-3 h-3" /> حذف نهائي
                            </button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
                )
              ) : verifyRequests.length === 0 ? (
                <div className="text-center py-16">
                  <BadgeCheck className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">لا توجد طلبات توثيق</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {/* Bulk select toolbar for verify requests */}
                  {(() => {
                    const processedIds = verifyRequests.filter(r => r.status !== 'pending').map(r => r.id);
                    const allSelVerify = processedIds.length > 0 && processedIds.every(id => selectedVerifyReqs.has(id));
                    return processedIds.length > 0 ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button type="button"
                          onClick={() => setSelectedVerifyReqs(allSelVerify ? new Set() : new Set(processedIds))}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-secondary hover:bg-secondary/70 transition-colors border border-border">
                          <CheckSquare className="w-3.5 h-3.5" />
                          {allSelVerify ? 'إلغاء الكل' : `تحديد المعالجة (${processedIds.length})`}
                        </button>
                        {selectedVerifyReqs.size > 0 && (
                          <button type="button"
                            onClick={() => {
                              openConfirm({
                                title: 'حذف الطلبات المحددة',
                                body: `هل أنت متأكد من حذف ${selectedVerifyReqs.size} طلب توثيق نهائياً؟`,
                                destructive: true,
                                confirmLabel: `حذف (${selectedVerifyReqs.size})`,
                                onConfirm: async () => {
                                  setBulkDeletingVerifyReqs(true);
                                  const ids = [...selectedVerifyReqs];
                                  await Promise.all(ids.map(id =>
                                    fetch(`/api/admin/verify-requests/${id}`, {
                                      method: 'DELETE',
                                      headers: { 'X-Admin-Token': token ?? '' },
                                    }).catch(() => {})
                                  ));
                                  queryClient.setQueryData<VerifyRequest[]>(['admin-verify-reqs', token], prev => prev?.filter(r => !ids.includes(r.id)) ?? []);
                                  setSelectedVerifyReqs(new Set());
                                  setBulkDeletingVerifyReqs(false);
                                  showAdminToast(`تم حذف ${ids.length} طلب توثيق`, true);
                                },
                              });
                            }}
                            disabled={bulkDeletingVerifyReqs}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 border border-red-200 dark:border-red-800/40 transition-colors disabled:opacity-50">
                            <Trash2 className="w-3.5 h-3.5" />
                            {bulkDeletingVerifyReqs ? 'جاري الحذف...' : `حذف (${selectedVerifyReqs.size})`}
                          </button>
                        )}
                      </div>
                    ) : null;
                  })()}
                  {verifyRequests.map(req => {
                    const isProcessed = req.status !== 'pending';
                    const isExpanded = expandedVerifyReqId === req.id;
                    return (
                    <Card key={req.id}
                      className={`border shadow-sm overflow-hidden ${
                        req.status === 'pending' ? 'border-blue-200 dark:border-blue-900/40'
                        : req.status === 'approved' ? 'border-green-200 dark:border-green-900/40'
                        : 'border-red-200 dark:border-red-900/40'
                      } ${isProcessed ? 'cursor-pointer' : ''}`}
                      onClick={isProcessed ? () => setExpandedVerifyReqId(isExpanded ? null : req.id) : undefined}>
                      <CardContent className="p-3 flex flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {isProcessed && (
                              <div className="flex-shrink-0" onClick={e => { e.stopPropagation(); setSelectedVerifyReqs(prev => { const s = new Set(prev); selectedVerifyReqs.has(req.id) ? s.delete(req.id) : s.add(req.id); return s; }); }}>
                                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center cursor-pointer transition-colors ${selectedVerifyReqs.has(req.id) ? 'bg-primary border-primary' : 'border-border bg-background'}`}>
                                  {selectedVerifyReqs.has(req.id) && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
                                </div>
                              </div>
                            )}
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              req.status === 'pending' ? 'bg-blue-100 dark:bg-blue-900/20'
                              : req.status === 'approved' ? 'bg-green-100 dark:bg-green-900/20'
                              : 'bg-red-100 dark:bg-red-900/20'
                            }`}>
                              <BadgeCheck className={`w-4 h-4 ${req.status === 'pending' ? 'text-blue-500' : req.status === 'approved' ? 'text-green-500' : 'text-red-500'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold truncate">{req.fullName}</p>
                              <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">{req.lphId}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                              req.status === 'pending' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                              : req.status === 'approved' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                            }`}>
                              {req.status === 'pending' ? 'معلّق' : req.status === 'approved' ? 'موثّق' : 'مرفوض'}
                            </span>
                            {isProcessed && (
                              <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            )}
                            {isProcessed && (
                              <button type="button"
                                onClick={e => { e.stopPropagation(); openConfirm({ title: 'إخفاء الطلب', body: 'إخفاء هذا الطلب من القائمة؟', confirmLabel: 'إخفاء', onConfirm: () => { queryClient.setQueryData<VerifyRequest[]>(['admin-verify-reqs', token], prev => prev?.filter(r => r.id !== req.id) ?? []); } }); }}
                                className="w-5 h-5 flex items-center justify-center rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 transition-colors"
                                title="حذف"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        {(!isProcessed || isExpanded) && (
                          <>
                            {req.email && (
                              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Mail className="w-3 h-3 flex-shrink-0" />{req.email}
                              </p>
                            )}
                            {(() => { const u = users.find(u => u.supabaseId === req.supabaseId); return u?.phone ? (
                              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Phone className="w-3 h-3 flex-shrink-0" /><span dir="ltr">{u.phone}</span>
                              </p>
                            ) : null; })()}
                            {(() => { const u = users.find(u => u.supabaseId === req.supabaseId); return (u?.province || u?.city) ? (
                              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <MapPin className="w-3 h-3 flex-shrink-0" />{u.province}{u.city ? ` — ${u.city}` : ''}
                              </p>
                            ) : null; })()}
                            <p className="text-[9px] text-muted-foreground/60">{new Date(req.requestedAt).toLocaleString('ar-SY')}</p>
                          </>
                        )}
                        {req.status === 'pending' && (
                          <div className="flex gap-2 mt-1">
                            <Button size="sm" className="flex-1 h-8 text-[10px] gap-1 bg-green-600 hover:bg-green-700"
                              onClick={() => openConfirm({ title: 'قبول التوثيق', body: `هل أنت متأكد من قبول طلب توثيق ${req.fullName ?? req.email}؟`, confirmLabel: 'قبول', destructive: false, onConfirm: () => handleVerifyApprove(req) })}>
                              <ShieldCheck className="w-3 h-3" /> قبول التوثيق
                            </Button>
                            <Button size="sm" variant="outline"
                              className="flex-1 h-8 text-[10px] gap-1 border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                              onClick={() => openConfirm({ title: 'رفض طلب التوثيق', body: `هل أنت متأكد من رفض طلب توثيق ${req.fullName ?? req.email}؟`, confirmLabel: 'رفض', destructive: true, onConfirm: () => handleVerifyReject(req) })}>
                              <XCircle className="w-3 h-3" /> رفض
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB SUPPORT — SUPPORT MESSAGES
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'support' && (
            <motion.div key="support" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">
              {/* بحث المستخدمين لفتح محادثتهم مباشرة */}
              {(() => {
                const trimmed = supportSearch.trim().toLowerCase();
                const matchedSupportUsers = trimmed.length >= 2
                  ? users.filter(u => {
                      if (u.softDeleted || u.permanentlyDeleted) return false;
                      const idMatch = u.supabaseId?.toLowerCase().includes(trimmed) || u.walletId?.toLowerCase().includes(trimmed);
                      const nameMatch = (u.fullName ?? '').toLowerCase().includes(trimmed);
                      const emailMatch = (u.email ?? '').toLowerCase().includes(trimmed);
                      return idMatch || nameMatch || emailMatch;
                    }).slice(0, 8)
                  : [];
                return (
                  <div className="relative">
                    <div className="flex items-center gap-2 bg-card border border-border rounded-2xl px-3 py-2.5 shadow-sm">
                      <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <input
                        type="text" value={supportSearch}
                        onChange={e => setSupportSearch(e.target.value)}
                        onFocus={() => setSupportSearchFocus(true)}
                        onBlur={() => setTimeout(() => setSupportSearchFocus(false), 200)}
                        placeholder="ابحث عن مستخدم بالاسم أو البريد أو الـ ID..."
                        className="flex-1 bg-transparent text-xs focus:outline-none placeholder:text-muted-foreground"
                        dir="rtl"
                      />
                      {supportSearch && (
                        <button type="button" onClick={() => setSupportSearch('')} className="text-muted-foreground hover:text-foreground">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {supportSearchFocus && matchedSupportUsers.length > 0 && (
                      <div className="absolute top-full mt-1 left-0 right-0 z-50 bg-card border border-border rounded-2xl shadow-xl overflow-hidden">
                        {matchedSupportUsers.map(u => (
                          <button key={u.id} type="button"
                            onMouseDown={() => {
                              setSupportInitUserId(u.supabaseId ?? u.walletId ?? null);
                              setSupportSearch('');
                            }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-secondary transition-colors text-right">
                            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <User className="w-3.5 h-3.5 text-primary" />
                            </div>
                            <div className="flex flex-col items-start min-w-0">
                              <span className="text-xs font-bold truncate">{u.fullName || u.walletId || 'غير معروف'}</span>
                              <span className="text-[10px] text-muted-foreground font-mono truncate">{u.email || u.supabaseId?.slice(-8) || ''}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              <AdminSupportPanel initUserId={supportInitUserId} onImageClick={src => setAdminLightboxSrc(src)} openConfirm={openConfirm} token={token} supportReplyTemplate={autoTemplatesDraft.supportReply} />
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB TICKETS — SUPPORT TICKETS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'tickets' && (
            <motion.div key="tickets" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">
              <AdminTicketsPanel onOpenConv={userId => { setSupportInitUserId(userId); setActiveTab('support'); }} openConfirm={openConfirm} />
            </motion.div>
          )}

          {activeTab === 'errors' && (
            <motion.div key="errors" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-border">
                  <div className="flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-sm">لوحة الأخطاء</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['all','new','investigating','resolved'] as const).map(status => (
                      <button key={status} type="button"
                        onClick={() => setErrorsFilter(status)}
                        className={`rounded-full px-3 py-2 text-[11px] font-bold transition ${errorsFilter === status ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/80'}`}>
                        {status === 'all' ? 'الكل' : status === 'new' ? 'جديدة' : status === 'investigating' ? 'قيد التحقيق' : 'محلولة'}
                      </button>
                    ))}
                  </div>
                </div>
                <CardContent className="p-4 flex flex-col gap-4">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Badge variant="outline" className="justify-between min-w-0 gap-2">
                      <span>إجمالي الأخطاء</span>
                      <span className="font-black">{adminErrors.length}</span>
                    </Badge>
                    <Badge variant="outline" className="justify-between min-w-0 gap-2">
                      <span>جديدة</span>
                      <span className="font-black">{pendingErrors}</span>
                    </Badge>
                    <Badge variant="outline" className="justify-between min-w-0 gap-2">
                      <span>قيد التحقيق</span>
                      <span className="font-black">{adminErrors.filter(e => e.status === 'investigating').length}</span>
                    </Badge>
                    <Badge variant="outline" className="justify-between min-w-0 gap-2">
                      <span>محلولة</span>
                      <span className="font-black">{adminErrors.filter(e => e.status === 'resolved').length}</span>
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">عرض: {errorsFilter === 'all' ? 'الكل' : errorsFilter === 'new' ? 'جديدة' : errorsFilter === 'investigating' ? 'قيد التحقيق' : 'محلولة'}</div>
                  {filteredErrors.length === 0 ? (
                    <div className="text-center py-12">
                      <AlertOctagon className="w-10 h-10 mx-auto text-muted-foreground" />
                      <p className="text-sm font-bold mt-3">لا توجد أخطاء في الوقت الحالي</p>
                      <p className="text-xs text-muted-foreground mt-1">سيظهر سجل الأخطاء هنا بمجرد اكتشاف مشكلة جديدة.</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {filteredErrors.slice(0, 20).map(error => (
                        <Card key={error.id} className="border-border shadow-sm">
                          <CardHeader className="px-4 py-3">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant={error.status === 'new' ? 'destructive' : error.status === 'investigating' ? 'secondary' : 'default'}>
                                    {error.status === 'new' ? 'جديدة' : error.status === 'investigating' ? 'قيد التحقيق' : 'محلولة'}
                                  </Badge>
                                  {error.autoResolved && (
                                    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 gap-1 font-bold">
                                      <Check className="w-3 h-3" />
                                      تم الحل تلقائياً
                                    </Badge>
                                  )}
                                  <span className="text-xs text-muted-foreground">عدد الظهور: {error.count}</span>
                                </div>
                                <p className="text-sm font-black text-foreground break-words">{error.message}</p>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {(['new','investigating','resolved'] as const).map(status => (
                                  <button key={status} type="button"
                                    onClick={() => void changeErrorStatus(error.id, status)}
                                    disabled={updatingErrorStatus === error.id || error.status === status}
                                    className={`rounded-xl px-3 py-2 text-[11px] font-bold transition ${error.status === status ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/80'} ${updatingErrorStatus === error.id ? 'opacity-70 cursor-wait' : ''}`}>
                                    {status === 'new' ? 'جديدة' : status === 'investigating' ? 'قيد التحقيق' : 'محلولة'}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="px-4 py-3 space-y-3">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <div className="text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">الصفحة:</span> {error.page ?? error.url}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">آخر تحديث:</span> {new Date(error.updatedAt).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">آخر حدث:</span> {error.occurrences.length > 0 ? new Date(error.occurrences[0].ts).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                              </div>
                            </div>
                            {(error.userId || error.userName || error.userEmail) && (
                              <div className="text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">المستخدم:</span>
                                {error.userName ? ` ${error.userName}` : ''}{error.userEmail ? ` (${error.userEmail})` : ''}{error.userId ? ` — ${error.userId}` : ''}
                              </div>
                            )}
                            <div className="text-xs text-muted-foreground break-words">
                              <span className="font-semibold text-foreground">الرابط:</span>
                              <a href={error.url} target="_blank" rel="noreferrer" className="text-primary underline break-all">{error.url}</a>
                            </div>
                            {error.stack && (
                              <details className="rounded-2xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
                                <summary className="cursor-pointer font-semibold">عرض أثر الاستدعاء</summary>
                                <pre className="whitespace-pre-wrap break-words mt-2 text-[11px] leading-snug">{error.stack}</pre>
                              </details>
                            )}
                          </CardContent>
                          <CardFooter className="px-4 py-3 bg-slate-50 dark:bg-slate-900/40">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground w-full">
                              <span>عدد الوقائع: {error.occurrences.length}</span>
                              <span>حدثت لأول مرة: {new Date(error.createdAt).toLocaleDateString('ar-SY', { month: 'short', day: 'numeric' })}</span>
                              {error.autoResolved && error.resolvedAt && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  ✓ حُلّ تلقائياً: {new Date(error.resolvedAt).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </span>
                              )}
                              <span className="text-xs">{error.occurrences.length > 0 ? `آخر سياق: ${error.occurrences[0].context ?? 'غير متوفر'}` : ''}</span>
                              <button type="button"
                                onClick={() => openConfirm({
                                  title: 'حذف الخطأ',
                                  body: 'هل أنت متأكد من حذف هذا الخطأ من السجل؟',
                                  destructive: true,
                                  confirmLabel: 'حذف',
                                  onConfirm: () => deleteError(error.id),
                                })}
                                className="mr-auto flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                <Trash2 className="w-3 h-3" /> حذف
                              </button>
                            </div>
                          </CardFooter>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB 5 — NOTIFICATIONS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'notifications' && (
            <motion.div key="notifications" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {/* Live Broadcast */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#dc262610' }}>
                  <Radio className="w-4 h-4" style={{ color: '#dc2626' }} />
                  <span className="font-bold text-sm">بث إشعار مباشر</span>
                  {broadcastActive && (
                    <span className="mr-auto flex items-center gap-1.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                      على الهواء · {Math.floor(broadcastElapsed / 60).toString().padStart(2, '0')}:{(broadcastElapsed % 60).toString().padStart(2, '0')}
                    </span>
                  )}
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  {broadcastActive ? (
                    <div className="flex flex-col gap-3">
                      <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-900/20 p-3 flex flex-col gap-2">
                        <p className="text-xs font-bold text-red-700 dark:text-red-300">النص الحالي:</p>
                        <p className="text-sm" style={{ color: broadcastActive.textColor !== '#ffffff' ? broadcastActive.textColor : undefined }}>{broadcastActive.text}</p>
                        {broadcastActive.endsAt && (
                          <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                            <Timer className="w-3 h-3" />
                            متبقي: <span className="font-mono font-black" style={{ color: broadcastActive.countdownColor ?? '#ff4444' }}>
                              {Math.floor(broadcastRemaining / 60).toString().padStart(2, '0')}:{(broadcastRemaining % 60).toString().padStart(2, '0')}
                            </span>
                          </p>
                        )}
                        <p className="text-[10px] text-muted-foreground">بدأ: {new Date(broadcastActive.startedAt).toLocaleTimeString('ar-SY')}</p>
                      </div>
                      <Button onClick={() => openConfirm({ title: 'إيقاف البث', body: 'هل أنت متأكد من إيقاف البث المباشر الآن؟', confirmLabel: 'إيقاف البث', destructive: true, onConfirm: () => void stopBroadcast() })} variant="destructive" className="h-10 font-bold gap-2">
                        <Radio className="w-4 h-4" /> إيقاف البث
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground mb-1.5 block">نص البث</label>
                        <textarea
                          value={broadcastText}
                          onChange={e => setBroadcastText(e.target.value)}
                          placeholder="اكتب نص البث الذي سيظهر على الصفحة الرئيسية..."
                          className="w-full border border-border rounded-xl p-3 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-red-400/40 leading-relaxed"
                          rows={2}
                        />
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-bold text-muted-foreground">لون النص</label>
                        <input type="color" value={broadcastTextColor} onChange={e => setBroadcastTextColor(e.target.value)}
                          className="w-8 h-8 rounded-lg border border-border cursor-pointer" />
                        <span className="text-xs font-mono text-muted-foreground">{broadcastTextColor}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-bold text-muted-foreground">سرعة العرض</label>
                        <div className="flex gap-1">
                          {(['slow', 'normal', 'fast'] as const).map(s => (
                            <button key={s} type="button"
                              onClick={() => setBroadcastSpeed(s)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${broadcastSpeed === s ? 'bg-red-500 text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/80'}`}>
                              {s === 'slow' ? 'بطيء' : s === 'normal' ? 'عادي' : 'سريع'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-bold text-muted-foreground">اتجاه النص</label>
                        <div className="flex gap-1">
                          {(['rtl', 'ltr'] as const).map(d => (
                            <button key={d} type="button"
                              onClick={() => setBroadcastDir(d)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${broadcastDir === d ? 'bg-red-500 text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/80'}`}>
                              {d === 'rtl' ? '← اليمين لليسار' : 'اليسار لليمين →'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBroadcastCountdownEnabled(v => !v)}
                          className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0 ${broadcastCountdownEnabled ? 'bg-red-500' : 'bg-muted'}`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${broadcastCountdownEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                        </button>
                        <label className="text-xs font-bold text-muted-foreground cursor-pointer" onClick={() => setBroadcastCountdownEnabled(v => !v)}>
                          عداد تنازلي
                        </label>
                      </div>
                      {broadcastCountdownEnabled && (
                        <div className="flex items-center gap-3 pr-2">
                          <div className="flex items-center gap-2 flex-1">
                            <Timer className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                            <input type="number" min="1" max="3600" value={broadcastCountdownSecs}
                              onChange={e => setBroadcastCountdownSecs(e.target.value)}
                              className="w-20 border border-border rounded-lg px-2 py-1.5 text-sm bg-background focus:outline-none focus:ring-1 focus:ring-red-400/40 text-center"
                            />
                            <span className="text-xs text-muted-foreground">ثانية</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-muted-foreground">لون العداد</label>
                            <input type="color" value={broadcastCountdownColor} onChange={e => setBroadcastCountdownColor(e.target.value)}
                              className="w-7 h-7 rounded-lg border border-border cursor-pointer" />
                          </div>
                        </div>
                      )}
                      <Button
                        onClick={() => void startBroadcast()}
                        disabled={broadcastStarting || !broadcastText.trim()}
                        className="h-11 font-bold gap-2"
                        style={{ background: '#dc2626' }}
                      >
                        <Megaphone className="w-4 h-4" />
                        {broadcastStarting ? 'جاري البث...' : 'بدء البث'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Send form */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#0284c710' }}>
                  <Send className="w-4 h-4" style={{ color: '#0284c7' }} />
                  <span className="font-bold text-sm">إرسال إشعار للمستخدمين</span>
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  {/* Recipient targeting */}
                  <div>
                    <p className="text-xs font-bold text-muted-foreground mb-2">المستلم</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setNotifTarget('all'); setNotifSelectedWallet(null); setNotifSelectedName(''); setNotifUserSearch(''); }}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${notifTarget === 'all' ? 'bg-primary text-white shadow-sm' : 'bg-secondary text-muted-foreground'}`}>
                        <Users className="w-3.5 h-3.5" /> جميع المستخدمين
                      </button>
                      <button type="button" onClick={() => setNotifTarget('specific')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${notifTarget === 'specific' ? 'bg-[#D20073] text-white shadow-sm' : 'bg-secondary text-muted-foreground'}`}>
                        <User className="w-3.5 h-3.5" /> مستخدم محدد
                      </button>
                    </div>
                  </div>

                  {/* User search (specific mode) */}
                  {notifTarget === 'specific' && (
                    <div className="flex flex-col gap-2">
                      <div className="relative">
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                        <Input value={notifUserSearch} onChange={e => setNotifUserSearch(e.target.value)}
                          placeholder="ابحث عن مستخدم بالاسم أو رقم المحفظة..."
                          className="pr-8 h-10 text-xs rounded-xl" />
                      </div>
                      {notifSelectedWallet ? (
                        <div className="flex items-center gap-2 p-2 bg-[#D20073]/10 border border-[#D20073]/30 rounded-xl">
                          <User className="w-4 h-4 text-[#D20073] flex-shrink-0" />
                          <span className="text-xs font-bold text-[#D20073] flex-1 truncate">{notifSelectedName}</span>
                          <button type="button" onClick={() => { setNotifSelectedWallet(null); setNotifSelectedName(''); }}
                            className="text-muted-foreground hover:text-foreground">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : notifUserSearch.trim().length > 0 ? (
                        <div className="border border-border rounded-xl overflow-hidden max-h-40 overflow-y-auto">
                          {filteredUsers.filter(u =>
                            (u.fullName ?? '').toLowerCase().includes(notifUserSearch.toLowerCase()) ||
                            (u.walletId ?? '').toLowerCase().includes(notifUserSearch.toLowerCase()) ||
                            (u.phone ?? '').toLowerCase().includes(notifUserSearch.toLowerCase()) ||
                            (u.email ?? '').toLowerCase().includes(notifUserSearch.toLowerCase())
                          ).slice(0, 8).map(u => (
                            <button type="button" key={u.id} onClick={() => { setNotifSelectedWallet(u.walletId); setNotifSelectedName(u.fullName || u.businessName || u.walletId || ''); setNotifUserSearch(''); }}
                              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary text-right border-b border-border/40 last:border-0">
                              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <User className="w-3.5 h-3.5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0 text-right">
                                <p className="text-xs font-bold truncate">{u.fullName || u.businessName || 'مجهول'}</p>
                                <p className="text-[10px] text-muted-foreground font-mono" dir="ltr">{u.walletId}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {/* Type buttons */}
                  <div className="flex gap-2">
                    {[
                      { val: 'info', label: 'معلومة', icon: MessageCircle, bg: 'bg-blue-100 text-blue-700' },
                      { val: 'success', label: 'نجاح', icon: Check, bg: 'bg-green-100 text-green-700' },
                      { val: 'warning', label: 'تحذير', icon: AlertOctagon, bg: 'bg-amber-100 text-amber-700' },
                      { val: 'price', label: 'سعر', icon: CoinsIcon, bg: 'bg-primary/10 text-primary' },
                    ].map(t => {
                      const TIcon = t.icon;
                      return (
                        <button type="button" key={t.val} onClick={() => setNotifType(t.val)}
                          className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                            notifType === t.val ? t.bg + ' ring-2 ring-offset-1 ring-primary shadow-sm' : 'bg-secondary text-muted-foreground'
                          }`}>
                          <TIcon style={{ width: 14, height: 14 }} />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sender selection */}
                  <div>
                    <p className="text-xs font-bold text-muted-foreground mb-2">المُرسِل</p>
                    <div className="flex gap-2">
                      {([
                        { val: 'LiraPro' as const, label: 'LiraPro', btype: badgeLira },
                        { val: 'فريق LiraPro' as const, label: 'فريق LiraPro', btype: badgeTeam },
                      ] as const).map(opt => (
                        <button key={opt.val} type="button"
                          onClick={() => setNotifSender(opt.val)}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] font-bold transition-all ${
                            notifSender === opt.val
                              ? 'bg-[#003C32] text-white shadow-sm'
                              : 'bg-secondary text-muted-foreground hover:bg-secondary/80'
                          }`}>
                          {opt.btype === 'rainbow' ? <RainbowBadge size={12} /> : <AdminBadge size={12} />}
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Input value={notifTitle} onChange={e => setNotifTitle(e.target.value)}
                    placeholder="عنوان الإشعار..." className="h-11" />
                  <textarea value={notifBody} onChange={e => setNotifBody(e.target.value)}
                    placeholder="نص الإشعار التفصيلي..."
                    className="w-full border border-border rounded-xl p-3 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/40 leading-relaxed"
                    rows={3} />
                  {notifMsg && (
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className={`text-sm text-center font-bold ${notifMsg.includes('نجاح') || notifMsg.includes('بنجاح') ? 'text-green-600' : 'text-destructive'}`}>
                      {notifMsg}
                    </motion.p>
                  )}
                  <Button onClick={sendNotification} disabled={sendingNotif || !notifTitle || !notifBody || (notifTarget === 'specific' && !notifSelectedWallet)}
                    className="h-12 font-bold gap-2" style={{ background: notifTarget === 'specific' ? '#D20073' : '#0284c7' }}>
                    <Send className="w-4 h-4" />
                    {sendingNotif ? 'جاري الإرسال...' : notifTarget === 'specific' ? `إرسال لـ ${notifSelectedName || '...'}` : 'إرسال لجميع المستخدمين'}
                  </Button>
                </CardContent>
              </Card>

              {/* Notification history */}
              {(() => {
                const regularNotifs = notifications.filter(n => n.type !== 'broadcast');
                const broadcastNotifs = notifications.filter(n => n.type === 'broadcast');
                const activeNotifs = notifLogTab === 'broadcast' ? broadcastNotifs : regularNotifs;
                const activeSelectedIds = new Set([...selectedNotifIds].filter(id => activeNotifs.some(n => n.id === id)));
                return (
                <>
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1">
                  <button type="button"
                    onClick={() => { setNotifLogTab('regular'); setSelectedNotifIds(new Set()); }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${notifLogTab === 'regular' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}>
                    الإشعارات ({regularNotifs.length})
                  </button>
                  <button type="button"
                    onClick={() => { setNotifLogTab('broadcast'); setSelectedNotifIds(new Set()); }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${notifLogTab === 'broadcast' ? 'bg-red-600 text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}>
                    المبثوثة ({broadcastNotifs.length})
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {activeSelectedIds.size > 0 && (
                    <button type="button"
                      onClick={bulkDeleteNotifications}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300 transition-colors">
                      <Trash2 className="w-3 h-3" /> حذف ({activeSelectedIds.size})
                    </button>
                  )}
                  {activeNotifs.length > 0 && activeSelectedIds.size === 0 && (
                    <span className="text-xs text-muted-foreground">اضغط للتوسيع</span>
                  )}
                  {activeNotifs.length > 1 && (
                    <button type="button"
                      onClick={() => {
                        if (activeSelectedIds.size === activeNotifs.length) {
                          setSelectedNotifIds(new Set());
                        } else {
                          setSelectedNotifIds(new Set(activeNotifs.map(n => n.id)));
                        }
                      }}
                      className="text-[10px] text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-secondary transition-colors">
                      {activeSelectedIds.size === activeNotifs.length ? 'إلغاء الكل' : 'تحديد الكل'}
                    </button>
                  )}
                </div>
              </div>

              {activeNotifs.length === 0 ? (
                <div className="text-center py-12">
                  <Bell className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">{notifLogTab === 'broadcast' ? 'لم يتم بث أي إشعار مباشر بعد' : 'لم يتم إرسال أي إشعارات بعد'}</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {activeNotifs.map(n => {
                    const isNotifExpanded = expandedNotifId === n.id;
                    const isSelected = selectedNotifIds.has(n.id);
                    return (
                      <Card key={n.id} className={`border-border shadow-sm overflow-hidden transition-colors ${isSelected ? 'ring-2 ring-red-400 dark:ring-red-600' : ''}`}>
                        <CardContent className="p-0">
                          <div className="flex items-stretch">
                            {/* Checkbox */}
                            <button type="button"
                              onClick={e => { e.stopPropagation(); toggleNotifSelect(n.id); }}
                              className={`flex-shrink-0 w-9 flex items-center justify-center border-l border-border/50 transition-colors ${isSelected ? 'bg-red-50 dark:bg-red-900/20' : 'hover:bg-secondary/50'}`}>
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${isSelected ? 'bg-red-500 border-red-500' : 'border-border'}`}>
                                {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                              </div>
                            </button>
                          <button type="button"
                            className="flex-1 p-3 flex gap-3 text-right hover:bg-secondary/30 transition-colors min-w-0"
                            onClick={() => setExpandedNotifId(isNotifExpanded ? null : n.id)}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="text-xs font-bold truncate">{n.title}</p>
                                <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold flex-shrink-0 ${
                                  n.type === 'success' ? 'bg-green-100 text-green-700'
                                  : n.type === 'warning' ? 'bg-amber-100 text-amber-700'
                                  : n.type === 'price' ? 'bg-primary/10 text-primary'
                                  : 'bg-blue-100 text-blue-700'
                                }`}>
                                  {n.type === 'info' ? 'معلومة' : n.type === 'success' ? 'نجاح' : n.type === 'warning' ? 'تحذير' : 'سعر'}
                                </span>
                              </div>
                              <p className={`text-[10px] text-muted-foreground ${isNotifExpanded ? 'whitespace-pre-wrap' : 'line-clamp-2'}`}>{n.body}</p>
                              {n.sender && (
                                <p className="text-[9px] text-primary/70 mt-0.5 flex items-center gap-0.5">
                                  <BadgeCheck className="w-3 h-3" />{n.sender}
                                </p>
                              )}
                              {n.recipient === 'specific' && n.targetName && (
                                <p className="text-[9px] text-pink-600 dark:text-pink-400 mt-0.5 flex items-center gap-0.5">
                                  <User className="w-2.5 h-2.5" />لـ {n.targetName}
                                </p>
                              )}
                              {(!n.recipient || n.recipient === 'all') && (
                                <p className="text-[9px] text-blue-500 dark:text-blue-400 mt-0.5 flex items-center gap-0.5">
                                  <Users className="w-2.5 h-2.5" />لجميع المستخدمين
                                </p>
                              )}
                              <p className="text-[9px] text-muted-foreground/60 mt-1">
                                {new Date(n.createdAt).toLocaleString('ar-SY')}
                              </p>
                            </div>
                            <div className="flex-shrink-0 self-start pt-0.5">
                              {isNotifExpanded
                                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                            </div>
                          </button>
                          </div>
                          {isNotifExpanded && (
                            <div className="px-3 pb-3 border-t border-border/50 pt-2 flex flex-col gap-2">
                              {editingNotifId === n.id ? (
                                <div className="flex flex-col gap-2">
                                  <input
                                    value={editNotifTitle}
                                    onChange={e => setEditNotifTitle(e.target.value)}
                                    className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="عنوان الإشعار"
                                  />
                                  <textarea
                                    value={editNotifBody}
                                    onChange={e => setEditNotifBody(e.target.value)}
                                    rows={3}
                                    className="w-full border border-border rounded-lg px-2 py-1.5 text-xs bg-background focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                                    placeholder="نص الإشعار"
                                  />
                                  <div className="flex gap-2">
                                    <button type="button"
                                      disabled={savingNotif}
                                      onClick={() => editNotification(n.id)}
                                      className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold text-white bg-primary hover:bg-primary/90 transition-colors disabled:opacity-50">
                                      {savingNotif ? '...' : <><Save className="w-3 h-3" /> حفظ</>}
                                    </button>
                                    <button type="button" onClick={() => setEditingNotifId(null)}
                                      className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-border hover:bg-secondary transition-colors">
                                      إلغاء
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-2">
                                  <div className="flex gap-2">
                                    <button type="button"
                                      onClick={() => { setEditingNotifId(n.id); setEditNotifTitle(n.title); setEditNotifBody(n.body); }}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold text-primary bg-primary/10 hover:bg-primary/20 transition-colors">
                                      <Edit3 className="w-3 h-3" /> تعديل
                                    </button>
                                    <button type="button" onClick={() => deleteNotification(n.id)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold text-destructive bg-destructive/10 hover:bg-destructive/20 transition-colors">
                                      <Trash2 className="w-3 h-3" /> حذف
                                    </button>
                                    {(!n.recipient || n.recipient === 'all') && (
                                      <button type="button"
                                        onClick={() => {
                                          if (viewedNotifId === n.id) {
                                            setViewedNotifId(null);
                                            setNotifViewers(null);
                                          } else {
                                            setViewedNotifId(n.id);
                                            void fetchNotifViewers(n.id);
                                          }
                                        }}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${viewedNotifId === n.id ? 'bg-blue-500 text-white' : 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50'}`}>
                                        <Eye className="w-3 h-3" /> من شاهده
                                      </button>
                                    )}
                                  </div>
                                  {viewedNotifId === n.id && (
                                    <div className="rounded-xl bg-secondary/60 p-3 flex flex-col gap-2">
                                      <p className="text-[10px] font-bold text-foreground flex items-center gap-1.5">
                                        <Eye className="w-3 h-3 text-blue-500" /> المستخدمون الذين فتحوا الإشعار
                                        {!loadingViewers && notifViewers && (
                                          <span className="mr-auto bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-[9px]">
                                            {notifViewers.count} مشاهدة
                                          </span>
                                        )}
                                      </p>
                                      {loadingViewers ? (
                                        <p className="text-[9px] text-muted-foreground">جاري التحميل...</p>
                                      ) : notifViewers && notifViewers.count === 0 ? (
                                        <p className="text-[9px] text-muted-foreground">لا توجد مشاهدات بعد</p>
                                      ) : notifViewers && notifViewers.viewers.length > 0 ? (
                                        <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                                          {notifViewers.viewers.map((v, i) => (
                                            <div key={i} className="flex items-center justify-between text-[9px]">
                                              <span className="text-foreground/80 font-mono truncate max-w-[140px]">{v.walletId}</span>
                                              <span className="text-muted-foreground flex-shrink-0 mr-2">
                                                {new Date(v.viewedAt).toLocaleString('ar-SY', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <p className="text-[9px] text-muted-foreground">لا توجد بيانات مشاهدة</p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
              </> ); })()}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB 6 — SYSTEM
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'system' && (
            <motion.div key="system" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {/* Badge reference card */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: 'linear-gradient(90deg, #7C3AED18, #003C3218)' }}>
                  <ShieldCheck className="w-4 h-4 text-violet-500" />
                  <span className="font-bold text-sm">نظام شارات التوثيق</span>
                </div>
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { badge: <RainbowBadge size={28} />, label: 'الإدارة',     desc: 'مشرف النظام',       color: '#DC2626' },
                      { badge: <AdminBadge size={28} />,   label: 'فريق الدعم',  desc: 'فريق LiraPro',      color: '#7C3AED' },
                      { badge: <GoldenBadge size={28} />,  label: 'تاجر',        desc: 'مزود أسعار موثّق', color: '#D97706' },
                      { badge: <BlueBadge size={28} />,    label: 'مستخدم',      desc: 'مستخدم موثّق',     color: '#2563EB' },
                    ].map((item, i) => (
                      <div key={i} className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-secondary/40 border border-border">
                        {item.badge}
                        <span className="text-[10px] font-black" style={{ color: item.color }}>{item.label}</span>
                        <span className="text-[9px] text-muted-foreground text-center">{item.desc}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Visit stats */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#D2007310' }}>
                  <Globe className="w-4 h-4" style={{ color: '#D20073' }} />
                  <span className="font-bold text-sm">إحصائيات الزيارات</span>
                </div>
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-pink-50 dark:bg-pink-900/20 rounded-2xl p-4 text-center">
                      <p className="text-3xl font-black text-pink-600 dark:text-pink-300">{stats?.todayVisits ?? 0}</p>
                      <p className="text-xs text-muted-foreground mt-1">زيارة اليوم</p>
                    </div>
                    <div className="bg-secondary/60 rounded-2xl p-4 text-center">
                      <p className="text-3xl font-black text-foreground">{stats?.totalVisits ?? 0}</p>
                      <p className="text-xs text-muted-foreground mt-1">إجمالي الزيارات</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* User stats */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#003C3210' }}>
                  <Users className="w-4 h-4" style={{ color: '#003C32' }} />
                  <span className="font-bold text-sm">إحصائيات المستخدمين</span>
                </div>
                <CardContent className="p-4 flex flex-col gap-2">
                  {[
                    { label: 'إجمالي المستخدمين المسجلين', val: stats?.totalUsers ?? 0, color: '#003C32', onClick: () => setActiveTab('users') },
                    { label: 'الحسابات الشخصية', val: stats?.privateUsers ?? 0, color: '#0284c7', onClick: () => setActiveTab('users') },
                    { label: 'التجار ومزودو الأسعار', val: stats?.providers ?? 0, color: '#D20073', onClick: () => setActiveTab('users') },
                    { label: 'المقيّدون', val: users.filter(u => !!u.restricted).length, color: '#f59e0b', onClick: () => setActiveTab('users') },
                    { label: 'المستخدمون النشطون (آخر ساعة)', val: stats?.activeUsers ?? 0, color: '#059669', onClick: () => setActiveTab('users') },
                    { label: 'طلبات العضوية المعلقة', val: pendingApps, color: '#7C3AED', onClick: () => setActiveTab('requests') },
                  ].map(s => (
                    <button type="button" key={s.label} onClick={s.onClick}
                      className="flex items-center justify-between py-2 border-b border-border last:border-0 w-full text-right hover:bg-secondary/50 active:bg-secondary transition-colors rounded-lg px-1.5 -mx-1.5 cursor-pointer">
                      <span className="text-sm text-foreground/80">{s.label}</span>
                      <span className="font-black text-base" style={{ color: s.color }}>{s.val}</span>
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Data management */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#03a9f410' }}>
                  <Database className="w-4 h-4 text-blue-500" />
                  <span className="font-bold text-sm">إدارة البيانات</span>
                </div>
                <CardContent className="p-4 flex flex-col gap-2">
                  <Button variant="outline" className="w-full gap-2 justify-start h-11"
                    onClick={() => { refetchRates(); refetchGold(); void queryClient.invalidateQueries({ queryKey: ['admin-stats', token] }); }}>
                    <RefreshCw className="w-4 h-4 text-primary" /> تحديث بيانات الأسعار من API
                  </Button>
                  <Button variant="outline" className="w-full gap-2 justify-start h-11"
                    onClick={() => { void queryClient.invalidateQueries({ queryKey: ['admin-users', token] }); void queryClient.invalidateQueries({ queryKey: ['admin-stats', token] }); }}>
                    <Users className="w-4 h-4 text-primary" /> تحديث بيانات المستخدمين
                  </Button>
                  <Button variant="outline" className="w-full gap-2 justify-start h-11 text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => openConfirm({
                      title: 'مسح جميع تجاوزات الأسعار',
                      body: 'سيتم حذف جميع تجاوزات أسعار الشراء/البيع. هذا الإجراء لا يمكن التراجع عنه.',
                      destructive: true,
                      confirmLabel: 'مسح الكل',
                      onConfirm: async () => {
                        const sbToken = await getSupabaseToken();
                        await fetch('/api/admin/rate-overrides', { method: 'DELETE', headers: { 'X-Admin-Token': token ?? '', ...(sbToken ? { Authorization: `Bearer ${sbToken}` } : {}) } });
                        await queryClient.invalidateQueries({ queryKey: ['admin-buy-sell-overrides'] });
                      },
                    })}>
                    <X className="w-4 h-4" /> مسح جميع تجاوزات الأسعار
                  </Button>
                </CardContent>
              </Card>

              {/* Clear Test Data */}
              <Card className="border-red-200 dark:border-red-800/40 shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2" style={{ background: '#ef444410' }}>
                  <Trash2 className="w-4 h-4 text-red-500" />
                  <span className="font-bold text-sm text-red-700 dark:text-red-400">مسح بيانات الاختبار</span>
                </div>
                <CardContent className="p-4 flex flex-col gap-2">
                  <p className="text-xs text-muted-foreground">يمسح جميع بيانات المحادثات والتذاكر والتقييمات المخزنة محلياً. مفيد لبدء اختبار نظيف.</p>
                  <Button variant="outline" className="w-full gap-2 justify-start h-11 text-red-600 border-red-300 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => {
                      const keysToDelete: string[] = [];
                      for (const key of Object.keys(localStorage)) {
                        if (
                          key.startsWith('syp-conv-') || key === 'syp-tickets' ||
                          key === 'syp-support-user-ids' || key === 'syp-guest-session-id' ||
                          key === 'syp-guest-msg-count' || key === 'syp-ai-banner-dismissed' ||
                          key.startsWith('syp-lph-') || key.startsWith('syp-verify-') ||
                          key === 'syp-lph-registry' || key === 'syp-vendor-report-list'
                        ) keysToDelete.push(key);
                      }
                      openConfirm({
                        title: 'مسح بيانات الاختبار',
                        body: `سيتم مسح ${keysToDelete.length} سجل (محادثات، تذاكر، بيانات دعم). هذا الإجراء لا يمكن التراجع عنه.`,
                        destructive: true,
                        confirmLabel: 'مسح البيانات',
                        onConfirm: () => {
                          keysToDelete.forEach(k => localStorage.removeItem(k));
                          openConfirm({
                            title: '✓ تم المسح',
                            body: `تم مسح ${keysToDelete.length} سجل. أعد تحميل الصفحة لرؤية التغييرات.`,
                            alertOnly: true,
                            confirmLabel: 'حسناً',
                          });
                        },
                      });
                    }}>
                    <Trash2 className="w-4 h-4" /> مسح بيانات الدعم والمحادثات (محلي)
                  </Button>
                  <Button variant="outline" className="w-full gap-2 justify-start h-11 text-amber-600 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                    onClick={() => openConfirm({
                      title: 'إعادة تعيين جلسة الضيف',
                      body: 'سيتم إعادة تعيين جلسة الضيف وعداد رسائله. هل تريد المتابعة؟',
                      confirmLabel: 'إعادة التعيين',
                      onConfirm: () => {
                        ['syp-guest-session-id', 'syp-guest-msg-count', 'syp-ai-banner-dismissed'].forEach(k => localStorage.removeItem(k));
                        openConfirm({
                          title: '✓ تم إعادة التعيين',
                          body: 'تم إعادة تعيين جلسة الضيف. أعد تحميل الصفحة.',
                          alertOnly: true,
                          confirmLabel: 'حسناً',
                        });
                      },
                    })}>
                    <RefreshCw className="w-4 h-4" /> إعادة تعيين جلسة الضيف
                  </Button>
                </CardContent>
              </Card>

              {/* System info */}
              <Card className="border-border shadow-sm overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between border-b border-border">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-muted-foreground" />
                    <span className="font-bold text-sm">معلومات النظام</span>
                  </div>
                  <button type="button"
                    onClick={() => { setSysInfoEditing(v => !v); setSysInfoPassword(''); setSysInfoMsg(''); }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      sysInfoEditing ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary hover:bg-primary/20'
                    }`}>
                    {sysInfoEditing ? <><X className="w-3 h-3" /> إلغاء</> : <><Edit3 className="w-3 h-3" /> تعديل</>}
                  </button>
                </div>
                <CardContent className="p-4 flex flex-col gap-3">
                  {!sysInfoEditing ? (
                    <div className="flex flex-col gap-2 text-xs">
                      {[
                        { label: 'اسم التطبيق', val: sysInfoEdits.appName },
                        { label: 'نسخة لوحة التحكم', val: sysInfoEdits.version },
                        { label: 'وقت الخادم', val: new Date().toLocaleString('ar-SY') },
                        { label: 'عدد العملات المدعومة', val: sysInfoEdits.currencies },
                        { label: 'مزود الأسعار الموحد', val: sysInfoEdits.pricesProvider },
                        { label: 'فاصل تحديث الأسعار', val: sysInfoEdits.cacheInterval },
                      ].map(r => (
                        <div key={r.label} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                          <span className="text-muted-foreground">{r.label}</span>
                          <span className="font-bold">{r.val}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3">
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 flex flex-col gap-2">
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1">
                          <Shield className="w-3 h-3" /> تأكيد كلمة سر المدير للتعديل
                        </p>
                        <input
                          type="password"
                          value={sysInfoPassword}
                          onChange={e => setSysInfoPassword(e.target.value)}
                          placeholder="كلمة السر..."
                          className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/40 text-center tracking-widest"
                        />
                      </div>
                      {sysInfoPassword === DEFAULT_TOKEN && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-2">
                          {[
                            { label: 'اسم التطبيق', key: 'appName', dir: 'rtl' as const },
                            { label: 'نسخة لوحة التحكم', key: 'version', dir: 'ltr' as const },
                            { label: 'العملات المدعومة', key: 'currencies', dir: 'ltr' as const },
                          ].map(f => (
                            <div key={f.key}>
                              <label className="text-[10px] text-muted-foreground font-bold">{f.label}</label>
                              <input
                                value={sysInfoEdits[f.key as keyof typeof sysInfoEdits]}
                                onChange={e => setSysInfoEdits(v => ({ ...v, [f.key]: e.target.value }))}
                                dir={f.dir}
                                className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 mt-0.5"
                              />
                            </div>
                          ))}
                          <Button className="w-full h-10 font-bold gap-2 rounded-xl mt-1 bg-primary text-primary-foreground hover:bg-primary/90"
                            onClick={() => {
                              setSysInfoEditing(false);
                              setSysInfoMsg('تم حفظ معلومات النظام');
                              setTimeout(() => setSysInfoMsg(''), 3000);
                            }}>
                            <Save className="w-4 h-4" /> حفظ التغييرات
                          </Button>
                        </motion.div>
                      )}
                      {sysInfoMsg && (
                        <p className="text-sm font-bold text-center text-green-600">{sysInfoMsg}</p>
                      )}
                    </motion.div>
                  )}
                </CardContent>
              </Card>

              {/* ── Notification Templates Card ── */}
              {(() => {
                const CATEGORIES: Array<{
                  key: keyof Omit<NotifTemplates, 'sender'>;
                  label: string;
                  desc: string;
                  color: string;
                  icon: React.ReactNode;
                }> = [
                  {
                    key: 'vendorApproved',
                    label: 'قبول طلب التاجر',
                    desc: 'إشعار شخصي يُرسَل للمستخدم عند قبول طلب انضمامه كتاجر',
                    color: 'text-green-600 dark:text-green-400',
                    icon: <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />,
                  },
                  {
                    key: 'vendorRejected',
                    label: 'رفض طلب التاجر',
                    desc: 'إشعار شخصي يُرسَل للمستخدم عند رفض طلب انضمامه كتاجر',
                    color: 'text-destructive',
                    icon: <XCircle className="w-3.5 h-3.5 text-destructive" />,
                  },
                  {
                    key: 'vendorDeleted',
                    label: 'حذف حساب التاجر',
                    desc: 'إشعار يُرسَل تلقائياً للمستخدم عند حذف حسابه التجاري من المنصة',
                    color: 'text-rose-600 dark:text-rose-400',
                    icon: <Trash2 className="w-3.5 h-3.5 text-rose-500" />,
                  },
                  {
                    key: 'deletionApproved',
                    label: 'قبول طلب الحذف',
                    desc: 'إشعار يُرسَل للمستخدم قبل حذف حسابه نهائياً',
                    color: 'text-blue-600 dark:text-blue-400',
                    icon: <Trash2 className="w-3.5 h-3.5 text-blue-600" />,
                  },
                  {
                    key: 'deletionRejected',
                    label: 'رفض طلب الحذف',
                    desc: 'إشعار يُرسَل للمستخدم عند رفض طلب حذف حسابه',
                    color: 'text-orange-600 dark:text-orange-400',
                    icon: <XCircle className="w-3.5 h-3.5 text-orange-500" />,
                  },
                  {
                    key: 'verifyApproved',
                    label: 'قبول طلب التوثيق',
                    desc: 'إشعار يُرسَل للمستخدم عند قبول طلب توثيق حسابه',
                    color: 'text-violet-600 dark:text-violet-400',
                    icon: <ShieldCheck className="w-3.5 h-3.5 text-violet-600" />,
                  },
                  {
                    key: 'verifyRejected',
                    label: 'رفض طلب التوثيق',
                    desc: 'إشعار يُرسَل للمستخدم عند رفض طلب توثيق حسابه',
                    color: 'text-muted-foreground',
                    icon: <XCircle className="w-3.5 h-3.5 text-muted-foreground" />,
                  },
                ];
                const AUTO_CATEGORIES: Array<{
                  key: keyof AutoNotifTemplates;
                  label: string;
                  desc: string;
                  color: string;
                  icon: React.ReactNode;
                  vars?: string[];
                }> = [
                  {
                    key: 'accountRestrict',
                    label: 'تقييد الحساب',
                    desc: 'يُرسَل تلقائياً عند تقييد حساب المستخدم من قِبَل الأدمن',
                    color: 'text-orange-600 dark:text-orange-400',
                    icon: <Ban className="w-3.5 h-3.5 text-orange-500" />,
                    vars: ['{days}', '{reason}'],
                  },
                  {
                    key: 'accountUnrestrict',
                    label: 'رفع التقييد',
                    desc: 'يُرسَل تلقائياً عند رفع التقييد عن حساب المستخدم',
                    color: 'text-green-600 dark:text-green-400',
                    icon: <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />,
                  },
                  {
                    key: 'accountSuspend',
                    label: 'تعليق الحساب',
                    desc: 'يُرسَل تلقائياً عند تعليق (حذف مؤقت) حساب المستخدم',
                    color: 'text-destructive',
                    icon: <UserX className="w-3.5 h-3.5 text-destructive" />,
                    vars: ['{reason}'],
                  },
                  {
                    key: 'accountRestore',
                    label: 'استرجاع الحساب',
                    desc: 'يُرسَل تلقائياً عند استرجاع حساب المستخدم المعلّق',
                    color: 'text-blue-600 dark:text-blue-400',
                    icon: <UserCheck className="w-3.5 h-3.5 text-blue-600" />,
                  },
                  {
                    key: 'verifyRequestApproved',
                    label: 'قبول طلب التحقق',
                    desc: 'يُرسَل تلقائياً عند قبول طلب التحقق من لوحة الطلبات',
                    color: 'text-violet-600 dark:text-violet-400',
                    icon: <BadgeCheck className="w-3.5 h-3.5 text-violet-600" />,
                  },
                  {
                    key: 'verifyRequestRejected',
                    label: 'رفض طلب التحقق',
                    desc: 'يُرسَل تلقائياً عند رفض طلب التحقق من لوحة الطلبات',
                    color: 'text-muted-foreground',
                    icon: <XCircle className="w-3.5 h-3.5 text-muted-foreground" />,
                  },
                  {
                    key: 'supportReply',
                    label: 'رد فريق الدعم',
                    desc: 'يُرسَل تلقائياً عند رد الأدمن على المستخدم في محادثة الدعم الفني',
                    color: 'text-sky-600 dark:text-sky-400',
                    icon: <MessageCircle className="w-3.5 h-3.5 text-sky-500" />,
                  },
                  {
                    key: 'vendorBanned' as keyof AutoNotifTemplates,
                    label: 'إيقاف التاجر',
                    desc: 'يُرسَل تلقائياً للتاجر عند إيقاف حسابه من مودال التاجر',
                    color: 'text-red-600 dark:text-red-400',
                    icon: <Ban className="w-3.5 h-3.5 text-red-500" />,
                    vars: ['{businessName}'],
                  },
                  {
                    key: 'vendorActivated' as keyof AutoNotifTemplates,
                    label: 'تفعيل التاجر',
                    desc: 'يُرسَل تلقائياً للتاجر عند إعادة تفعيل حسابه من مودال التاجر',
                    color: 'text-green-600 dark:text-green-400',
                    icon: <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />,
                    vars: ['{businessName}'],
                  },
                  {
                    key: 'vendorRestrict' as keyof AutoNotifTemplates,
                    label: 'تقييد التاجر',
                    desc: 'يُرسَل تلقائياً للتاجر عند تقييد حسابه التجاري مؤقتاً',
                    color: 'text-amber-600 dark:text-amber-400',
                    icon: <Timer className="w-3.5 h-3.5 text-amber-500" />,
                    vars: ['{businessName}', '{days}', '{reason}'],
                  },
                  {
                    key: 'vendorUnrestrict' as keyof AutoNotifTemplates,
                    label: 'رفع تقييد التاجر',
                    desc: 'يُرسَل تلقائياً للتاجر عند رفع التقييد عن حسابه التجاري',
                    color: 'text-emerald-600 dark:text-emerald-400',
                    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />,
                    vars: ['{businessName}'],
                  },
                ];
                const saveAutoTemplates = async () => {
                  setAutoTemplatesSaving(true);
                  try {
                    await fetch('/api/admin/auto-notif-templates', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token! },
                      body: JSON.stringify(autoTemplatesDraft),
                    });
                    setAutoTemplatesSaved(true);
                    setTimeout(() => setAutoTemplatesSaved(false), 2500);
                  } catch { /* ignore */ } finally {
                    setAutoTemplatesSaving(false);
                  }
                };
                const saveTemplates = () => {
                  localStorage.setItem(NOTIF_TEMPLATES_KEY, JSON.stringify(templatesDraft));
                  setNotifTemplates(templatesDraft);
                  setTemplatesSaved(true);
                  setTimeout(() => setTemplatesSaved(false), 2500);
                };
                return (
                  <Card className="border border-border shadow-md overflow-hidden">
                    <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#6b728010' }}>
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-primary" />
                        <span className="font-bold text-sm">قوالب الإشعارات التلقائية</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">تُستخدم تلقائياً عند قبول/رفض الطلبات</span>
                    </div>
                    <CardContent className="p-3 flex flex-col gap-4">
                      {/* Sender name */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold text-foreground/70 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5" /> اسم المرسل
                        </label>
                        <div className="flex gap-2">
                          {(['LiraPro', 'فريق LiraPro'] as const).map(opt => (
                            <button
                              type="button"
                              key={opt}
                              onClick={() => setTemplatesDraft(d => ({ ...d, sender: opt }))}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                                templatesDraft.sender === opt
                                  ? 'bg-primary text-primary-foreground border-primary shadow'
                                  : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Template categories */}
                      {CATEGORIES.map(cat => (
                        <div key={cat.key} className="flex flex-col gap-2 rounded-2xl border border-border p-3 bg-secondary/20">
                          <div className="flex items-center gap-2">
                            {cat.icon}
                            <div>
                              <p className={`text-xs font-bold ${cat.color}`}>{cat.label}</p>
                              <p className="text-[10px] text-muted-foreground">{cat.desc}</p>
                            </div>
                          </div>
                          <input
                            value={templatesDraft[cat.key].title}
                            onChange={e => setTemplatesDraft(d => ({
                              ...d,
                              [cat.key]: { ...d[cat.key], title: e.target.value },
                            }))}
                            placeholder="عنوان الإشعار..."
                            className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                          <textarea
                            value={templatesDraft[cat.key].body}
                            onChange={e => setTemplatesDraft(d => ({
                              ...d,
                              [cat.key]: { ...d[cat.key], body: e.target.value },
                            }))}
                            placeholder="نص الإشعار..."
                            rows={2}
                            className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                          />
                        </div>
                      ))}

                      {/* Save button */}
                      <div className="flex items-center gap-2">
                        <Button
                          onClick={saveTemplates}
                          className="flex-1 h-10 font-bold gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                          <Save className="w-4 h-4" /> حفظ القوالب
                        </Button>
                        <Button
                          variant="outline"
                          className="h-10 px-3 rounded-2xl text-xs"
                          onClick={() => setTemplatesDraft(DEFAULT_NOTIF_TEMPLATES)}
                        >
                          إعادة تعيين
                        </Button>
                      </div>
                      {templatesSaved && (
                        <p className="text-xs font-bold text-center text-green-600">✅ تم حفظ القوالب بنجاح</p>
                      )}

                      {/* ─── Auto Backend Notifications ─────────────────── */}
                      <div className="border-t border-border pt-4 flex flex-col gap-3">
                        <div>
                          <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-primary" />
                            إشعارات إدارة الحساب التلقائية
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">تُرسَل تلقائياً من الخادم — لا تحتاج إجراءً يدوياً</p>
                        </div>

                        {AUTO_CATEGORIES.map(cat => (
                          <div key={cat.key} className="flex flex-col gap-2 rounded-2xl border border-border p-3 bg-secondary/20">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {cat.icon}
                                <div>
                                  <p className={`text-xs font-bold ${cat.color}`}>{cat.label}</p>
                                  <p className="text-[10px] text-muted-foreground">{cat.desc}</p>
                                </div>
                              </div>
                              {cat.vars && (
                                <div className="flex gap-1 flex-wrap justify-end">
                                  {cat.vars.map(v => (
                                    <span key={v} className="text-[9px] font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded-md border border-primary/20">{v}</span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <input
                              value={autoTemplatesDraft[cat.key].title}
                              onChange={e => setAutoTemplatesDraft(d => ({
                                ...d,
                                [cat.key]: { ...d[cat.key], title: e.target.value },
                              }))}
                              placeholder="عنوان الإشعار..."
                              className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                            <textarea
                              value={autoTemplatesDraft[cat.key].body}
                              onChange={e => setAutoTemplatesDraft(d => ({
                                ...d,
                                [cat.key]: { ...d[cat.key], body: e.target.value },
                              }))}
                              placeholder="نص الإشعار..."
                              rows={2}
                              className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                            />
                          </div>
                        ))}

                        <div className="flex items-center gap-2">
                          <Button
                            onClick={saveAutoTemplates}
                            disabled={autoTemplatesSaving}
                            className="flex-1 h-10 font-bold gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                          >
                            {autoTemplatesSaving
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Save className="w-4 h-4" />
                            }
                            حفظ إشعارات الأدمن
                          </Button>
                          <Button
                            variant="outline"
                            className="h-10 px-3 rounded-2xl text-xs"
                            onClick={() => setAutoTemplatesDraft(DEFAULT_AUTO_TEMPLATES)}
                          >
                            إعادة تعيين
                          </Button>
                        </div>
                        {autoTemplatesSaved && (
                          <p className="text-xs font-bold text-center text-green-600">✅ تم حفظ إشعارات الأدمن بنجاح</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })()}

            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: VENDORS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'vendors' && (
            <motion.div key="vendors" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm">التجار ومدخلو الأسعار</h3>
                  <p className="text-xs text-muted-foreground">{vendors.length} تاجر مسجل</p>
                </div>
                <Button onClick={() => setCreateVendorOpen(v => !v)}
                  className="gap-1.5 font-bold text-xs h-9 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
                  <Plus className="w-4 h-4" /> إنشاء تاجر
                </Button>
              </div>

              {vendorMsg && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className={`rounded-2xl px-4 py-2.5 text-sm font-bold text-center ${!vendorMsg.includes('فشل') && !vendorMsg.includes('خطأ') && !vendorMsg.includes('مطلوبة') ? 'bg-green-50 dark:bg-green-900/20 text-green-700' : 'bg-red-50 dark:bg-red-900/20 text-destructive'}`}>
                  {vendorMsg}
                </motion.div>
              )}

              {/* Create Vendor Form */}
              <AnimatePresence>
                {createVendorOpen && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ position: 'relative', zIndex: 10 }}>
                    <Card className="border-none shadow-md overflow-visible">
                      <div className="px-4 py-3 border-b border-border flex items-center gap-2 rounded-t-xl"
                        style={{ background: '#003C3210' }}>
                        <Building2 className="w-4 h-4 text-primary" />
                        <span className="font-black text-sm">إنشاء حساب تاجر جديد</span>
                      </div>
                      <CardContent className="p-4 flex flex-col gap-3">
                        <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-3 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                          <strong>مهم:</strong> أدخل Supabase ID للمستخدم المسجل مسبقاً. يمكن الحصول عليه من تبويب المستخدمين.
                        </div>
                        {[
                          { label: 'Supabase ID للمستخدم *', key: 'supabaseId', ph: 'user_2xxx...', dir: 'ltr' as const },
                          { label: 'اسم النشاط التجاري أو الشركة *', key: 'businessName', ph: 'مثال: صرافة النور' },
                          { label: 'الاسم الثلاثي', key: 'fullName', ph: 'الاسم الكامل' },
                          { label: 'البريد الإلكتروني', key: 'email', ph: 'email@example.com', dir: 'ltr' as const },
                          { label: 'رقم الهاتف', key: 'phone', ph: '+963...', dir: 'ltr' as const },
                        ].map(f => (
                          <div key={f.key} className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-foreground/70">{f.label}</label>
                            <input
                              type="text"
                              value={vendorForm[f.key as keyof typeof vendorForm]}
                              onChange={e => setVendorForm(v => ({ ...v, [f.key]: e.target.value }))}
                              placeholder={f.ph}
                              dir={f.dir ?? 'rtl'}
                              className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          </div>
                        ))}
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-bold text-foreground/70">المحافظة</label>
                          <AdminSelect
                            value={vendorForm.governorate}
                            onChange={v => setVendorForm(prev => ({ ...prev, governorate: v }))}
                            placeholder="اختر المحافظة"
                            options={GOVERNORATES.map(g => ({ value: g, label: g }))}
                          />
                        </div>
                        {[
                          { label: 'اسم المدينة', key: 'city', ph: 'مثال: دمشق' },
                          { label: 'العنوان', key: 'address', ph: 'الشارع، رقم البناء' },
                          { label: 'رابط الشعار (اختياري)', key: 'logoUrl', ph: 'https://...', dir: 'ltr' as const },
                        ].map(f => (
                          <div key={f.key} className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-foreground/70">{f.label}</label>
                            <input
                              type="text"
                              value={vendorForm[f.key as keyof typeof vendorForm]}
                              onChange={e => setVendorForm(v => ({ ...v, [f.key]: e.target.value }))}
                              placeholder={f.ph}
                              dir={(f as { dir?: 'ltr' | 'rtl' }).dir ?? 'rtl'}
                              className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          </div>
                        ))}
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-bold text-foreground/70">الفئة الرئيسية *</label>
                          <AdminSelect
                            value={vendorForm.category}
                            onChange={v => setVendorForm(prev => ({ ...prev, category: v }))}
                            placeholder="اختر الفئة"
                            options={APP_CATEGORIES.map(c => ({ value: c.id, label: c.label }))}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-bold text-foreground/70">نسبة الموثوقية الابتدائية ({vendorForm.trustScore}%)</label>
                          <input type="range" min="10" max="100" step="5"
                            value={vendorForm.trustScore}
                            onChange={e => setVendorForm(v => ({ ...v, trustScore: e.target.value }))}
                            className="w-full accent-primary"
                          />
                        </div>
                        <Button onClick={saveVendor} disabled={vendorSaving}
                          className="w-full h-11 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90">
                          {vendorSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الحفظ...</> : <><UserCheck className="w-4 h-4" /> إنشاء حساب التاجر</>}
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Vendor Search */}
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={vendorSearch}
                  onChange={e => setVendorSearch(e.target.value)}
                  placeholder="بحث بالاسم أو البريد أو الهاتف..."
                  className="w-full pr-9 pl-9 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-1 focus:ring-primary/30"
                  dir="rtl"
                />
                {vendorSearch && (
                  <button type="button" onClick={() => setVendorSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Vendor Status Filter */}
              <div className="flex gap-1.5 flex-wrap">
                {([
                  { id: 'all', label: 'الكل', count: vendors.length },
                  { id: 'active', label: 'نشط', count: vendors.filter(v => v.isActive && !v.isRestricted).length, color: 'emerald' },
                  { id: 'disabled', label: 'معطل', count: vendors.filter(v => !v.isActive).length, color: 'red' },
                  { id: 'restricted', label: 'مقيد', count: vendors.filter(v => v.isRestricted).length, color: 'amber' },
                ] as const).map(f => (
                  <button type="button" key={f.id}
                    onClick={() => setVendorStatusFilter(f.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all border ${
                      vendorStatusFilter === f.id
                        ? f.id === 'active' ? 'bg-emerald-500 text-white border-emerald-500'
                          : f.id === 'disabled' ? 'bg-red-500 text-white border-red-500'
                          : f.id === 'restricted' ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background border-border text-muted-foreground hover:border-primary/40'
                    }`}>
                    {f.label}
                    <span className={`text-[9px] px-1 rounded-full ${vendorStatusFilter === f.id ? 'bg-white/20' : 'bg-secondary'}`}>{f.count}</span>
                  </button>
                ))}
              </div>

              {/* Vendors List */}
              {vendors.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <Building2 className="w-12 h-12 text-muted-foreground/30" />
                  <p className="text-muted-foreground text-sm">لا يوجد تجار مسجلون بعد</p>
                  <p className="text-xs text-muted-foreground/60">استخدم زر "إنشاء تاجر" لإضافة أول مورد</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {vendors.filter(v => {
                    if (vendorStatusFilter === 'active' && (!v.isActive || v.isRestricted)) return false;
                    if (vendorStatusFilter === 'disabled' && v.isActive) return false;
                    if (vendorStatusFilter === 'restricted' && !v.isRestricted) return false;
                    if (!vendorSearch.trim()) return true;
                    const q = vendorSearch.toLowerCase();
                    return [(v.businessName ?? ''), (v.fullName ?? ''), (v.email ?? ''), (v.phone ?? '')].join(' ').toLowerCase().includes(q);
                  }).map(v => {
                    const trustColor = v.trustScore >= 80 ? '#16a34a' : v.trustScore >= 55 ? '#d97706' : '#ef4444';
                    const trustBg = v.trustScore >= 80 ? 'linear-gradient(90deg,#16a34a,#22c55e)' : v.trustScore >= 55 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#ef4444,#f87171)';
                    const catLabel = VENDOR_CATEGORIES_AR[v.category] ?? v.category;
                    return (
                      <Card key={v.id}
                        onClick={() => { setVendorDetail(v); setVendorDetailEdit({ ...v }); setVendorDetailMsg(''); setVendorAccountInfoOpen(false); setVendorTrustOpen(false); }}
                        className="border border-border overflow-hidden cursor-pointer hover:shadow-lg hover:border-primary/30 transition-all active:scale-[.995] shadow-sm">
                        <CardContent className="p-0">
                          {/* Active/Inactive accent stripe */}
                          <div className={`h-[3px] w-full ${v.isActive ? 'bg-gradient-to-r from-emerald-400 via-green-500 to-teal-400' : 'bg-gradient-to-r from-red-400 to-rose-500'}`} />

                          <div className="p-3.5">
                            {/* Header */}
                            <div className="flex items-center gap-3 mb-2.5">
                              {/* Logo or initials */}
                              <div className="w-11 h-11 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-sm overflow-hidden"
                                style={{ background: v.isActive ? 'linear-gradient(135deg, #003C32, #005a4a)' : 'linear-gradient(135deg, #6b7280, #374151)' }}>
                                {v.logoUrl ? (
                                  <img src={v.logoUrl} alt={v.businessName} className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-sm font-black text-white">
                                    {(v.businessName ?? '?').charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1 mb-0.5">
                                  <div className="flex items-center gap-0.5 min-w-0">
                                    <p className="font-black text-sm truncate leading-tight text-blue-600 dark:text-blue-400">{v.businessName}</p>
                                    <VendorBadge badgeType={v.badgeType} isGolden={v.isGolden} size={16} showGlow={v.isGolden} />
                                  </div>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    <span className={`text-[8px] px-1.5 py-[2px] rounded-full font-black ${
                                      v.isRestricted
                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        : v.isActive
                                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                    }`}>
                                      {v.isRestricted ? '● مقيد' : v.isActive ? '● نشط' : '● معطل'}
                                    </span>
                                  </div>
                                </div>
                                <p className="text-[10px] text-muted-foreground truncate">{v.fullName}</p>
                              </div>
                            </div>

                            {/* Category + location + phone */}
                            <div className="flex items-center gap-1.5 flex-wrap mb-2">
                              <span className="text-[9px] bg-primary/10 text-primary px-2 py-[3px] rounded-full font-bold">
                                {catLabel}
                              </span>
                              {v.governorate && (
                                <span className="text-[9px] bg-secondary text-muted-foreground px-2 py-[3px] rounded-full flex items-center gap-0.5">
                                  <MapPin style={{ width: 8, height: 8 }} />{v.governorate}
                                  {v.city ? ` · ${v.city}` : ''}
                                </span>
                              )}
                              {v.phone && (
                                <span className="text-[9px] bg-secondary text-muted-foreground px-2 py-[3px] rounded-full flex items-center gap-0.5 font-mono" dir="ltr">
                                  <Phone style={{ width: 8, height: 8 }} />{v.phone}
                                </span>
                              )}
                            </div>

                            {/* Trust score + date */}
                            <div className="flex items-center gap-2">
                              <div className="flex-1 flex items-center gap-1.5">
                                <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                                  <div className="h-full rounded-full transition-all duration-500"
                                    style={{ width: `${v.trustScore}%`, background: trustBg }} />
                                </div>
                                <span className="text-[9px] font-black tabular-nums" style={{ color: trustColor, minWidth: '2.2rem', textAlign: 'left' }}>
                                  {v.trustScore}%
                                </span>
                              </div>
                              {v.createdAt && (
                                <span className="text-[8px] text-muted-foreground/50 flex-shrink-0">
                                  {new Date(v.createdAt).toLocaleDateString('ar-SY', { month: 'short', year: 'numeric' })}
                                </span>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: CATEGORIES
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'categories' && (
            <motion.div key="categories" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {catView === 'categories' ? (
                <>
                  <div>
                    <h3 className="font-black text-sm">فئات التجار</h3>
                    <p className="text-xs text-muted-foreground">{APP_CATEGORIES.length} فئة مسجلة</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {APP_CATEGORIES.map(cat => {
                      const count = vendors.filter(v => v.category === cat.id).length;
                      return (
                        <Card key={cat.id}
                          onClick={() => { setCatSelectedId(cat.id); setCatView('vendors'); }}
                          className="border-none shadow-sm overflow-hidden cursor-pointer hover:shadow-md active:scale-[.98] transition-all">
                          <CardContent className="p-4 flex flex-col gap-2">
                            <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
                              style={{ background: '#003C3215' }}>
                              <Tag className="w-5 h-5" style={{ color: '#003C32' }} />
                            </div>
                            <div>
                              <p className="text-xs font-black leading-tight">{cat.label}</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">{count} تاجر</p>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => { setCatView('categories'); setCatSelectedId(null); }}
                      className="p-2 hover:bg-secondary rounded-xl transition-colors">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div>
                      <h3 className="font-black text-sm">
                        {APP_CATEGORIES.find(c => c.id === catSelectedId)?.label ?? ''}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {vendors.filter(v => v.category === catSelectedId).length} تاجر
                      </p>
                    </div>
                  </div>
                  {vendors.filter(v => v.category === catSelectedId).length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-10 text-center">
                      <Building2 className="w-12 h-12 text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">لا يوجد تجار في هذه الفئة</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {vendors.filter(v => v.category === catSelectedId).map(v => (
                        <Card key={v.id}
                          onClick={() => { setVendorDetail(v); setVendorDetailEdit({ ...v }); setVendorDetailMsg(''); setActiveTab('vendors'); }}
                          className="border-none shadow-sm overflow-hidden cursor-pointer hover:shadow-md active:scale-[.99] transition-all">
                          <CardContent className="p-3">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                                style={{ background: v.isActive ? '#003C3218' : '#ef444418' }}>
                                <Building2 className="w-4 h-4" style={{ color: v.isActive ? '#003C32' : '#ef4444' }} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-sm truncate text-blue-600 dark:text-blue-400">{v.businessName}</p>
                                <p className="text-[10px] text-muted-foreground">{v.fullName} · {v.governorate}</p>
                              </div>
                              <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold flex-shrink-0 ${v.isRestricted ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : v.isActive ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                                {v.isRestricted ? 'مقيد' : v.isActive ? 'نشط' : 'موقوف'}
                              </span>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: APPLICATIONS (vendor membership requests)
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'applications' && (
            <motion.div key="applications" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm">طلبات العضوية</h3>
                  <p className="text-xs text-muted-foreground">
                    {pendingApps > 0 ? (
                      <span className="text-amber-600 font-bold">{pendingApps} طلب معلق</span>
                    ) : 'لا توجد طلبات معلقة'}
                  </p>
                </div>
                <button type="button" onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin-vendor-apps', token] })}
                  className="p-2 hover:bg-secondary rounded-xl transition-colors">
                  <RefreshCw className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Accept Application Panel */}
              <AnimatePresence>
                {acceptingApp && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-2xl border border-primary/30 overflow-hidden shadow-lg bg-primary/5"
                  >
                    <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between bg-primary/5">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-primary" />
                        <p className="text-sm font-black text-primary">قبول: {acceptingApp.businessName}</p>
                      </div>
                      <button type="button" onClick={() => setAcceptingApp(null)}
                        className="p-1.5 hover:bg-black/10 rounded-lg transition-colors">
                        <X className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </div>
                    <div className="p-4 flex flex-col gap-3">
                      {/* Supabase ID */}
                      <div>
                        <label className="text-xs font-bold text-foreground/70 block mb-1">
                          Supabase ID للمستخدم <span className="text-destructive">*</span>
                        </label>
                        <input value={acceptUserId} onChange={e => setAcceptUserId(e.target.value)}
                          placeholder="user_2xxx..."
                          dir="ltr"
                          className="w-full border border-border rounded-xl px-3 py-2.5 text-sm font-mono bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
                      </div>
                      {/* Trust Score */}
                      <div>
                        <label className="text-xs font-bold text-foreground/70 block mb-1">
                          نسبة الموثوقية الابتدائية ({acceptTrustScore}%)
                        </label>
                        <input type="range" min="10" max="100" step="5"
                          value={acceptTrustScore}
                          onChange={e => setAcceptTrustScore(e.target.value)}
                          className="w-full accent-primary" />
                        <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
                          <span>10%</span><span>100%</span>
                        </div>
                      </div>
                      {/* Auto-notification notice */}
                      <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-3 flex items-center gap-2">
                        <Bell className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                        <p className="text-[11px] text-green-700 dark:text-green-400">
                          سيُرسَل إشعار تلقائي للمستخدم حسب قوالب النظام
                        </p>
                      </div>
                      {acceptMsg && (
                        <p className="text-xs font-bold text-center text-destructive">{acceptMsg}</p>
                      )}
                      <div className="flex gap-2">
                        <Button onClick={confirmAcceptApp} disabled={acceptSaving}
                          className="flex-1 h-11 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90">
                          {acceptSaving
                            ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري القبول...</>
                            : <><UserCheck className="w-4 h-4" /> تأكيد القبول وإنشاء الحساب</>
                          }
                        </Button>
                        <Button variant="outline" onClick={() => setAcceptingApp(null)}
                          className="h-11 px-4 rounded-2xl">
                          إلغاء
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Reject Application Panel */}
              <AnimatePresence>
                {rejectingApp && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
                    className="bg-card border border-destructive/30 rounded-2xl p-4 flex flex-col gap-3 shadow-lg"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-destructive/10 flex items-center justify-center">
                          <XCircle className="w-4 h-4 text-destructive" />
                        </div>
                        <div>
                          <p className="font-black text-sm">رفض الطلب</p>
                          <p className="text-[10px] text-muted-foreground">{rejectingApp.businessName} — {rejectingApp.fullName}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => setRejectingApp(null)} className="p-1 hover:bg-secondary rounded-lg">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Auto-notification notice */}
                    <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-3 flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        سيُرسَل إشعار تلقائي للمستخدم حسب قوالب النظام
                      </p>
                    </div>
                    {rejectMsg && <p className="text-xs text-destructive font-bold text-center">{rejectMsg}</p>}
                    <div className="flex gap-2">
                      <Button
                        onClick={confirmRejectApp}
                        disabled={rejectSaving}
                        className="flex-1 h-11 font-black rounded-2xl gap-2 bg-destructive hover:bg-destructive/90 text-white"
                      >
                        {rejectSaving
                          ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الرفض...</>
                          : <><XCircle className="w-4 h-4" /> تأكيد الرفض</>
                        }
                      </Button>
                      <Button variant="outline" onClick={() => setRejectingApp(null)} className="h-11 px-4 rounded-2xl">
                        إلغاء
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Filter tabs */}
              <div className="flex gap-2 bg-secondary/60 rounded-2xl p-1">
                {[
                  { id: 'pending', label: 'معلقة', color: '#f59e0b' },
                  { id: 'approved', label: 'مقبولة', color: '#22c55e' },
                  { id: 'rejected', label: 'مرفوضة', color: '#ef4444' },
                  { id: 'all', label: 'الكل', color: '#003C32' },
                ].map(f => {
                  const count = f.id === 'all'
                    ? vendorApplications.length
                    : vendorApplications.filter(a => a.status === f.id).length;
                  return (
                    <button type="button" key={f.id}
                      onClick={() => setVendorAppFilter(f.id as typeof vendorAppFilter)}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all flex flex-col items-center gap-0.5 ${
                        vendorAppFilter === f.id ? 'bg-card shadow text-foreground' : 'text-muted-foreground'
                      }`}>
                      <span>{f.label}</span>
                      {count > 0 && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                          style={{ background: vendorAppFilter === f.id ? f.color + '20' : 'transparent', color: f.color }}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {vendorApplications
                .filter(a => vendorAppFilter === 'all' || a.status === vendorAppFilter)
                .length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <FileX className="w-12 h-12 text-muted-foreground/30" />
                  <p className="text-muted-foreground text-sm">لا توجد طلبات في هذا القسم</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Bulk selection toolbar */}
                  {(() => {
                    const visibleIds = vendorApplications
                      .filter(a => vendorAppFilter === 'all' || a.status === vendorAppFilter)
                      .map(a => String(a.id));
                    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedApps.has(id));
                    return (
                      <div className="flex items-center gap-2 px-1">
                        <button type="button"
                          onClick={() => setSelectedApps(allSelected ? new Set() : new Set(visibleIds))}
                          className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors border ${allSelected ? 'bg-primary text-white border-primary' : 'bg-secondary border-border'}`}>
                          {allSelected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <></>}
                          {allSelected ? 'إلغاء الكل' : `تحديد الكل (${visibleIds.length})`}
                        </button>
                        {selectedApps.size > 0 && (
                          <button type="button"
                            disabled={bulkDeletingApps}
                            onClick={() => openConfirm({
                              title: 'حذف الطلبات المحددة',
                              body: `هل أنت متأكد من حذف ${selectedApps.size} طلب؟`,
                              destructive: true,
                              confirmLabel: 'حذف',
                              onConfirm: async () => {
                                setBulkDeletingApps(true);
                                await Promise.all([...selectedApps].map(id =>
                                  fetch(`/api/admin/vendor-applications/${id}`, {
                                    method: 'DELETE',
                                    headers: { 'X-Admin-Token': token ?? '' },
                                  }).catch(() => {})
                                ));
                                setSelectedApps(new Set());
                                setBulkDeletingApps(false);
                                void queryClient.invalidateQueries({ queryKey: ['vendor-applications', token] });
                                showAdminToast(`تم حذف الطلبات المحددة`);
                              },
                            })}
                            className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-red-600 text-white transition-colors disabled:opacity-50">
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف المحدد ({selectedApps.size})
                          </button>
                        )}
                      </div>
                    );
                  })()}
                  {vendorApplications
                    .filter(a => vendorAppFilter === 'all' || a.status === vendorAppFilter)
                    .map(app => {
                      const appKey = String(app.id);
                      const isAppExpanded = expandedAppId === appKey;
                      const isAppSelected = selectedApps.has(appKey);
                      return (
                        <Card key={app.id} className={`border-none shadow-sm overflow-hidden ${isAppSelected ? 'ring-2 ring-primary/50' : ''}`}>
                          {/* Clickable header */}
                          <button type="button"
                            className="w-full p-3 flex items-start gap-2 text-right hover:bg-secondary/20 transition-colors"
                            onClick={() => setExpandedAppId(isAppExpanded ? null : appKey)}
                          >
                            <div className="flex-shrink-0 pt-0.5" onClick={e => { e.stopPropagation(); setSelectedApps(prev => { const s = new Set(prev); isAppSelected ? s.delete(appKey) : s.add(appKey); return s; }); }}>
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${isAppSelected ? 'bg-primary border-primary' : 'border-border hover:border-primary'}`}>
                                {isAppSelected && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-sm truncate text-blue-600 dark:text-blue-400">{app.businessName}</p>
                                <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold flex-shrink-0 ${
                                  app.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                  app.status === 'approved' ? 'bg-green-100 text-green-700' :
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {app.status === 'pending' ? 'معلق' : app.status === 'approved' ? 'مقبول' : 'مرفوض'}
                                </span>
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-0.5">{app.fullName} · {app.phone}</p>
                              <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                                <Clock className="w-2.5 h-2.5 inline ml-0.5" />
                                {new Date(app.createdAt).toLocaleDateString('ar-SY')}
                              </p>
                            </div>
                            <div className="flex-shrink-0 pt-0.5">
                              {isAppExpanded
                                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                            </div>
                          </button>

                          {/* Expanded details */}
                          <AnimatePresence initial={false}>
                            {isAppExpanded && (
                              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                                className="overflow-hidden">
                                <div className="px-3 pb-3 border-t border-border/50 pt-3 flex flex-col gap-2">
                                  {/* Full applicant data grid */}
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <User className="w-3 h-3 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">مقدّم الطلب</p>
                                        <p className="text-xs font-bold truncate">{app.fullName}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Phone className="w-3 h-3 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">الهاتف</p>
                                        <p className="text-xs font-bold truncate" dir="ltr">{app.phone}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2 col-span-2">
                                      <Mail className="w-3 h-3 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">البريد</p>
                                        <p className="text-xs font-bold truncate" dir="ltr">{app.email}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <Building2 className="w-3 h-3 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">الفئة</p>
                                        <p className="text-xs font-bold truncate">{VENDOR_CATEGORIES_AR[app.category] ?? app.category}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2">
                                      <MapPin className="w-3 h-3 text-primary flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">المنطقة</p>
                                        <p className="text-xs font-bold truncate">{app.governorate}{app.city ? ` · ${app.city}` : ''}</p>
                                      </div>
                                    </div>
                                    {app.address && (
                                      <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2 col-span-2">
                                        <MapPin className="w-3 h-3 text-amber-500 flex-shrink-0" />
                                        <div className="min-w-0">
                                          <p className="text-[9px] text-muted-foreground">العنوان التفصيلي</p>
                                          <p className="text-xs font-bold">{app.address}</p>
                                        </div>
                                      </div>
                                    )}
                                    <div className="flex items-center gap-2 bg-secondary/50 rounded-xl p-2 col-span-2">
                                      <Clock className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-muted-foreground">تاريخ تقديم الطلب</p>
                                        <p className="text-xs font-bold">{new Date(app.createdAt).toLocaleString('ar-SY')}</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Admin notes */}
                                  {app.adminNotes && (
                                    <p className="text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl px-2 py-1.5 flex items-start gap-1">
                                      <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />{app.adminNotes}
                                    </p>
                                  )}

                                  {/* Status badge for processed */}
                                  {app.status !== 'pending' && (
                                    <div className={`rounded-xl px-3 py-2 text-center text-xs font-bold ${
                                      app.status === 'approved'
                                        ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800/40'
                                        : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/40'
                                    }`}>
                                      {app.status === 'approved' ? '✓ تمّت الموافقة على هذا الطلب' : '✕ تمّ رفض هذا الطلب'}
                                    </div>
                                  )}

                                  {/* Action buttons for pending */}
                                  {app.status === 'pending' && (
                                    <div className="flex gap-2 mt-1">
                                      <Button size="sm"
                                        onClick={() => updateAppStatus(app.id, 'approved')}
                                        className="flex-1 h-8 text-xs font-bold gap-1 rounded-xl"
                                        style={{ background: '#22c55e' }}>
                                        <CheckCircle2 className="w-3.5 h-3.5" /> قبول
                                      </Button>
                                      <Button size="sm" variant="outline"
                                        onClick={() => {
                                          setRejectingApp(app);
                                          setRejectMsg('');
                                        }}
                                        className="flex-1 h-8 text-xs font-bold gap-1 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10">
                                        <XCircle className="w-3.5 h-3.5" /> رفض
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </Card>
                      );
                    })}
                </div>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: ANALYTICS
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'analytics' && (
            <motion.div key="analytics" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              {/* Header */}
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-primary/10">
                  <BarChart2 className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-black text-sm">تحليلات المنصة</h3>
                  <p className="text-[10px] text-muted-foreground">نظرة شاملة على أداء LiraPro</p>
                </div>
              </div>

              {/* KPI Row */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'إجمالي المستخدمين', value: stats?.totalUsers ?? 0, icon: Users, color: '#003C32', sub: `${stats?.privateUsers ?? 0} شخصي · ${stats?.providers ?? 0} تاجر` },
                  { label: 'التجار المسجلون', value: vendors.length, icon: Building2, color: '#7C3AED', sub: `${vendors.filter(v => v.isActive !== false).length} نشط` },
                  { label: 'زيارات اليوم', value: stats?.todayVisits ?? 0, icon: Eye, color: '#D20073', sub: `الإجمالي: ${stats?.totalVisits ?? 0}` },
                  { label: 'مقيّدون', value: users.filter(u => !!u.restricted).length, icon: Timer, color: '#f59e0b', sub: `${(users.filter(u => !!u.restricted).length / Math.max(stats?.totalUsers ?? 1, 1) * 100).toFixed(1)}% من الكل` },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-2xl border border-border p-3 bg-card flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground font-bold">{item.label}</span>
                        <div className="w-7 h-7 rounded-xl flex items-center justify-center" style={{ background: `${item.color}22` }}>
                          <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                        </div>
                      </div>
                      <p className="text-2xl font-black" style={{ color: item.color }}>{item.value.toLocaleString('ar-SA')}</p>
                      <p className="text-[9px] text-muted-foreground">{item.sub}</p>
                    </div>
                  );
                })}
              </div>

              {/* Users breakdown donut-like bar */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Users className="w-3.5 h-3.5 text-primary" />
                  <h4 className="text-xs font-black">توزيع المستخدمين</h4>
                </div>
                {(() => {
                  const total = Math.max(stats?.totalUsers ?? 0, 1);
                  const segments = [
                    { label: 'شخصي', val: stats?.privateUsers ?? 0, color: '#003C32' },
                    { label: 'تجار', val: stats?.providers ?? 0, color: '#D20073' },
                    { label: 'مقيّدون', val: users.filter(u => !!u.restricted).length, color: '#f59e0b' },
                    { label: 'نشطون اليوم', val: stats?.activeUsers ?? 0, color: '#0284c7' },
                  ];
                  return (
                    <div className="flex flex-col gap-2">
                      {/* Stacked bar */}
                      <div className="flex h-3 rounded-full overflow-hidden gap-px">
                        {segments.map(s => (
                          <div key={s.label} style={{ flex: s.val / total, background: s.color, minWidth: s.val > 0 ? 4 : 0 }} />
                        ))}
                      </div>
                      {/* Legend */}
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                        {segments.map(s => (
                          <div key={s.label} className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: s.color }} />
                            <span className="text-[10px] text-muted-foreground">{s.label}</span>
                            <span className="text-[10px] font-black mr-auto">{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Vendors by category */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Building2 className="w-3.5 h-3.5 text-primary" />
                  <h4 className="text-xs font-black">التجار حسب الفئة</h4>
                  <span className="mr-auto text-[10px] text-muted-foreground">{vendors.length} تاجر</span>
                </div>
                {(() => {
                  const catCounts: Record<string, number> = {};
                  vendors.forEach(v => { catCounts[v.category] = (catCounts[v.category] ?? 0) + 1; });
                  const sorted = Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
                  const maxVal = Math.max(...sorted.map(s => s[1]), 1);
                  const CAT_COLORS = ['#003C32', '#D20073', '#7C3AED', '#0284c7', '#ea580c', '#ca8a04', '#16a34a', '#dc2626'];
                  return sorted.length === 0
                    ? <p className="text-xs text-muted-foreground text-center py-4">لا يوجد تجار بعد</p>
                    : (
                      <div className="flex flex-col gap-2">
                        {sorted.map(([cat, count], i) => (
                          <div key={cat} className="flex items-center gap-2">
                            <span className="text-[10px] text-muted-foreground w-24 truncate text-right flex-shrink-0">
                              {VENDOR_CATEGORIES_AR[cat] ?? cat}
                            </span>
                            <div className="flex-1 bg-secondary rounded-full h-2 overflow-hidden">
                              <div className="h-full rounded-full transition-all" style={{ width: `${(count / maxVal) * 100}%`, background: CAT_COLORS[i % CAT_COLORS.length] }} />
                            </div>
                            <span className="text-[10px] font-black w-5 text-left flex-shrink-0">{count}</span>
                          </div>
                        ))}
                      </div>
                    );
                })()}
              </div>

              {/* Trust score distribution */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Star className="w-3.5 h-3.5 text-amber-500" />
                  <h4 className="text-xs font-black">توزيع درجة الثقة للتجار</h4>
                </div>
                {(() => {
                  if (vendors.length === 0) return <p className="text-xs text-muted-foreground text-center py-4">لا يوجد تجار بعد</p>;
                  const buckets = [
                    { label: '0-25', min: 0, max: 25, color: '#ef4444' },
                    { label: '26-50', min: 26, max: 50, color: '#f97316' },
                    { label: '51-75', min: 51, max: 75, color: '#eab308' },
                    { label: '76-100', min: 76, max: 100, color: '#22c55e' },
                  ];
                  const counts = buckets.map(b => vendors.filter(v => (v.trustScore ?? 50) >= b.min && (v.trustScore ?? 50) <= b.max).length);
                  const maxC = Math.max(...counts, 1);
                  const avg = vendors.length > 0 ? (vendors.reduce((a, v) => a + (v.trustScore ?? 50), 0) / vendors.length).toFixed(0) : '—';
                  return (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-end gap-2 h-16">
                        {buckets.map((b, i) => (
                          <div key={b.label} className="flex-1 flex flex-col items-center gap-1">
                            <span className="text-[9px] font-black" style={{ color: b.color }}>{counts[i]}</span>
                            <div className="w-full rounded-t-lg transition-all" style={{ height: Math.max(4, (counts[i] / maxC) * 44), background: b.color, opacity: 0.8 }} />
                            <span className="text-[8px] text-muted-foreground">{b.label}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-1 border-t border-border">
                        <Star className="w-3 h-3 text-amber-500" />
                        <span className="text-[10px] text-muted-foreground">متوسط الثقة:</span>
                        <span className="text-xs font-black text-amber-500">{avg}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Vendor applications funnel */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <FileX className="w-3.5 h-3.5 text-primary" />
                  <h4 className="text-xs font-black">طلبات الانضمام كتاجر</h4>
                </div>
                {(() => {
                  const total = vendorApplications.length;
                  const pending = vendorApplications.filter(a => a.status === 'pending').length;
                  const approved = vendorApplications.filter(a => a.status === 'approved').length;
                  const rejected = vendorApplications.filter(a => a.status === 'rejected').length;
                  const approvalRate = total > 0 ? ((approved / total) * 100).toFixed(0) : '0';
                  const stages = [
                    { label: 'إجمالي الطلبات', val: total, color: '#0284c7', icon: FileX },
                    { label: 'قيد الانتظار', val: pending, color: '#f59e0b', icon: Clock },
                    { label: 'مقبول', val: approved, color: '#22c55e', icon: CheckCircle2 },
                    { label: 'مرفوض', val: rejected, color: '#ef4444', icon: XCircle },
                  ];
                  return (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-4 gap-2">
                        {stages.map(s => {
                          const Icon = s.icon;
                          return (
                            <div key={s.label} className="flex flex-col items-center gap-1 p-2 rounded-xl" style={{ background: `${s.color}15` }}>
                              <Icon className="w-3.5 h-3.5" style={{ color: s.color }} />
                              <span className="text-base font-black" style={{ color: s.color }}>{s.val}</span>
                              <span className="text-[8px] text-muted-foreground text-center leading-tight">{s.label}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-1 border-t border-border">
                        <TrendingUp className="w-3 h-3 text-green-500" />
                        <span className="text-[10px] text-muted-foreground">معدل القبول:</span>
                        <span className="text-xs font-black text-green-500">{approvalRate}%</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Live Activity Feed */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-green-500" />
                  <h4 className="text-xs font-black">تنبيهات النشاط المباشر</h4>
                  <span className="mr-auto flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-[9px] text-green-500 font-bold">مباشر</span>
                  </span>
                </div>
                {(() => {
                  type ActivityEvent = { id: string; type: 'user_reg' | 'vendor_join' | 'app_submit' | 'app_approve' | 'app_reject' | 'ban' | 'price_update'; label: string; sub: string; ts: number; color: string; icon: React.ElementType };
                  const events: ActivityEvent[] = [];
                  const now = Date.now();
                  const DAY7 = 7 * 24 * 3600000;
                  // New user registrations (last 7 days)
                  users.filter(u => now - new Date(u.registeredAt).getTime() < DAY7).forEach(u => {
                    events.push({ id: `reg-${u.id}`, type: 'user_reg', label: 'مستخدم جديد', sub: u.fullName || u.walletId || 'غير معروف', ts: new Date(u.registeredAt).getTime(), color: '#003C32', icon: User });
                  });
                  // Vendor applications (last 30 days)
                  vendorApplications.forEach(a => {
                    const ts = new Date(a.createdAt).getTime();
                    if (now - ts < 30 * 24 * 3600000) {
                      if (a.status === 'pending') events.push({ id: `app-p-${a.id}`, type: 'app_submit', label: 'طلب انضمام جديد', sub: a.businessName || a.fullName, ts, color: '#f59e0b', icon: ClipboardList });
                      else if (a.status === 'approved') events.push({ id: `app-a-${a.id}`, type: 'app_approve', label: 'طلب انضمام مقبول', sub: a.businessName || a.fullName, ts, color: '#22c55e', icon: ClipboardCheck });
                      else if (a.status === 'rejected') events.push({ id: `app-r-${a.id}`, type: 'app_reject', label: 'طلب انضمام مرفوض', sub: a.businessName || a.fullName, ts, color: '#ef4444', icon: XCircle });
                    }
                  });
                  // Vendor joins
                  vendors.filter(v => now - new Date(v.createdAt ?? '').getTime() < DAY7 * 2).forEach(v => {
                    if (!v.createdAt) return;
                    events.push({ id: `vnd-${v.id}`, type: 'vendor_join', label: 'تاجر جديد', sub: v.businessName, ts: new Date(v.createdAt).getTime(), color: '#7C3AED', icon: Store });
                  });
                  // Bans
                  users.filter(u => u.banned && u.bannedAt).forEach(u => {
                    const ts = new Date(u.bannedAt!).getTime();
                    if (now - ts < DAY7 * 4) events.push({ id: `ban-${u.id}`, type: 'ban', label: 'تم حظر مستخدم', sub: u.fullName || u.walletId || '', ts, color: '#ef4444', icon: Ban });
                  });
                  // Admin activity logs (price edits, vendor enable/disable, notifications, uploads, etc.)
                  adminActivityLogs.forEach((log, idx) => {
                    const ts = new Date(log.createdAt).getTime();
                    if (now - ts < DAY7 * 14) {
                      events.push({
                        id: `alog-${log.id}-${idx}`,
                        type: 'price_update',
                        label: log.actionLabel,
                        sub: log.targetLabel || log.actor || 'الأدمن',
                        ts, color: '#0284c7', icon: Activity,
                      });
                    }
                  });
                  // Sort by newest first, take 20
                  const sorted = events.sort((a, b) => b.ts - a.ts).slice(0, 20);
                  const relTime = (ts: number) => {
                    const diff = now - ts;
                    if (diff < 60000) return 'الآن';
                    if (diff < 3600000) return `${Math.floor(diff / 60000)} د`;
                    if (diff < 86400000) return `${Math.floor(diff / 3600000)} س`;
                    return `${Math.floor(diff / 86400000)} ي`;
                  };
                  if (sorted.length === 0) return (
                    <div className="flex flex-col items-center gap-2 py-6">
                      <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
                        <Inbox className="w-5 h-5 text-muted-foreground opacity-50" />
                      </div>
                      <p className="text-xs text-muted-foreground">لا يوجد نشاط مؤخراً</p>
                    </div>
                  );
                  return (
                    <div className="flex flex-col divide-y divide-border/50">
                      {sorted.map((ev, i) => {
                        const EvIcon = ev.icon;
                        return (
                        <div key={ev.id} className={`flex items-center gap-2.5 py-2 ${i === 0 ? '' : ''}`}>
                          <div className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${ev.color}18` }}>
                            <EvIcon className="w-3.5 h-3.5" style={{ color: ev.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-black leading-tight" style={{ color: ev.color }}>{ev.label}</p>
                            <p className="text-[9px] text-muted-foreground truncate">{ev.sub}</p>
                          </div>
                          <span className="text-[9px] text-muted-foreground flex-shrink-0 font-mono">{relTime(ev.ts)}</span>
                        </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Recent registrations sparkline */}
              <div className="rounded-2xl border border-border p-4 bg-card flex flex-col gap-3">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-primary" />
                  <h4 className="text-xs font-black">تسجيل المستخدمين — آخر 14 يوم</h4>
                </div>
                {(() => {
                  if (users.length === 0) return <p className="text-xs text-muted-foreground text-center py-4">لا بيانات</p>;
                  const now = Date.now();
                  const DAY = 86400000;
                  const DAYS = 14;
                  const buckets = Array.from({ length: DAYS }, (_, i) => {
                    const dayStart = now - (DAYS - 1 - i) * DAY;
                    const dayEnd = dayStart + DAY;
                    return users.filter(u => {
                      const t = new Date(u.registeredAt).getTime();
                      return t >= dayStart && t < dayEnd;
                    }).length;
                  });
                  const maxVal = Math.max(...buckets, 1);
                  const W = 280; const H = 50; const PAD = 4;
                  const step = (W - PAD * 2) / (DAYS - 1);
                  const pts = buckets.map((v, i) => ({ x: PAD + i * step, y: H - PAD - ((v / maxVal) * (H - PAD * 2)) }));
                  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
                  const areaD = `${pathD} L${pts[pts.length-1].x.toFixed(1)},${H} L${PAD},${H} Z`;
                  const totalNew = buckets.reduce((a, b) => a + b, 0);
                  return (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-muted-foreground">مستخدم جديد خلال 14 يوم</span>
                        <span className="text-sm font-black text-primary">{totalNew}</span>
                      </div>
                      <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 50 }}>
                        <defs>
                          <linearGradient id="reg-grad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.3" />
                            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        <path d={areaD} fill="url(#reg-grad)" />
                        <path d={pathD} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        {pts.map((p, i) => buckets[i] > 0 && <circle key={i} cx={p.x} cy={p.y} r="2.5" fill="var(--primary)" opacity="0.9" />)}
                      </svg>
                      <div className="flex justify-between text-[8px] text-muted-foreground/60">
                        <span>قبل 14 يوم</span><span>اليوم</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════════════
              TAB: SUSPICIOUS PRICES
          ═══════════════════════════════════════════════════════ */}
          {activeTab === 'suspicious' && (
            <motion.div key="suspicious" variants={tabVariants} initial="hidden" animate="visible" exit="exit"
              className="flex flex-col gap-4">

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    أسعار مشبوهة
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">أسعار تنحرف بشكل كبير عن المتوسط</p>
                </div>
                <button type="button"
                  onClick={async () => {
                    setSuspiciousLoading(true);
                    try {
                      const token = sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
                      const res = await fetch('/api/market/prices', { headers: { 'x-admin-token': token } });
                      if (!res.ok) throw new Error('failed');
                      const data: Array<{id:number;vendorId:number;businessName:string;product:string;category:string;price:number|null;priceBuy:number|null;priceSell:number|null}> = await res.json();

                      // Group by product
                      const productMap: Record<string, typeof data> = {};
                      for (const row of data) {
                        const key = `${row.category}::${row.product}`;
                        if (!productMap[key]) productMap[key] = [];
                        productMap[key].push(row);
                      }

                      const suspicious: typeof suspiciousPrices = [];
                      for (const [, rows] of Object.entries(productMap)) {
                        if (rows.length < 3) continue;
                        const prices = rows.map(r => r.priceSell ?? r.price ?? r.priceBuy ?? 0).filter(p => p > 0);
                        if (prices.length < 3) continue;
                        const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
                        const std = Math.sqrt(prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / prices.length);
                        if (std === 0) continue;
                        for (const row of rows) {
                          const p = row.priceSell ?? row.price ?? row.priceBuy ?? 0;
                          if (p === 0) continue;
                          const z = Math.abs(p - mean) / std;
                          if (z >= 1.5) {
                            suspicious.push({ id: row.id, vendorId: row.vendorId, vendorName: row.businessName, product: row.product, category: row.category, price: p, refPrice: mean, deviation: p - mean, pct: Math.round((p / mean - 1) * 100) });
                          }
                        }
                      }
                      setSuspiciousPrices(suspicious);
                    } catch (err) {
                      console.error(err);
                    } finally {
                      setSuspiciousLoading(false);
                    }
                  }}
                  className="p-2 hover:bg-secondary rounded-xl transition-colors">
                  {suspiciousLoading
                    ? <div className="w-4 h-4 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                    : <RefreshCw className="w-4 h-4 text-muted-foreground" />}
                </button>
              </div>

              {suspiciousPrices.length === 0 && !suspiciousLoading && (
                <Card className="border-border shadow-sm overflow-hidden">
                  <CardContent className="p-8 flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
                      <AlertTriangle className="w-6 h-6 text-amber-400" />
                    </div>
                    <p className="text-sm font-bold text-foreground/70">اضغط على زر التحديث لفحص الأسعار</p>
                    <p className="text-xs text-muted-foreground">سيتم رصد الأسعار التي تنحرف عن المتوسط بأكثر من 1.5 انحراف معياري</p>
                  </CardContent>
                </Card>
              )}

              {suspiciousPrices.filter(p => !suspiciousReviewed.has(p.id)).length === 0 && suspiciousPrices.length > 0 && (
                <Card className="border-green-200 dark:border-green-800/40 shadow-sm overflow-hidden">
                  <CardContent className="p-6 flex flex-col items-center gap-2 text-center">
                    <CheckCircle2 className="w-8 h-8 text-green-500" />
                    <p className="text-sm font-bold text-green-700 dark:text-green-400">لا توجد أسعار مشبوهة</p>
                    <p className="text-xs text-muted-foreground">جميع الأسعار المفحوصة ضمن النطاق الطبيعي</p>
                  </CardContent>
                </Card>
              )}

              {/* ── User Reports from Market ── */}
              {(() => {
                try {
                  const reports: Array<{ businessName: string; reason: string; timestamp: number }> =
                    JSON.parse(localStorage.getItem('syp-vendor-report-list') ?? '[]');
                  if (!reports.length) return null;
                  return (
                    <Card className="border-red-200 dark:border-red-800/40 shadow-sm overflow-hidden">
                      <div className="px-4 py-3 flex items-center gap-2" style={{ background: 'linear-gradient(90deg,#ef444418,#f8717108)' }}>
                        <Flag className="w-3.5 h-3.5 text-red-500" />
                        <span className="font-bold text-xs text-red-700 dark:text-red-400">بلاغات المستخدمين ({reports.length})</span>
                        <button type="button"
                          className="mr-auto text-[9px] px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 hover:bg-red-200 transition-colors"
                          onClick={() => { localStorage.removeItem('syp-vendor-report-list'); }}
                        >مسح الكل</button>
                      </div>
                      <CardContent className="p-0">
                        {[...reports].reverse().map((r, i) => (
                          <div key={i} className="flex items-start gap-3 px-4 py-2.5 border-b border-border/40 last:border-0">
                            <Flag className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold truncate">{r.businessName}</p>
                              <p className="text-[10px] text-muted-foreground">{r.reason}</p>
                            </div>
                            <span className="text-[9px] text-muted-foreground/60 flex-shrink-0">
                              {new Date(r.timestamp).toLocaleDateString('ar-SY', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  );
                } catch { return null; }
              })()}

              {suspiciousPrices.filter(p => !suspiciousReviewed.has(p.id)).map(sp => (
                <Card key={sp.id} className="border-amber-200 dark:border-amber-800/40 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 flex items-center gap-2"
                    style={{ background: 'linear-gradient(90deg, #f59e0b18, #fbbf2408)' }}>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span className="font-bold text-xs text-amber-700 dark:text-amber-400 truncate">{sp.product}</span>
                    <span className="text-[9px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-bold mr-auto flex-shrink-0">
                      {sp.pct > 0 ? `+${sp.pct}%` : `${sp.pct}%`}
                    </span>
                  </div>
                  <CardContent className="p-3 flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-secondary/40 rounded-xl p-2.5">
                        <p className="text-[9px] text-muted-foreground mb-1">المورّد</p>
                        <p className="font-bold truncate">{sp.vendorName}</p>
                      </div>
                      <div className="bg-secondary/40 rounded-xl p-2.5">
                        <p className="text-[9px] text-muted-foreground mb-1">الفئة</p>
                        <p className="font-bold">{VENDOR_CATEGORIES_AR[sp.category] ?? sp.category}</p>
                      </div>
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-2.5">
                        <p className="text-[9px] text-muted-foreground mb-1">السعر المرصود</p>
                        <p className="font-black text-amber-600" dir="ltr">{sp.price.toLocaleString()}</p>
                      </div>
                      <div className="bg-secondary/40 rounded-xl p-2.5">
                        <p className="text-[9px] text-muted-foreground mb-1">متوسط السوق</p>
                        <p className="font-black" dir="ltr">{Math.round(sp.refPrice).toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-1">
                      <Button size="sm" variant="outline"
                        className="flex-1 h-8 text-xs text-green-700 border-green-300 gap-1 hover:bg-green-50"
                        onClick={() => {
                          const next = new Set(suspiciousReviewed);
                          next.add(sp.id);
                          setSuspiciousReviewed(next);
                          localStorage.setItem('syp-suspicious-reviewed', JSON.stringify([...next]));
                        }}>
                        <Check className="w-3 h-3" /> تجاهل
                      </Button>
                      <Button size="sm"
                        className="flex-1 h-8 text-xs gap-1 bg-red-500 hover:bg-red-600 text-white"
                        onClick={async () => {
                          const token = sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
                          await fetch(`/api/admin/prices/${sp.id}`, {
                            method: 'DELETE',
                            headers: { 'x-admin-token': token },
                          });
                          const next = new Set(suspiciousReviewed);
                          next.add(sp.id);
                          setSuspiciousReviewed(next);
                          localStorage.setItem('syp-suspicious-reviewed', JSON.stringify([...next]));
                        }}>
                        <Trash2 className="w-3 h-3" /> حذف السعر
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </motion.div>
          )}

          {/* ── Intro Video Tab ──────────────────────────────────────── */}
          {activeTab === 'intro-video' && (
            <IntroVideoTab adminToken={sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? ''} />
          )}

        </AnimatePresence>
      </div>

      {/* ═══════════════════════════════════════════════════════
          VENDOR DETAIL DRAWER
      ═══════════════════════════════════════════════════════ */}
      <div
        className="fixed inset-0 z-[200] flex flex-col bg-[#f1f5f9] dark:bg-background"
        style={{
          transform: (!!vendorDetail && !!vendorDetailEdit) ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          willChange: 'transform',
          pointerEvents: (!!vendorDetail && !!vendorDetailEdit) ? 'auto' : 'none',
        }}>
        {vendorDetail && vendorDetailEdit && (
          <>
              {/* ── HERO HEADER ── */}
              <div className="relative flex-shrink-0 overflow-hidden"
                style={{ background: vendorRestriction?.isRestricted
                  ? 'linear-gradient(145deg, #78350f 0%, #b45309 60%, #d97706 100%)'
                  : vendorDetailEdit.isActive
                    ? 'linear-gradient(145deg, #003C32 0%, #005a4a 60%, #007a62 100%)'
                    : 'linear-gradient(145deg, #1c1c2e 0%, #2d1b4e 100%)' }}>
                <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/5" />
                <div className="absolute -bottom-8 -left-8 w-24 h-24 rounded-full bg-white/5" />
                <div className="absolute top-4 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/20" />

                <div className="relative px-4 pt-4 pb-4" dir="rtl">
                  {/* Top bar */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <button type="button"
                      onClick={() => setVendorBanConfirm(vendorDetailEdit.isActive ? 'ban' : 'activate')}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full transition-all active:scale-[.96] min-w-0 ${vendorDetailEdit.isActive ? 'bg-green-400/20 hover:bg-green-400/30' : 'bg-red-400/20 hover:bg-red-400/30'}`}>
                      <div dir="ltr" className={`relative w-8 h-4 rounded-full flex-shrink-0 overflow-hidden transition-colors duration-300 ${vendorDetailEdit.isActive ? 'bg-green-400' : 'bg-red-400/60'}`}>
                        <motion.div
                          className="absolute top-[3px] w-2.5 h-2.5 rounded-full bg-white shadow-md"
                          animate={{ x: vendorDetailEdit.isActive ? 15 : 2 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      </div>
                      <span className={`text-[11px] font-black leading-none flex-shrink-0 ${vendorRestriction?.isRestricted ? 'text-amber-300' : vendorDetailEdit.isActive ? 'text-green-300' : 'text-red-300'}`}>
                        {vendorRestriction?.isRestricted ? 'مقيد' : vendorDetailEdit.isActive ? 'نشط' : 'موقوف'}
                      </span>
                    </button>
                    <button type="button" onClick={() => setVendorDetail(null)}
                      className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors">
                      <ChevronRight className="w-5 h-5 text-white" />
                    </button>
                  </div>

                  {/* Business identity */}
                  <div className="flex items-center gap-3">
                    {/* Logo with edit overlay */}
                    <div className="relative flex-shrink-0 group">
                      <div
                        className={`w-14 h-14 rounded-2xl border-2 border-white/20 bg-white/10 flex items-center justify-center overflow-hidden transition-all ${vendorDetail.logoUrl ? 'cursor-pointer hover:ring-2 hover:ring-white/40 active:scale-[.97]' : ''}`}
                          onClick={() => vendorDetail.logoUrl && setAdminLightboxSrc(vendorDetail.logoUrl)}>
                      
                        {vendorLogoUploading
                          ? <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                          : vendorDetail.logoUrl
                            ? <div className="relative w-full h-full flex items-center justify-center">
                                {!adminLogoImgLoaded && <div className="absolute w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />}
                                <img
                                  src={vendorDetail.logoUrl}
                                  alt="شعار"
                                  className={`w-full h-full object-cover transition-opacity duration-500 ${adminLogoImgLoaded ? 'opacity-100' : 'opacity-0'}`}
                                  onLoad={() => setAdminLogoImgLoaded(true)}
                                  onError={() => setAdminLogoImgLoaded(true)}
                                />
                              </div>
                            : <Building2 className="w-6 h-6 text-white/80" />}
                      </div>
                      {/* Camera edit button */}
                      <button type="button"
                        disabled={vendorLogoUploading}
                        onClick={() => vendorLogoFileRef.current?.click()}
                        className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-md transition-all active:scale-[.94] disabled:opacity-50">
                        <Camera className="w-3 h-3 text-gray-700" />
                      </button>
                      {/* Delete logo button */}
                      {vendorDetail.logoUrl && (
                        <button type="button"
                          disabled={vendorLogoUploading}
                          onClick={() => openConfirm({ title: 'حذف صورة التاجر', body: 'هل أنت متأكد من حذف صورة النشاط؟ لا يمكن التراجع.', confirmLabel: 'حذف', destructive: true, onConfirm: () => void handleAdminLogoDelete() })}
                          className="absolute -bottom-1.5 -left-1.5 w-6 h-6 rounded-full bg-red-500/90 hover:bg-red-600 flex items-center justify-center shadow-md transition-all active:scale-[.94] disabled:opacity-50">
                          <Trash2 className="w-3 h-3 text-white" />
                        </button>
                      )}
                      <input
                        ref={vendorLogoFileRef}
                        type="file" accept="image/*" className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !vendorDetail) return;
                          if (file.size > 3 * 1024 * 1024) {
                            setVendorDetailMsg('الصورة أكبر من 3 ميغابايت');
                            setTimeout(() => setVendorDetailMsg(''), 3000);
                            return;
                          }
                          setVendorLogoUploading(true);
                          try {
                            const reader = new FileReader();
                            const dataUrl = await new Promise<string>((resolve, reject) => {
                              reader.onload = () => resolve(reader.result as string);
                              reader.onerror = reject;
                              reader.readAsDataURL(file);
                            });
                            const tok = sessionStorage.getItem('syp-admin-token') ?? token ?? '';
                            const res = await fetch(`/api/admin/vendors/${vendorDetail.id}/logo`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', 'X-Admin-Token': tok },
                              body: JSON.stringify({ dataUrl }),
                            });
                            if (!res.ok) {
                              const errData = await res.json() as { error?: string };
                              setVendorDetailMsg(errData.error ?? 'فشل رفع الشعار');
                              setTimeout(() => setVendorDetailMsg(''), 3500);
                              return;
                            }
                            const { url } = await res.json() as { url: string };
                            setVendorDetail(v => v ? { ...v, logoUrl: url } : v);
                            setVendorDetailEdit(v => v ? { ...v, logoUrl: url } : v);
                            setVendorDetailMsg('تم تحديث الشعار بنجاح ✓');
                            setTimeout(() => setVendorDetailMsg(''), 3000);
                            queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
                          } catch {
                            setVendorDetailMsg('خطأ في الاتصال أثناء رفع الشعار');
                            setTimeout(() => setVendorDetailMsg(''), 3500);
                          }
                          finally { setVendorLogoUploading(false); e.target.value = ''; }
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-0.5 flex-wrap">
                        <p className="font-black text-base leading-tight" style={{ color: '#60a5fa' }}>{vendorDetail.businessName}</p>
                        <VendorBadge badgeType={vendorBadgeType} isGolden={vendorDetail.isGolden} size={18} showGlow={vendorBadgeGlow} />
                      </div>
                      <p className="text-white/90 text-xs font-bold mt-0.5">{VENDOR_CATEGORIES_AR[vendorDetail.category] ?? vendorDetail.category}</p>
                      {(vendorDetail.governorate) && (
                        <p className="text-white/75 text-[10px] font-bold mt-0.5 flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5" />
                          {vendorDetail.governorate}{vendorDetail.city ? ` — ${vendorDetail.city}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Mini stats strip */}
                  <div className="flex gap-1.5 mt-3">
                    {/* Prices */}
                    <button type="button"
                      onClick={() => setVendorPricesPageOpen(true)}
                      className="flex-1 bg-white/10 hover:bg-white/20 rounded-xl px-1.5 py-2 text-center transition-colors active:scale-[.97] min-w-0 relative border border-white/25">
                      <p className="font-black text-white text-sm leading-none mb-0.5">{vendorDetailPrices.length}</p>
                      <p className="text-white/70 text-[9px] font-bold">الأسعار</p>
                      <ChevronLeft className="absolute top-1/2 -translate-y-1/2 left-1.5 w-3 h-3 text-white/60" />
                    </button>
                    {/* Trust */}
                    <button type="button"
                      onClick={() => setVendorTrustPageOpen(true)}
                      className="flex-1 bg-white/10 hover:bg-white/20 rounded-xl px-1.5 py-2 text-center transition-colors active:scale-[.97] min-w-0 relative border border-white/25">
                      <p className="font-black text-white text-sm leading-none mb-0.5">{vendorDetailEdit.trustScore}%</p>
                      <p className="text-white/70 text-[9px] font-bold">الموثوقية</p>
                      <ChevronLeft className="absolute top-1/2 -translate-y-1/2 left-1.5 w-3 h-3 text-white/60" />
                    </button>
                    {/* Followers */}
                    <button type="button"
                      onClick={() => setVendorFollowersPageOpen(true)}
                      className="flex-1 bg-white/10 hover:bg-white/20 rounded-xl px-1.5 py-2 text-center transition-colors active:scale-[.97] min-w-0 relative border border-white/25">
                      <AdminVendorFollowersInline supabaseId={vendorDetail.supabaseId} token={token} />
                      <p className="text-white/70 text-[9px] font-bold">متابع</p>
                      <ChevronLeft className="absolute top-1/2 -translate-y-1/2 left-1.5 w-3 h-3 text-white/60" />
                    </button>
                    {/* Joining date (no click) */}
                    <div className="flex-1 bg-white/10 rounded-xl px-1.5 py-2 text-center min-w-0 border border-white/25">
                      <p className="font-black text-white text-[10px] leading-none mb-0.5 tabular-nums" dir="ltr">{(() => { const d = new Date(vendorDetail.createdAt); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })()}</p>
                      <p className="text-white/70 text-[9px] font-bold">الانضمام</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-y-auto flex-1 min-h-0 w-full"
                style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', touchAction: 'pan-y' }}>
              <div className="flex flex-col gap-3 p-4 pb-8 w-full" dir="rtl">

                {/* ── TOGGLE: حالة الحساب ── */}
                <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${vendorDetailEdit.isActive ? 'bg-green-500/12' : 'bg-red-500/12'}`}>
                        {vendorDetailEdit.isActive
                          ? <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                          : <UserX className="w-4 h-4 text-red-500" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black leading-tight">{vendorDetailEdit.isActive ? 'الحساب نشط' : 'الحساب موقوف'}</p>
                        <p className="text-[9px] text-muted-foreground mt-0.5">تفعيل أو إيقاف التاجر من المنصة</p>
                      </div>
                    </div>
                    <button type="button"
                      onClick={() => setVendorBanConfirm(vendorDetailEdit.isActive ? 'ban' : 'activate')}
                      className={`relative w-12 h-6 rounded-full flex-shrink-0 transition-colors duration-300 ${vendorDetailEdit.isActive ? 'bg-green-500' : 'bg-muted border border-border'}`}>
                      <motion.div className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                        animate={{ x: vendorDetailEdit.isActive ? 24 : 4 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
                    </button>
                  </div>
                </div>

                {/* ── TOGGLE: شارة التوثيق ── */}
                <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                  {/* Row 1: تفعيل/تعطيل */}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3 border-b border-border/40">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-400/12 flex items-center justify-center flex-shrink-0">
                        <GoldenBadge size={18} showGlow={vendorDetail.isGolden && vendorBadgeGlow} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black leading-tight">{vendorDetail.isGolden ? 'شارة التوثيق مفعّلة ✓' : 'شارة التوثيق معطّلة'}</p>
                        <p className="text-[9px] text-muted-foreground mt-0.5">تفعيل/تعطيل</p>
                      </div>
                    </div>
                    <button type="button"
                      onClick={() => setVendorBadgeToggleConfirm(true)}
                      className={`relative w-12 h-6 rounded-full flex-shrink-0 transition-colors duration-300 ${vendorDetail.isGolden ? 'bg-green-500' : 'bg-muted border border-border'}`}>
                      <motion.div className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                        animate={{ x: vendorDetail.isGolden ? 24 : 4 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
                    </button>
                  </div>
                  {/* Row 2: ترقية (glow effect) */}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-orange-400/12 flex items-center justify-center flex-shrink-0">
                        <VendorBadge badgeType={vendorBadgeType} isGolden={vendorDetail.isGolden} size={18} showGlow={vendorDetail.isGolden && vendorBadgeGlow} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black leading-tight">ترقية علامة التوثيق</p>
                        <p className="text-[9px] text-muted-foreground mt-0.5">{vendorBadgeGlow ? 'كرات اللهب مفعّلة ✓' : 'بدون كرات لهب'}</p>
                      </div>
                    </div>
                    <button type="button"
                      onClick={() => {
                        const next = !vendorBadgeGlow;
                        setVendorBadgeGlow(next);
                        if (vendorDetail) localStorage.setItem(`syp-badge-glow-${vendorDetail.id}`, String(next));
                      }}
                      className={`relative w-12 h-6 rounded-full flex-shrink-0 transition-colors duration-300 ${vendorBadgeGlow ? 'bg-orange-500' : 'bg-muted border border-border'}`}>
                      <motion.div className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                        animate={{ x: vendorBadgeGlow ? 24 : 4 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
                    </button>
                  </div>
                </div>

                {/* ── Badge Type Selector ── */}
                <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                  <div className="flex items-center gap-2 px-3.5 pt-3 pb-2">
                    <div className="w-7 h-7 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs font-black leading-tight">تعيين علامة التوثيق</p>
                      <p className="text-[9px] text-muted-foreground">تظهر جانب اسم التاجر في جميع الصفحات</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5 px-3.5 pb-2 overflow-x-auto">
                    {([
                      { type: 'none',   badge: null,                                                color: undefined },
                      { type: 'blue',   badge: <BlueBadge size={26} showGlow={false} />,           color: '#2563EB' },
                      { type: 'gold',   badge: <GoldenBadge size={26} showGlow={vendorBadgeGlow} />, color: '#D4AF37' },
                      { type: 'purple', badge: <AdminBadge size={26} showGlow={vendorBadgeGlow} />, color: '#7C3AED' },
                      { type: 'red',    badge: <RainbowBadge size={26} showGlow={vendorBadgeGlow} />, color: '#DC2626' },
                    ] as { type: string; badge: React.ReactNode; color?: string }[]).map(opt => {
                      const isPending   = pendingBadgeType === opt.type;
                      const isConfirmed = vendorBadgeType === opt.type && pendingBadgeType === null;
                      return (
                        <button key={opt.type} type="button"
                          onClick={() => setPendingBadgeType(p => p === opt.type ? null : opt.type)}
                          className={`flex-shrink-0 flex flex-col items-center justify-center w-12 h-12 rounded-xl border transition-all ${
                            isPending
                              ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-900/20 shadow-sm'
                              : isConfirmed
                                ? 'border-primary bg-primary/10 shadow-sm'
                                : 'border-border bg-secondary/30 hover:bg-secondary/60'
                          }`}>
                          {opt.badge ?? <span className="text-base leading-none font-black text-muted-foreground">—</span>}
                        </button>
                      );
                    })}
                  </div>
                  {pendingBadgeType !== null && (
                    <div className="flex items-center gap-2 px-3.5 pb-3 pt-0.5">
                      <button type="button"
                        onClick={() => { void setBadgeTypeForVendor(vendorDetail.id, pendingBadgeType); setPendingBadgeType(null); }}
                        className="flex-1 py-2 rounded-xl text-xs font-black bg-primary text-primary-foreground hover:opacity-90 transition-opacity">
                        تأكيد
                      </button>
                      <button type="button"
                        onClick={() => setPendingBadgeType(null)}
                        className="flex-1 py-2 rounded-xl text-xs font-bold bg-secondary text-foreground hover:bg-secondary/70 transition-colors border border-border">
                        إلغاء
                      </button>
                    </div>
                  )}
                </div>

                {/* ── ACCOUNT INFO (collapsible) ── */}
                {(() => {
                  const vUser = users.find(u => u.supabaseId === vendorDetail.supabaseId);
                  const Row = ({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) =>
                    value ? (
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] text-muted-foreground flex-shrink-0">{label}</span>
                        <span className={`text-[10px] font-bold text-right max-w-[55%] break-all leading-snug ${mono ? 'font-mono text-primary text-[9px]' : ''}`} dir={mono ? 'ltr' : undefined}>{value}</span>
                      </div>
                    ) : null;
                  return (
                    <div className="rounded-2xl border border-border bg-secondary/20 overflow-hidden">
                      <button type="button"
                        onClick={() => setVendorAccountInfoOpen(v => !v)}
                        className="w-full flex items-center justify-between p-3.5 hover:bg-secondary/40 transition-all active:scale-[.99] rounded-2xl">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <User className="w-4 h-4 text-primary" />
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-black">معلومات الحساب</p>
                            <p className="text-[9px] text-muted-foreground mt-0.5">{vUser?.walletId ? `${vUser.walletId.slice(0, 8)}…` : 'Supabase ID'}</p>
                          </div>
                        </div>
                        <motion.div animate={{ rotate: vendorAccountInfoOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        </motion.div>
                      </button>
                      {vendorAccountInfoOpen && (
                        <div className="border-t border-border/50 bg-primary/5 p-3 flex flex-col gap-1.5 rounded-b-2xl">
                          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-border/40">
                            <span className="text-[10px] text-muted-foreground">Supabase ID</span>
                            <span className="text-[9px] font-mono font-bold text-primary break-all text-right" dir="ltr">{vUser?.walletId ?? vendorDetail.supabaseId ?? '—'}</span>
                          </div>
                          <Row label="اسم النشاط" value={vendorDetail.businessName} />
                          <Row label="المالك / المسؤول" value={vendorDetail.fullName || vUser?.fullName} />
                          {vUser?.fatherName && <Row label="اسم الأب" value={vUser.fatherName} />}
                          <Row label="الفئة" value={VENDOR_CATEGORIES_AR[vendorDetail.category] ?? vendorDetail.category} />
                          <Row label="الهاتف" value={vendorDetail.phone || vUser?.phone} mono />
                          <Row label="البريد" value={vendorDetail.email || vUser?.email} mono />
                          <Row label="المحافظة" value={vendorDetail.governorate || vUser?.province} />
                          <Row label="المدينة" value={vendorDetail.city || vUser?.city} />
                          {(vendorDetail.address || vUser?.address) && <Row label="العنوان" value={vendorDetail.address || vUser?.address} />}
                          {vUser?.gender && <Row label="الجنس" value={vUser.gender === 'male' ? 'ذكر' : vUser.gender === 'female' ? 'أنثى' : vUser.gender} />}
                          {vUser?.dob && <Row label="تاريخ الميلاد" value={vUser.dob} mono />}
                          {vUser?.accountType && <Row label="نوع الحساب" value={vUser.accountType === 'private' ? 'شخصي' : 'تجاري'} />}
                          <Row label="تاريخ الانضمام" value={(() => { const d = new Date(vendorDetail.createdAt); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })()} mono />
                          {vUser?.lastSeen && <Row label="آخر نشاط" value={(() => { const d = new Date(vUser.lastSeen); return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`; })()} mono />}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* ── PERSONAL DATA BUTTON ── */}
                <button type="button"
                  onClick={() => { setVendorPersonalDataOpen(true); setVendorPersonalDataEditing(false); }}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-border bg-secondary/20 hover:bg-secondary/40 transition-all active:scale-[.99]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-primary" />
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black">البيانات الشخصية للتاجر</p>
                      <p className="text-[9px] text-muted-foreground mt-0.5">{vendorDetailEdit.businessName || '—'} · {vendorDetailEdit.governorate || '—'}</p>
                    </div>
                  </div>
                  <ChevronDown className="w-4 h-4 text-muted-foreground rotate-[-90deg]" />
                </button>


                {/* Vendor Activity Sparkline */}
                {vendorDetailPrices.length > 0 && (() => {
                  const now = Date.now();
                  const DAY = 86400000;
                  const DAYS = 14;
                  // Count updates per day bucket (last 14 days)
                  const buckets = Array.from({ length: DAYS }, (_, i) => {
                    const dayStart = now - (DAYS - 1 - i) * DAY;
                    const dayEnd = dayStart + DAY;
                    return vendorDetailPrices.filter(p => {
                      const t = new Date(p.updatedAt).getTime();
                      return t >= dayStart && t < dayEnd;
                    }).length;
                  });
                  const maxVal = Math.max(...buckets, 1);
                  const W = 260; const H = 44; const PAD = 4;
                  const step = (W - PAD * 2) / (DAYS - 1);
                  const pts = buckets.map((v, i) => ({
                    x: PAD + i * step,
                    y: H - PAD - ((v / maxVal) * (H - PAD * 2)),
                  }));
                  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
                  const areaD = `${pathD} L${pts[pts.length-1].x.toFixed(1)},${H} L${PAD},${H} Z`;
                  const totalUpdates = buckets.reduce((a, b) => a + b, 0);
                  const activeDays = buckets.filter(b => b > 0).length;
                  return (
                    <div className="flex flex-col gap-2 p-3 rounded-2xl border border-border bg-secondary/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-primary" />
                          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wide">نشاط التاجر</p>
                        </div>
                        <span className="text-[9px] text-muted-foreground">آخر 14 يوم</span>
                      </div>
                      <div className="flex items-end gap-3">
                        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ flex: 1 }}>
                          <defs>
                            <linearGradient id={`act-grad-${vendorDetail.id}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
                              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
                            </linearGradient>
                          </defs>
                          <path d={areaD} fill={`url(#act-grad-${vendorDetail.id})`} />
                          <path d={pathD} fill="none" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          {pts.map((p, i) => buckets[i] > 0 && (
                            <circle key={i} cx={p.x} cy={p.y} r="2.5" fill="var(--primary)" opacity="0.85" />
                          ))}
                        </svg>
                        <div className="flex flex-col gap-1 text-left flex-shrink-0 pb-1">
                          <div className="text-center">
                            <p className="text-sm font-black text-primary leading-none">{totalUpdates}</p>
                            <p className="text-[8px] text-muted-foreground">تحديث</p>
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-black leading-none">{activeDays}</p>
                            <p className="text-[8px] text-muted-foreground">يوم نشط</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1 justify-between">
                        {buckets.map((v, i) => (
                          <div key={i} className="flex flex-col items-center gap-0.5" style={{ flex: 1 }}>
                            <div
                              className="w-full rounded-sm transition-all"
                              style={{
                                height: Math.max(2, (v / maxVal) * 16),
                                background: v > 0 ? 'var(--primary)' : 'var(--border)',
                                opacity: v > 0 ? 0.7 + 0.3 * (v / maxVal) : 0.3,
                              }}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between text-[8px] text-muted-foreground/60 px-0.5">
                        <span>قبل 14 يوم</span>
                        <span>اليوم</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Restrict section (collapsible) */}
                <div className="rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-900/10">
                  <button type="button"
                    onClick={() => setVendorRestrictOpen(v => !v)}
                    className="w-full flex items-center justify-between p-3.5 hover:bg-amber-100 dark:hover:bg-amber-900/20 transition-all active:scale-[.99] rounded-2xl">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                        <Timer className="w-4 h-4 text-amber-600" />
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-black text-amber-700 dark:text-amber-400">تقييد الحساب مؤقتاً</p>
                        <p className="text-[9px] text-amber-600/70 dark:text-amber-500/70 mt-0.5">حظر مؤقت مع إشعار للتاجر</p>
                      </div>
                    </div>
                    <motion.div animate={{ rotate: vendorRestrictOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                      <ChevronDown className="w-4 h-4 text-amber-600/60" />
                    </motion.div>
                  </button>
                  {vendorRestrictOpen && (
                    <div className="flex flex-col gap-2 p-3 border-t border-amber-200 dark:border-amber-900/40 rounded-b-2xl">
                      {vendorRestriction?.isRestricted && (
                        <div className="rounded-xl bg-amber-100 dark:bg-amber-900/30 px-3 py-2.5 flex flex-col gap-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-amber-700 dark:text-amber-400">الحساب مقيّد حالياً</span>
                            <span className="text-[9px] text-amber-600/70">
                              {vendorRestriction.restrictedUntil ? `حتى ${new Date(vendorRestriction.restrictedUntil).toLocaleDateString('ar-SY')}` : 'دائم'}
                            </span>
                          </div>
                          {vendorRestriction.reason && <p className="text-[10px] text-amber-600 dark:text-amber-400">{vendorRestriction.reason}</p>}
                          <button type="button"
                            onClick={async () => {
                              const supabaseId = vendorDetailEdit?.supabaseId;
                              if (supabaseId) {
                                await fetch(`/api/admin/vendors/${supabaseId}/vendor-restrict`, {
                                  method: 'DELETE',
                                  headers: { 'X-Admin-Token': token ?? '' },
                                }).catch(() => {});
                                const tmpl = autoTemplatesDraft.vendorUnrestrict;
                                const fillV = (s: string) => s.replace(/{businessName}/g, vendorDetailEdit?.businessName ?? '');
                                await fetch('/api/notifications/user', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
                                  body: JSON.stringify({ walletId: supabaseId, title: fillV(tmpl.title), body: fillV(tmpl.body), type: 'success', skipDedup: true }),
                                }).catch(() => {});
                              }
                              void refetchVendorRestriction();
                              showAdminToast(`تم رفع التقييد عن ${vendorDetailEdit?.businessName ?? ''}`);
                            }}
                            className="h-8 rounded-xl bg-green-500 text-white text-xs font-black flex items-center justify-center gap-1.5 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> رفع التقييد الآن
                          </button>
                        </div>
                      )}
                      <input type="number" min="1" max="365" placeholder="عدد الأيام"
                        value={vendorRestrictDays}
                        onChange={e => setVendorRestrictDays(e.target.value)}
                        className="w-full border border-border rounded-xl px-3 py-2 text-xs bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      />
                      <input type="text" placeholder="سبب التقييد (اختياري)"
                        value={vendorRestrictMsg}
                        onChange={e => setVendorRestrictMsg(e.target.value)}
                        className="border border-border rounded-xl px-3 py-2 text-xs bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                      />
                      <button type="button"
                        onClick={async () => {
                          const supabaseId = vendorDetailEdit?.supabaseId;
                          const days = parseInt(vendorRestrictDays);
                          if (supabaseId && days > 0) {
                            await fetch(`/api/admin/vendors/${supabaseId}/vendor-restrict`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
                              body: JSON.stringify({ reason: vendorRestrictMsg || `تقييد حساب ${vendorDetailEdit?.businessName}`, days }),
                            }).catch(() => {});
                            const tmpl = autoTemplatesDraft.vendorRestrict;
                            const fillV = (s: string) => s
                              .replace(/{businessName}/g, vendorDetailEdit?.businessName ?? '')
                              .replace(/{days}/g, vendorRestrictDays)
                              .replace(/{reason}/g, vendorRestrictMsg ? `${vendorRestrictMsg}. ` : '');
                            await fetch('/api/notifications/user', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token ?? '' },
                              body: JSON.stringify({ walletId: supabaseId, title: fillV(tmpl.title), body: fillV(tmpl.body), type: 'warning', skipDedup: true }),
                            }).catch(() => {});
                          }
                          void refetchVendorRestriction();
                          setVendorRestrictDays('');
                          setVendorRestrictMsg('');
                          setVendorRestrictOpen(false);
                          showAdminToast(`تم تقييد ${vendorDetailEdit?.businessName ?? ''} لمدة ${vendorRestrictDays} يوم`);
                        }}
                        disabled={!vendorRestrictDays}
                        className="h-9 rounded-xl bg-amber-500 text-white text-xs font-black disabled:opacity-40 flex items-center justify-center gap-1.5">
                        <Bell className="w-3.5 h-3.5" /> تطبيق التقييد وإرسال إشعار
                      </button>
                    </div>
                  )}
                </div>

                {/* Send custom notification */}
                <button type="button"
                  onClick={() => {
                    const walletId = users.find(u => u.supabaseId === vendorDetailEdit?.supabaseId)?.walletId ?? vendorDetailEdit?.supabaseId;
                    setActionNotif({
                      visible: true, walletId, targetName: vendorDetailEdit?.businessName,
                      title: '', body: '', type: 'info',
                      sender: (badgeAssignedSender || 'LiraPro') as 'LiraPro' | 'فريق LiraPro',
                      sending: false, msg: '',
                    });
                  }}
                  className="h-12 rounded-2xl border border-primary/30 bg-primary/5 text-primary text-xs font-black flex items-center justify-center gap-2 hover:bg-primary/10 transition-colors">
                  <Bell className="w-4 h-4" /> إرسال إشعار مخصص
                </button>

                {/* Ratings / Reports buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button"
                    onClick={() => setVendorRatingsPageOpen(true)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-border text-xs font-bold transition-all hover:bg-secondary/60 min-w-0">
                    <Star className="w-3.5 h-3.5 flex-shrink-0 text-amber-400" />
                    <span className="truncate">التقييمات</span>
                    <span className="text-[9px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full flex-shrink-0 font-bold">{(vendorRatings[vendorDetail.id] ?? []).length + vendorDbRatings.length}</span>
                  </button>
                  <button type="button"
                    onClick={() => setVendorReportsPageOpen(true)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-border text-xs font-bold transition-all hover:bg-secondary/60 min-w-0">
                    <Flag className="w-3.5 h-3.5 flex-shrink-0 text-red-400" />
                    <span className="truncate">البلاغات</span>
                    <span className="text-[9px] bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 px-1.5 py-0.5 rounded-full flex-shrink-0 font-bold">{(vendorReports[vendorDetail.id] ?? []).length + vendorDbReports.length}</span>
                  </button>
                </div>

                <div className="pb-2" />
              </div>
              </div>

              {/* ── STICKY FOOTER ── */}
              <div className="flex-shrink-0 px-4 pt-3 pb-6 border-t border-border/40 bg-card" dir="rtl">
                <AnimatePresence>
                  {vendorDetailMsg && (() => {
                    const isErr = vendorDetailMsg.includes('فشل') || vendorDetailMsg.includes('خطأ') || vendorDetailMsg.includes('أكبر');
                    return (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        className={`flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border font-bold text-sm mb-3 ${isErr
                          ? 'bg-destructive/8 border-destructive/20 text-destructive'
                          : 'bg-green-500/10 border-green-500/20 text-green-700 dark:text-green-400'}`}>
                        <div className={`w-6 h-6 rounded-xl flex items-center justify-center flex-shrink-0 ${isErr ? 'bg-destructive/15' : 'bg-green-500/15'}`}>
                          {isErr
                            ? <AlertTriangle className="w-3 h-3" />
                            : <CheckCircle2 className="w-3 h-3" />}
                        </div>
                        {vendorDetailMsg}
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
                <div className="flex gap-2">
                  <Button onClick={saveVendorDetail} disabled={vendorDetailSaving}
                    className="flex-1 h-12 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-md">
                    {vendorDetailSaving
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الحفظ...</>
                      : <><CheckCircle2 className="w-4 h-4" /> حفظ التعديلات</>
                    }
                  </Button>
                  <button type="button" onClick={deleteVendorFromDetail}
                    className="h-12 px-4 rounded-2xl border border-destructive/30 bg-destructive/8 hover:bg-destructive/15 text-destructive transition-all flex items-center gap-1.5 text-sm font-bold">
                    <Trash2 className="w-4 h-4" /> حذف
                  </button>
                </div>
              </div>
          </>
        )}
      </div>

      {/* ═══ VENDOR BADGE TOGGLE CONFIRMATION ═══ */}
      <AnimatePresence>
        {vendorBadgeToggleConfirm && vendorDetail && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[320] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="w-full max-w-sm bg-background rounded-3xl shadow-2xl overflow-hidden" dir="rtl">
              <div className={`px-5 pt-5 pb-4 flex flex-col items-center gap-3 text-center border-b border-border ${vendorDetail.isGolden ? 'bg-gradient-to-br from-red-500/10 to-rose-500/10' : 'bg-gradient-to-br from-amber-400/10 to-orange-400/10'}`}>
                <div className={`w-14 h-14 rounded-3xl flex items-center justify-center ${vendorDetail.isGolden ? 'bg-red-100 dark:bg-red-900/30' : 'bg-amber-100 dark:bg-amber-900/30'}`}>
                  <GoldenBadge size={28} showGlow={!vendorDetail.isGolden} />
                </div>
                <div>
                  <p className={`font-black text-base ${vendorDetail.isGolden ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {vendorDetail.isGolden ? 'تعطيل شارة التوثيق' : 'تفعيل شارة التوثيق'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                    هل أنت متأكد من {vendorDetail.isGolden ? 'إزالة' : 'منح'}
                    <span className="font-black text-foreground"> {vendorDetail.businessName}</span>
                    {vendorDetail.isGolden ? ' شارة التوثيق؟ ستُزال الشارة من جميع الصفحات.' : ' شارة التوثيق؟ ستظهر جانب اسمه في جميع الصفحات.'}
                  </p>
                </div>
              </div>
              <div className="p-4 flex flex-col gap-2">
                <div className={`rounded-2xl px-3 py-2.5 flex items-start gap-2 ${vendorDetail.isGolden ? 'bg-red-50 dark:bg-red-900/20' : 'bg-amber-50 dark:bg-amber-900/20'}`}>
                  <AlertTriangle className={`w-4 h-4 flex-shrink-0 mt-0.5 ${vendorDetail.isGolden ? 'text-red-600' : 'text-amber-600'}`} />
                  <p className={`text-[11px] leading-relaxed ${vendorDetail.isGolden ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {vendorDetail.isGolden ? 'ستُحذف الشارة فوراً من جميع بيانات التاجر في المنصة.' : 'ستظهر الشارة بجانب اسم التاجر في جميع الصفحات فوراً.'}
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button type="button"
                    onClick={() => { setVendorBadgeToggleConfirm(false); void toggleVerifiedVendor(vendorDetail.id); }}
                    className={`flex-1 h-11 rounded-2xl text-white font-black text-sm flex items-center justify-center gap-1.5 transition-colors active:scale-[.98] ${vendorDetail.isGolden ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-500 hover:bg-amber-600'}`}>
                    {vendorDetail.isGolden ? <><Ban className="w-4 h-4" /> تأكيد التعطيل</> : <><ShieldCheck className="w-4 h-4" /> تأكيد التفعيل</>}
                  </button>
                  <button type="button"
                    onClick={() => setVendorBadgeToggleConfirm(false)}
                    className="flex-1 h-11 rounded-2xl border border-border font-black text-sm hover:bg-secondary transition-colors active:scale-[.98]">
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ VENDOR BAN CONFIRMATION MODAL ═══ */}
      <AnimatePresence>
        {vendorBanConfirm !== null && vendorDetail && vendorDetailEdit && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[310] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6">
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="w-full max-w-sm bg-background rounded-3xl shadow-2xl overflow-hidden" dir="rtl">
              {vendorBanConfirm === 'ban' ? (
                <div className="bg-gradient-to-br from-red-500/10 to-rose-500/10 px-5 pt-5 pb-4 flex flex-col items-center gap-3 text-center border-b border-border">
                  <div className="w-14 h-14 rounded-3xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                    <Ban className="w-7 h-7 text-red-600" />
                  </div>
                  <div>
                    <p className="font-black text-base text-red-700 dark:text-red-400">تأكيد إيقاف التاجر</p>
                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                      هل أنت متأكد من إيقاف حساب
                      <span className="font-black text-foreground"> {vendorDetail.businessName}</span>؟
                      <br />سيُحجب التاجر فوراً عن المنصة ولن يتمكن من رفع الأسعار.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 px-5 pt-5 pb-4 flex flex-col items-center gap-3 text-center border-b border-border">
                  <div className="w-14 h-14 rounded-3xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7 text-green-600" />
                  </div>
                  <div>
                    <p className="font-black text-base text-green-700 dark:text-green-400">تأكيد تفعيل التاجر</p>
                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                      هل أنت متأكد من إعادة تفعيل حساب
                      <span className="font-black text-foreground"> {vendorDetail.businessName}</span>؟
                      <br />سيتمكن التاجر فوراً من رفع الأسعار والظهور في المنصة.
                    </p>
                  </div>
                </div>
              )}
              <div className="p-4 flex flex-col gap-2">
                {vendorBanConfirm === 'ban' && (
                  <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl px-3 py-2.5 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-relaxed">سيصل إشعار تلقائي للتاجر. يمكن إعادة التفعيل لاحقاً.</p>
                  </div>
                )}
                {vendorBanConfirm === 'activate' && (
                  <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl px-3 py-2.5 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-green-700 dark:text-green-400 leading-relaxed">سيصل إشعار تلقائي للتاجر بإعادة التفعيل.</p>
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <button type="button"
                    onClick={() => { setVendorBanConfirm(null); toggleVendorBan(); }}
                    className={`flex-1 h-11 rounded-2xl text-white font-black text-sm flex items-center justify-center gap-1.5 transition-colors active:scale-[.98] ${vendorBanConfirm === 'ban' ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}>
                    {vendorBanConfirm === 'ban' ? <><UserX className="w-4 h-4" /> تأكيد الإيقاف</> : <><CheckCircle2 className="w-4 h-4" /> تأكيد التفعيل</>}
                  </button>
                  <button type="button"
                    onClick={() => setVendorBanConfirm(null)}
                    className="flex-1 h-11 rounded-2xl border border-border font-black text-sm hover:bg-secondary transition-colors active:scale-[.98]">
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ VENDOR PERSONAL DATA MODAL ═══ */}
      <AnimatePresence>
        {vendorPersonalDataOpen && vendorDetail && vendorDetailEdit && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[305] flex items-end justify-center bg-black/50 backdrop-blur-sm"
            onClick={e => e.target === e.currentTarget && setVendorPersonalDataOpen(false)}>
            <motion.div
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 22, stiffness: 380, mass: 0.8 }}
              className="w-full max-w-md bg-card rounded-t-3xl shadow-2xl max-h-[88vh] flex flex-col"
              onClick={e => e.stopPropagation()}>

              {/* Header */}
              <div className="sticky top-0 bg-card px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0 rounded-t-3xl">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-black text-sm">البيانات الشخصية للتاجر</p>
                    <p className="text-[10px] text-muted-foreground">{vendorDetail.businessName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button"
                    onClick={() => setVendorPersonalDataEditing(v => !v)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${vendorPersonalDataEditing ? 'bg-primary/10 text-primary' : 'bg-secondary text-foreground/70 hover:bg-secondary/80'}`}>
                    <Edit3 className="w-3.5 h-3.5" />
                    {vendorPersonalDataEditing ? 'وضع العرض' : 'تعديل'}
                  </button>
                  <button type="button" onClick={() => setVendorPersonalDataOpen(false)} className="p-1.5 hover:bg-secondary rounded-lg">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto p-4 flex flex-col gap-3" dir="rtl">

                {vendorPersonalDataEditing ? (
                  <>
                    {/* Edit mode */}
                    {([
                      { label: 'اسم المتجر / الشركة', key: 'businessName' as const },
                      { label: 'الاسم الكامل', key: 'fullName' as const },
                      { label: 'البريد الإلكتروني', key: 'email' as const },
                      { label: 'رقم الهاتف', key: 'phone' as const },
                    ] as { label: string; key: keyof VendorProfileAdmin }[]).map(f => (
                      <div key={String(f.key)} className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-muted-foreground">{f.label}</label>
                        <input
                          type="text"
                          value={String(vendorDetailEdit[f.key] ?? '')}
                          onChange={e => setVendorDetailEdit(v => v ? { ...v, [f.key]: e.target.value } : v)}
                          className="border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                    ))}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-muted-foreground">المحافظة</label>
                      <AdminSelect
                        value={vendorDetailEdit.governorate ?? ''}
                        onChange={v => setVendorDetailEdit(ed => ed ? { ...ed, governorate: v } : ed)}
                        options={GOVERNORATES.map(g => ({ value: g, label: g }))}
                        placeholder="اختر المحافظة"
                      />
                    </div>

                    {([
                      { label: 'المدينة', key: 'city' as const },
                      { label: 'العنوان', key: 'address' as const },
                    ] as { label: string; key: keyof VendorProfileAdmin }[]).map(f => (
                      <div key={String(f.key)} className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-muted-foreground">{f.label}</label>
                        <input
                          type="text"
                          value={String(vendorDetailEdit[f.key] ?? '')}
                          onChange={e => setVendorDetailEdit(v => v ? { ...v, [f.key]: e.target.value } : v)}
                          className="border border-border rounded-xl px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                    ))}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-muted-foreground">التصنيف</label>
                      <AdminSelect
                        value={vendorDetailEdit.category}
                        onChange={v => setVendorDetailEdit(ed => ed ? { ...ed, category: v } : ed)}
                        options={Object.entries(VENDOR_CATEGORIES_AR).map(([k, l]) => ({ value: k, label: l }))}
                        placeholder="اختر التصنيف"
                      />
                    </div>

                    {/* Supabase ID (edit mode) */}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Database className="w-3 h-3" /> Supabase ID
                      </label>
                      <input
                        type="text" dir="ltr"
                        value={vendorDetailEdit.supabaseId ?? ''}
                        onChange={e => setVendorDetailEdit(v => v ? { ...v, supabaseId: e.target.value } : v)}
                        className="border border-border rounded-xl px-3 py-2 text-xs font-mono bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                        placeholder="user_..."
                      />
                    </div>

                    <Button
                      onClick={async () => { await saveVendorDetail(); setVendorPersonalDataEditing(false); }}
                      disabled={vendorDetailSaving}
                      className="w-full h-11 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90">
                      {vendorDetailSaving
                        ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الحفظ...</>
                        : <><Save className="w-4 h-4" /> حفظ البيانات</>}
                    </Button>
                  </>
                ) : (
                  <>
                    {/* View mode */}
                    {[
                      { label: 'اسم المتجر / الشركة', value: vendorDetail.businessName, icon: Building2 },
                      { label: 'الاسم الكامل', value: vendorDetail.fullName, icon: User },
                      { label: 'البريد الإلكتروني', value: vendorDetail.email, icon: Mail },
                      { label: 'رقم الهاتف', value: vendorDetail.phone, icon: Phone },
                      { label: 'المحافظة', value: vendorDetail.governorate, icon: MapPin },
                      { label: 'المدينة', value: vendorDetail.city, icon: MapPin },
                      { label: 'العنوان', value: vendorDetail.address, icon: MapPin },
                      { label: 'الفئة', value: VENDOR_CATEGORIES_AR[vendorDetail.category] ?? vendorDetail.category, icon: Tag },
                    ].map(row => (
                      <div key={row.label} className="flex items-center gap-3 p-2.5 rounded-xl bg-secondary/30">
                        <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center flex-shrink-0">
                          <row.icon className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[9px] text-muted-foreground">{row.label}</p>
                          <p className="text-xs font-bold truncate">{row.value || '—'}</p>
                        </div>
                      </div>
                    ))}

                    {/* Supabase ID (view mode) */}
                    {vendorDetail.supabaseId && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-primary/5 border border-primary/10">
                        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Database className="w-3.5 h-3.5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[9px] text-muted-foreground">Supabase ID</p>
                          <p className="text-[10px] font-mono font-bold text-primary break-all" dir="ltr">{vendorDetail.supabaseId}</p>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="pb-4" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ VENDOR PRICES PAGE ═══ */}
      <div className="fixed inset-0 z-[310] flex flex-col bg-[#f1f5f9] dark:bg-background"
        style={{
          transform: (vendorPricesPageOpen && !!vendorDetail) ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          willChange: 'transform',
          pointerEvents: (vendorPricesPageOpen && !!vendorDetail) ? 'auto' : 'none',
        }}
        dir="rtl">
        {vendorDetail && (<>
            {/* Header */}
            <div className="flex-shrink-0 flex items-center justify-between gap-3 px-4 py-3.5 bg-card border-b border-border">
              <div className="flex items-center gap-2.5">
                <button type="button" onClick={() => setVendorPricesPageOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div>
                  <p className="font-black text-sm">الأسعار المرفوعة</p>
                  <p className="text-[10px] text-muted-foreground">{vendorDetail.businessName} · {vendorDetailPrices.length} سعر</p>
                </div>
              </div>
              {vendorPricesLoading && <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />}
            </div>
            {/* Filter tabs */}
            {vendorDetailPrices.length > 0 && (() => {
              const _cActive = vendorDetailPrices.filter(p => p.isActive && !p.isExpired && !p.isStale).length;
              const _cStale  = vendorDetailPrices.filter(p => p.isActive && !p.isExpired && !!p.isStale).length;
              const _cDisabled = vendorDetailPrices.filter(p => !p.isActive || !!p.isExpired).length;
              const tabs = [
                { id: 'all' as const, label: 'الكل', count: vendorDetailPrices.length, color: '#6366f1' },
                { id: 'active' as const, label: 'نشطة', count: _cActive, color: '#22c55e' },
                { id: 'needsUpdate' as const, label: 'تحديث', count: _cStale, color: '#f97316' },
                { id: 'disabled' as const, label: 'معطلة', count: _cDisabled, color: '#ef4444' },
              ];
              return (
                <div className="flex-shrink-0 flex gap-1.5 px-4 pt-3 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                  {tabs.map(t => (
                    <button key={t.id} type="button"
                      onClick={() => setAdminPriceStatusFilter(t.id)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold flex-shrink-0 transition-all ${adminPriceStatusFilter === t.id ? 'text-white shadow-sm' : 'bg-secondary text-muted-foreground'}`}
                      style={adminPriceStatusFilter === t.id ? { background: t.color } : {}}>
                      {t.label}
                      <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${adminPriceStatusFilter === t.id ? 'bg-white/25 text-white' : 'bg-muted-foreground/15 text-muted-foreground'}`}>{t.count}</span>
                    </button>
                  ))}
                </div>
              );
            })()}
            {/* Content */}
            <div className="overflow-y-auto flex-1 min-h-0 p-4 flex flex-col gap-3">
              {!vendorPricesLoading && vendorDetailPrices.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center">
                    <DollarSign className="w-8 h-8 text-muted-foreground/40" />
                  </div>
                  <p className="text-muted-foreground text-sm font-bold">لا توجد أسعار مرفوعة بعد</p>
                </div>
              )}
              {(() => {
                const ADMIN_CATS: Record<string,string> = {
                  currency:'العملات والصرافة', gold:'الذهب والمجوهرات', fuel:'المحروقات',
                  construction:'مواد البناء', agriculture:'المحاصيل الزراعية', vegetables:'الخضار والفواكه',
                  food:'المواد الغذائية', feed:'الأعلاف والثروة الحيوانية', meat:'اللحوم',
                  transport:'النقل والشحن', electronics:'الأجهزة والإلكترونيات',
                  local_market:'السوق المحلي', services:'الخدمات',
                };
                const priceRank = (p: { isActive: boolean; isExpired: boolean; isStale: boolean }) => {
                  if (!p.isActive || p.isExpired) return 2;
                  if (p.isStale) return 1;
                  return 0;
                };
                const filtered = vendorDetailPrices
                  .filter(p => {
                    const isExpiredP = !p.isActive || !!p.isExpired;
                    const isStaleP   = p.isActive && !p.isExpired && !!p.isStale;
                    if (adminPriceStatusFilter === 'active')      return p.isActive && !p.isExpired && !p.isStale;
                    if (adminPriceStatusFilter === 'needsUpdate') return isStaleP;
                    if (adminPriceStatusFilter === 'disabled')    return isExpiredP;
                    return true;
                  })
                  .sort((a, b) => priceRank(a) - priceRank(b));
                if (filtered.length === 0 && vendorDetailPrices.length > 0) {
                  return (
                    <div className="flex flex-col items-center justify-center py-10 gap-2">
                      <p className="text-muted-foreground text-sm font-bold">لا توجد أسعار في هذه الحالة</p>
                    </div>
                  );
                }
                return filtered.map(p => {
                  const isExpiredP = !p.isActive || !!p.isExpired;
                  const isStaleP   = p.isActive && !p.isExpired && !!p.isStale;
                  const statusColor = isExpiredP ? '#ef4444' : isStaleP ? '#f97316' : '#22c55e';
                  const statusLabel = isExpiredP ? 'معطل' : isStaleP ? 'يجب تحديثه' : 'نشط';
                  const avgPrice    = (p.buyPrice != null && p.sellPrice != null)
                    ? Math.round((p.buyPrice + p.sellPrice) / 2) : null;
                  const catLabel    = ADMIN_CATS[p.categoryId] ?? p.categoryId ?? '';
                  return (
                    <div key={p.id} className="flex flex-col">
                      {p.expiresAt && <AdminPriceCountdownRow price={p} />}
                      <Card className="shadow-sm overflow-hidden" style={{ border: `1.5px solid ${statusColor}55` }}>
                        <CardContent className="p-0">
                          <div className="p-3 flex flex-col gap-2">
                            {/* Header: name + category + toggle + delete */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-sm leading-snug">{p.itemName}</p>
                                {catLabel && <p className="text-[10px] text-muted-foreground mt-0.5">{catLabel}</p>}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button type="button"
                                  onClick={async () => {
                                    const newActive = !p.isActive;
                                    const tok = sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
                                    await fetch(`/api/admin/prices/${p.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'x-admin-token': tok }, body: JSON.stringify({ isActive: newActive }) });
                                    queryClient.setQueryData<unknown[]>(['admin-vendor-prices', vendorDetail.supabaseId, token], prev => (prev ?? []).map(x => (x as Record<string,unknown>)['id'] === p.id ? { ...(x as object), isActive: newActive } : x));
                                    void queryClient.invalidateQueries({ queryKey: ['vendor-dashboard'] });
                                    void queryClient.invalidateQueries({ queryKey: ['market-prices'] });
                                    void queryClient.invalidateQueries({ queryKey: ['market-price-detail'] });
                                  }}
                                  className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors ${p.isActive ? 'hover:bg-red-50 dark:hover:bg-red-900/20' : 'hover:bg-green-50 dark:hover:bg-green-900/20'}`}>
                                  <Power className={`w-3.5 h-3.5 ${p.isActive ? 'text-red-500' : 'text-green-500'}`} />
                                  <span className={`text-xs font-bold ${p.isActive ? 'text-red-500' : 'text-green-500'}`}>{p.isActive ? 'تعطيل' : 'تفعيل'}</span>
                                </button>
                                <button type="button"
                                  onClick={() => openConfirm({ title: 'حذف السعر', body: 'هل أنت متأكد من حذف هذا السعر نهائياً من كل الموقع؟', destructive: true, confirmLabel: 'حذف نهائياً', onConfirm: async () => {
                                    const tok = sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
                                    await fetch(`/api/admin/prices/${p.id}`, { method: 'DELETE', headers: { 'x-admin-token': tok } });
                                    queryClient.setQueryData<unknown[]>(['admin-vendor-prices', vendorDetail.supabaseId, token], prev => (prev ?? []).filter(x => (x as Record<string,unknown>)['id'] !== p.id));
                                    void queryClient.invalidateQueries({ queryKey: ['vendor-dashboard'] });
                                    void queryClient.invalidateQueries({ queryKey: ['market-prices'] });
                                    void queryClient.invalidateQueries({ queryKey: ['market-price-detail'] });
                                  }})}
                                  className="p-1.5 hover:bg-destructive/10 rounded-xl transition-colors">
                                  <Trash2 className="w-[18px] h-[18px] text-destructive" />
                                </button>
                              </div>
                            </div>
                            {/* Price grid */}
                            {(p.buyPrice != null || p.sellPrice != null) ? (
                              <div className="grid grid-cols-3 gap-1.5">
                                <div className="flex flex-col items-center bg-secondary/60 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-muted-foreground font-bold">متوسط</span>
                                  <span className="text-sm font-black text-primary tabular-nums">{avgPrice != null ? avgPrice.toLocaleString() : '—'}</span>
                                  {p.unit && <span className="text-[8px] text-muted-foreground">{p.unit}</span>}
                                </div>
                                <div className="flex flex-col items-center bg-green-50 dark:bg-green-900/20 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-green-600 dark:text-green-400 font-bold">شراء</span>
                                  <span className="text-sm font-black text-green-700 dark:text-green-300 tabular-nums">{p.buyPrice != null ? p.buyPrice.toLocaleString() : '—'}</span>
                                </div>
                                <div className="flex flex-col items-center bg-red-50 dark:bg-red-900/20 rounded-xl py-1.5 px-1">
                                  <span className="text-[9px] text-red-600 dark:text-red-400 font-bold">بيع</span>
                                  <span className="text-sm font-black text-red-700 dark:text-red-300 tabular-nums">{p.sellPrice != null ? p.sellPrice.toLocaleString() : '—'}</span>
                                </div>
                              </div>
                            ) : null}
                            {/* Notes + status pill */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                {p.notes && <p className="text-[10px] text-muted-foreground truncate">{p.notes}</p>}
                              </div>
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full flex-shrink-0"
                                style={{ color: statusColor, background: statusColor + '18', border: `1px solid ${statusColor}40` }}>
                                {statusLabel}
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                });
              })()}
              <div className="pb-6" />
            </div>
        </>)}
      </div>

      {/* ═══ VENDOR TRUST PAGE ═══ */}
      <div className="fixed inset-0 z-[310] flex flex-col bg-[#f1f5f9] dark:bg-background"
        style={{
          transform: (vendorTrustPageOpen && !!vendorDetail && !!vendorDetailEdit) ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          willChange: 'transform',
          pointerEvents: (vendorTrustPageOpen && !!vendorDetail && !!vendorDetailEdit) ? 'auto' : 'none',
        }}
        dir="rtl">
        {vendorDetail && vendorDetailEdit && (<>
            <div className="flex-shrink-0 flex items-center gap-2.5 px-4 py-3.5 bg-card border-b border-border">
              <button type="button" onClick={() => setVendorTrustPageOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
              <div>
                <p className="font-black text-sm">نسبة الموثوقية</p>
                <p className="text-[10px] text-muted-foreground">{vendorDetail.businessName}</p>
              </div>
            </div>
            <div className="overflow-y-auto flex-1 min-h-0 p-4 flex flex-col gap-4">
              {/* Trust score display */}
              <div className="bg-card rounded-3xl border border-border p-5 flex flex-col gap-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/12 flex items-center justify-center">
                      <Star className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <p className="text-sm font-black">نسبة الموثوقية</p>
                      <p className="text-[10px] text-muted-foreground">قيمة من 10 إلى 100</p>
                    </div>
                  </div>
                  <span className={`text-3xl font-black tabular-nums ${vendorDetailEdit.trustScore >= 80 ? 'text-green-600' : vendorDetailEdit.trustScore >= 60 ? 'text-amber-500' : 'text-red-500'}`}>{vendorDetailEdit.trustScore}%</span>
                </div>
                {/* Progress bar */}
                <div className="h-3 bg-secondary rounded-full overflow-hidden">
                  <motion.div className="h-full rounded-full"
                    style={{ background: vendorDetailEdit.trustScore >= 80 ? '#22c55e' : vendorDetailEdit.trustScore >= 60 ? '#f59e0b' : '#ef4444' }}
                    animate={{ width: `${vendorDetailEdit.trustScore}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }} />
                </div>
                {/* Slider */}
                <input type="range" min="10" max="100" step="5"
                  value={vendorDetailEdit.trustScore}
                  onChange={e => setVendorDetailEdit(ed => ed ? { ...ed, trustScore: Number(e.target.value) } : ed)}
                  className="w-full accent-amber-500 cursor-pointer" />
                <div className="flex justify-between text-[10px] text-muted-foreground px-0.5">
                  <span>10%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
                {/* Rating labels */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  {([
                    { label: 'ضعيف', range: '< 60%', color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
                    { label: 'متوسط', range: '60–79%', color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' },
                    { label: 'ممتاز', range: '≥ 80%', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/20' },
                  ]).map(l => (
                    <div key={l.label} className={`rounded-xl py-2 px-1 ${l.bg}`}>
                      <p className={`text-xs font-black ${l.color}`}>{l.label}</p>
                      <p className="text-[9px] text-muted-foreground">{l.range}</p>
                    </div>
                  ))}
                </div>
              </div>
              {/* Save button */}
              <button type="button"
                onClick={async () => { await saveVendorDetail(); setVendorTrustPageOpen(false); }}
                disabled={vendorDetailSaving}
                className="h-13 h-[52px] rounded-2xl bg-primary text-primary-foreground font-black text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60">
                {vendorDetailSaving ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الحفظ...</> : <><CheckCircle2 className="w-4 h-4" /> حفظ نسبة الموثوقية</>}
              </button>
            </div>
        </>)}
      </div>

      {/* ═══ VENDOR RATINGS PAGE ═══ */}
      <div className="fixed inset-0 z-[310] flex flex-col bg-[#f1f5f9] dark:bg-background"
        style={{
          transform: (vendorRatingsPageOpen && !!vendorDetail) ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          willChange: 'transform',
          pointerEvents: (vendorRatingsPageOpen && !!vendorDetail) ? 'auto' : 'none',
        }}
        dir="rtl">
        {vendorDetail && (<>
            <div className="flex-shrink-0 flex items-center gap-2.5 px-4 py-3.5 bg-card border-b border-border">
              <button type="button" onClick={() => setVendorRatingsPageOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
              <div>
                <p className="font-black text-sm">التقييمات</p>
                <p className="text-[10px] text-muted-foreground">
                  {vendorDetail.businessName} · {(vendorRatings[vendorDetail.id] ?? []).length + vendorDbRatings.length} تقييم
                </p>
              </div>
              {dbRatingsLoading && <div className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin mr-auto" />}
            </div>
            <div className="overflow-y-auto flex-1 min-h-0 p-4 flex flex-col gap-3">
              {/* DB ratings */}
              {vendorDbRatings.length > 0 && (
                <>
                  <p className="text-[10px] font-black text-muted-foreground px-1">تقييمات المستخدمين ({vendorDbRatings.length})</p>
                  {vendorDbRatings.map(r => (
                    <div key={r.id} className="bg-card rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-sm">
                      {r.avatarUrl
                        ? <img src={r.avatarUrl} className="w-10 h-10 rounded-2xl object-cover flex-shrink-0" alt="" />
                        : <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center flex-shrink-0">
                            <span className="text-sm font-black text-white">{r.displayName[0]}</span>
                          </div>}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-black text-sm truncate">{r.displayName}</span>
                          <span className="text-[9px] text-muted-foreground flex-shrink-0">{new Date(r.createdAt).toLocaleDateString('ar-SY')}</span>
                        </div>
                        <div className="flex gap-0.5 mb-1.5">{[1,2,3,4,5].map(s => (
                          <span key={s} className={`text-base ${s <= r.rating ? 'text-amber-400' : 'text-muted-foreground/20'}`}>★</span>
                        ))}</div>
                        {r.message && <p className="text-xs text-foreground/80 leading-relaxed">{r.message}</p>}
                      </div>
                    </div>
                  ))}
                </>
              )}
              {/* Manual ratings */}
              {(vendorRatings[vendorDetail.id] ?? []).length > 0 && (
                <>
                  <p className="text-[10px] font-black text-muted-foreground px-1 mt-1">تقييمات مضافة يدوياً ({(vendorRatings[vendorDetail.id] ?? []).length})</p>
                  {(vendorRatings[vendorDetail.id] ?? []).map(r => (
                    <div key={r.id} className="bg-card rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-sm">
                      <div className="w-10 h-10 rounded-2xl bg-secondary flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-black text-muted-foreground">{r.userName[0]}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-black text-sm truncate">{r.userName}</span>
                          <button type="button" onClick={() => {
                            const next = { ...vendorRatings, [vendorDetail.id]: (vendorRatings[vendorDetail.id] ?? []).filter(x => x.id !== r.id) };
                            setVendorRatings(next); localStorage.setItem('syp-vendor-ratings', JSON.stringify(next));
                          }} className="text-red-400 hover:text-red-600 flex-shrink-0 p-0.5">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex gap-0.5 mb-1.5">{[1,2,3,4,5].map(s => (
                          <span key={s} className={`text-base ${s <= r.rating ? 'text-amber-400' : 'text-muted-foreground/20'}`}>★</span>
                        ))}</div>
                        {r.comment && <p className="text-xs text-foreground/80 leading-relaxed">{r.comment}</p>}
                      </div>
                    </div>
                  ))}
                </>
              )}
              {vendorDbRatings.length === 0 && !dbRatingsLoading && (vendorRatings[vendorDetail.id] ?? []).length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center">
                    <Star className="w-8 h-8 text-muted-foreground/40" />
                  </div>
                  <p className="text-muted-foreground text-sm font-bold">لا توجد تقييمات حتى الآن</p>
                </div>
              )}
              {/* Add manual rating */}
              <div className="bg-card rounded-2xl border border-border p-4 flex flex-col gap-3 mt-2">
                <p className="text-xs font-black text-amber-600 dark:text-amber-400">إضافة تقييم يدوي</p>
                <input value={newRatingName} onChange={e => setNewRatingName(e.target.value)} placeholder="اسم المقيّم" className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/30" />
                <div className="flex gap-2">{[1,2,3,4,5].map(s => (
                  <button type="button" key={s} onClick={() => setNewRatingStars(s)} className={`text-2xl leading-none transition-transform ${s <= newRatingStars ? 'text-amber-400 scale-110' : 'text-muted-foreground/30'}`}>★</button>
                ))}</div>
                <input value={newRatingComment} onChange={e => setNewRatingComment(e.target.value)} placeholder="تعليق (اختياري)" className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-amber-400/30" />
                <button type="button" onClick={() => {
                  if (!newRatingName.trim()) return;
                  const r: VendorRating = { id: Date.now().toString(), vendorId: vendorDetail.id, userName: newRatingName.trim(), rating: newRatingStars, comment: newRatingComment.trim(), createdAt: new Date().toISOString() };
                  const next = { ...vendorRatings, [vendorDetail.id]: [r, ...(vendorRatings[vendorDetail.id] ?? [])] };
                  setVendorRatings(next); localStorage.setItem('syp-vendor-ratings', JSON.stringify(next));
                  setNewRatingName(''); setNewRatingComment(''); setNewRatingStars(5);
                }} disabled={!newRatingName.trim()} className="h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-black disabled:opacity-40 transition-colors">إضافة التقييم</button>
              </div>
              <div className="pb-6" />
            </div>
        </>)}
      </div>

      {/* ═══ VENDOR REPORTS PAGE ═══ */}
      <div className="fixed inset-0 z-[310] flex flex-col bg-[#f1f5f9] dark:bg-background"
        style={{
          transform: (vendorReportsPageOpen && !!vendorDetail) ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          willChange: 'transform',
          pointerEvents: (vendorReportsPageOpen && !!vendorDetail) ? 'auto' : 'none',
        }}
        dir="rtl">
        {vendorDetail && (<>
            <div className="flex-shrink-0 flex items-center gap-2.5 px-4 py-3.5 bg-card border-b border-border">
              <button type="button" onClick={() => setVendorReportsPageOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
              <div>
                <p className="font-black text-sm">البلاغات</p>
                <p className="text-[10px] text-muted-foreground">
                  {vendorDetail.businessName} · {(vendorReports[vendorDetail.id] ?? []).length + vendorDbReports.length} بلاغ
                </p>
              </div>
              {dbReportsLoading && <div className="w-4 h-4 rounded-full border-2 border-red-400 border-t-transparent animate-spin mr-auto" />}
            </div>
            <div className="overflow-y-auto flex-1 min-h-0 p-4 flex flex-col gap-3">
              {vendorDbReports.length === 0 && !dbReportsLoading && (vendorReports[vendorDetail.id] ?? []).length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-16 h-16 rounded-3xl bg-muted flex items-center justify-center">
                    <Flag className="w-8 h-8 text-muted-foreground/40" />
                  </div>
                  <p className="text-muted-foreground text-sm font-bold">لا توجد بلاغات</p>
                </div>
              )}
              {vendorDbReports.map(r => (
                <div key={r.id} className="bg-card rounded-2xl border border-red-200 dark:border-red-800/40 p-3.5 flex items-start gap-3 shadow-sm">
                  <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                    <Flag className="w-5 h-5 text-red-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-black text-sm truncate">
                        {(() => {
                          const u = users.find(x => x.supabaseId === r.reporter_user_id);
                          return u ? (u.fullName || u.email || r.reporter_user_id.slice(0, 12)) : r.reporter_user_id.slice(0, 12);
                        })()}
                      </span>
                      <span className="text-[9px] text-muted-foreground flex-shrink-0">{new Date(r.created_at).toLocaleDateString('ar-SY')}</span>
                    </div>
                    <p className="text-sm font-bold text-red-700 dark:text-red-400">{r.reason}</p>
                  </div>
                </div>
              ))}
              {(vendorReports[vendorDetail.id] ?? []).map(r => (
                <div key={r.id} className="bg-card rounded-2xl border border-border p-3.5 flex items-start gap-3 shadow-sm">
                  <div className="w-10 h-10 rounded-2xl bg-secondary flex items-center justify-center flex-shrink-0">
                    <Flag className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-black text-sm truncate">{r.reporter}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] text-muted-foreground">{new Date(r.createdAt).toLocaleDateString('ar-SY')}</span>
                        <button type="button" onClick={() => {
                          const next = { ...vendorReports, [vendorDetail.id]: (vendorReports[vendorDetail.id] ?? []).filter(x => x.id !== r.id) };
                          setVendorReports(next); localStorage.setItem('syp-vendor-reports', JSON.stringify(next));
                        }} className="text-red-400 hover:text-red-600 p-0.5">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-foreground/80">{r.reason}</p>
                  </div>
                </div>
              ))}
              <div className="pb-6" />
            </div>
        </>)}
      </div>

      {/* ═══ VENDOR FOLLOWERS PAGE ═══ */}
      {vendorDetail && (
        <AdminVendorFollowersCount
          supabaseId={vendorDetail.supabaseId}
          token={token}
          hideButton
          externalOpen={vendorFollowersPageOpen}
          onExternalClose={() => setVendorFollowersPageOpen(false)}
          onViewUser={(userId) => { setVendorDetail(null); setVendorDetailEdit(null); setVendorFollowersPageOpen(false); setActiveTab('users'); setUserSearch(userId); }}
        />
      )}

      {/* ═══ ACTION NOTIFICATION MODAL ═══ */}
      <AnimatePresence>
        {actionNotif?.visible && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 backdrop-blur-sm p-4"
            onClick={e => { if (e.target === e.currentTarget) setActionNotif(null); }}>
            <motion.div
              initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="w-full max-w-md bg-background rounded-3xl shadow-2xl flex flex-col gap-0 overflow-hidden" dir="rtl">
              <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <Bell className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-black text-sm">إرسال إشعار</p>
                    {actionNotif.targetName && (
                      <p className="text-[10px] text-muted-foreground">إلى: {actionNotif.targetName}</p>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => setActionNotif(null)} className="p-1.5 hover:bg-secondary rounded-xl">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-muted-foreground">عنوان الإشعار</label>
                  <input type="text" value={actionNotif.title}
                    onChange={e => setActionNotif(s => s ? { ...s, title: e.target.value } : s)}
                    className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                    placeholder="عنوان الإشعار..."
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-muted-foreground">نص الإشعار</label>
                  <textarea value={actionNotif.body}
                    onChange={e => setActionNotif(s => s ? { ...s, body: e.target.value } : s)}
                    rows={3}
                    className="border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                    placeholder="نص الرسالة..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-muted-foreground">النوع</label>
                    <select value={actionNotif.type}
                      onChange={e => setActionNotif(s => s ? { ...s, type: e.target.value as 'info' | 'success' | 'warning' } : s)}
                      className="border border-border rounded-xl px-3 py-2 text-xs bg-background focus:outline-none">
                      <option value="info">معلومات</option>
                      <option value="success">نجاح</option>
                      <option value="warning">تحذير</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-muted-foreground">المرسل</label>
                    <select value={actionNotif.sender}
                      onChange={e => setActionNotif(s => s ? { ...s, sender: e.target.value as 'LiraPro' | 'فريق LiraPro' } : s)}
                      className="border border-border rounded-xl px-3 py-2 text-xs bg-background focus:outline-none">
                      <option value="LiraPro">LiraPro</option>
                      <option value="فريق LiraPro">فريق LiraPro</option>
                    </select>
                  </div>
                </div>
                {actionNotif.msg && (
                  <p className={`text-xs font-bold text-center ${actionNotif.msg.includes('نجاح') ? 'text-green-600' : 'text-destructive'}`}>
                    {actionNotif.msg}
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  <Button onClick={sendActionNotification} disabled={actionNotif.sending || !actionNotif.title || !actionNotif.body}
                    className="flex-1 h-11 font-black gap-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90">
                    {actionNotif.sending ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الإرسال...</> : <><Bell className="w-4 h-4" /> إرسال الإشعار</>}
                  </Button>
                  <button type="button" onClick={() => setActionNotif(null)}
                    className="h-11 px-4 rounded-2xl border border-border text-sm font-bold hover:bg-secondary transition-colors">
                    تخطي
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ VENDOR DELETE CONFIRMATION MODAL ═══ */}
      <AnimatePresence>
        {vendorDeleteConfirm && vendorDetail && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 backdrop-blur-sm p-6">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="w-full max-w-sm bg-background rounded-3xl shadow-2xl p-6 flex flex-col gap-4" dir="rtl">
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-14 h-14 rounded-3xl bg-destructive/10 flex items-center justify-center">
                  <Trash2 className="w-7 h-7 text-destructive" />
                </div>
                <div>
                  <p className="font-black text-base">حذف التاجر نهائياً</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    هل أنت متأكد من حذف <span className="font-bold text-foreground">{vendorDetail.businessName}</span>؟
                    لا يمكن التراجع عن هذا الإجراء.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={confirmDeleteVendor}
                  className="flex-1 h-11 rounded-2xl bg-destructive text-destructive-foreground font-black text-sm flex items-center justify-center gap-1.5 hover:bg-destructive/90 transition-colors">
                  <Trash2 className="w-4 h-4" /> حذف نهائي
                </button>
                <button type="button" onClick={() => setVendorDeleteConfirm(false)}
                  className="flex-1 h-11 rounded-2xl border border-border font-black text-sm hover:bg-secondary transition-colors">
                  إلغاء
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin Image Lightbox */}
      <AdminImageLightbox key={adminLightboxSrc ?? ''} src={adminLightboxSrc} onClose={() => setAdminLightboxSrc(null)} />

      {/* ─── Custom Confirm / Alert Modal ───────────────────────────────────── */}
      <AnimatePresence>
        {confirmModal?.open && (
          <motion.div
            key="confirm-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[600] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4 sm:p-6"
            onClick={closeConfirm}>
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 40 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 40 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm bg-background rounded-3xl shadow-2xl border border-border overflow-hidden"
              dir="rtl">
              <div className="p-6 flex flex-col items-center gap-4 text-center">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 ${confirmModal.destructive ? 'bg-destructive/10' : confirmModal.alertOnly ? 'bg-green-500/10' : 'bg-primary/10'}`}>
                  {confirmModal.destructive
                    ? <AlertTriangle className="w-7 h-7 text-destructive" />
                    : confirmModal.alertOnly
                    ? <CheckCircle2 className="w-7 h-7 text-green-500" />
                    : <Info className="w-7 h-7 text-primary" />}
                </div>
                <div>
                  <p className="font-black text-base leading-snug">{confirmModal.title}</p>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{confirmModal.body}</p>
                </div>
              </div>
              <div className={`px-6 pb-6 flex gap-2.5 ${confirmModal.alertOnly ? 'justify-center' : ''}`}>
                <button type="button"
                  onClick={async () => {
                    closeConfirm();
                    if (confirmModal.onConfirm) await confirmModal.onConfirm();
                  }}
                  className={`flex-1 h-12 rounded-2xl font-black text-sm transition-all active:scale-95 ${confirmModal.alertOnly ? 'max-w-[140px]' : ''} ${confirmModal.destructive ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}>
                  {confirmModal.confirmLabel ?? 'تأكيد'}
                </button>
                {!confirmModal.alertOnly && (
                  <button type="button"
                    onClick={closeConfirm}
                    className="flex-1 h-12 rounded-2xl border border-border font-black text-sm hover:bg-secondary transition-all active:scale-95">
                    {confirmModal.cancelLabel ?? 'إلغاء'}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
