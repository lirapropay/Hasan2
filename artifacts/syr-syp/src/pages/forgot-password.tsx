import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'wouter';
import { useAuth } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AnimatedLogo } from '@/components/animated-logo';
import { Loader2, AlertCircle, CheckCircle2, ArrowRight, X, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const [emailExists, setEmailExists] = useState<boolean | null>(null);
  const [emailChecking, setEmailChecking] = useState(false);
  const [emailShimmer, setEmailShimmer] = useState(false);
  const [showNotRegisteredModal, setShowNotRegisteredModal] = useState(false);
  const emailCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittingRef = useRef(false);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setError('');
    if (emailExists === false) { setShowNotRegisteredModal(true); return; }
    setLoading(true);
    submittingRef.current = true;
    const { error: err } = await resetPassword(email.trim());
    submittingRef.current = false;
    setLoading(false);
    if (err) { setError('حدث خطأ، يرجى التحقق من البريد الإلكتروني'); return; }
    setDone(true);
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-5 py-8" dir="rtl">
      <style>{`
        @keyframes email-slide-in { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes shimmer-email { 0% { background-position: 200% center; } 100% { background-position: -200% center; } }
        .fp-email-shimmer {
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
                    لا يوجد حساب مرتبط بـ <span className="font-bold text-foreground">{email}</span>. لا يمكن إرسال رابط الاسترداد.
                  </p>
                </div>
                <Link href="/sign-up" className="w-full">
                  <Button className="w-full h-11 rounded-2xl font-bold text-white mt-1" style={{ background: '#D20073' }}>
                    إنشاء حساب جديد
                  </Button>
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="flex justify-center mb-8">
          <div className="rounded-2xl px-5 py-3 border border-border shadow-sm bg-card">
            <AnimatedLogo fontSize="clamp(1.1rem, 4vw, 1.4rem)" />
          </div>
        </div>

        {done ? (
          <div className="bg-card rounded-3xl p-8 shadow-sm border border-border text-center">
            <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-4" />
            <h2 className="text-lg font-black mb-2">تم إرسال رابط الاسترداد</h2>
            <p className="text-sm text-muted-foreground mb-6">
              تحقق من بريدك الإلكتروني واضغط على الرابط لإعادة تعيين كلمة المرور.
            </p>
            <Button variant="outline" className="w-full h-11 rounded-2xl gap-2" onClick={() => {
              try { sessionStorage.setItem('syp-auth-prefill-email', email.trim()); } catch {}
              window.location.href = '/sign-in';
            }}>
              <ArrowRight className="w-4 h-4" />
              العودة لتسجيل الدخول
            </Button>
          </div>
        ) : (
          <div className="bg-card rounded-3xl p-6 shadow-sm border border-border">
            <h1 className="text-xl font-black mb-1 text-center">استرداد كلمة المرور</h1>
            <p className="text-sm text-muted-foreground text-center mb-6">أدخل بريدك الإلكتروني وسنرسل لك رابط الاسترداد</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
                      <span dir="ltr" className="fp-email-shimmer">{email}</span>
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

              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button type="submit" disabled={loading}
                className="h-12 rounded-2xl font-bold bg-primary text-primary-foreground hover:bg-primary/90">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'إرسال رابط الاسترداد'}
              </Button>
            </form>

            <div className="mt-4 text-center">
              <Link href="/sign-in" className="text-sm text-muted-foreground underline hover:text-foreground transition-colors">
                العودة لتسجيل الدخول
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
