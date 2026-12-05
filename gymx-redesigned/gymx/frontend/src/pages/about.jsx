import Head from 'next/head';
import BackButton from '../components/layout/BackButton';

// صفحة تعريفية بسيطة — نص مبدئي للمراجعة
export default function AboutPage() {
  return (
    <>
      <Head><title>عن جيمز | GYMZ</title></Head>
      <div dir="rtl" style={{ position: 'relative', minHeight: 'calc(100vh - 92px)', padding: '56px 0 80px', fontFamily: 'var(--font-body)' }}>
      <div className="bg-grid" />
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 24px', position: 'relative', zIndex: 1 }}>
        <BackButton />
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--chalk)', marginBottom: 24 }}>
          عن <span className="accent-word" style={{ color: 'var(--volt)' }}>جيمز</span>
        </h1>
        <div className="glass-card" style={{ padding: 34, lineHeight: 2.1, color: 'var(--ash-light)', fontSize: '0.95rem', maxWidth: 760 }}>
          <p>
            جيمز تطبيق تدريب وتغذية عربي، بيساعدك تمشي على برنامج واضح من غير ما تضيع:
            تمارين بالصور والفيديو، برامج جاهزة لكل مستوى، حاسبات سعرات وماكروز، ومتابعة لوزنك وتقدمك.
          </p>
          <p>
            هدفنا إن أي حد يقدر يلاقي برنامج مفهوم يكمّل عليه، بلغته، ومن غير تعقيد.
          </p>
          <p>
            التطبيق من تطوير MZ Studio. لو عندك سؤال أو اقتراح، كلمنا على واتساب:{' '}
            <a href="https://wa.me/201097931713" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--volt)', textDecoration: 'none' }} dir="ltr">
              01097931713
            </a>
          </p>
        </div>
      </div>
      </div>
    </>
  );
}
