import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AnimatedLogo } from '@/components/animated-logo';
import { Eye, EyeOff, Loader2, AlertCircle, X, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function SignInPage() {
  const { signIn } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState(() => {
    try { const v = sessionStorage.getItem('syp-auth-prefill-email'); sessionStorage.removeItem('syp-auth-prefill-email'); return v ?? ''; } catch { return ''; }
  });
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailExists, setEmailExists] = useState<boolean | null>(null);
  const [emailChecking, setEmailChecking] = useState(false);
  const [emailShimmer, setEmailShimmer] = useState(false);
  const [showNotRegisteredModal, setShowNotRegisteredModal] = useState(false);
  const emailCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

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
        if (!exists) setShowNotRegisteredModal(true);
      }
    } catch { /* ignore */ }
    setEmailChecking(false);
  }, []);

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setEmailExists(null);
    setEmailShimmer(false);
    setShowNotRegisteredModal(false);
    if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
    emailCheckTimer.current = setTimeout(() => { void checkEmail(e.target.value); }, 700);
  };

  useEffect(() => {
    return () => { if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current); };
  }, []);

  useEffect(() => {
    setEmailShimmer(emailExists === true);
  }, [emailExists]);

  // Auto-focus password field when email is confirmed to exist
  useEffect(() => {
    if (emailExists === true) {
      setTimeout(() => { passwordRef.current?.focus(); }, 80);
    }
  }, [emailExists]);

  // Run check on mount if email was pre-filled from sign-up/forgot-password redirect
  useEffect(() => {
    if (email) { void checkEmail(email); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error: err } = await signIn(email.trim(), password);
      setLoading(false);
      if (err) {
        setError(emailExists === true ? 'كلمة المرور غير صحيحة' : 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
      } else {
        navigate('/app/home');
      }
    } catch {
      setLoading(false);
      setError('حدث خطأ في الاتصال، حاول مرة أخرى');
    }
  }

  function goToSignUp() {
    try { sessionStorage.setItem('syp-auth-prefill-email', email.trim()); } catch {}
    navigate('/sign-up');
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-5 py-8" dir="rtl">
      <style>{`
        @keyframes email-slide-in { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes shimmer-email { 0% { background-position: 200% center; } 100% { background-position: -200% center; } }
        .email-tw-shimmer {
          background: linear-gradient(90deg, #16a34a 20%, #4ade80 45%, #bbf7d0 55%, #4ade80 65%, #16a34a 80%);
          background-size: 400% 100%; -webkit-background-clip: text; background-clip: text;
          color: transparent !important;
          animation: email-slide-in 0.3s ease-out, shimmer-email 3.5s linear 0.3s infinite;
          font-size: 0.875rem; line-height: 1.25rem; letter-spacing: 0;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; max-width: 100%;
        }
      `}</style>

      {/* Email not registered modal */}
      <AnimatePresence>
        {showNotRegisteredModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-5"
            style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(6px)' }}
            onClick={() => setShowNotRegisteredModal(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-xs bg-card rounded-3xl p-6 shadow-2xl border border-border relative"
              onClick={e => e.stopPropagation()}
            >
              <button type="button" onClick={() => setShowNotRegisteredModal(false)}
                className="absolute top-4 left-4 w-7 h-7 rounded-full bg-secondary flex items-center justify-center hover:bg-secondary/80 transition-colors">
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
              <div className="flex flex-col items-center text-center gap-3 pt-1">
                <div className="w-14 h-14 rounded-2xl bg-orange-500/12 flex items-center justify-center">
                  <UserPlus className="w-8 h-8 text-orange-500" />
                </div>
                <div>
                  <h3 className="text-base font-black mb-1">البريد الإلكتروني غير مسجّل</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    لا يوجد حساب مرتبط بـ <span className="font-bold text-foreground">{email}</span>. هل تريد إنشاء حساب جديد؟
                  </p>
                </div>
                <Button
                  className="w-full h-11 rounded-2xl font-bold text-white mt-1"
                  style={{ background: '#D20073' }}
                  onClick={goToSignUp}
                >
                  إنشاء حساب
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
          <h1 className="text-xl font-black text-foreground mb-1 text-center">تسجيل الدخول</h1>
          <p className="text-sm text-muted-foreground text-center mb-6">مرحباً بعودتك إلى LiraPro</p>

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
                    <span dir="ltr" className="email-tw-shimmer">{email}</span>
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

            {/* Password — disabled until email verified */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className={`text-sm font-semibold transition-opacity ${emailExists !== true ? 'opacity-45' : ''}`}>
                كلمة المرور
              </Label>
              <div className="relative">
                <Input
                  ref={passwordRef}
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  required
                  disabled={emailExists !== true}
                  className={`h-11 rounded-xl pl-10 transition-opacity ${emailExists !== true ? 'opacity-45 cursor-not-allowed' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className={`absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-opacity ${emailExists !== true ? 'opacity-45' : ''}`}
                  tabIndex={-1}
                  disabled={emailExists !== true}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {emailExists !== true && email.length > 0 && !emailChecking && (
                <p className="text-[10px] text-muted-foreground">تحقق من البريد الإلكتروني أولاً لتفعيل هذا الحقل</p>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" disabled={loading}
              className="h-12 rounded-2xl font-bold bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'دخول'}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Link href="/forgot-password" className="text-sm font-semibold underline" style={{ color: 'hsl(var(--foreground) / 0.75)' }}>
              نسيت كلمة المرور؟
            </Link>
          </div>
        </div>

        <div className="mt-4 text-center">
          <span className="text-sm text-muted-foreground">ليس لديك حساب؟ </span>
          <Link href="/sign-up" className="text-sm font-bold text-primary underline">إنشاء حساب</Link>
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
