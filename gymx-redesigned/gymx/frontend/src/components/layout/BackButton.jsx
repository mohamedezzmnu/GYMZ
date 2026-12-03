import { useRouter } from 'next/router';
import { ArrowRight } from 'lucide-react';
import { useLang } from '../../context/LangContext';

// زرار رجوع واضح فوق صفحات المعلومات (عن التطبيق/الخصوصية/الشروط)
// بيرجع للصفحة اللي قبلها، ولو مفيش تاريخ (فتح اللينك مباشرة) بيروح للرئيسية
export default function BackButton() {
  const router = useRouter();
  const { lang } = useLang();
  const ar = lang === 'ar';
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/');
  };
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={ar ? 'رجوع' : 'Back'}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: 'rgba(255, 255, 255, 0.04)', border: '1px solid var(--glass-border)',
        borderRadius: 99, padding: '8px 16px', cursor: 'pointer',
        color: 'var(--chalk)', fontSize: '0.85rem', fontFamily: 'var(--font-body)',
        marginBottom: 20,
      }}
    >
      <ArrowRight size={15} color="var(--volt)" /> {ar ? 'رجوع' : 'Back'}
    </button>
  );
}
