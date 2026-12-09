import Head from 'next/head';
import { MessageCircle } from 'lucide-react';
import BackButton from '../components/layout/BackButton';

// نفس رقم واتساب التواصل اللي في الفوتر (رقم الدفع)
const WHATSAPP_NUMBER = '201097931713';

// /contact كان بيرجع 404 — صفحة تواصل بسيطة على واتساب
export default function ContactPage() {
  return (
    <>
      <Head><title>تواصل معانا | GYMZ</title></Head>
      <div dir="rtl" style={{ position: 'relative', minHeight: 'calc(100vh - 92px)', padding: '56px 0 80px', fontFamily: 'var(--font-body)' }}>
        <div className="bg-grid" />
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', position: 'relative', zIndex: 1 }}>
          <BackButton />
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--chalk)', marginBottom: 24 }}>
            تواصل <span className="accent-word" style={{ color: 'var(--volt)' }}>معانا</span>
          </h1>
          <div className="glass-card" style={{ padding: 34, lineHeight: 2.1, color: 'var(--ash-light)', fontSize: '0.95rem', maxWidth: 760 }}>
            <p style={{ marginBottom: 20 }}>
              لو عندك سؤال عن التطبيق أو عن الاشتراك، كلمنا على واتساب وهنرد عليك في أقرب وقت.
            </p>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '13px 20px',
                borderRadius: 12,
                background: 'rgba(37, 211, 102, 0.12)',
                border: '1px solid rgba(37, 211, 102, 0.4)',
                color: '#4ade80',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.95rem',
                textDecoration: 'none',
              }}
            >
              <MessageCircle size={17} />
              كلّمنا على واتساب
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
