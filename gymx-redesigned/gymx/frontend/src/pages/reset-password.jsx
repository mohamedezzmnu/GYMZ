import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabaseClient';
import { useLang } from '../context/LangContext';
import AuthLayout from '../components/layout/AuthLayout';
import { authErrorText } from '../lib/authErrors';

// صفحة نسيت الباسورد: خطوة 1 بتبعت لينك على الإيميل، وخطوة 2 (لما اللينك يفتح الصفحة دي) بتحط باسورد جديد
export default function ResetPasswordPage() {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const router = useRouter();
  const [recovery, setRecovery] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const sendLink = async (e) => {
    e.preventDefault();
    if (!email) { setError(ar ? 'اكتب إيميلك الأول' : 'Enter your email first'); return; }
    setLoading(true); setError('');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setLoading(false);
    if (err) setError(authErrorText(err, ar, 'مش قادرين نبعت اللينك دلوقتي — جرب تاني')); else setSent(true);
  };

  const saveNew = async (e) => {
    e.preventDefault();
    if (password.length < 8) { setError(ar ? 'الباسورد 8 حروف على الأقل' : 'Password must be at least 8 characters'); return; }
    setLoading(true); setError('');
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) { setError(authErrorText(err, ar, 'مش قادرين نغير الباسورد دلوقتي — جرب تاني')); return; }
    toast.success(ar ? 'اتغير الباسورد' : 'Password updated');
    router.push('/');
  };

  const note = { textAlign: 'center', color: 'var(--ash)', fontSize: '0.875rem' };

  return (
    <AuthLayout
      ar={ar}
      eyebrow={ar ? 'الباسورد' : 'PASSWORD'}
      title={ar ? (recovery ? 'باسورد جديد' : 'نسيت الباسورد') : (recovery ? 'NEW PASSWORD' : 'FORGOT PASSWORD')}
      subtitle={ar ? (recovery ? 'اكتب الباسورد الجديد.' : 'اكتب إيميلك وهنبعتلك لينك تغيّر بيه الباسورد.') : (recovery ? 'Enter your new password.' : 'Enter your email and we will send you a reset link.')}
    >
      {sent ? (
        <p style={note}>{ar ? 'لو الإيميل ده عليه حساب، هيوصله لينك تغيير الباسورد. شوف الـ Inbox والـ Spam.' : 'If an account exists for this email, a reset link is on its way. Check Inbox and Spam.'}</p>
      ) : (
        <form onSubmit={recovery ? saveNew : sendLink} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {error && <div role="alert" style={{ color: '#f87171', fontSize: '0.85rem' }}>{error}</div>}
          {recovery ? (
            <div>
              <label className="label" htmlFor="new-password">{ar ? 'الباسورد الجديد' : 'NEW PASSWORD'}</label>
              <input className="input" id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="reset-email">{ar ? 'الإيميل' : 'EMAIL'}</label>
              <input className="input" id="reset-email" type="email" autoComplete="email" inputMode="email" placeholder={ar ? 'اكتب إيميلك' : 'your@email.com'} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? (ar ? 'ثواني...' : 'Please wait...') : recovery ? (ar ? 'احفظ الباسورد' : 'SAVE PASSWORD') : (ar ? 'ابعتلي اللينك' : 'SEND LINK')}
          </button>
        </form>
      )}
      <p style={{ ...note, marginTop: 20 }}>
        <Link href="/login" style={{ color: 'var(--volt)', textDecoration: 'none', fontWeight: 600 }}>{ar ? 'رجوع لتسجيل الدخول' : 'Back to sign in'}</Link>
      </p>
    </AuthLayout>
  );
}
