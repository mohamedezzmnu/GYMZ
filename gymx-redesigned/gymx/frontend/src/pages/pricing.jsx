import { useEffect, useState } from 'react';
import { PLAN_PRICE_EGP } from '../lib/plan';
import Head from 'next/head';
import Link from 'next/link';
import { Check, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { TRIAL_LIVE, TRIAL_DAYS } from '../data/trial';

// صفحة الأسعار: اشتراك سنوي 250 جنيه، وتجربة مجانية 30 يوم يبدأها المستخدم بنفسه (مرة واحدة لكل حساب)

// الدفع بفودافون كاش: الرقم + الخطوات + لينك واتساب يتبعت عليه صورة التحويل
const VODAFONE_CASH = '01097931713';
const VODAFONE_WHATSAPP = 'https://wa.me/201097931713';

function VodafoneCashBlock({ ar }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    try {
      await navigator.clipboard.writeText(VODAFONE_CASH);
      done();
      return;
    } catch (e) {
      // بعض المتصفحات (والمتصفح اللي جوه التطبيقات) بترفض clipboard API — بننسخ بالطريقة القديمة
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = VODAFONE_CASH;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { done(); return; }
      throw new Error('copy failed');
    } catch (e) {
      toast.error(ar ? 'مش قادر أنسخ — اكتب الرقم بإيدك' : "Couldn't copy — type the number instead");
    }
  };

  const steps = ar
    ? [
        'حوّل مبلغ الاشتراك على رقم فودافون كاش اللي فوق.',
        'ابعت صورة التحويل على واتساب على نفس الرقم.',
        'حسابك بيتفعّل بعد ما نتأكد من التحويل.',
      ]
    : [
        'Transfer the subscription amount to the Vodafone Cash number above.',
        'Send the transfer screenshot on WhatsApp to the same number.',
        'Your account is activated after we confirm the transfer.',
      ];

  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.8rem', color: 'var(--ash)', marginBottom: 8 }}>
        {ar ? 'الدفع بفودافون كاش' : 'Pay by Vodafone Cash'}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <span
          dir="ltr"
          style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: '1.3rem',
            letterSpacing: '0.06em',
            color: 'var(--chalk)',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid var(--glass-border)',
            borderRadius: 10,
            padding: '8px 12px',
            flex: 1,
            textAlign: 'center',
          }}
        >
          {VODAFONE_CASH}
        </span>
        <button
          type="button"
          onClick={copy}
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'transparent',
            border: '1px solid var(--glass-border)',
            color: copied ? 'var(--volt)' : 'var(--chalk)',
            fontFamily: 'var(--font-body)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {copied ? (ar ? 'اتنسخ' : 'Copied') : (ar ? 'انسخ' : 'Copy')}
        </button>
      </div>

      <ol style={{ listStyle: 'none', margin: '0 0 14px', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {steps.map((t, i) => (
          <li key={t} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', color: 'var(--ash-light)', fontSize: '0.85rem', lineHeight: 1.7 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--volt)', paddingTop: 3 }}>{i + 1}.</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>

      <a
        href={VODAFONE_WHATSAPP}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: '12px 16px',
          borderRadius: 12,
          background: 'rgba(37, 211, 102, 0.12)',
          border: '1px solid rgba(37, 211, 102, 0.4)',
          color: '#4ade80',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: '0.88rem',
          textDecoration: 'none',
        }}
      >
        <MessageCircle size={16} />
        {ar ? 'ابعت صورة التحويل على واتساب' : 'Send the transfer screenshot on WhatsApp'}
      </a>
    </div>
  );
}

