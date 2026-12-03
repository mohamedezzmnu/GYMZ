import Head from 'next/head';
import BackButton from '../components/layout/BackButton';

// شروط وأحكام مبدئية للمراجعة
const SECTIONS = [
  {
    title: 'استخدامك للتطبيق',
    body: 'باستخدامك جيمز إنت بتوافق على الشروط دي. التطبيق للاستخدام الشخصي، وحسابك مسؤوليتك — حافظ على سرية باسوردك.',
  },
  {
    title: 'المحتوى التدريبي مش نصيحة طبية',
    body: 'البرامج والتمارين والمعلومات الغذائية في التطبيق للإرشاد العام ومش بديل عن استشارة دكتور أو أخصائي. لو عندك حالة صحية أو إصابة، استشر دكتور قبل ما تبدأ أي برنامج. إنت بتتمرن على مسؤوليتك.',
  },
  {
    title: 'الاشتراك والدفع',
    body: 'الأسعار مكتوبة على صفحة الأسعار. الدفع بيتم بفودافون كاش، والاشتراك بيتفعّل يدويًا بعد ما نأكد التحويل — عشان كده رقمك اللي دفعت منه مطلوب وقت الاشتراك.',
  },
  {
    title: 'ملكية المحتوى',
    body: 'كل محتوى التطبيق (تصميم، نصوص، فيديوهات، صور) ملك لجيمز. ممنوع إعادة نشره أو استخدامه تجاريًا من غير إذن.',
  },
  {
    title: 'تعديل الشروط',
    body: 'ممكن نحدّث الشروط دي من وقت للتاني، واستمرارك في استخدام التطبيق بعد التحديث معناه موافقتك عليها.',
  },
];

export default function TermsPage() {
  return (
    <>
      <Head><title>الشروط والأحكام | GYMZ</title></Head>
      <div dir="rtl" style={{ maxWidth: 720, margin: '0 auto', padding: '64px 24px', fontFamily: 'var(--font-body)' }}>
        <BackButton />
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--chalk)', marginBottom: 24 }}>
          الشروط <span style={{ color: 'var(--volt)' }}>والأحكام</span>
        </h1>
        <div className="glass-card" style={{ padding: 28 }}>
          {SECTIONS.map((s) => (
            <div key={s.title} style={{ marginBottom: 22 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', color: 'var(--chalk)', marginBottom: 8 }}>{s.title}</h2>
              <p style={{ lineHeight: 2, color: 'var(--ash-light)', fontSize: '0.95rem', margin: 0 }}>{s.body}</p>
            </div>
          ))}
          <p style={{ lineHeight: 2, color: 'var(--ash)', fontSize: '0.8rem', marginBottom: 0 }}>آخر تحديث: ديسمبر 2026</p>
        </div>
      </div>
    </>
  );
}
