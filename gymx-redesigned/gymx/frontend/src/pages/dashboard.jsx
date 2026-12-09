import { useState, useEffect, useRef } from 'react';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useForm } from 'react-hook-form';
import { FieldError, numberRule } from '../components/ui/FieldError';
import { motion, AnimatePresence, useInView } from 'motion/react';
import CountUp from '../components/ui/CountUp';
import {
  Dumbbell, Flame, Target, ChevronRight, Plus, BarChart2,
  Clock, CheckCircle, Zap, Scale, ClipboardList, Utensils, Calculator, Check, Ruler, ChevronDown,
} from 'lucide-react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import dynamic from 'next/dynamic';
import { useLang } from '../context/LangContext';
import { supabase } from '../lib/supabaseClient';
import { programProgress, programTimelineText } from '../lib/programProgress';
import { PROGRAMS } from '../data/programs';
import toast from 'react-hot-toast';

// Recharts بيتحمّل في chunk لوحده على الداشبورد بس
const WeightChart = dynamic(() => import('../components/WeightChart'), { ssr: false });

function Reveal({ children, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-50px' });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.45, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      {children}
    </motion.div>
  );
}

function GlassCard({ children, style = {}, accentColor }) {
  return (
    <motion.div
      whileHover={{
        borderColor: accentColor ? `${accentColor}66` : 'var(--glass-border-hover)',
        y: -2,
      }}
      transition={{ duration: 0.2 }}
      className="glass-card"
      style={{
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </motion.div>
  );
}

// مدة الجلسة بالكلام الواضح: "1د" كانت بتتقري دقيقة واحدة مش جلسة واحدة
// تمارين الجلسة: بنجيبها من بيانات البرنامج بنفس اسم البرنامج واسم اليوم
function sessionExercises(session) {
  if (!session) return [];
  const title = session.program_title || session.program_name || '';
  const program = PROGRAMS.find(p => p.subtitle === title || p.title === title);
  if (!program) return [];
  const label = (session.day_label || '').trim();
  const day = program.days_detail.find(d => d.day === label || d.day.startsWith(label));
  return day ? day.exercises : [];
}

function durationText(minutes, ar) {
  const n = Number(minutes) || 0;
  if (!ar) return `${n} min`;
  if (n === 1) return 'دقيقة واحدة';
  if (n === 2) return 'دقيقتين';
  if (n >= 3 && n <= 10) return `${n} دقايق`;
  return `${n} دقيقة`;
}

function StatBox({ icon: Icon, label, value, sub, accent = 'var(--volt)', delay = 0, count, decimals = 0, suffix = '' }) {
  return (
    <Reveal delay={delay}>
      <GlassCard accentColor={accent} style={{ padding: '14px 12px', height: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              background: 'var(--volt-dim)',
              border: '1px solid rgba(255, 90, 31, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon size={17} color={accent} />
          </div>
          {sub && (
            <span
              style={{
                fontSize: '0.6rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--volt-bright)',
                padding: '2px 7px',
                borderRadius: 4,
                background: 'var(--volt-dim)',
                border: '1px solid rgba(255, 90, 31, 0.35)',
              }}
            >
              {sub}
            </span>
          )}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '1.55rem',
            color: 'var(--chalk)',
            lineHeight: 1,
          }}
        >
          {typeof count === 'number' && Number.isFinite(count) ? (
            <>
              <CountUp value={count} decimals={decimals} />
              {suffix}
            </>
          ) : (
            value
          )}
        </div>
        <div
          style={{
            fontSize: '0.7rem',
            fontFamily: 'var(--font-mono)',
            color: 'var(--ash-light)',
            marginTop: 6,
            lineHeight: 1.35,
          }}
        >
          {label}
        </div>
      </GlassCard>
    </Reveal>
  );
}

function WeightEntry({ date, weight, change }) {
  const positive = change > 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '9px 0',
        borderBottom: '1px solid var(--glass-border)',
      }}
    >
      <span style={{ fontSize: '0.75rem', color: 'var(--ash-light)', fontFamily: 'var(--font-mono)' }}>
        {date}
      </span>
      <span style={{ fontSize: '0.92rem', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--chalk)' }}>
        {weight} kg
      </span>
      {change !== 0 && (
        <span
          style={{
            fontSize: '0.62rem',
            fontFamily: 'var(--font-mono)',
            color: positive ? 'var(--volt-bright)' : 'var(--chalk)',
            padding: '2px 7px',
            borderRadius: 4,
            background: positive ? 'rgba(255, 90, 31, 0.14)' : 'rgba(255, 255, 255, 0.06)',
            border: positive ? '1px solid rgba(255, 90, 31, 0.3)' : '1px solid var(--glass-border)',
          }}
        >
          {positive ? '+' : ''}{change.toFixed(1)}
        </span>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { lang } = useLang();
  const ar = lang === 'ar';
  const router = useRouter();

  const [dataLoading, setDataLoading] = useState(true);
  const [programs, setPrograms] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [weightLog, setWeightLog] = useState([]);
  const weightForm = useForm({ mode: 'onTouched', defaultValues: { v: '' } });
  const [weightSaved, setWeightSaved] = useState(false);
  const [loadingWeight, setLoadingWeight] = useState(false);
  const [measurements, setMeasurements] = useState([]);
  const [measKind, setMeasKind] = useState('waist');
  const measForm = useForm({ mode: 'onTouched', defaultValues: { v: '' } });
  const [savingMeas, setSavingMeas] = useState(false);
  const [weekDays, setWeekDays] = useState([]);
  const [streak, setStreak] = useState(0);
  const [openSession, setOpenSession] = useState(null);
  const [goalWeight, setGoalWeight] = useState(null);
  const goalForm = useForm({ mode: 'onTouched', defaultValues: { v: '' } });
  const [editingGoal, setEditingGoal] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  const dateLocale = ar ? 'ar-EG' : 'en-US';

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      router.push('/login?from=/dashboard');
      return;
    }

    let active = true;
    let pending = 5;
    const markLoaded = () => { pending -= 1; if (pending <= 0 && active) setDataLoading(false); };

    supabase
      .from('user_programs')
      .select('*')
      .eq('user_id', user.id)
      .then(({ data }) => {
        markLoaded();
        if (active && data) setPrograms(data);
      });

    supabase
      .from('workout_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(90)
      .then(({ data }) => {
        markLoaded();
        if (!active || !data) return;
        setSessions(data);

        const sessionDates = [...new Set(data.map((s) => new Date(s.created_at).toDateString()))];
        let count = 0;
        const today = new Date();
        // لو لسه متمرنش النهاردة، بنعدّ من إمبارح — عشان الاستمرارية متبقاش صفر كل يوم الصبح
        const startOffset = sessionDates.includes(today.toDateString()) ? 0 : 1;
        for (let i = startOffset; i < 90; i++) {
          const d = new Date(today);
          d.setDate(today.getDate() - i);
          if (sessionDates.includes(d.toDateString())) {
            count++;
          } else if (i > 0) {
            break;
          }
        }
        setStreak(count);

        const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const daysEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        const todayIdx = new Date().getDay();

        setWeekDays((ar ? daysAr : daysEn).map((label, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (todayIdx - i));
          return {
            label,
            today: i === todayIdx,
            done: i <= todayIdx && sessionDates.includes(d.toDateString()),
          };
        }));
      });

    supabase
      .from('weight_log')
      .select('*')
      .eq('user_id', user.id)
      .order('logged_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        markLoaded();
        if (active && data) setWeightLog(data);
      });

    supabase
      .from('users')
      .select('goal_weight')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        markLoaded();
        if (active && data?.goal_weight) setGoalWeight(data.goal_weight);
      });

    supabase
      .from('measurements')
      .select('*')
      .eq('user_id', user.id)
      .order('measured_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(120)
      .then(({ data }) => {
        markLoaded();
        if (active && data) setMeasurements(data);
      });

    return () => {
      active = false;
    };
  }, [user, authLoading, ar, router]);

  // حفظ هدف الوزن عن طريق دالة set_goal_weight في Supabase (بتعدّل goal_weight بس)
  const saveGoal = goalForm.handleSubmit(async ({ v }) => {
    const parsed = parseFloat(v);
    if (!user?.id) return;
    setSavingGoal(true);
    const { data, error } = await supabase.rpc('set_goal_weight', { goal: parsed });
    setSavingGoal(false);
    if (error || data !== 'ok') {
      toast.error(ar ? 'حصل خطأ، جرب تاني' : 'Something went wrong, try again');
      return;
    }
    setGoalWeight(parsed);
    goalForm.reset({ v: '' });
    setEditingGoal(false);
    toast.success(ar ? 'تم حفظ هدفك' : 'Goal saved');
  });

  // أحدث قراءتين لكل نوع قياس (الأحدث الأول)
  const latestByKind = measurements.reduce((acc, m) => {
    if (!acc[m.kind]) acc[m.kind] = [];
    if (acc[m.kind].length < 2) acc[m.kind].push(m);
    return acc;
  }, {});

  const MEAS_KINDS = [
    { id: 'waist', ar: 'محيط البطن', downGood: true, hint: 'وسطك عند السرة' },
    { id: 'chest', ar: 'الصدر', downGood: false, hint: 'أوسع نقطة حوالين صدرك' },
    { id: 'arm', ar: 'الدراع', downGood: false, hint: 'محيط دراعك وهو مشدود' },
    { id: 'hips', ar: 'الورك', downGood: true, hint: 'أوسع نقطة حوالين وركك' },
    { id: 'thigh', ar: 'الفخذ', downGood: false, hint: 'محيط الفخذ من أوسع نقطة' },
    { id: 'shoulders', ar: 'الأكتاف', downGood: false, hint: 'حوالين كتفيك من أوسع نقطة' },
  ];

  const saveMeasurement = measForm.handleSubmit(async ({ v }) => {
    const parsed = parseFloat(v);
    if (!user?.id) return;
    setSavingMeas(true);
    const { error } = await supabase.from('measurements').insert({
      user_id: user.id,
      kind: measKind,
      value_cm: parsed,
      measured_at: new Date().toISOString().slice(0, 10),
    });
    setSavingMeas(false);
    if (error) {
      toast.error(ar ? 'حصل خطأ، جرب تاني' : 'Something went wrong, try again');
      return;
    }
    toast.success(ar ? 'تم تسجيل القياس' : 'Measurement logged');
    measForm.reset({ v: '' });
    const { data } = await supabase
      .from('measurements')
      .select('*')
      .eq('user_id', user.id)
      .order('measured_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(120);
    if (data) setMeasurements(data);
  });

  const logWeight = weightForm.handleSubmit(async ({ v }) => {
    const parsed = parseFloat(v);
    if (!user?.id) return;

    setLoadingWeight(true);
    const { error } = await supabase.from('weight_log').insert({
      user_id: user.id,
      weight: parsed,
      logged_at: new Date().toISOString(),
    });

    if (error) {
      toast.error(ar ? 'حصل خطأ، جرب تاني' : 'Something went wrong, try again');
      setLoadingWeight(false);
      return;
    }

    const { data } = await supabase
      .from('weight_log')
      .select('*')
      .eq('user_id', user.id)
      .order('logged_at', { ascending: false })
      .limit(10);

    if (data) setWeightLog(data);
    weightForm.reset({ v: '' });
    setLoadingWeight(false);
    setWeightSaved(true);
    setTimeout(() => setWeightSaved(false), 1600);
    toast.success(ar ? 'تم تسجيل الوزن' : 'Weight logged');
  });

  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();

  const totalSessions = sessions.filter((s) => {
    const d = new Date(s.created_at);
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  }).length;

  const trainedToday = sessions.some((s) => new Date(s.created_at).toDateString() === now.toDateString());
  const currentWeight = weightLog[0]?.weight ?? '—';

  // أساس واحد للتغيير: أول وزن مسجّل (الأقدم)، عشان الرقم اللي تحت يطابق "من أول تسجيل"
  const startWeight = weightLog.length ? Number(weightLog[weightLog.length - 1].weight) : null;
  // التغير من البداية: موجب = نزل وزن، سالب = زاد
  const changeFromStart =
    startWeight != null && currentWeight !== '—' ? Number((startWeight - Number(currentWeight)).toFixed(1)) : null;
  const toGoal =
    goalWeight && currentWeight !== '—' ? Number(Math.abs(Number(currentWeight) - goalWeight).toFixed(1)) : null;
  const progressPct =
    startWeight && goalWeight && currentWeight !== '—' && startWeight !== goalWeight
      ? Math.min(100, Math.max(0, Math.round(((startWeight - Number(currentWeight)) / (startWeight - Number(goalWeight))) * 100)))
      : 0;

  const lastSession = sessions[0];

  const quickLinks = [
    { href: '/exercises', label: ar ? 'التمارين' : 'Exercises', Icon: Dumbbell },
    { href: '/programs', label: ar ? 'البرامج' : 'Programs', Icon: ClipboardList },
    { href: '/nutrition', label: ar ? 'التغذية' : 'Nutrition', Icon: Utensils },
    { href: '/tools', label: ar ? 'الحاسبات' : 'Calculators', Icon: Calculator },
  ];

  if (authLoading || dataLoading) return <DashboardSkeleton />;
  if (!user) return null;

  return (
    <>
      <Head>
        <title>{ar ? 'صفحتي' : 'My Dashboard'} — GYMZ</title>
      </Head>

      <div
        style={{
          minHeight: '100vh',
          paddingTop: 72,
          paddingBottom: 80,
          position: 'relative',
          background: 'var(--bg)',
          direction: ar ? 'rtl' : 'ltr',
        }}
      >
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse 55% 35% at 15% 25%, var(--volt-glow) 0%, transparent 60%), radial-gradient(ellipse 40% 40% at 85% 75%, var(--volt-glow) 0%, transparent 60%)',
          }}
        />

        <div style={{ maxWidth: 960, margin: '0 auto', padding: '0 20px', position: 'relative', zIndex: 1 }}>
          {/* GREETING */}
          <Reveal>
            <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="rule-orange" />
              <span className="label-tag">{ar ? 'أهلاً بيك' : 'WELCOME BACK'}</span>
            </div>
            <div style={{ marginBottom: 24, marginTop: -12 }}>
              <h1
                className="break-long"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 'clamp(2rem,5vw,3rem)',
                  letterSpacing: ar ? 0 : '0.01em',
                  textTransform: ar ? 'none' : 'uppercase',
                  color: 'var(--chalk)',
                  lineHeight: 1.05,
                }}
              >
                {user.name || (ar ? 'بطل' : 'CHAMP')}
              </h1>
            </div>
          </Reveal>

          {/* WEEK STRIP */}
          <Reveal delay={0.05}>
            <GlassCard style={{ padding: '18px 22px', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem' }}>
                  {ar ? 'أيام الأسبوع' : 'THIS WEEK'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
                {weekDays.map((d, i) => (
                  <div key={i} style={{ textAlign: 'center', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        margin: '0 auto 6px',
                        borderRadius: 10,
                        border: `1px solid ${d.today ? 'var(--volt)' : d.done ? 'rgba(255, 90, 31, 0.45)' : 'var(--glass-border)'}`,
                        background: d.today
                          ? 'var(--volt-dim)'
                          : d.done
                            ? 'rgba(255, 90, 31, 0.1)'
                            : 'rgba(255,255,255,0.02)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 5,
                      }}
                    >
                      {d.done && !d.today && <Check size={10} strokeWidth={3} style={{ color: 'var(--volt-bright)' }} />}
                      {d.today && <span style={{ fontSize: '0.65rem', color: 'var(--volt)' }}>●</span>}
                    </div>
                    <span
                      className="truncate-1"
                      style={{
                        display: 'block',
                        fontSize: '0.62rem',
                        fontFamily: 'var(--font-body)',
                        color: d.today ? 'var(--volt)' : d.done ? 'var(--volt-bright)' : 'var(--ash)',
                      }}
                    >
                      {d.label}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </Reveal>

          {/* الأرقام التلاتة: بيتدرب؟ · مستمر؟ · بيتقدم في البرنامج؟ */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 20 }}>
            <StatBox
              icon={Dumbbell}
              label={ar ? 'جلسات الشهر' : 'SESSIONS/MO'}
              value={totalSessions || '—'}
              accent="var(--volt-bright)"
              delay={0.05}
              count={totalSessions || undefined}
            />
            <StatBox
              icon={Flame}
              label={ar ? 'الاستمرارية' : 'STREAK'}
              value={`${streak} ${ar ? 'يوم' : 'd'}`}
              sub={trainedToday ? (ar ? '+1 اليوم' : '+1 today') : null}
              accent="var(--volt)"
              delay={0.1}
              count={streak || undefined}
              suffix={ar ? ' يوم' : ' d'}
            />
            <StatBox
              icon={Target}
              label={ar ? 'تقدم البرنامج' : 'PROGRAM'}
              value={programs.length ? `${programProgress(programs[0], sessions)}%` : '—'}
              accent="var(--volt)"
              delay={0.15}
            />
          </div>

          {/* LAST WORKOUT */}
          {lastSession && (
            <Reveal delay={0.08}>
              <GlassCard style={{ padding: '18px 22px', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: 'var(--volt-dim)',
                        border: '1px solid var(--glass-border-hover)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Dumbbell size={16} color="var(--volt)" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: 'var(--ash)', marginBottom: 3 }}>
                        {ar ? 'آخر تمرين' : 'LAST WORKOUT'}
                      </div>
                      <div className="truncate-1" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--chalk)' }}>
                        {lastSession.name || lastSession.program_name || (ar ? 'جلسة تمرين' : 'Workout session')}
                      </div>
                    </div>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--ash-light)', flexShrink: 0 }}>
                    {new Date(lastSession.created_at).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </GlassCard>
            </Reveal>
          )}

          {/* BOTTOM GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
            {/* WEIGHT LOG */}
            <Reveal delay={0.1}>
              <GlassCard style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <Scale size={15} color="var(--volt)" />
                  <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                    {ar ? 'سجل الوزن' : 'WEIGHT LOG'}
                  </h2>
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                  <input
                    className={`input${weightForm.formState.errors.v ? ' is-invalid' : ''}`}
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    aria-invalid={!!weightForm.formState.errors.v}
                    placeholder={ar ? 'وزنك اليوم (kg)' : "Today's weight (kg)"}
                    {...weightForm.register('v', numberRule({ min: 30, max: 300,
                      required: ar ? 'اكتب وزنك بالكيلو' : 'Enter your weight in kg',
                      range: ar ? 'الوزن لازم يكون بين 30 و 300 كجم' : 'Weight must be between 30 and 300 kg' }))}
                    onKeyDown={(e) => e.key === 'Enter' && logWeight(e)}
                    style={{ flex: 1, padding: '9px 12px', fontSize: '0.875rem' }}
                  />
                  <motion.button
                    type="button"
                    onClick={logWeight}
                    disabled={loadingWeight}
                    whileTap={{ scale: 0.96 }}
                    className="btn btn-primary"
                    style={{ padding: '9px 14px', fontSize: '0.8rem' }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {weightSaved ? (
                        <motion.span
                          key="saved"
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <Check size={14} strokeWidth={3} /> {ar ? 'تم' : 'DONE'}
                        </motion.span>
                      ) : (
                        <motion.span
                          key="idle"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.12 }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <Plus size={14} /> {ar ? 'سجل' : 'LOG'}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </div>
                <FieldError error={weightForm.formState.errors.v} />

                {currentWeight !== '—' && (
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, margin: '10px 0 0' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2.4rem', color: 'var(--chalk)', lineHeight: 1 }}>
                      {currentWeight}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--ash-light)' }}>{ar ? 'كجم' : 'kg'}</span>
                    {changeFromStart != null && changeFromStart !== 0 && (
                      <span style={{ fontSize: '0.8rem', color: changeFromStart > 0 ? '#4ade80' : '#f87171', fontFamily: 'var(--font-body)' }}>
                        {changeFromStart > 0 ? `▼ ${changeFromStart}` : `▲ ${Math.abs(changeFromStart)}`} {ar ? 'كجم من البداية' : 'kg from start'}
                      </span>
                    )}
                  </div>
                )}

                {weightLog && weightLog.length >= 2 && (
                  <WeightChart data={weightLog} goal={goalWeight} />
                )}

                {/* تحديد/تغيير هدف الوزن */}
                {currentWeight !== '—' && (!goalWeight || editingGoal ? (
                  !editingGoal ? (
                    <button
                      type="button"
                      onClick={() => setEditingGoal(true)}
                      style={{
                        background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer',
                        color: 'var(--volt)', fontSize: '0.78rem', fontFamily: 'var(--font-body)',
                      }}
                    >
                      {ar ? '+ حدّد هدفك بالكيلو عشان تتابع تقدمك' : '+ Set your goal weight'}
                    </button>
                  ) : (
                    <div style={{ margin: '8px 0 14px' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className={`input${goalForm.formState.errors.v ? ' is-invalid' : ''}`}
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        aria-invalid={!!goalForm.formState.errors.v}
                        placeholder={ar ? 'هدفك (كجم)' : 'Goal (kg)'}
                        {...goalForm.register('v', numberRule({ min: 20, max: 400,
                          required: ar ? 'اكتب هدفك بالكيلو' : 'Enter your goal in kg',
                          range: ar ? 'الهدف لازم يكون بين 20 و 400 كجم' : 'Goal must be between 20 and 400 kg' }))}
                        onKeyDown={(e) => e.key === 'Enter' && saveGoal(e)}
                        style={{ flex: 1, padding: '9px 12px', fontSize: '0.875rem' }}
                      />
                      <button
                        type="button"
                        onClick={saveGoal}
                        disabled={savingGoal}
                        className="btn btn-primary"
                        style={{ padding: '9px 14px', fontSize: '0.8rem' }}
                      >
                        {ar ? 'حفظ' : 'SAVE'}
                      </button>
                      {goalWeight && (
                        <button
                          type="button"
                          onClick={() => { setEditingGoal(false); goalForm.reset({ v: '' }); }}
                          className="btn btn-outline"
                          style={{ padding: '9px 12px', fontSize: '0.8rem' }}
                        >
                          {ar ? 'إلغاء' : 'CANCEL'}
                        </button>
                      )}
                    </div>
                    <FieldError error={goalForm.formState.errors.v} />
                    </div>
                  )
                ) : null)}

                {currentWeight !== '—' && goalWeight && (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)' }}>
                        {ar ? 'تقدمك نحو الهدف' : 'PROGRESS TO GOAL'}
                      </span>
                      <span style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--volt)' }}>
                        {progressPct}%
                      </span>
                    </div>
                    <div className="progress-bar" style={{ height: 10 }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(progressPct, 0)}%` }}
                        transition={{ duration: 0.8, delay: 0.25 }}
                        className="progress-fill"
                      />
                    </div>
                    {toGoal != null && (
                      <p style={{ fontSize: '0.72rem', color: 'var(--ash-light)', fontFamily: 'var(--font-body)', margin: '8px 0 0' }}>
                        {toGoal === 0
                          ? (ar ? 'وصلت لهدفك!' : 'Goal reached!')
                          : (ar ? `باقي ${toGoal} كجم لهدفك` : `${toGoal} kg to your goal`)}
                        {' · '}
                        <button
                          type="button"
                          onClick={() => setEditingGoal(true)}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--volt)', fontSize: '0.72rem', fontFamily: 'var(--font-body)' }}
                        >
                          {ar ? 'غيّر الهدف' : 'Change goal'}
                        </button>
                      </p>
                    )}
                  </div>
                )}

                {weightLog.length === 0 ? (
                  <p style={{ color: 'var(--ash)', fontSize: '0.78rem', textAlign: 'center', padding: '16px 0' }}>
                    {ar ? 'سجّل وزنك اليوم وابدأ تتابع!' : 'Log your weight today and start tracking!'}
                  </p>
                ) : (
                  weightLog.slice(0, 5).map((entry, i) => (
                    <motion.div
                      key={entry.id || i}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: i * 0.06, ease: [0.25, 0.46, 0.45, 0.94] }}
                    >
                      <WeightEntry
                        date={new Date(entry.logged_at).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' })}
                        weight={entry.weight}
                        change={weightLog.length > 1 ? Number((Number(weightLog[weightLog.length - 1].weight) - Number(entry.weight)).toFixed(1)) : 0}
                      />
                    </motion.div>
                  ))
                )}
              </GlassCard>
            </Reveal>

            {/* MEASUREMENTS */}
            <Reveal delay={0.12}>
              <GlassCard style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <Ruler size={15} color="var(--volt)" />
                  <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                    {ar ? 'قياساتك' : 'MEASUREMENTS'}
                  </h2>
                </div>
                <p style={{ color: 'var(--ash)', fontSize: '0.72rem', fontFamily: 'var(--font-body)', lineHeight: 1.8, margin: '0 0 14px' }}>
                  {ar
                    ? 'سجّل مقاسات جسمك بالسنتي بشريط قياس، وقيس كل أسبوعين وشوف التغيّر.'
                    : 'Log your body measurements in cm with a tape, every two weeks.'}
                </p>

                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                  <select
                    value={measKind}
                    onChange={(e) => setMeasKind(e.target.value)}
                    className="input"
                    style={{ padding: '9px 12px', fontSize: '0.875rem', background: 'var(--carbon)', color: 'var(--chalk)' }}
                  >
                    {MEAS_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>{ar ? k.ar : k.id}</option>
                    ))}
                  </select>
                  <input
                    className={`input${measForm.formState.errors.v ? ' is-invalid' : ''}`}
                    type="number"
                    step="0.5"
                    inputMode="decimal"
                    aria-invalid={!!measForm.formState.errors.v}
                    placeholder={ar ? 'سم' : 'cm'}
                    {...measForm.register('v', numberRule({ min: 1, max: 399,
                      required: ar ? 'اكتب القياس بالسنتيمتر' : 'Enter the measurement in cm',
                      range: ar ? 'القياس لازم يكون بين 1 و 399 سم' : 'Measurement must be between 1 and 399 cm' }))}
                    onKeyDown={(e) => e.key === 'Enter' && saveMeasurement(e)}
                    style={{ width: 80, padding: '9px 12px', fontSize: '0.875rem' }}
                  />
                  <motion.button
                    type="button"
                    onClick={saveMeasurement}
                    disabled={savingMeas}
                    whileTap={{ scale: 0.96 }}
                    className="btn btn-primary"
                    style={{ padding: '9px 14px', fontSize: '0.8rem' }}
                  >
                    <Plus size={14} /> {ar ? 'سجل' : 'LOG'}
                  </motion.button>
                </div>
                <FieldError error={measForm.formState.errors.v} />
                <p style={{ color: 'var(--ash-light)', fontSize: '0.7rem', fontFamily: 'var(--font-body)', margin: '6px 0 14px' }}>
                  {ar
                    ? `${MEAS_KINDS.find((k) => k.id === measKind)?.ar}: ${MEAS_KINDS.find((k) => k.id === measKind)?.hint}`
                    : MEAS_KINDS.find((k) => k.id === measKind)?.hint}
                </p>

                {Object.keys(latestByKind).length === 0 ? (
                  <p style={{ color: 'var(--ash)', fontSize: '0.78rem', textAlign: 'center', padding: '16px 0' }}>
                    {ar ? 'سجّل أول قياس وابدأ تتابع التغير!' : 'Log your first measurement and start tracking!'}
                  </p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 10 }}>
                    {MEAS_KINDS.filter((k) => latestByKind[k.id]).map((k) => {
                      const [latest, prev] = latestByKind[k.id];
                      const change = prev ? Number((latest.value_cm - prev.value_cm).toFixed(1)) : null;
                      const good = change != null && change !== 0 && (k.downGood ? change < 0 : change > 0);
                      return (
                        <div
                          key={k.id}
                          style={{
                            background: 'rgba(255, 255, 255, 0.04)',
                            border: '1px solid var(--glass-border)',
                            borderRadius: 12,
                            padding: '12px 8px',
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ fontSize: '0.68rem', color: 'var(--ash-light)', fontFamily: 'var(--font-body)' }}>{ar ? k.ar : k.id}</div>
                          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--chalk)', margin: '4px 0' }}>
                            {latest.value_cm}
                          </div>
                          {change != null && change !== 0 ? (
                            <div style={{ fontSize: '0.68rem', color: good ? '#4ade80' : '#f87171', fontFamily: 'var(--font-body)' }}>
                              {change > 0 ? `▲ ${change}` : `▼ ${Math.abs(change)}`} {ar ? 'سم' : 'cm'}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.68rem', color: 'var(--ash)', fontFamily: 'var(--font-body)' }}>
                              {change === 0 ? (ar ? 'ثابت' : 'same') : '—'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            </Reveal>

            {/* RIGHT COLUMN */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* ENROLLED PROGRAMS */}
              <Reveal delay={0.15}>
                <GlassCard style={{ padding: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <BarChart2 size={15} color="var(--volt)" />
                      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                        {ar ? 'برامجي' : 'MY PROGRAMS'}
                      </h2>
                    </div>
                    <Link
                      href="/programs"
                      style={{
                        fontSize: '0.62rem',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        color: 'var(--volt)',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      {ar ? 'كل البرامج' : 'ALL PROGRAMS'}{' '}
                      <ChevronRight size={11} style={{ transform: ar ? 'rotate(180deg)' : 'none' }} />
                    </Link>
                  </div>

                  {programs.length === 0 ? (
                    <Link
                      href="/programs"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '14px',
                        background: 'var(--volt-dim)',
                        border: '1px dashed var(--glass-border-hover)',
                        borderRadius: 10,
                        color: 'var(--volt)',
                        fontSize: '0.8rem',
                        textDecoration: 'none',
                      }}
                    >
                      <Zap size={13} /> {ar ? 'انضم لأول برنامج' : 'Join your first program'}
                    </Link>
                  ) : (
                    programs.slice(0, 2).map((p, i) => (
                      <div
                        key={p.id || i}
                        style={{
                          padding: '14px',
                          background: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid var(--glass-border)',
                          borderRadius: 10,
                          marginBottom: 8,
                        }}
                      >
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', marginBottom: 10 }}>
                          {p.program_title_ar || p.program_title || (ar ? 'برنامج' : 'Program')}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)' }}>
                            {ar ? 'التقدم' : 'PROGRESS'}
                          </span>
                          <span style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--volt)' }}>
                            {programProgress(p, sessions)}%
                          </span>
                        </div>
                        <div className="progress-bar">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${programProgress(p, sessions)}%` }}
                            transition={{ duration: 0.8, delay: 0.25 }}
                            className="progress-fill"
                          />
                        </div>
                        {programTimelineText(p, ar) && (
                          <p style={{ fontSize: '0.62rem', color: 'var(--ash-light)', fontFamily: 'var(--font-body)', margin: '6px 0 0' }}>
                            {programTimelineText(p, ar)}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </GlassCard>
              </Reveal>

              {/* RECENT SESSIONS */}
              <Reveal delay={0.2}>
                <GlassCard style={{ padding: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                    <Clock size={15} color="var(--volt)" />
                    <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                      {ar ? 'آخر الجلسات' : 'RECENT SESSIONS'}
                    </h2>
                  </div>

                  {sessions.length === 0 ? (
                    <p style={{ color: 'var(--ash)', fontSize: '0.78rem', textAlign: 'center', padding: '16px 0' }}>
                      {ar ? 'ما عندكش جلسات مسجلة لسه' : 'No sessions logged yet'}
                    </p>
                  ) : (
                    sessions.slice(0, 5).map((s, i) => {
                      const key = s.id || i;
                      const isOpen = openSession === key;
                      const items = sessionExercises(s);
                      return (
                        <div key={key} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                          <button
                            type="button"
                            onClick={() => setOpenSession(isOpen ? null : key)}
                            aria-expanded={isOpen}
                            aria-controls={`session-panel-${key}`}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '11px 0',
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              textAlign: 'start',
                              font: 'inherit',
                              color: 'inherit',
                            }}
                          >
                            <CheckCircle size={14} color="var(--volt)" style={{ flexShrink: 0 }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="truncate-1" style={{ fontSize: '0.8rem', color: 'var(--chalk)' }}>
                                {s.name || s.program_name || (ar ? 'جلسة تمرين' : 'Workout session')}
                              </div>
                              <div style={{ fontSize: '0.62rem', color: 'var(--ash)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                                {new Date(s.created_at).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' })}
                              </div>
                            </div>
                            {s.duration_min > 0 && (
                              <span style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', flexShrink: 0 }}>
                                {durationText(s.duration_min, ar)}
                              </span>
                            )}
                            <ChevronDown
                              size={14}
                              color="var(--ash-light)"
                              style={{ flexShrink: 0, transition: 'transform 200ms ease', transform: isOpen ? 'rotate(180deg)' : 'none' }}
                            />
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                id={`session-panel-${key}`}
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: 'easeOut' }}
                                style={{ overflow: 'hidden' }}
                              >
                                <div style={{ padding: '2px 0 12px 24px' }}>
                                  <div style={{ fontSize: '0.64rem', fontFamily: 'var(--font-mono)', color: 'var(--volt-bright)', marginBottom: 8 }}>
                                    {[s.day_label, durationText(s.duration_min, ar)].filter(Boolean).join(' · ')}
                                  </div>
                                  {items.length === 0 ? (
                                    <div style={{ fontSize: '0.74rem', color: 'var(--ash)' }}>
                                      {ar ? 'مفيش تفاصيل محفوظة للجلسة دي' : 'No details saved for this session'}
                                    </div>
                                  ) : (
                                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
                                      {items.map((it, k) => (
                                        <li key={k} style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                                          <span style={{ width: 4, height: 4, borderRadius: 2, background: 'var(--volt)', flexShrink: 0, marginTop: 6 }} />
                                          <span style={{ fontSize: '0.76rem', color: 'var(--chalk)', minWidth: 0 }}>
                                            {it.name}
                                            {it.detail && (
                                              <span style={{ color: 'var(--ash-light)', fontSize: '0.7rem' }}> — {it.detail}</span>
                                            )}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })
                  )}
                </GlassCard>
              </Reveal>

              {/* QUICK ACTIONS */}
              <Reveal delay={0.25}>
                <GlassCard style={{ padding: '20px 24px' }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>
                    {ar ? 'روابط سريعة' : 'QUICK LINKS'}
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {quickLinks.map(({ href, label, Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '12px',
                          background: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid var(--glass-border)',
                          borderRadius: 10,
                          textDecoration: 'none',
                          color: 'var(--chalk)',
                          fontSize: '0.8rem',
                          fontFamily: 'var(--font-body)',
                          transition: 'border-color 150ms, background 150ms',
                        }}
                      >
                        <Icon size={15} color="var(--volt)" />
                        <span>{label}</span>
                      </Link>
                    ))}
                  </div>
                </GlassCard>
              </Reveal>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