// زرار "ابدأ تجربتي المجانية": بينادي دالة start_trial في Supabase. مش ظاهر غير لما TRIAL_LIVE يبقى true.
function TrialBlock({ ar }) {
  const { user, premium, refreshPremium } = useAuth();
  const [used, setUsed] = useState(false);
  const [busy, setBusy] = useState(false);

  // لو استخدم التجربة قبل كده منخفيش الزرار
  useEffect(() => {
    let on = true;
    if (!user?.id) return undefined;
    supabase
      .from('trial_claims')
      .select('user_id')
      .eq('user_id', user.id)
      .limit(1)
      .then(({ data, error }) => {
        if (on && !error && data && data.length) setUsed(true);
      });
    return () => { on = false; };
  }, [user?.id]);

  const start = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('start_trial');
      if (error) {
        toast.error(ar ? 'حصل خطأ، جرب تاني' : 'Something went wrong, try again');
        return;
      }
      if (data === 'ok') {
        toast.success(ar ? `اتفعّلت تجربتك المجانية ${TRIAL_DAYS} يوم` : `Your free ${TRIAL_DAYS}-day trial is on`);
        await refreshPremium();
      } else if (data === 'already_used') {
        setUsed(true);
      } else if (data === 'already_premium') {
        await refreshPremium();
      } else {
        toast.error(ar ? 'سجّل دخول الأول' : 'Log in first');
      }
    } finally {
      setBusy(false);
    }
  };

  const lineStyle = { color: 'var(--chalk)', fontSize: '0.95rem' };

  if (!user) {
    return (
      <div style={{ ...lineStyle, marginBottom: 14 }}>
        {ar
          ? `سجّل حساب وابدأ تجربة مجانية ${TRIAL_DAYS} يوم بنفسك، مرة واحدة لكل إيميل.`
          : `Create an account and start a free ${TRIAL_DAYS}-day trial yourself, once per email.`}
      </div>
    );
  }
  if (premium) return null;
  if (used) {
    return (
      <div style={{ ...lineStyle, marginBottom: 14 }}>
        {ar ? 'التجربة المجانية اتستخدمت قبل كده على الإيميل ده (مرة واحدة لكل إيميل).' : 'The free trial was already used on this email (once per email).'}
      </div>
    );
  }
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ ...lineStyle, marginBottom: 10 }}>
        {ar ? `تجربة مجانية ${TRIAL_DAYS} يوم، مرة واحدة لكل حساب.` : `Free ${TRIAL_DAYS}-day trial, once per account.`}
      </div>
      <button type="button" onClick={start} disabled={busy} className="btn" style={{ width: '100%', justifyContent: 'center', cursor: busy ? 'wait' : 'pointer' }}>
        {busy ? (ar ? 'ثانية…' : 'One moment…') : (ar ? 'ابدأ تجربتي المجانية' : 'START MY FREE TRIAL')}
      </button>
    </div>
  );
}
const FREE_AR = ['التسجيل', 'برامج التدريب', 'الحاسبات'];
const FREE_EN = ['Sign-up', 'Training programs', 'Calculators'];
const PAID_AR = ['الأنظمة الغذائية', 'مكتبة التمارين المتحركة'];
const PAID_EN = ['Nutrition plans', 'Animated exercise library'];

function Row({ children }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', color: 'var(--chalk)', fontSize: '0.95rem' }}>
      <Check size={16} color="var(--volt)" /> {children}
    </li>
  );
}

