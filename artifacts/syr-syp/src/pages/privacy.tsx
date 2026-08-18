import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, ChevronRight, ChevronDown, ChevronUp, Wifi, Store } from 'lucide-react';
import { useLocation, useSearch } from 'wouter';
import { useUser } from '@/context/auth-context';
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


const VENDOR_SECTIONS = [
  {
    title: 'نطاق سياسة مزودي الأسعار',
    body: `تنطبق هذه السياسة على مزودي الأسعار (التجار) المسجلين في منصة LiraPro. عند تسجيلك كمزود أسعار، فإنك تقرّ بمسؤوليتك الكاملة تجاه دقة الأسعار التي تنشرها وصحة البيانات التي تقدمها، وتوافق على الشروط الإضافية الواردة في هذه السياسة.`
  },
  {
    title: 'البيانات التي نجمعها من مزودي الأسعار',
    body: `عند التسجيل كمزود أسعار، نجمع البيانات التالية:\n\n• الاسم التجاري ونوع النشاط التجاري.\n• رقم الهاتف وعنوان البريد الإلكتروني.\n• الموقع الجغرافي (المحافظة، المدينة، العنوان التفصيلي).\n• الشعار التجاري (اختياري).\n• بيانات الأسعار التي تُدخلها للمنتجات والبضائع.`
  },
  {
    title: 'دقة الأسعار ومسؤولية المزود',
    body: `بصفتك مزود أسعار، أنت ملزم بما يلي:\n\n• التأكد من دقة الأسعار التي تنشرها وتحديثها بانتظام.\n• عدم نشر أسعار مضللة أو مزيفة تضر بالمستخدمين.\n• الالتزام بالمعايير التجارية المحلية والأنظمة السارية.\n• الإفصاح عن أي تغييرات في الأسعار بشكل فوري.\n\nسيُعلَّق حساب أي مزود ينشر أسعاراً غير دقيقة بشكل متكرر.`
  },
  {
    title: 'ظهور البيانات للمستخدمين',
    body: `عند نشر أسعارك على المنصة، يكون الاسم التجاري ورقم الهاتف والموقع الجغرافي والشعار مرئياً للمستخدمين العامين. بتسجيلك كمزود أسعار، فإنك توافق على عرض هذه المعلومات بشكل عام لتيسير تواصل العملاء المحتملين معك.`
  },
  {
    title: 'نظام التقييم والموثوقية',
    body: `تعتمد المنصة نظام تقييم للمزودين يستند إلى:\n\n• دقة الأسعار المنشورة وتحديثها.\n• سرعة الاستجابة لتحديثات السوق.\n• تقييمات المستخدمين وتفاعلهم.`
  },
  {
    title: 'إلغاء حساب مزود الأسعار',
    body: `يمكن إلغاء حساب مزود الأسعار في أي وقت من خلال إعدادات الحساب. عند الإلغاء:\n\n• تُحذف جميع الأسعار المنشورة فوراً من الواجهة العامة.\n• يُعالَج طلب الحذف الكامل خلال 7 أيام.\n• لا يمكن استعادة معرّف المزود بعد الحذف النهائي.`
  },
];

const ISP_SECTIONS = [
  {
    title: 'نطاق سياسة مزودي الخدمات',
    body: `تنطبق هذه السياسة على مزودي خدمات الإنترنت (ISP) المسجلين في منصة LiraPro. عند تسجيلك كمزود خدمة، فإنك تقرّ بمسؤوليتك الكاملة تجاه بيانات عملائك والخدمات التي تقدمها، وتوافق على الشروط الإضافية الواردة في هذه السياسة.`
  },
  {
    title: 'بيانات مزود الخدمة التي نجمعها',
    body: `عند التسجيل كمزود خدمة، نجمع البيانات التالية:\n\n• الاسم الثلاثي، تاريخ الميلاد، الجنس، رقم الهاتف، البريد الإلكتروني.\n• الاسم التجاري لخدمتك ونوع الخدمة المقدمة.\n• الموقع الجغرافي الرئيسي ومناطق التوزيع (المحافظات والمدن والقرى).\n• بيانات ربط MikroTik API (عنوان الراوتر، اسم مستخدم API) — تُخزَّن محلياً فقط ولا تُرفع إلى خوادمنا.`
  },
  {
    title: 'بيانات عملاء مزود الخدمة',
    body: `بيانات العملاء التي يضيفها مزود الخدمة (الأسماء، أرقام الهواتف، العناوين، بيانات الاشتراك) تُخزَّن محلياً على جهاز مزود الخدمة فقط ولا تُرفع إلى خوادم LiraPro. يتحمّل مزود الخدمة المسؤولية الكاملة عن:\n\n• الحصول على موافقة عملائه لتخزين بياناتهم.\n• حماية بيانات العملاء وعدم مشاركتها مع أطراف ثالثة.\n• الامتثال للأنظمة والقوانين المحلية المتعلقة بحماية البيانات.`
  },
  {
    title: 'أمان ربط MikroTik API',
    body: `عند ربط راوتر MikroTik الخاص بك بالمنصة، يُوصى بشدة بما يلي:\n\n• إنشاء مستخدم API مخصص بصلاحيات محدودة (للقراءة وإدارة الاشتراكات فقط).\n• عدم استخدام حساب المدير الرئيسي (admin) للراوتر بأي حال.\n• تغيير كلمة مرور API بصفة دورية.\n• التأكد من أن الراوتر لا يتيح الوصول عبر الإنترنت إلا من خلال قنوات آمنة.\n\nفريق LiraPro لا يخزن كلمة مرور API الخاصة بك ولن يطلبها منك عبر أي قناة تواصل.`
  },
  {
    title: 'مسؤوليات مزود الخدمة',
    body: `بصفتك مزود خدمة مسجلاً في المنصة، أنت ملزم بما يلي:\n\n• تقديم معلومات دقيقة وصحيحة عند التسجيل.\n• عدم إساءة استخدام المنصة أو استخدامها لأغراض غير مشروعة.\n• الحفاظ على سرية رمز المرور الخاص بحسابك.\n• الإبلاغ الفوري عن أي نشاط مشبوه أو اختراق محتمل.\n• احترام خصوصية عملائك وعدم مشاركة بياناتهم دون إذنهم الصريح.`
  },
  {
    title: 'إلغاء حساب مزود الخدمة',
    body: `يمكن إلغاء حساب مزود الخدمة في أي وقت من إعدادات الحساب. عند الإلغاء:\n\n• يتم إرسال طلب حذف ويُعالَج خلال 30 يوم.\n• يمكنك الاستمرار في استخدام المنصة بشكل طبيعي خلال فترة الانتظار.\n• ستتلقى إشعاراً قبل 3 أيام من تنفيذ الحذف النهائي.\n• تُحذف جميع بيانات مزود الخدمة نهائياً عند اكتمال العملية.\n• لا يمكن استعادة معرّف مزود الخدمة بعد الحذف.`
  },
];

