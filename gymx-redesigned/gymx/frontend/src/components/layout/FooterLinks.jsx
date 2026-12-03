import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';

// نفس رقم واتساب اللي بيستخدمه PremiumGate (رقم الدفع)
const WHATSAPP_NUMBER = '201097931713';

export default function FooterLinks() {
  const { lang } = useLang();
  const { premium } = useAuth();
  const ar = lang === 'ar';
  const linkStyle = { color: 'var(--ash-light)', textDecoration: 'none', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 };
  return (
    <nav style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
      <Link href="/about" style={linkStyle}>{ar ? 'عن التطبيق' : 'About'}</Link>
      {/* المشترك مش محتاج صفحة الأسعار */}
      {!premium && <Link href="/pricing" style={linkStyle}>{ar ? 'الأسعار' : 'Pricing'}</Link>}
      <Link href="/privacy" style={linkStyle}>{ar ? 'الخصوصية' : 'Privacy'}</Link>
      <Link href="/terms" style={linkStyle}>{ar ? 'الشروط' : 'Terms'}</Link>
      <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" style={linkStyle}>
        <MessageCircle size={14} color="var(--volt)" /> {ar ? 'تواصل' : 'Contact'}
      </a>
    </nav>
  );
}
