import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '@/context/app-context';
import { useTheme } from 'next-themes';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Globe, Hash, Moon, Sun, Lock, X, Eye, EyeOff, Bell, BellOff, Loader2, TrendingUp, MessageCircle, CheckCircle, MapPin, Store, Newspaper, Volume2, Bot } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useUser, useAuth } from '@/context/auth-context';
import { getAlertSoundEnabled, setAlertSoundEnabled, playAlertChime } from '@/hooks/use-alert-sound';

const NOTIF_PREFS_LIST = [
  { id: 'prices',       labelAr: 'تنبيهات الأسعار',            Icon: TrendingUp },
  { id: 'support',      labelAr: 'ردود الدعم الفني',            Icon: MessageCircle },
  { id: 'general',      labelAr: 'الإشعارات العامة والإعلانات', Icon: Bell },
  { id: 'news',         labelAr: 'تحديثات وأخبار المنصة',       Icon: Newspaper },
  { id: 'requests',     labelAr: 'قبول ورفض الطلبات',           Icon: CheckCircle },
  { id: 'account',      labelAr: 'أمان الحساب',                 Icon: Lock },
  { id: 'location',     labelAr: 'نشاطات حسب الموقع',           Icon: MapPin },
  { id: 'vendors',      labelAr: 'تحديثات المزودين',            Icon: Store },
];