function SectionGroup({
  title, icon, color, sections, startIndex,
}: {
  title: string; icon: React.ReactNode; color: string; sections: typeof APP_SECTIONS; startIndex: number;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <button type="button"
        onClick={() => setExpanded(e => !e)}
        className="flex items-center gap-2 p-3 rounded-xl border-2 transition-all"
        style={{ borderColor: color + '40', background: color + '08' }}
      >
        {icon}
        <span className="font-black text-sm flex-1 text-right" style={{ color }}>{title}</span>
        {expanded
          ? <ChevronUp className="w-4 h-4 flex-shrink-0" style={{ color }} />
          : <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ color }} />}
      </button>
      {expanded && (
        <div className="flex flex-col gap-3">
          {sections.map((s, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}>
              <Card className="border-border shadow-sm">
                <CardContent className="p-4">
                  <h3 className="font-black text-base mb-2.5 flex items-center gap-1.5" style={{ color }}>
                    <span className="w-5 h-5 rounded-full text-white text-[9px] flex items-center justify-center font-bold flex-shrink-0"
                      style={{ background: color }}>{startIndex + i + 1}</span>
                    {s.title}
                  </h3>
                  <p className="text-sm text-foreground/80 dark:text-white/90 leading-relaxed whitespace-pre-line">{s.body}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PrivacyPage() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const { isSignedIn } = useUser();
  const params = new URLSearchParams(search);
  const forceISP = params.get('section') === 'isp';
  const forceVendor = params.get('vendor') === '1';

  const isISP = forceISP || (() => {
    try {
      const acc = localStorage.getItem('syp-wallet-account');
      return acc ? JSON.parse(acc).accountType === 'provider' : false;
    } catch { return false; }
  })();

  const isVendor = isSignedIn && (forceVendor || (() => {
    try {
      return localStorage.getItem('syp-is-vendor') === '1'
        || localStorage.getItem('syp-user-role') === 'vendor';
    } catch { return false; }
  })());

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 pb-10">
      <div className="flex items-center gap-3 mb-2">
        <button type="button" onClick={() => window.history.back()} className="p-2 rounded-full bg-secondary hover:bg-secondary/80 transition-colors">
          <ChevronRight className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold">سياسة الخصوصية</h2>
        </div>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <p className="text-xs text-foreground/70 dark:text-white text-center">
            آخر تحديث: مايو 2026 · LiraPro
          </p>
        </CardContent>
      </Card>

      <SectionGroup
        title="سياسة الخصوصية العامة"
        icon={<Shield className="w-4 h-4 flex-shrink-0" style={{ color: '#003C32' }} />}
        color="#003C32"
        sections={APP_SECTIONS}
        startIndex={0}
      />

      {isVendor && (
        <SectionGroup
          title="سياسة مزودي الأسعار والتجار"
          icon={<Store className="w-4 h-4 flex-shrink-0" style={{ color: '#f59e0b' }} />}
          color="#f59e0b"
          sections={VENDOR_SECTIONS}
          startIndex={APP_SECTIONS.length}
        />
      )}

      {isISP && (
        <SectionGroup
          title="سياسة مزودي الخدمات"
          icon={<Wifi className="w-4 h-4 flex-shrink-0" style={{ color: '#0284c7' }} />}
          color="#0284c7"
          sections={ISP_SECTIONS}
          startIndex={APP_SECTIONS.length + (isVendor ? VENDOR_SECTIONS.length : 0)}
        />
      )}
    </motion.div>
  );
}