export default function PricingPage() {
  const { lang } = useLang();
  const { user, premium } = useAuth();
  const ar = lang === 'ar';
  const label = { fontSize: '0.65rem', fontFamily: 'var(--font-mono)', color: 'var(--volt-bright)', letterSpacing: ar ? 0 : '0.08em', marginBottom: 10 };
  return (
    <>
      <Head><title>{ar ? 'الأسعار' : 'Pricing'} — GYMZ</title></Head>
      <div style={{ minHeight: '100vh', paddingTop: 88, paddingBottom: 60, direction: ar ? 'rtl' : 'ltr' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px' }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'clamp(2rem,6vw,3rem)', color: 'var(--chalk)', marginBottom: 8 }}>
            {ar ? 'الأسعار' : 'Pricing'}
          </h1>
          <p style={{ color: 'var(--ash-light)', lineHeight: 1.8, marginBottom: 28 }}>
            {ar ? 'ابدأ ببلاش، والاشتراك للتغذية ومكتبة التمارين بس.' : 'Start free. The subscription is only for nutrition and the exercise library.'}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'stretch' }}>
          <div className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
            <div style={label}>{ar ? 'ببلاش' : 'FREE'}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2.6rem', color: 'var(--chalk)' }}>0</span>
              <span style={{ color: 'var(--ash-light)' }}>{ar ? 'جنيه' : 'EGP'}</span>
            </div>
            <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0, flex: 1 }}>
              {(ar ? FREE_AR : FREE_EN).map((t) => <Row key={t}>{t}</Row>)}
            </ul>
            {!user && (
              <Link href="/register" className="btn" style={{ width: '100%', justifyContent: 'center', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'var(--chalk)' }}>
                {ar ? 'سجّل ببلاش' : 'START FREE'}
              </Link>
            )}
          </div>

          {premium ? (
            // المشترك ميشوفش أسعار ولا أزرار اشتراك/تسجيل — يشوف حالة اشتراكه بس
            <div className="glass-card" style={{ padding: 24, border: '1px solid rgba(74, 222, 128, 0.35)' }}>
              <div style={{ ...label, color: '#4ade80' }}>{ar ? 'اشتراكك' : 'YOUR SUBSCRIPTION'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <Check size={20} color="#4ade80" />
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', color: 'var(--chalk)' }}>
                  {ar ? 'اشتراكك فعّال' : 'Subscription active'}
                </span>
              </div>
              <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0 }}>
                {(ar ? PAID_AR : PAID_EN).map((t) => <Row key={t}>{t}</Row>)}
              </ul>
              <Link href="/nutrition" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                {ar ? 'افتح التغذية' : 'OPEN NUTRITION'}
              </Link>
            </div>
          ) : (
            <div className="glass-card" style={{ padding: 24, border: '1px solid rgba(255, 90, 31, 0.45)' }}>
              <div style={label}>{ar ? 'الاشتراك السنوي' : 'YEARLY SUBSCRIPTION'}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2.6rem', color: 'var(--volt)' }}>{PLAN_PRICE_EGP}</span>
                <span style={{ color: 'var(--ash-light)' }}>{ar ? 'جنيه في السنة' : 'EGP per year'}</span>
              </div>
              {TRIAL_LIVE && <TrialBlock ar={ar} />}
              <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0 }}>
                {(ar ? PAID_AR : PAID_EN).map((t) => <Row key={t}>{t}</Row>)}
              </ul>
              <p style={{ color: 'var(--ash-light)', fontSize: '0.85rem', lineHeight: 1.8, marginBottom: 20 }}>
                {ar
                  ? 'الاشتراك سنوي، والدفع بفودافون كاش.'
                  : 'The subscription is yearly, paid by Vodafone Cash.'}
              </p>
              <VodafoneCashBlock ar={ar} />
              <p style={{ color: 'var(--ash-light)', fontSize: '0.8rem', lineHeight: 1.9, margin: '16px 0 0', direction: 'rtl', fontFamily: 'var(--font-body)' }}>
                لو دفعت والاشتراك مفتحش، كلّمنا على واتساب على <span dir="ltr">01097931713</span> وابعت رقم الدفع. هنفعّلهولك، ولو محصلش، فلوسك ترجع خلال ٣ أيام.
              </p>
              {user ? (
                // مسجل دخول ومش مشترك: زرار اشتراك يوديه لصفحة فيها بوابة الدفع، مش صفحة تسجيل
                <Link href="/nutrition" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                  {ar ? 'اشترك دلوقتي' : 'SUBSCRIBE NOW'}
                </Link>
              ) : (
                <Link href="/register" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                  {ar ? 'سجّل ببلاش' : 'START FREE'}
                </Link>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </>
  );
}
