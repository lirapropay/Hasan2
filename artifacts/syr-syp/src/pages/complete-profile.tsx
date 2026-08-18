import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'wouter';
import { useUser } from '@/context/auth-context';
import { useGetProfile, useUpdateProfile } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
} from '@/components/ui/form';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { AnimatedLogo } from '@/components/animated-logo';
import {
  User, MapPin, Phone, ChevronLeft, CheckCircle2, Loader2, Sparkles, X, Check,
} from 'lucide-react';
import { toast } from 'sonner';

/* ── Schema ────────────────────────────────────────────────────────── */
const profileSchema = z.object({
  firstName:   z.string().min(2, 'الاسم الأول مطلوب'),
  fatherName:  z.string().min(2, 'اسم الأب مطلوب'),
  lastName:    z.string().min(2, 'اللقب مطلوب'),
  phone:       z.string().min(9, 'رقم الهاتف مطلوب'),
  birthDate:   z.string().min(8, 'تاريخ الميلاد مطلوب'),
  gender:      z.string().min(1, 'الجنس مطلوب'),
  governorate: z.string().min(1, 'المحافظة مطلوبة'),
  city:        z.string().min(1, 'المدينة مطلوبة'),
  address:     z.string().min(1, 'العنوان مطلوب'),
});
type ProfileFormValues = z.infer<typeof profileSchema>;

/* ── Steps config ──────────────────────────────────────────────────── */
const STEPS = [
  {
    id: 0,
    label: 'الهوية',
    icon: User,
    title: 'الهوية الشخصية',
    subtitle: 'أدخل اسمك الثلاثي كما يظهر في الوثائق الرسمية',
    fields: ['firstName', 'fatherName', 'lastName'] as const,
    color: 'from-primary to-primary/80',
  },
  {
    id: 1,
    label: 'التواصل',
    icon: Phone,
    title: 'بيانات التواصل',
    subtitle: 'معلوماتك الشخصية للتحقق من الحساب',
    fields: ['phone', 'birthDate', 'gender'] as const,
    color: 'from-blue-600 to-blue-500',
  },
  {
    id: 2,
    label: 'الموقع',
    icon: MapPin,
    title: 'الموقع الجغرافي',
    subtitle: 'حدد موقعك لعرض الأسعار القريبة منك',
    fields: ['governorate', 'city', 'address'] as const,
    color: 'from-violet-600 to-violet-500',
  },
] as const;

const GOVERNORATES = [
  'إدلب','دمشق','ريف دمشق','حلب','حمص','حماة',
  'اللاذقية','طرطوس','دير الزور','الرقة','الحسكة',
  'درعا','السويداء','القنيطرة',
];

const STEP_COLORS = [
  { bg: 'bg-primary', ring: 'ring-primary/30', text: 'text-primary' },
  { bg: 'bg-blue-600', ring: 'ring-blue-500/30', text: 'text-blue-600' },
  { bg: 'bg-violet-600', ring: 'ring-violet-500/30', text: 'text-violet-600' },
];

/* ── Slide variants ────────────────────────────────────────────────── */
const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? '60%' : '-60%', opacity: 0 }),
  center:                 { x: 0, opacity: 1 },
  exit:  (dir: number) => ({ x: dir > 0 ? '-60%' : '60%', opacity: 0 }),
};

