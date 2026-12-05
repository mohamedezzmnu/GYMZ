import Head from 'next/head';
import { MessageCircle } from 'lucide-react';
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
      <div dir="rtl" style={{ position: 'relative', minHeight: 'calc(100vh - 92px)', padding: '56px 0 80px', fontFamily: 'var(--font-body)' }}>
      <div className="bg-grid" />
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 24px', position: 'relative', zIndex: 1 }}>
        <BackButton />
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--chalk)', marginBottom: 24 }}>
          الشروط <span className="accent-word" style={{ color: 'var(--volt)' }}>والأحكام</span>
        </h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <div className="glass-card" style={{ flex: '2 1 420px', minWidth: 0, padding: 34 }}>
          {SECTIONS.map((s) => (
            <div key={s.title} style={{ marginBottom: 22 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', color: 'var(--chalk)', marginBottom: 8 }}>{s.title}</h2>
              <p style={{ lineHeight: 2, color: 'var(--ash-light)', fontSize: '0.95rem', margin: 0 }}>{s.body}</p>
            </div>
          ))}
        </div>
      <aside
        className="glass-card"
        style={{ flex: '1 1 240px', maxWidth: 320, padding: '24px 22px', alignSelf: 'flex-start' }}
      >
        <div style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--volt)', marginBottom: 8 }}>
          آخر تحديث
        </div>
        <div style={{ fontSize: '0.95rem', color: 'var(--chalk)', marginBottom: 18 }}>ديسمبر 2026</div>
        <div style={{ height: 1, background: 'var(--glass-border)', marginBottom: 18 }} />
        <p style={{ fontSize: '0.85rem', color: 'var(--ash-light)', lineHeight: 1.9, margin: '0 0 14px' }}>
          عندك سؤال عن بياناتك؟ كلّمنا على واتساب وهنرد عليك.
        </p>
        <a
          href="https://wa.me/201097931713"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 16px', borderRadius: 'var(--radius-sm)',
            background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
            color: 'var(--chalk)', textDecoration: 'none', fontSize: '0.85rem',
          }}
        >
          <MessageCircle size={15} color="var(--volt)" /> 01097931713
        </a>
      </aside>
        </div>
      </div>
      </div>
    </>
  );
}
