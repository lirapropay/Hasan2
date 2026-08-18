import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AnimatedLogo } from '@/components/animated-logo';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Check } from 'lucide-react';
import { motion } from 'framer-motion';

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

type Stage = 'loading' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordPage() {
  const [, navigate] = useLocation();
  const [stage, setStage] = useState<Stage>('loading');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { score, checks } = getPasswordStrength(password);

  // Supabase puts the recovery token in the URL hash and fires PASSWORD_RECOVERY
  // when the page loads. We listen for that event to confirm the link is valid.
  useEffect(() => {
    // Check if there's already a session (user came via the recovery link)
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setStage('ready');
        return;
      }
      // Otherwise wait for the auth state change event
    };
    void init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setStage('ready');
      }
    });

    // If no event fires within 5 seconds the link is invalid/expired
    const timeout = setTimeout(() => {
      setStage(prev => prev === 'loading' ? 'invalid' : prev);
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('كلمتا المرور غير متطابقتين'); return; }
    if (password.length < 6) { setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل'); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message === 'New password should be different from the old password.'
        ? 'كلمة المرور الجديدة يجب أن تكون مختلفة عن القديمة'
        : 'حدث خطأ، يرجى المحاولة مرة أخرى');
      return;
    }
    setStage('done');
    setTimeout(() => navigate('/sign-in'), 2500);
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-5 py-8" dir="rtl">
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

        <div className="bg-card rounded-3xl p-6 shadow-sm border border-border">
          {/* Loading */}
          {stage === 'loading' && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <Loader2 className="w-10 h-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">جاري التحقق من الرابط…</p>
            </div>
          )}

          {/* Invalid / expired link */}
          {stage === 'invalid' && (
            <div className="flex flex-col items-center gap-4 py-4 text-center">
              <AlertCircle className="w-14 h-14 text-destructive" />
              <h2 className="text-lg font-black">الرابط غير صالح أو منتهي</h2>
              <p className="text-sm text-muted-foreground">
                رابط استرداد كلمة المرور منتهي الصلاحية أو تم استخدامه مسبقاً. يرجى طلب رابط جديد.
              </p>
              <Button className="w-full h-11 rounded-2xl font-bold mt-2" onClick={() => navigate('/forgot-password')}>
                طلب رابط جديد
              </Button>
            </div>
          )}

          {/* Success */}
          {stage === 'done' && (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <CheckCircle2 className="w-14 h-14 text-green-500" />
              <h2 className="text-lg font-black">تم تغيير كلمة المرور</h2>
              <p className="text-sm text-muted-foreground">جاري تحويلك لصفحة تسجيل الدخول…</p>
            </div>
          )}

          {/* Ready — show the form */}
          {stage === 'ready' && (
            <>
              <h1 className="text-xl font-black mb-1 text-center">تعيين كلمة مرور جديدة</h1>
              <p className="text-sm text-muted-foreground text-center mb-6">
                أدخل كلمة المرور الجديدة وتأكيدها
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {/* Password */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-password" className="text-sm font-semibold">
                    كلمة المرور الجديدة
                  </Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور"
                      dir="ltr"
                      required
                      autoComplete="new-password"
                      className="h-11 rounded-xl pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Strength bar */}
                  {password.length > 0 && (
                    <div className="mt-1.5 flex flex-col gap-1.5">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map(i => (
                          <div
                            key={i}
                            className="h-1 flex-1 rounded-full transition-all duration-300"
                            style={{ background: i <= score ? STRENGTH_COLORS[score] : '#e5e7eb' }}
                          />
                        ))}
                      </div>
                      {score > 0 && (
                        <span className="text-xs font-semibold" style={{ color: STRENGTH_COLORS[score] }}>
                          {STRENGTH_LABELS[score]}
                        </span>
                      )}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mt-0.5">
                        {PASSWORD_REQS.map(r => (
                          <div key={r.key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Check
                              className="w-3 h-3 flex-shrink-0 transition-colors"
                              style={{ color: checks[r.key] ? '#22c55e' : '#d1d5db' }}
                            />
                            {r.label}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Confirm */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="confirm-password" className="text-sm font-semibold">
                    تأكيد كلمة المرور
                  </Label>
                  <Input
                    id="confirm-password"
                    type={showPass ? 'text' : 'password'}
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="أعد إدخال كلمة المرور"
                    dir="ltr"
                    required
                    autoComplete="new-password"
                    className={`h-11 rounded-xl ${
                      confirm.length > 0 && confirm !== password
                        ? 'border-destructive focus-visible:ring-destructive/30'
                        : confirm.length > 0 && confirm === password
                        ? 'border-green-500 focus-visible:ring-green-400'
                        : ''
                    }`}
                  />
                  {confirm.length > 0 && confirm !== password && (
                    <p className="text-xs text-destructive mt-0.5">كلمتا المرور غير متطابقتين</p>
                  )}
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading || password.length < 6 || password !== confirm}
                  className="h-12 rounded-2xl font-bold bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ كلمة المرور'}
                </Button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
