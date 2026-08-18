import { useState } from 'react';
import { useLocation } from 'wouter';
import { ChevronRight, Shield } from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';

const APP_SECTIONS = [
  {
    title: 'مقدمة',
    body: `تلتزم منصة LiraPro بحماية خصوصية مستخدميها. تُوضح هذه السياسة كيفية جمع المعلومات واستخدامها والحفاظ عليها عند استخدامك لمنصتنا سواء عبر الموقع الإلكتروني أو التطبيق. باستخدامك للمنصة، فإنك توافق على ممارسات الخصوصية الموضحة في هذه الوثيقة.`
  },
  {
    title: 'المعلومات التي نجمعها',
    body: `نجمع نوعين من المعلومات:\n\n• المعلومات التي تقدمها طوعاً: تشمل اسم المستخدم، عنوان البريد الإلكتروني، وبيانات الملف الشخصي عند التسجيل عبر نظام المصادقة الآمن.\n\n• المعلومات التي تُجمع تلقائياً: تشمل تفضيلاتك في التطبيق مثل اللغة المختارة وإعدادات الأرقام والوضع الليلي. كما تُخزَّن ممتلكاتك (المحفظة) وتنبيهات الأسعار التي تضبطها محلياً على جهازك فقط ولا تُرفع إلى خوادمنا.`
  },
  {
    title: 'كيف نستخدم المعلومات',
    body: `نستخدم المعلومات التي نجمعها لتقديم الخدمات التالية:\n\n• عرض أسعار صرف العملات والمعادن الثمينة والعملات المشفرة وأسعار الفئات والسلع المحلية في الوقت الفعلي.\n• حفظ إعدادات المستخدم وتفضيلاته عبر الجلسات.\n• إرسال إشعارات تتعلق بتغيرات الأسعار التي يضبطها المستخدم.\n• تحسين جودة الخدمة وتطوير ميزات جديدة بناءً على أنماط الاستخدام الإجمالية.`
  },
  {
    title: 'مصادر البيانات الخارجية',
    body: `تستخدم المنصة مصادر بيانات خارجية موثوقة وموثّقة لعرض المعلومات المالية في الوقت الفعلي. تخضع هذه الخدمات لسياسات الخصوصية الخاصة بمزوديها. نحن لا نتحكم في البيانات التي تجمعها هذه الخدمات الخارجية.`
  },
  {
    title: 'التخزين المحلي والكوكيز',
    body: `تعتمد المنصة على التخزين المحلي (localStorage) في متصفحك لحفظ:\n\n• تنبيهات الأسعار التي تضبطها.\n• ممتلكات محفظتك الشخصية.\n• تفضيلات اللغة والمظهر.\n• سجل الإشعارات المقروءة.\n\nلا يتم رفع هذه البيانات إلى خوادمنا. يمكنك مسح هذه البيانات في أي وقت من إعدادات متصفحك.`
  },
  {
    title: 'مشاركة البيانات',
    body: `نحن لا نبيع بياناتك الشخصية لأي طرف ثالث ولا نتاجر بها بأي شكل من الأشكال. قد نشارك معلومات مجمّعة وغير شخصية لأغراض تحليلية وتطويرية فحسب. نحتفظ بحق الكشف عن المعلومات إذا استدعى القانون ذلك أو لحماية حقوق المنصة أو المستخدمين.`
  },
  {
    title: 'الأمان والحماية',
    body: `نتخذ تدابير تقنية وتنظيمية لحماية بياناتك، تشمل:\n\n• تشفير الاتصالات بين التطبيق والخوادم باستخدام بروتوكول HTTPS.\n• تخزين كلمات المرور في صورة مشفرة لا يمكن قراءتها.\n• مراجعة دورية لمستوى الأمان والثغرات المحتملة.`
  },
  {
    title: 'حقوقك',
    body: `بوصفك مستخدماً للمنصة، تتمتع بالحقوق التالية:\n\n• الحق في الوصول إلى بياناتك الشخصية المخزنة.\n• الحق في تصحيح أي بيانات غير دقيقة.\n• الحق في حذف حسابك وجميع بياناتك المرتبطة به.\n• الحق في سحب موافقتك على معالجة بياناتك في أي وقت.\n\nللمطالبة بأي من هذه الحقوق، يمكنك التواصل معنا عبر إنشاء تذكرة دعم من خلال المساعد الذكي داخل التطبيق.`
  },
  {
    title: 'التعديلات على السياسة',
    body: `نحتفظ بحق تعديل هذه السياسة في أي وقت. سيتم إخطارك بأي تغييرات جوهرية عبر إشعار داخل التطبيق أو البريد الإلكتروني المسجل. استمرارك في استخدام المنصة بعد إجراء التعديلات يُعدّ قبولاً للسياسة المحدّثة. آخر تحديث: مايو 2026.`
  },
  {
    title: 'التواصل معنا',
    body: `لأي استفسارات أو طلبات تتعلق بالخصوصية، يمكنك التواصل مع فريقنا عبر طلب تذكرة دعم من خلال المساعد الذكي داخل التطبيق.`
  },
];