/* ─────────────────────────────────────────────────────────────────── */
export default function CompleteProfilePage() {
  const { isSignedIn, isLoaded, user } = useUser();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [govModalOpen, setGovModalOpen] = useState(false);
  const updateProfile = useUpdateProfile();

  const { data: profile, isLoading: loadingProfile } = useGetProfile({
    query: { queryKey: ['profile', user?.id], enabled: !!isSignedIn, refetchOnWindowFocus: false },
  });

  const [step, setStep]     = useState(0);
  const [dir,  setDir]      = useState(1);
  const [done, setDone]     = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '', fatherName: '', lastName: '',
      phone: '', birthDate: '', gender: '',
      governorate: '', city: '', address: '',
    },
  });

  /* Pre-fill from existing profile or Supabase metadata */
  useEffect(() => {
    if (profile) {
      form.reset({
        firstName:   (profile as unknown as Record<string,string>).firstName   ?? user?.user_metadata?.first_name  ?? '',
        fatherName:  (profile as unknown as Record<string,string>).fatherName  ?? '',
        lastName:    (profile as unknown as Record<string,string>).lastName    ?? user?.user_metadata?.last_name   ?? '',
        phone:       (profile as unknown as Record<string,string>).phone       ?? '',
        birthDate:   (profile as unknown as Record<string,string>).birthDate   ?? '',
        gender:      (profile as unknown as Record<string,string>).gender      ?? '',
        governorate: (profile as unknown as Record<string,string>).governorate ?? '',
        city:        (profile as unknown as Record<string,string>).city        ?? '',
        address:     (profile as unknown as Record<string,string>).address     ?? '',
      });
    } else if (user) {
      form.reset({
        firstName: user.user_metadata?.first_name ?? '',
        lastName:  user.user_metadata?.last_name  ?? '',
      });
    }
  }, [profile, user, form]);

  /* If profile already complete, send to home */
  useEffect(() => {
    if (!isLoaded || loadingProfile) return;
    if (!isSignedIn) { navigate('/sign-in'); return; }
    const p = profile as unknown as { profileCompleted?: boolean } | undefined;
    if (p?.profileCompleted) navigate('/app/home');
  }, [isLoaded, loadingProfile, isSignedIn, profile, navigate]);

  /* ── Step navigation ─────────────────────────────────────────────── */
  async function goNext() {
    const currentStep = STEPS[step]!;
    const valid = await form.trigger(currentStep.fields as unknown as (keyof ProfileFormValues)[]);
    if (!valid) return;
    if (step < STEPS.length - 1) {
      setDir(1); setStep(s => s + 1);
    } else {
      await form.handleSubmit(onSubmit)();
    }
  }

  function goBack() {
    if (step > 0) { setDir(-1); setStep(s => s - 1); }
  }

  /* ── Submit ──────────────────────────────────────────────────────── */
  const onSubmit = (data: ProfileFormValues) => {
    updateProfile.mutate({ data }, {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ['profile'] });
        void queryClient.invalidateQueries({ queryKey: ['greeting-profile'] });
        setDone(true);
        setTimeout(() => navigate('/app/home'), 5000);
      },
      onError: () => {
        toast.error('حدث خطأ أثناء حفظ البيانات، حاول مرة أخرى');
      },
    });
  };

  /* ── Loading state ───────────────────────────────────────────────── */
  if (!isLoaded || loadingProfile) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center" dir="rtl">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  /* ── Done state ──────────────────────────────────────────────────── */
  if (done) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center" dir="rtl">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
          className="flex flex-col items-center gap-4 text-center px-6"
        >
          <motion.div
            initial={{ scale: 0 }} animate={{ scale: 1 }}
            transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 20 }}
            className="w-20 h-20 rounded-full bg-green-500/15 flex items-center justify-center"
          >
            <CheckCircle2 className="w-10 h-10 text-green-500" />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <h2 className="text-xl font-black mb-1">تم إكمال ملفك الشخصي!</h2>
            <p className="text-sm text-muted-foreground">جارٍ توجيهك للصفحة الرئيسية…</p>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  const currentStep = STEPS[step]!;
  const StepIcon = currentStep.icon;
  const colors = STEP_COLORS[step]!;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background" dir="rtl">

      {/* ── Gradient Header ──────────────────────────────────────────── */}
      <div className={`bg-gradient-to-br ${currentStep.color} transition-all duration-500 px-5 pt-10 pb-6 relative overflow-hidden flex-shrink-0`}>
        {/* Decorative blobs */}
        <div className="absolute top-0 left-0 w-48 h-48 bg-white/10 rounded-full blur-3xl -ml-16 -mt-16 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-8 -mb-8 pointer-events-none" />

        {/* Logo */}
        <div className="relative z-10 flex justify-center mb-5">
          <div className="rounded-xl px-4 py-2 bg-white/15 border border-white/25">
            <span style={{ fontFamily: "'Orbitron', sans-serif", fontWeight: 900, fontSize: '1.2rem', color: 'white', letterSpacing: '0.03em' }}>
              LiraPro
            </span>
          </div>
        </div>

        {/* Step icon + title */}
        <div className="relative z-10 text-center mb-5">
          <motion.div
            key={step}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center mx-auto mb-3"
          >
            <StepIcon className="w-6 h-6 text-white" />
          </motion.div>
          <motion.h1
            key={`title-${step}`}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            className="text-lg font-black text-white mb-1"
          >
            {currentStep.title}
          </motion.h1>
          <motion.p
            key={`sub-${step}`}
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}
            className="text-xs text-white/75 leading-relaxed px-4"
          >
            {currentStep.subtitle}
          </motion.p>
        </div>

        {/* Step dots progress */}
        <div className="relative z-10 flex items-center justify-center gap-0">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center">
              <motion.div
                animate={{ scale: i === step ? 1.1 : 1 }}
                className={`flex flex-col items-center gap-1 px-3`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border-2 transition-all duration-300 ${
                  i < step
                    ? 'bg-white text-primary border-white'
                    : i === step
                      ? 'bg-white/25 text-white border-white'
                      : 'bg-white/10 text-white/50 border-white/25'
                }`}>
                  {i < step ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span className={`text-[9px] font-bold whitespace-nowrap transition-colors ${i <= step ? 'text-white' : 'text-white/45'}`}>
                  {s.label}
                </span>
              </motion.div>
              {i < STEPS.length - 1 && (
                <div className="w-8 h-0.5 mb-3.5 rounded-full transition-all duration-500"
                  style={{ background: i < step ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.2)' }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Form Body ────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <Form {...form}>
            <form onSubmit={e => { e.preventDefault(); void goNext(); }}>
              <div className="relative" style={{ minHeight: 260 }}>
                <AnimatePresence custom={dir} mode="wait">
                  <motion.div
                    key={step}
                    custom={dir}
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col gap-3.5"
                  >
                    {/* ── Step 0: الهوية ──────────────────────────── */}
                    {step === 0 && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <FormField control={form.control} name="firstName" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">الاسم الأول <span className="text-destructive">*</span></FormLabel>
                              <FormControl>
                                <Input {...field} className="h-11 rounded-xl" placeholder="محمد" autoComplete="given-name" />
                              </FormControl>
                              <FormMessage className="text-[10px]" />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="fatherName" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">اسم الأب <span className="text-destructive">*</span></FormLabel>
                              <FormControl>
                                <Input {...field} className="h-11 rounded-xl" placeholder="أحمد" />
                              </FormControl>
                              <FormMessage className="text-[10px]" />
                            </FormItem>
                          )} />
                        </div>
                        <FormField control={form.control} name="lastName" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">اللقب <span className="text-destructive">*</span></FormLabel>
                            <FormControl>
                              <Input {...field} className="h-11 rounded-xl" placeholder="العائلة" autoComplete="family-name" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )} />
                        <div className="mt-1 p-3 rounded-xl bg-primary/6 border border-primary/15 flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            يُستخدم اسمك للتعريف بك داخل المنصة، ولضمان تأهلك للميزات المستقبيلة التي سيتم طرحها قريباً.
                          </p>
                        </div>
                      </>
                    )}

                    {/* ── Step 1: التواصل ──────────────────────────── */}
                    {step === 1 && (
                      <>
                        <FormField control={form.control} name="phone" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">رقم الهاتف <span className="text-destructive">*</span></FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                dir="ltr"
                                className="h-11 rounded-xl"
                                placeholder="+963 9XX XXX XXXX"
                                autoComplete="tel"
                                inputMode="tel"
                                onChange={e => {
                                  const filtered = e.target.value.replace(/[^\d+]/g, '');
                                  field.onChange(filtered);
                                }}
                              />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )} />
                        <div className="grid grid-cols-2 gap-3">
                          <FormField control={form.control} name="birthDate" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">تاريخ الميلاد <span className="text-destructive">*</span></FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="سنة/شهر/يوم"
                                  className="h-11 rounded-xl"
                                  dir="ltr"
                                  maxLength={10}
                                  value={field.value ?? ''}
                                  onChange={e => {
                                    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                                    let fmt = digits;
                                    if (digits.length > 4) fmt = digits.slice(0, 4) + '/' + digits.slice(4);
                                    if (digits.length > 6) fmt = digits.slice(0, 4) + '/' + digits.slice(4, 6) + '/' + digits.slice(6);
                                    field.onChange(fmt);
                                  }}
                                />
                              </FormControl>
                              <FormMessage className="text-[10px]" />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="gender" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">الجنس <span className="text-destructive">*</span></FormLabel>
                              <Select value={field.value ?? ''} onValueChange={field.onChange}>
                                <FormControl>
                                  <SelectTrigger className="h-11 rounded-xl text-sm">
                                    <SelectValue placeholder="اختر" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="male" className="focus:bg-blue-50 focus:text-blue-700 data-[state=checked]:text-blue-600 dark:focus:bg-blue-950/40 dark:focus:text-blue-300 dark:data-[state=checked]:text-blue-400">ذكر</SelectItem>
                                  <SelectItem value="female" className="focus:bg-blue-50 focus:text-blue-700 data-[state=checked]:text-blue-600 dark:focus:bg-blue-950/40 dark:focus:text-blue-300 dark:data-[state=checked]:text-blue-400">أنثى</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage className="text-[10px]" />
                            </FormItem>
                          )} />
                        </div>
                        <div className="mt-1 p-3 rounded-xl bg-blue-500/6 border border-blue-500/15 flex items-start gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            معلوماتك الشخصية محمية ولا تُشارك مع أي طرف ثالث.
                          </p>
                        </div>
                      </>
                    )}

                    {/* ── Step 2: الموقع ───────────────────────────── */}
                    {step === 2 && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <FormField control={form.control} name="governorate" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">المحافظة <span className="text-destructive">*</span></FormLabel>
                              <FormControl>
                                <button
                                  type="button"
                                  onClick={() => setGovModalOpen(true)}
                                  className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm flex items-center justify-between gap-2 hover:bg-muted/50 transition-colors"
                                >
                                  <span className={field.value ? 'text-foreground' : 'text-muted-foreground'}>
                                    {field.value || 'اختر المحافظة'}
                                  </span>
                                  <ChevronLeft className="w-4 h-4 text-muted-foreground rotate-[-90deg] flex-shrink-0" />
                                </button>
                              </FormControl>
                              <FormMessage className="text-[10px]" />
                              {govModalOpen && createPortal(
                                <div
                                  className="fixed inset-0 z-[999] flex items-end justify-center"
                                  style={{ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', background: 'rgba(0,0,0,0.45)' }}
                                  onClick={() => setGovModalOpen(false)}
                                >
                                  <div
                                    className="w-full max-w-md bg-background rounded-t-3xl shadow-2xl overflow-hidden"
                                    style={{ maxHeight: '72vh' }}
                                    onClick={e => e.stopPropagation()}
                                  >
                                    {/* Header */}
                                    <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-border">
                                      <span className="font-bold text-base">اختر المحافظة</span>
                                      <button
                                        type="button"
                                        onClick={() => setGovModalOpen(false)}
                                        className="w-8 h-8 rounded-full flex items-center justify-center bg-muted hover:bg-muted/80 transition-colors"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                    {/* Scrollable list */}
                                    <div className="overflow-y-auto" style={{ maxHeight: 'calc(72vh - 70px)' }}>
                                      {GOVERNORATES.map(g => (
                                        <button
                                          key={g}
                                          type="button"
                                          onClick={() => { field.onChange(g); setGovModalOpen(false); }}
                                          className={`w-full text-right px-5 py-3.5 text-sm flex items-center justify-between border-b border-border/50 last:border-0 transition-colors ${
                                            field.value === g
                                              ? 'bg-blue-50 text-blue-700 font-semibold dark:bg-blue-950/40 dark:text-blue-300'
                                              : 'hover:bg-muted/60 text-foreground'
                                          }`}
                                        >
                                          <span>{g}</span>
                                          {field.value === g && <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>,
                                document.body
                              )}
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="city" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">المدينة / الحي <span className="text-destructive">*</span></FormLabel>
                              <FormControl>
                                <Input {...field} className="h-11 rounded-xl" placeholder="المدينة" />
                              </FormControl>
                              <FormMessage className="text-[10px]" />
                            </FormItem>
                          )} />
                        </div>
                        <FormField control={form.control} name="address" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">العنوان التفصيلي <span className="text-destructive">*</span></FormLabel>
                            <FormControl>
                              <Input {...field} className="h-11 rounded-xl" placeholder="الشارع والحي" autoComplete="street-address" />
                            </FormControl>
                            <FormMessage className="text-[10px]" />
                          </FormItem>
                        )} />
                        <div className="mt-1 p-3 rounded-xl bg-violet-500/6 border border-violet-500/15 flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-violet-600 flex-shrink-0 mt-0.5" />
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            يُستخدم موقعك لعرض أسعار السوق القريبة منك بدقة أعلى.
                          </p>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </form>
          </Form>
        </div>

        {/* ── Footer Navigation ────────────────────────────────────── */}
        <div className="flex-shrink-0 px-5 pb-8 pt-3 flex items-center gap-3">
          {/* Back button */}
          <AnimatePresence>
            {step > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -12, width: 0 }}
                animate={{ opacity: 1, x: 0, width: 'auto' }}
                exit={{ opacity: 0, x: -12, width: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  className="h-13 px-4 rounded-2xl gap-1.5 font-bold border-border"
                  style={{ height: 52 }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  السابق
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Next / Submit button */}
          <motion.div
            layout
            className="flex-1"
            transition={{ duration: 0.2 }}
          >
            <Button
              type="button"
              onClick={() => void goNext()}
              disabled={updateProfile.isPending}
              className="w-full h-13 rounded-2xl font-black text-white gap-2 text-sm transition-all duration-300"
              style={{
                height: 52,
                background: step === 0 ? 'hsl(var(--primary))' : step === 1 ? '#2563eb' : '#7c3aed',
              }}
            >
              {updateProfile.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : step < STEPS.length - 1 ? (
                <>التالي</>
              ) : (
                <><CheckCircle2 className="w-4 h-4" /> حفظ وإكمال التسجيل</>
              )}
            </Button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
