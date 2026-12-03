import Head from 'next/head';

// سياسة خصوصية مبدئية للمراجعة
const SECTIONS = [
  {
    title: 'البيانات اللي بنجمعها',
    body: 'لما بتسجّل بناخد اسمك وإيميلك. وبعد كده أي بيانات بتدخلها بنفسك زي وزنك وطولك وقياساتك وسجل تمارينك وتغذيتك.',
  },
  {
    title: 'بنستخدمها في إيه',
    body: 'عشان نشغّل حسابك: برنامجك التدريبي، متابعة تقدمك، والحاسبات. منبيعش بياناتك ولا بنشاركها مع أي طرف تالت لأغراض إعلانية.',
  },
  {
    title: 'التخزين والأمان',
    body: 'بياناتك متخزنة على خوادم آمنة، وحسابك محمي بباسوردك. فيديوهات التمارين الخاصة بالمشتركين محمية بروابط مؤقتة بتتجدد.',
  },
  {
    title: 'حقك في المسح',
    body: 'تقدر تطلب مسح حسابك وكل بياناتك في أي وقت. كلّمنا على واتساب 01097931713 وهننفّذ طلبك.',
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Head><title>سياسة الخصوصية | GYMZ</title></Head>
      <div dir="rtl" style={{ maxWidth: 720, margin: '0 auto', padding: '64px 24px', fontFamily: 'var(--font-body)' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--chalk)', marginBottom: 24 }}>
          سياسة <span style={{ color: 'var(--volt)' }}>الخصوصية</span>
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