export function isPrivacyAccepted(): boolean {
  try {
    return localStorage.getItem('syp-privacy-accepted') === 'true';
  } catch {
    return false;
  }
}

export default function PrivacyPolicyPage() {
  const [, navigate] = useLocation();
  const [accepted, setAccepted] = useState(() => isPrivacyAccepted());

  const handleAccept = () => {
    try { localStorage.setItem('syp-privacy-accepted', 'true'); } catch {}
    window.history.back();
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background" dir="rtl">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-border bg-background/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5" style={{ color: '#003C32' }} />
          <h1 className="text-base font-black text-foreground">سياسة الخصوصية</h1>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 py-5 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-lg mx-auto flex flex-col gap-4"
        >
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-4">
              <p className="text-xs text-foreground/70 dark:text-white text-center">
                آخر تحديث: مايو 2026 · LiraPro
              </p>
            </CardContent>
          </Card>

          {APP_SECTIONS.map((s, i) => (
            <motion.div key={s.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}>
              <Card className="border-border shadow-sm">
                <CardContent className="p-4">
                  <h3 className="font-black text-base mb-2.5 flex items-center gap-1.5" style={{ color: '#003C32' }}>
                    <span className="w-5 h-5 rounded-full text-white text-[9px] flex items-center justify-center font-bold flex-shrink-0"
                      style={{ background: '#003C32' }}>{i + 1}</span>
                    {s.title}
                  </h3>
                  <p className="text-sm text-foreground/80 dark:text-white/90 leading-relaxed whitespace-pre-line">{s.body}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Bottom consent */}
      <div className="sticky bottom-0 border-t border-border bg-background px-4 py-4 flex flex-col gap-3">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <div className="relative flex-shrink-0 mt-0.5">
            <input
              type="checkbox"
              className="sr-only"
              checked={accepted}
              onChange={e => setAccepted(e.target.checked)}
            />
            <div
              className="w-[18px] h-[18px] rounded border-2 flex items-center justify-center transition-colors pointer-events-none"
              style={{
                borderColor: accepted ? '#003C32' : '#bbb',
                background: accepted ? '#003C32' : 'transparent',
              }}
            >
              {accepted && (
                <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                  <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </div>
          </div>
          <span className="text-[12px] text-muted-foreground leading-relaxed">
            لقد قرأت وأوافق على{' '}
            <span className="font-bold" style={{ color: '#003C32' }}>سياسة الخصوصية</span>
            {' '}الخاصة بمنصة LiraPro
          </span>
        </label>
        <button
          type="button"
          disabled={!accepted}
          onClick={handleAccept}
          className="w-full h-12 rounded-2xl font-black text-sm text-white transition-opacity disabled:opacity-40"
          style={{ background: '#003C32' }}
        >
          قبول
        </button>
      </div>
    </div>
  );
}