export default function SettingsPage() {
  const { language, setLanguage, numberFormat, setNumberFormat, t } = useApp();
  const { theme, setTheme } = useTheme();
  const { user, isSignedIn } = useUser();
  const { resetPassword, getToken } = useAuth();
  const ar = language === 'ar';

  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem('syp-notif-prefs') ?? '{}') as Record<string, boolean>; } catch { return {}; }
  });

  // Sync notification prefs from server on mount
  useEffect(() => {
    if (!isSignedIn) return;
    getToken().then(tok => {
      if (!tok) return;
      return fetch('/api/user/prefs', { headers: { Authorization: `Bearer ${tok}` } })
        .then(r => r.ok ? r.json() as Promise<{ notificationPrefs?: Record<string, boolean> }> : null)
        .then(data => {
          if (data?.notificationPrefs && Object.keys(data.notificationPrefs).length > 0) {
            setNotifPrefs(data.notificationPrefs);
            localStorage.setItem('syp-notif-prefs', JSON.stringify(data.notificationPrefs));
          }
        });
    }).catch(() => {});
  }, [isSignedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleNotifPref = (id: string) => {
    const next = { ...notifPrefs, [id]: notifPrefs[id] === false ? true : !(notifPrefs[id] ?? true) };
    setNotifPrefs(next);
    localStorage.setItem('syp-notif-prefs', JSON.stringify(next));
    // Save to server
    getToken().then(tok => {
      if (!tok) return;
      return fetch('/api/user/prefs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ notificationPrefs: next }),
      });
    }).catch(() => {});
  };

  const [aiFloatEnabled, setAiFloatEnabled] = useState(() => {
    try { return localStorage.getItem('syp-ai-float-disabled') !== '1'; } catch { return true; }
  });
  const handleAiFloatToggle = (enabled: boolean) => {
    setAiFloatEnabled(enabled);
    try {
      if (enabled) localStorage.removeItem('syp-ai-float-disabled');
      else localStorage.setItem('syp-ai-float-disabled', '1');
    } catch {}
    window.dispatchEvent(new Event('syp-ai-float-changed'));
  };

  const [soundEnabled, setSoundEnabled] = useState(() => getAlertSoundEnabled());
  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setAlertSoundEnabled(next);
  };

  // Push notification state
  const [pushStatus, setPushStatus] = useState<'unknown' | 'unsupported' | 'denied' | 'enabled' | 'disabled'>('unknown');
  const [pushLoading, setPushLoading] = useState(false);

  const checkPushStatus = async () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('unsupported'); return;
    }
    if (Notification.permission === 'denied') { setPushStatus('denied'); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setPushStatus(sub ? 'enabled' : 'disabled');
    } catch { setPushStatus('disabled'); }
  };

  useEffect(() => { if (isSignedIn) void checkPushStatus(); }, [isSignedIn]);

  const enablePush = async () => {
    setPushLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setPushStatus('denied'); setPushLoading(false); return; }
      const [reg, keyRes] = await Promise.all([navigator.serviceWorker.ready, fetch('/api/push/vapid-public-key')]);
      const { publicKey } = await keyRes.json() as { publicKey: string };
      const pad = (b64: string) => b64.padEnd(b64.length + (4 - b64.length % 4) % 4, '=');
      const raw = atob(pad(publicKey.replace(/-/g, '+').replace(/_/g, '/')));
      const keyBytes = new Uint8Array(raw.length).map((_, i) => raw.charCodeAt(i));
      const existing = await reg.pushManager.getSubscription();
      if (existing) await existing.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes });
      const tok = await getToken();
      if (!tok) throw new Error('no token');
      const parsed = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ endpoint: parsed.endpoint, keys: { p256dh: parsed.keys.p256dh, auth: parsed.keys.auth } }),
      });
      setPushStatus('enabled');
    } catch { setPushStatus('disabled'); }
    setPushLoading(false);
  };

  const disablePush = async () => {
    setPushLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      const tok = await getToken();
      if (tok && endpoint) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({ endpoint }),
        });
      }
      setPushStatus('disabled');
    } catch { /* ignore */ }
    setPushLoading(false);
  };

  const [pwModal, setPwModal] = useState(false);
  const [pwStep, setPwStep] = useState<'request' | 'verify' | 'change'>('request');
  const [pwCode, setPwCode] = useState('');
  const [_pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwSent, setPwSent] = useState(false);
  const [showPwNew, setShowPwNew] = useState(false);
  const [showPwConfirm, setShowPwConfirm] = useState(false);

  const userEmail = user?.email ?? '';
  const isPasswordUser = isSignedIn && !user?.app_metadata?.provider?.includes('oauth');

  const resetPwModal = () => {
    setPwModal(false); setPwStep('request'); setPwCode('');
    setPwCurrent(''); setPwNew(''); setPwConfirm(''); setPwMsg(''); setPwSent(false);
  };

  const handleSendPwCode = async () => {
    if (!userEmail) return;
    setPwSent(true);
    setPwMsg('');
    const { error } = await resetPassword(userEmail);
    if (error) {
      setPwSent(false);
      const errMsg = error.message.toLowerCase();
      const arabicMsg = errMsg.includes('rate limit') || errMsg.includes('email rate')
        ? 'تم تجاوز الحد المسموح لإرسال البريد الإلكتروني، يرجى الانتظار قليلاً والمحاولة مجدداً'
        : errMsg.includes('user not found')
        ? 'البريد الإلكتروني غير مسجّل'
        : errMsg.includes('invalid email')
        ? 'البريد الإلكتروني غير صحيح'
        : 'حدث خطأ، يرجى المحاولة مجدداً';
      setPwMsg(ar ? arabicMsg : error.message);
    } else {
      setPwMsg(ar
        ? 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني ✓'
        : 'Password reset link sent to your email ✓');
      setTimeout(resetPwModal, 4000);
    }
  };

  const handleVerifyPwCode = () => {
    if (pwCode.length < 4) { setPwMsg(ar ? 'أدخل الرمز' : 'Enter the code'); return; }
    setPwStep('change'); setPwMsg('');
  };

  const handleSaveNewPassword = () => {
    if (pwNew.length < 8) { setPwMsg(ar ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' : 'Password must be at least 8 characters'); return; }
    if (pwNew !== pwConfirm) { setPwMsg(ar ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match'); return; }
    setPwMsg(ar ? 'تم تغيير كلمة المرور بنجاح' : 'Password changed successfully');
    setTimeout(resetPwModal, 1800);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 pb-10"
    >
      <h2 className="text-xl font-bold">{t('settings')}</h2>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            {t('language')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <button type="button"
              onClick={() => setLanguage('ar')}
              className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-all ${
                language === 'ar'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              العربية
            </button>
            <button type="button"
              onClick={() => setLanguage('en')}
              className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-all ${
                language === 'en'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              English
            </button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Hash className="w-5 h-5 text-primary" />
            {t('numberFormat')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <button type="button"
              onClick={() => setNumberFormat('arabic')}
              className={`flex-1 py-3 px-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                numberFormat === 'arabic'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              <span className="text-xl font-black tracking-widest leading-none">٣٢١</span>
              <span className="text-[10px] font-bold opacity-80">{t('arabicNums')}</span>
            </button>
            <button type="button"
              onClick={() => setNumberFormat('english')}
              className={`flex-1 py-3 px-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                numberFormat === 'english'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              <span className="text-xl font-black tracking-widest leading-none">321</span>
              <span className="text-[10px] font-bold opacity-80">{t('englishNums')}</span>
            </button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            {theme === 'dark' ? <Moon className="w-5 h-5 text-primary" /> : <Sun className="w-5 h-5 text-primary" />}
            {theme === 'dark' ? t('darkMode') : t('lightMode')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <button type="button"
              onClick={() => setTheme('light')}
              className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-all flex items-center justify-center gap-2 ${
                theme === 'light'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              <Sun className="w-4 h-4" /> {t('lightMode')}
            </button>
            <button type="button"
              onClick={() => setTheme('dark')}
              className={`flex-1 py-3 rounded-xl font-bold text-sm border-2 transition-all flex items-center justify-center gap-2 ${
                theme === 'dark'
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-background text-foreground border-border hover:border-primary/50'
              }`}
            >
              <Moon className="w-4 h-4" /> {t('darkMode')}
            </button>
          </div>
        </CardContent>
      </Card>

      {isPasswordUser && (
        <Card className="border-border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary" />
              {ar ? 'كلمة المرور' : 'Password'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-foreground/70 dark:text-white mb-3" dir="ltr">{userEmail}</p>
            <Button
              variant="outline"
              className="w-full border-2 border-primary text-primary dark:border-primary/60 dark:text-foreground hover:bg-primary/5 dark:hover:bg-primary/10 font-bold"
              onClick={() => { setPwModal(true); setPwStep('request'); setPwSent(false); }}
            >
              {ar ? 'تغيير كلمة المرور' : 'Change Password'}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            {ar ? 'إعدادات الإشعارات' : 'Notification Settings'}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-0 px-4 pb-2">
          {NOTIF_PREFS_LIST.map((pref) => {
            const isOn = notifPrefs[pref.id] !== false;
            return (
              <div
                key={pref.id}
                className="flex items-center justify-between py-3 border-b border-border/50"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <pref.Icon className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-sm font-medium truncate">{pref.labelAr}</span>
                </div>
                <button type="button"
                  onClick={() => toggleNotifPref(pref.id)}
                  className={`relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200 ${isOn ? 'bg-primary' : 'bg-border'}`}
                >
                  <motion.div
                    className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm"
                    animate={{ left: isOn ? '1.375rem' : '0.125rem' }}
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                </button>
              </div>
            );
          })}
          {/* Push notification toggle row */}
          {isSignedIn && pushStatus !== 'unknown' && pushStatus !== 'unsupported' && (
            <div className="flex items-center justify-between py-3 border-b border-border/50">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                {pushStatus === 'enabled'
                  ? <Bell className="w-4 h-4 text-primary flex-shrink-0" />
                  : <BellOff className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium truncate">{ar ? 'إشعارات الجهاز' : 'Device Notifications'}</span>
                  {pushStatus === 'denied' && (
                    <span className="text-xs text-destructive/70">{ar ? 'محجوبة من المتصفح' : 'Blocked by browser'}</span>
                  )}
                </div>
              </div>
              {pushStatus === 'denied' ? (
                <span className="text-xs text-destructive/70 font-medium flex-shrink-0">محجوبة</span>
              ) : pushLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground flex-shrink-0" />
              ) : (
                <button
                  type="button"
                  onClick={pushStatus === 'enabled' ? disablePush : enablePush}
                  className={`relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200 ${pushStatus === 'enabled' ? 'bg-primary' : 'bg-border'}`}
                >
                  <motion.div
                    className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm"
                    animate={{ left: pushStatus === 'enabled' ? '1.375rem' : '0.125rem' }}
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                </button>
              )}
            </div>
          )}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <Volume2 className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="text-sm font-medium truncate">
                {ar ? 'صوت تنبيهات الأسعار' : 'Price alert sound'}
              </span>
              {soundEnabled && (
                <button type="button"
                  onClick={() => playAlertChime()}
                  className="text-xs text-primary/70 hover:text-primary border border-primary/30 hover:border-primary/60 rounded-full px-2 py-0.5 transition-colors duration-150 flex-shrink-0"
                  title={ar ? 'معاينة الصوت' : 'Preview sound'}
                >
                  {ar ? 'تجربة' : 'Test'}
                </button>
              )}
            </div>
            <button type="button"
              onClick={toggleSound}
              className={`relative w-11 h-6 rounded-full flex-shrink-0 transition-colors duration-200 ${soundEnabled ? 'bg-primary' : 'bg-border'}`}
            >
              <motion.div
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm"
                animate={{ left: soundEnabled ? '1.375rem' : '0.125rem' }}
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
              />
            </button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            {ar ? 'المساعد الذكي العائم' : 'Floating AI Assistant'}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-0 px-4 pb-2">
          {[
            {
              label: ar ? 'تفعيل' : 'Enable',
              desc: ar ? 'يظهر زر المساعد الذكي العائم على الشاشة مع اللوحة الجانبية عند إغلاقه' : 'Shows the floating AI button on screen',
              value: true,
            },
            {
              label: ar ? 'تعطيل' : 'Disable',
              desc: ar ? 'يختفي زر المساعد الذكي العائم واللوحة الجانبية نهائياً' : 'Hides the floating AI button completely',
              value: false,
            },
          ].map(opt => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => handleAiFloatToggle(opt.value)}
              className={`flex items-center gap-3 py-3.5 border-b border-border/50 last:border-0 text-right w-full transition-colors`}
            >
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${aiFloatEnabled === opt.value ? 'border-primary bg-primary' : 'border-muted-foreground'}`}>
                {aiFloatEnabled === opt.value && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
              <div className="flex flex-col items-start gap-0.5">
                <span className={`text-sm font-bold ${aiFloatEnabled === opt.value ? 'text-primary' : 'text-foreground'}`}>{opt.label}</span>
                <span className="text-xs text-muted-foreground leading-relaxed">{opt.desc}</span>
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-foreground/60 dark:text-white/60 mt-2">LiraPro v1.0.0</p>

      {/* Password Change Modal */}
      {createPortal(
      <AnimatePresence>
        {pwModal && (
          <>
            <motion.div key="pw-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[999] bg-black/50" onClick={resetPwModal} />
            <motion.div key="pw-sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-[1000] bg-background dark:bg-card border-t border-border rounded-t-3xl overflow-y-auto"
              style={{ maxHeight: 'calc(100dvh - 32px)', overscrollBehavior: 'contain' }}>
              <div className="p-6 pb-16 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <button type="button" onClick={resetPwModal} className="p-1 rounded-full hover:bg-secondary transition-colors">
                    <X className="w-5 h-5 text-foreground" />
                  </button>
                  <h3 className="font-bold text-foreground text-base">{ar ? 'تغيير كلمة المرور' : 'Change Password'}</h3>
                  <div className="w-7" />
                </div>
                {pwStep === 'request' && (
                  <>
                    <p className="text-sm text-foreground/70 text-center">
                      {ar ? 'سيتم إرسال رابط إعادة تعيين كلمة المرور إلى:' : 'A password reset link will be sent to:'}
                    </p>
                    <p className="text-sm font-bold text-center text-foreground bg-secondary rounded-xl py-2 px-3" dir="ltr">{userEmail}</p>
                    {pwMsg && <p className="text-xs text-center text-green-600 dark:text-green-400 font-medium">{pwMsg}</p>}
                    <Button onClick={handleSendPwCode} disabled={pwSent} className="h-12 font-bold">
                      {ar ? 'إرسال الرابط' : 'Send Link'}
                    </Button>
                  </>
                )}

                {pwStep === 'verify' && (
                  <>
                    <p className="text-sm text-foreground/70 text-center">
                      {ar ? 'أدخل رمز التحقق المرسل إلى بريدك' : 'Enter the code sent to your email'}
                    </p>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={pwCode}
                      onChange={e => setPwCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={ar ? 'رمز التحقق' : 'Verification code'}
                      dir="ltr"
                      className="h-12 text-center text-2xl tracking-[0.4em] text-foreground bg-background border-border" />
                    {pwMsg && <p className="text-xs text-center text-destructive font-medium">{pwMsg}</p>}
                    <Button onClick={handleVerifyPwCode} className="h-12 font-bold">{ar ? 'تأكيد الرمز' : 'Verify Code'}</Button>
                  </>
                )}

                {pwStep === 'change' && (
                  <>
                    <p className="text-sm text-foreground/70 text-center">
                      {ar ? 'أدخل كلمة المرور الجديدة' : 'Enter your new password'}
                    </p>
                    <div className="relative">
                      <Input
                        type={showPwNew ? 'text' : 'password'}
                        value={pwNew}
                        onChange={e => setPwNew(e.target.value)}
                        placeholder={ar ? 'كلمة المرور الجديدة (8+ أحرف)' : 'New password (8+ chars)'}
                        dir="ltr"
                        className="h-12 pr-10 text-foreground bg-background border-border" />
                      <button type="button" onClick={() => setShowPwNew(s => !s)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/50 hover:text-foreground transition-colors">
                        {showPwNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        type={showPwConfirm ? 'text' : 'password'}
                        value={pwConfirm}
                        onChange={e => setPwConfirm(e.target.value)}
                        placeholder={ar ? 'تأكيد كلمة المرور' : 'Confirm password'}
                        dir="ltr"
                        className="h-12 pr-10 text-foreground bg-background border-border" />
                      <button type="button" onClick={() => setShowPwConfirm(s => !s)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/50 hover:text-foreground transition-colors">
                        {showPwConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {pwMsg && (
                      <p className={`text-xs text-center font-medium ${pwMsg.includes('نجاح') || pwMsg.includes('success') ? 'text-green-600 dark:text-green-400' : 'text-destructive'}`}>
                        {pwMsg}
                      </p>
                    )}
                    <Button onClick={handleSaveNewPassword} className="h-12 font-bold">
                      {ar ? 'تأكيد التغيير' : 'Confirm Change'}
                    </Button>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>,
      document.body)}
    </motion.div>
  );
}
