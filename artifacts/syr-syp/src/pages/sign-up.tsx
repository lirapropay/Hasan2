import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AnimatedLogo } from '@/components/animated-logo';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

function getPasswordStrength(pw: string) {
  const checks = {
    length: pw.length >= 6,
    upper: /[A-Z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[!@#$%^&*()\-_=+[\]{};:'",.<>?/\\|`~]/.test(pw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { score, checks };
}

const STRENGTH_LABELS = ['', 'ضعيفة جداً', 'متوسطة', 'جيدة', 'قوية جداً'];
const STRENGTH_COLORS = ['', '#ef4444', '#f59e0b', '#84cc16', '#22c55e'];

const PASSWORD_REQS = [
  { key: 'length', label: '6 أحرف على الأقل' },
  { key: 'upper', label: 'حرف كبير (A-Z)' },
  { key: 'number', label: 'أرقام (0-9)' },
  { key: 'symbol', label: 'رموز (!@#$...)' },
] as const;

export default function SignUpPage() {
  const { signUp } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState(() => {
    try { const v = sessionStorage.getItem('syp-auth-prefill-email'); sessionStorage.removeItem('syp-auth-prefill-email'); return v ?? ''; } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(() => {
    try { return localStorage.getItem('syp-privacy-accepted') === 'true'; } catch { return false; }
  });
  const submittingRef = useRef(false);

  // Email exists check
  const [emailExists, setEmailExists] = useState<boolean | null>(null);
  const [emailChecking, setEmailChecking] = useState(false);
  const [emailShimmer, setEmailShimmer] = useState(false);
  const [showExistsModal, setShowExistsModal] = useState(false);
  const emailCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkEmail = useCallback(async (val: string) => {
    const trimmed = val.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[a-zA-Z]{3,}$/.test(trimmed)) {
      setEmailExists(null); return;
    }
    setEmailChecking(true);
    try {
      const res = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      if (res.ok) {
        const { exists } = await res.json() as { exists: boolean };
        setEmailExists(exists);
        if (exists) setShowExistsModal(true);
      }
    } catch { /* ignore */ }
    setEmailChecking(false);
  }, []);

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setEmailExists(null);
    setEmailShimmer(false);
    setShowExistsModal(false);
    if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
    emailCheckTimer.current = setTimeout(() => { void checkEmail(e.target.value); }, 700);
  };

  useEffect(() => {
    return () => { if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current); };
  }, []);

  useEffect(() => {
    setEmailShimmer(emailExists === true);
  }, [emailExists]);

  // Run check on mount if email was pre-filled
  useEffect(() => {
    if (email) { void checkEmail(email); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { score, checks } = getPasswordStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setError('');
    if (emailExists === true) { setShowExistsModal(true); return; }
    if (password !== confirm) { setError('كلمتا المرور غير متطابقتين'); return; }
    if (password.length < 6) { setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل'); return; }
    if (!privacyAccepted) { setError('يرجى الموافقة على سياسة الخصوصية وشروط الاستخدام'); return; }
    setLoading(true);
    submittingRef.current = true;
    try {
      const { error: err } = await signUp(email.trim(), password);
      submittingRef.current = false;
      setLoading(false);
      if (err) {
        if (err.message.includes('already registered')) {
          setEmailExists(true); setEmailShimmer(true); setShowExistsModal(true);
        } else {
          setError(err.message);
        }
        return;
      }
      setDone(true);
    } catch {
      submittingRef.current = false;
      setLoading(false);
      setError('حدث خطأ في الاتصال، حاول مرة أخرى');
    }
  }

  function goToSignIn() {
    try { sessionStorage.setItem('syp-auth-prefill-email', email.trim()); } catch {}
    navigate('/sign-in');
  }

  if (done) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-5 py-8" dir="rtl">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm bg-card rounded-3xl p-8 shadow-sm border border-border text-center"
        >
          <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-black mb-2">تم إنشاء حسابك!</h2>
          <p className="text-sm text-muted-foreground mb-6">
            أرسلنا رابط تأكيد إلى <strong>{email}</strong>. يرجى تفقّد بريدك الإلكتروني وتأكيد الحساب.
          </p>
          <Button className="w-full h-11 rounded-2xl font-bold text-white" style={{ background: '#D20073' }} onClick={() => {
            try { sessionStorage.setItem('syp-auth-prefill-email', email.trim()); } catch {}
            navigate('/sign-in');
          }}>
            الذهاب لتسجيل الدخول
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-5 py-8" dir="rtl">
      <style>{`
        @keyframes email-slide-in { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes shimmer-email { 0% { background-position: 200% center; } 100% { background-position: -200% center; } }
        .su-email-shimmer {
          background: linear-gradient(90deg, #16a34a 20%, #4ade80 45%, #bbf7d0 55%, #4ade80 65%, #16a34a 80%);
          background-size: 400% 100%; -webkit-background-clip: text; background-clip: text;
          color: transparent !important;
          animation: email-slide-in 0.3s ease-out, shimmer-email 3.5s linear 0.3s infinite;
          font-size: 0.875rem; line-height: 1.25rem; letter-spacing: 0;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; max-width: 100%;
        }
      `}</style>

      {/* Already registered modal */}
      <AnimatePresence>
        {showExistsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-5"
            style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(6px)' }}
            onClick={() => setShowExistsModal(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-xs bg-card rounded-3xl p-6 shadow-2xl border border-border relative"
              onClick={e => e.stopPropagation()}
            >
              <button type="button" onClick={() => setShowExistsModal(false)}
                className="absolute top-4 left-4 w-7 h-7 rounded-full bg-secondary flex items-center justify-center hover:bg-secondary/80 transition-colors">
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
              <div className="flex flex-col items-center text-center gap-3 pt-1">
                <div className="w-14 h-14 rounded-2xl bg-green-500/12 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-500" />
                </div>
                <div>
                  <h3 className="text-base font-black mb-1">هذا الحساب مسجّل بالفعل</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    البريد الإلكتروني <span className="font-bold text-foreground">{email}</span> مرتبط بحساب موجود مسبقاً.
                  </p>
                </div>
                <Button
                  className="w-full h-11 rounded-2xl font-bold text-white mt-1"
                  style={{ background: '#D20073' }}
                  onClick={goToSignIn}
                >
                  الذهاب إلى تسجيل الدخول
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        <div className="flex justify-center mb-8">
          <div className="rounded-2xl px-5 py-3 border border-border shadow-sm bg-card">
            <AnimatedLogo fontSize="clamp(1.1rem, 4vw, 1.4rem)" />
          </div>
        </div>

        <div className="bg-card rounded-3xl p-6 shadow-sm border border-border">
          <h1 className="text-xl font-black text-foreground mb-1 text-center">إنشاء حساب جديد</h1>
          <p className="text-sm text-muted-foreground text-center mb-6">انضم إلى LiraPro مجاناً</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="text-sm font-semibold">البريد الإلكتروني</Label>
              <div className="relative">
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="example@email.com"
                  dir="ltr"
                  required
                  autoComplete="off"
                  className={`h-11 rounded-xl transition-all pr-9 ${emailExists === true ? 'border-green-500 focus-visible:ring-green-400' : ''}`}
                  style={
                    emailShimmer
                      ? { color: 'transparent', caretColor: '#22c55e', borderColor: '#16a34a', WebkitTextFillColor: 'transparent' }
                      : emailExists === true ? { borderColor: '#16a34a' } : {}
                  }
                />
                {emailShimmer && (
                  <div className="absolute inset-y-0 left-0 right-9 flex items-center pointer-events-none overflow-hidden" style={{ paddingLeft: '12px' }}>
                    <span dir="ltr" className="su-email-shimmer">{email}</span>
                  </div>
                )}
                {emailChecking && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                  </div>
                )}
                {emailExists === true && !emailChecking && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                      <circle cx="8" cy="8" r="8" fill="#16a34a" opacity="0.2"/>
                      <path d="M4.5 8.5L6.5 10.5L11.5 5.5" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                )}
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-sm font-semibold">كلمة المرور</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="ادخل 6 أحرف على الأقل"
                  dir="ltr"
                  required
                  className="h-11 rounded-xl pl-10"
                />
                <button type="button" onClick={() => setShowPass(v => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" tabIndex={-1}>
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {password.length > 0 && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2 mt-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="h-1.5 flex-1 rounded-full transition-all duration-300"
                        style={i <= score ? { background: STRENGTH_COLORS[score] } : { background: 'var(--border)' }} />
                    ))}
                  </div>
                  <p className="text-[10px] font-bold" style={{ color: score > 0 ? STRENGTH_COLORS[score] : 'var(--muted-foreground)' }}>
                    {score > 0 ? STRENGTH_LABELS[score] : ''}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PASSWORD_REQS.map(req => (
                      <div key={req.key} className="flex items-center gap-1.5">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                          checks[req.key] ? 'bg-green-500' : 'border border-border bg-background'
                        }`}>
                          {checks[req.key] && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                        </div>
                        <span className={`text-[10px] transition-colors ${
                          checks[req.key] ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'
                        }`}>{req.label}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>

            {/* Confirm password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirm" className="text-sm font-semibold">تأكيد كلمة المرور</Label>
              <Input
                id="confirm"
                type={showPass ? 'text' : 'password'}
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                dir="ltr"
                required
                className="h-11 rounded-xl"
              />
            </div>

            {/* Privacy consent */}
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <div className="relative flex-shrink-0 mt-0.5">
                <input type="checkbox" className="sr-only" checked={privacyAccepted}
                  onChange={e => {
                    setPrivacyAccepted(e.target.checked);
                    try { localStorage.setItem('syp-privacy-accepted', e.target.checked ? 'true' : 'false'); } catch {}
                  }} />
                <div className="w-[18px] h-[18px] rounded border-2 flex items-center justify-center transition-colors pointer-events-none"
                  style={{ borderColor: privacyAccepted ? '#16a34a' : '#bbb', background: privacyAccepted ? '#16a34a' : 'transparent' }}>
                  {privacyAccepted && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </div>
              </div>
              <span className="text-[11px] text-muted-foreground leading-relaxed">
                بالمتابعة، فإنك توافق على شروط الاستخدام و{' '}
                <button type="button" onClick={e => { e.stopPropagation(); navigate('/privacy-policy'); }}
                  className="font-bold underline" style={{ color: '#16a34a' }}>
                  سياسة الخصوصية
                </button>
              </span>
            </label>

            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" disabled={loading || !privacyAccepted}
              className="h-12 rounded-2xl font-bold text-white" style={{ background: '#D20073' }}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'إنشاء حساب'}
            </Button>
          </form>
        </div>

        <div className="mt-4 text-center">
          <span className="text-sm text-muted-foreground">لديك حساب بالفعل؟ </span>
          <Link href="/sign-in" className="text-sm font-bold text-primary underline">تسجيل الدخول</Link>
        </div>
        <div className="mt-3 text-center">
          <Link href="/app/home" className="text-sm font-semibold underline" style={{ color: 'hsl(var(--foreground) / 0.65)' }}>
            المتابعة كضيف
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
