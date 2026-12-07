import FooterLinks from '../components/layout/FooterLinks';
import Head from 'next/head';
import { Toaster } from 'react-hot-toast';
import { MotionConfig, motion } from 'motion/react';
import { useRouter } from 'next/router';
import { useEffect } from 'react';
import { AuthProvider } from '../context/AuthContext';
import { LangProvider, useLang } from '../context/LangContext';
import Navbar from '../components/layout/Navbar';
import ErrorBoundary from '../components/layout/ErrorBoundary';
import 'glisse/styles.css';
import '../styles/globals.css';

function ThemedToaster() {
  const { isRTL } = useLang();
  return (
    <Toaster
      position="bottom-center"
      containerStyle={{ direction: isRTL ? 'rtl' : 'ltr' }}
      toastOptions={{
        duration: 5000,
        style: {
          background: 'var(--carbon)',
          color: 'var(--chalk)',
          border: '1px solid var(--iron-light)',
          fontFamily: 'var(--font-body)',
          fontSize: '0.9rem',
          maxWidth: 420,
        },
        success: { duration: 5000, iconTheme: { primary: 'var(--accent)', secondary: '#fff' } },
        error: { duration: 7000 },
      }}
    />
  );
}

function SkipLink() {
  const { lang } = useLang();
  return (
    <a href="#main-content" className="skip-link">
      {lang === 'ar' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
    </a>
  );
}

export default function App({ Component, pageProps }) {
  const router = useRouter();

  // الموبايل: نقفل انكسار الزجاج (التلوي) ونسيب الفروست واللمعة زي ما هما.
  // القياس: الانكسار بياخد الفريم من 33ms لـ67ms وقت السكرول على موبايل بطيء.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 768px)');
    const apply = () => {
      if (mq.matches) document.documentElement.setAttribute('data-glisse-refraction', 'off');
      else document.documentElement.removeAttribute('data-glisse-refraction');
    };
    apply();
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else mq.addListener(apply);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', apply);
      else mq.removeListener(apply);
    };
  }, []);

  return (
    <LangProvider>
      <Head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
      </Head>
      <AuthProvider>
        <MotionConfig reducedMotion="user">
        <SkipLink />
        <Navbar />
        <main id="main-content" tabIndex={-1} style={{ paddingTop: 92, minHeight: '100vh' }}>
          <motion.div
            key={router.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <ErrorBoundary>
              <Component {...pageProps} />
            </ErrorBoundary>
          </motion.div>
        </main>

        <footer style={{
          borderTop: '1px solid var(--glass-border)',
          padding: '40px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}>
          <div style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 600,
            fontSize: '1.05rem',
            letterSpacing: '-0.02em',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            GYMZ
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }} />
          </div>
          <FooterLinks />
          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--ash)' }}>
            © 2026 MZ Studio. جميع الحقوق محفوظة
          </div>
        </footer>

        </MotionConfig>
        <ThemedToaster />
      </AuthProvider>
    </LangProvider>
  );
}
