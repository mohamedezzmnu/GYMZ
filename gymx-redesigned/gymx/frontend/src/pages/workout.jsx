// src/pages/workout.jsx
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// صفحة سجل الجلسة — GYMZ
// بتخلي المستخدم يسجل جلسة تمرين كاملة مع الوزن
// الجداول المستخدمة: workout_sessions + weight_log
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { useState, useEffect, useRef, useCallback } from 'react';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { WorkoutSkeleton } from '../components/ui/Skeleton';
import { motion, AnimatePresence, useInView } from 'motion/react';
import {
  CheckCircle2, Circle, Dumbbell, Scale, Flame,
  ChevronDown, ChevronUp, Plus, Save,
  Calendar, ArrowRight, Clock, Trash2,
} from 'lucide-react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { localDateKey } from '../lib/dateKey';
import { fetchLastSets, saveSessionSets } from '../lib/setLogs';
import { PROGRAMS } from '../data/programs';
import { EXERCISES } from '../data/exercises';

const PROGRAM_EXERCISE_ID_MAP = {
  'أرنولد برس': 19,
  'أوفر هيد برس': 14,
  'أوفر هيد برس بار': 14,
  'بريتشر كيرل': 24,
  'بنش برس': 1,
  'بنش برس بار': 1,
  'تراسبس بوش داون': 31,
  'ديد ليفت': 7,
  'ديد ليفت رومانيان': 37,
  'رفع أمامي': 17,
  'رفع جانبي': 16,
  'رفع سمانة': 56,
  'رفع سمانة جالس': 57,
  'رفع سمانة واقف': 56,
  'رومانيان ديد ليفت': 37,
  'رووينج بار': 9,
  'سبليت سكوات بلغاري': 41,
  'سكال كراشر': 30,
  'سكوات': 35,
  'سكوات بار': 35,
  'سيتد رووينج': 11,
  'ضغط بنش مائل': 2,
  'ضغط بنش مائل دمبل': 2,
  'ضغط كتف': 14,
  'ضغط مائل دمبل': 2,
  'عقلة': 8,
  'عقلة أو كيبل': 8,
  'فلاي دمبل': 5,
  'فلاي كيبل': 4,
  'فيس بولز': 13,
  'كيبل كيك باك': 46,
  'كيرل بار': 21,
  'كيرل بايسبس': 22,
  'لات بول داون': 10,
  'ليج اكستنشن': 39,
  'ليج برس': 36,
  'ليج كيرل': 38,
  'مط تراسبس فوق الرأس': 32,
  'هامر كيرل': 23,
  'هيب ثراست': 44,
};

const PROGRAM_EXERCISE_EN_MAP = {
  'إحماء': 'Warm-up',
  'تبريد وإطالات': 'Cool-down & Stretch',
  'أرنولد برس': 'Arnold Press',
  'أوفر هيد برس': 'Overhead Press',
  'أوفر هيد برس بار': 'Barbell Overhead Press',
  'بريتشر كيرل': 'Preacher Curl',
  'بنش برس': 'Bench Press',
  'بنش برس بار': 'Barbell Bench Press',
  'تراسبس بوش داون': 'Tricep Pushdown',
  'ديد ليفت': 'Deadlift',
  'ديد ليفت رومانيان': 'Romanian Deadlift',
  'رفع أمامي': 'Front Raise',
  'رفع جانبي': 'Lateral Raise',
  'رفع سمانة': 'Calf Raise',
  'رفع سمانة جالس': 'Seated Calf Raise',
  'رفع سمانة واقف': 'Standing Calf Raise',
  'رومانيان ديد ليفت': 'Romanian Deadlift',
  'رووينج بار': 'Barbell Row',
  'سبليت سكوات بلغاري': 'Bulgarian Split Squat',
  'سكال كراشر': 'Skull Crusher',
  'سكوات': 'Squat',
  'سكوات بار': 'Barbell Squat',
  'سيتد رووينج': 'Seated Row',
  'ضغط بنش مائل': 'Incline Bench Press',
  'ضغط بنش مائل دمبل': 'Incline Dumbbell Press',
  'ضغط كتف': 'Shoulder Press',
  'ضغط مائل دمبل': 'Incline Dumbbell Press',
  'عقلة': 'Pull-ups',
  'عقلة أو كيبل': 'Pull-ups / Lat Pulldown',
  'فلاي دمبل': 'Dumbbell Fly',
  'فلاي كيبل': 'Cable Fly',
  'فيس بولز': 'Face Pulls',
  'كيبل كيك باك': 'Cable Kickback',
  'كيرل بار': 'Barbell Curl',
  'كيرل بايسبس': 'Bicep Curl',
  'لات بول داون': 'Lat Pulldown',
  'ليج اكستنشن': 'Leg Extension',
  'ليج برس': 'Leg Press',
  'ليج كيرل': 'Leg Curl',
  'مط تراسبس فوق الرأس': 'Overhead Tricep Extension',
  'هامر كيرل': 'Hammer Curl',
  'هيب ثراست': 'Hip Thrust',
};

function getExerciseObj(rawName) {
  const id = PROGRAM_EXERCISE_ID_MAP[rawName];
  return id ? EXERCISES.find((e) => e.id === id) || null : null;
}

function getEnglishExerciseName(rawName) {
  const id = PROGRAM_EXERCISE_ID_MAP[rawName];
  const exObj = id ? EXERCISES.find((e) => e.id === id) : null;
  if (exObj?.name_en) return exObj.name_en;
  if (exObj?.name && !/[\u0600-\u06FF]/.test(exObj.name)) return exObj.name;
  if (PROGRAM_EXERCISE_EN_MAP[rawName]) return PROGRAM_EXERCISE_EN_MAP[rawName];
  return rawName;
}

// ── بناء أيام وتمارين البرنامج من نفس بيانات صفحة البرامج ──
function getProgramDays(programTitle) {
  if (!programTitle) return null;
  const norm = (s) => (s || '').toLowerCase().trim();
  const t = norm(programTitle);

  let prog = PROGRAMS.find((p) => norm(p.subtitle) === t || norm(p.title) === t);
  if (!prog) {
    prog = PROGRAMS.find((p) => t.includes(norm(p.subtitle)) || norm(p.subtitle).includes(t));
  }
  if (!prog) return null;

  const result = {};
  prog.days_detail.forEach((d) => {
    result[d.day] = d.exercises;
  });
  return result;
}

// ── عرض فقط: إزالة الإيموجي وقت العرض دون تعديل البيانات الأصلية ──
function stripEmoji(text) {
  return (text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
}

function parseDayLabel(raw) {
  const clean = stripEmoji(raw);
  const parts = clean.split('—').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2 && /[a-zA-Z]/.test(parts[1])) {
    return { primary: parts[1].toUpperCase(), subtitle: parts[0] };
  }
  return { primary: parts[0] || clean, subtitle: parts[1] || '' };
}

// عدد السِتات والتكرارات المستهدفة من نص التمرين ("4 سيتات × 8 تكرارات")
function parseSetsTarget(detail) {
  const d = stripEmoji(detail || '');
  const sets = d.match(/(\d+)\s*سيت/);
  const reps = d.match(/(\d+)\s*تكرار/);
  return { sets: sets ? Number(sets[1]) : 3, reps: reps ? Number(reps[1]) : null };
}

// الإحماء والتبريد مش سِتات — مالهمش تكرارات ولا وزن
function hasSets(ex) {
  return !/إحماء|تبريد|إطالات/.test(ex?.name || '');
}

const setInputStyle = {
  width: 74,
  padding: '7px 8px',
  borderRadius: 8,
  background: 'rgba(255, 255, 255, 0.04)',
  border: '1px solid var(--glass-border)',
  color: 'var(--chalk)',
  fontFamily: 'var(--font-mono)',
  fontSize: '0.8rem',
  textAlign: 'center',
  direction: 'ltr',
};

function parseExerciseDetail(detail) {
  const parts = (detail || '').split('—').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return { meta: parts[0], muscle: parts[1] };
  return { meta: parts[0] || detail || '', muscle: '' };
}

// ── helpers ───────────────────────────────────────────────
function Reveal({ children, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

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

function GlassCard({ children, style = {}, accent }) {
  return (
    <div
      className="glass-card"
      style={{
        borderColor: accent ? 'var(--glass-border-hover)' : 'var(--glass-border)',
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ── مكون تمرين واحد ──────────────────────────────────────
function ExerciseRow({ index, exercise, checked, onToggle, delay, isLast }) {
  const { meta, muscle } = parseExerciseDetail(exercise.detail);
  const enName = getEnglishExerciseName(exercise.name);

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.28 }}
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '13px 4px',
        cursor: 'pointer',
        borderBottom: isLast ? 'none' : '1px solid var(--glass-border)',
        background: checked ? 'var(--volt-dim)' : 'transparent',
        transition: 'background 0.2s',
        direction: 'rtl',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.68rem',
          color: checked ? 'var(--volt)' : 'var(--ash)',
          width: 20,
          flexShrink: 0,
          textAlign: 'center',
        }}
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          dir="ltr"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '0.96rem',
            color: checked ? 'var(--volt-bright)' : 'var(--chalk)',
            textDecoration: checked ? 'line-through' : 'none',
            textAlign: 'left',
            transition: 'color 0.2s',
          }}
        >
          {enName}
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ash)', marginTop: 3 }}>
          {meta}
          {muscle && (
            <>
              {' '}
              <span style={{ opacity: 0.5 }}>·</span> {muscle}
            </>
          )}
        </div>
      </div>

      <div
        style={{
          width: 40,
          height: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {checked
          ? (
            <motion.span
              key="done"
              initial={{ scale: 0.3, rotate: -40, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 600, damping: 18 }}
              style={{ display: 'flex' }}
            >
              <CheckCircle2 size={22} color="var(--volt)" />
            </motion.span>
          )
          : <Circle size={22} color="var(--ash)" strokeWidth={1.6} />}
      </div>
    </motion.div>
  );
}

// ── مكون يوم تمرين ───────────────────────────────────────
function fmtClock(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function SetPill({ row, active, onTap, onDelete }) {
  const reps = row.reps === '' || row.reps == null ? '—' : row.reps;
  const weight = row.weight_kg === '' || row.weight_kg == null ? '—' : row.weight_kg;
  const timer = useRef(null);
  const longFired = useRef(false);

  const start = () => {
    longFired.current = false;
    timer.current = setTimeout(() => {
      longFired.current = true;
      onDelete();
    }, 550);
  };
  const stop = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(() => stop, []);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`سِت ${reps} تكرار × ${weight} كجم — دوس تعدل، دوس طويل تمسح`}
      onClick={() => {
        if (longFired.current) {
          longFired.current = false;
          return;
        }
        onTap();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap();
        }
      }}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        padding: '8px 9px',
        borderRadius: 12,
        background: active ? 'var(--volt-dim)' : 'rgba(255, 255, 255, 0.04)',
        border: `1px solid ${active ? 'rgba(255, 90, 31, 0.45)' : 'rgba(255, 255, 255, 0.07)'}`,
        cursor: 'pointer',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'manipulation',
      }}
    >
      <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.82rem', color: active ? 'var(--volt-bright)' : 'var(--chalk)', lineHeight: 1 }}>
        {reps}
      </span>
      <span style={{ color: 'var(--ash)', fontSize: '0.7rem', lineHeight: 1 }}>×</span>
      <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.82rem', color: active ? 'var(--volt-bright)' : 'var(--chalk)', lineHeight: 1 }}>
        {weight}
      </span>
      <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.62rem', color: 'var(--ash)', lineHeight: 1 }}>كجم</span>
      <span
        role="button"
        aria-label="امسح السِت"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 16,
          height: 16,
          marginInlineStart: 2,
          borderRadius: 8,
          color: 'var(--ash)',
          fontSize: '0.72rem',
          lineHeight: 1,
          opacity: 0.7,
        }}
      >
        ✕
      </span>
    </div>
  );
}

function SetEditor({ draft, onChange, onSave, onCancel }) {
  const inputStyle = {
    width: '100%',
    padding: '9px 10px',
    borderRadius: 10,
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid var(--glass-border)',
    color: 'var(--chalk)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.9rem',
    fontWeight: 700,
    textAlign: 'center',
    direction: 'ltr',
    outline: 'none',
  };
  const labelStyle = {
    fontFamily: 'var(--font-body)',
    fontSize: '0.62rem',
    color: 'var(--ash)',
    marginBottom: 5,
    display: 'block',
    textAlign: 'center',
  };

  return (
    <div
      style={{
        marginTop: 8,
        padding: '11px 12px',
        borderRadius: 14,
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 90, 31, 0.28)',
        display: 'flex',
        alignItems: 'flex-end',
        gap: 8,
        direction: 'rtl',
      }}
    >
      <div style={{ flex: 1 }}>
        <label style={labelStyle} htmlFor="set-reps">تكرار</label>
        <input
          id="set-reps"
          type="number"
          inputMode="numeric"
          min="0"
          autoFocus
          value={draft.reps}
          onChange={(e) => onChange('reps', e.target.value)}
          style={inputStyle}
        />
      </div>
      <div style={{ flex: 1 }}>
        <label style={labelStyle} htmlFor="set-weight">وزن (كجم)</label>
        <input
          id="set-weight"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.5"
          value={draft.weight_kg}
          onChange={(e) => onChange('weight_kg', e.target.value)}
          style={inputStyle}
        />
      </div>
      <button
        type="button"
        onClick={onSave}
        style={{
          padding: '10px 16px',
          borderRadius: 10,
          border: 0,
          background: 'var(--volt)',
          color: '#140a05',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: '0.82rem',
          cursor: 'pointer',
        }}
      >
        حفظ
      </button>
      <button
        type="button"
        onClick={onCancel}
        aria-label="إلغاء"
        style={{
          padding: '10px 12px',
          borderRadius: 10,
          background: 'transparent',
          border: '1px solid var(--glass-border)',
          color: 'var(--ash)',
          fontFamily: 'var(--font-body)',
          fontSize: '0.78rem',
          cursor: 'pointer',
        }}
      >
        إلغاء
      </button>
    </div>
  );
}

function StatRow({ items }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        padding: '10px 0 8px',
        borderBottom: '1px solid var(--glass-border)',
        direction: 'rtl',
      }}
    >
      {items.map((it, i) => (
        <button
          key={it.label}
          type="button"
          onClick={it.onClick}
          style={{
            flex: 1,
            background: 'transparent',
            border: 0,
            padding: '2px 0',
            cursor: 'pointer',
            textAlign: 'center',
            borderInlineStart: i === 0 ? 'none' : '1px solid rgba(255, 255, 255, 0.07)',
          }}
        >
          <div
            dir="ltr"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '1.05rem',
              color: it.empty ? 'var(--ash)' : it.hot ? 'var(--volt)' : 'var(--chalk)',
              lineHeight: 1.1,
            }}
          >
            {it.value}
          </div>
          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.66rem', color: 'var(--ash)', marginTop: 5 }}>
            {it.label}
          </div>
        </button>
      ))}
    </div>
  );
}

function StatSheet({ title, subtitle, onClose, children }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0, 0, 0, 0.62)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 460,
          maxHeight: '72vh',
          overflowY: 'auto',
          background: '#0f0f13',
          borderTop: '1px solid rgba(255, 90, 31, 0.32)',
          borderRadius: '20px 20px 0 0',
          padding: '16px 18px 26px',
          direction: 'rtl',
          boxShadow: '0 -20px 50px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.02rem', color: 'var(--chalk)' }}>
              {title}
            </div>
            {subtitle && (
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.7rem', color: 'var(--ash)', marginTop: 3 }}>
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="اقفل"
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 30,
              height: 30,
              borderRadius: 15,
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--glass-border)',
              color: 'var(--ash-light)',
              fontSize: '0.8rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function DayCard({ dayIndex, dayLabel, exercises, isOpen, onToggle, onSave, isSaving, savedToday, savedAt, locked, userId }) {
  const { confirm: askConfirm, dialog: confirmDialog } = useConfirm();
  const [checked, setChecked] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const [setInputs, setSetInputs] = useState({});
  const [editing, setEditing] = useState(null); // { ex, idx }
  const [expanded, setExpanded] = useState(null); // اسم التمرين المفتوح تفاصيله
  const [activeName, setActiveName] = useState(null); // التمرين اللي بنسجل عليه دلوقتي
  const [logDraft, setLogDraft] = useState({ weight: '', reps: '' });
  const [draft, setDraft] = useState({ reps: '', weight_kg: '' });
  const [sheet, setSheet] = useState(null); // 'top' | 'sets' | 'done'

  useEffect(() => {
    if (!isOpen) {
      setElapsed(0);
      setEditing(null);
      setSheet(null);
      return;
    }
    const startedAt = Date.now();
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [isOpen]);

  const formatTime = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const elapsedMin = Math.max(1, Math.round(elapsed / 60));

  const doneCount = Object.values(checked).filter(Boolean).length;
  const totalCount = exercises.filter(hasSets).length || exercises.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  // أول ما اليوم يتفتح: هات آخر مرة اتعمل فيها كل تمرين وعبّي السِتات بيها
  useEffect(() => {
    if (!isOpen || !userId) return;
    let active = true;
    const names = exercises.filter(hasSets).map((ex) => ex.name);
    if (!names.length) return;
    fetchLastSets(userId, names).then((last) => {
      if (!active) return;
      const next = {};
      exercises.filter(hasSets).forEach((ex) => {
        const target = parseSetsTarget(ex.detail);
        const prev = last[ex.name] || [];
        const count = Math.max(prev.length, target.sets || 3);
        next[ex.name] = Array.from({ length: count }, (_, i) => ({
          reps: prev[i]?.reps ?? target.reps ?? '',
          weight_kg: prev[i]?.weight_kg ?? '',
          fromLast: prev.length > 0,
        }));
      });
      setSetInputs(next);
      // لو الجلسة محفوظة النهاردة: نرجّع علامات التمارين اللي ليها سِتات محفوظة
      if (savedToday) {
        const restored = {};
        exercises.filter(hasSets).forEach((ex) => {
          if ((last[ex.name] || []).length) restored[ex.name] = true;
        });
        setChecked(restored);
        // السِتات المحفوظة بتتحسب مسجّلة عشان الزرار يكمّل من مكانه
        setSetInputs((prev) => {
          const copy = { ...prev };
          Object.keys(copy).forEach((k) => {
            if (!restored[k]) return;
            copy[k] = copy[k].map((r) => ({ ...r, doneAt: r.doneAt || Date.now() }));
          });
          return copy;
        });
      }
    });
    return () => { active = false; };
  }, [isOpen, userId, exercises, savedToday]);

  const updateSet = (exName, idx, field, value) =>
    setSetInputs((prev) => {
      const rows = [...(prev[exName] || [])];
      rows[idx] = { ...rows[idx], [field]: value };
      return { ...prev, [exName]: rows };
    });

  const toggleEx = (name) => setChecked((prev) => ({ ...prev, [name]: !prev[name] }));

  const openEditor = (exName, idx) => {
    const row = setInputs[exName]?.[idx] || {};
    setDraft({ reps: row.reps ?? '', weight_kg: row.weight_kg ?? '' });
    setEditing({ ex: exName, idx });
  };

  const commitEditor = () => {
    if (!editing) return;
    setSetInputs((prev) => {
      const rows = [...(prev[editing.ex] || [])];
      rows[editing.idx] = { ...rows[editing.idx], ...draft, at: Date.now(), fromLast: false };
      return { ...prev, [editing.ex]: rows };
    });
    setEditing(null);
  };

  const addSet = (exName) => {
    const rows = setInputs[exName] || [];
    const last = rows[rows.length - 1] || {};
    setSetInputs((prev) => ({
      ...prev,
      [exName]: [...(prev[exName] || []), { reps: last.reps ?? '', weight_kg: last.weight_kg ?? '' }],
    }));
    setDraft({ reps: last.reps ?? '', weight_kg: last.weight_kg ?? '' });
    setEditing({ ex: exName, idx: rows.length });
  };

  const removeSet = async (exName, idx) => {
    const row = setInputs[exName]?.[idx] || {};
    const hasWeight = row.weight_kg !== '' && row.weight_kg != null;
    if (hasWeight && !(await askConfirm(`هتمسح السِت ده؟ متسجل فيه وزن ${row.weight_kg} كجم.`))) return;
    setSetInputs((prev) => {
      const rows = [...(prev[exName] || [])];
      rows.splice(idx, 1);
      return { ...prev, [exName]: rows };
    });
    setEditing(null);
  };

  const trackable = exercises.filter(hasSets);
  const nextName = (() => {
    if (activeName && !checked[activeName] && trackable.some((e) => e.name === activeName)) return activeName;
    const first = trackable.find((e) => !checked[e.name]);
    return first ? first.name : null;
  })();
  const currentRows = nextName ? setInputs[nextName] || [] : [];
  const currentSetIdx = currentRows.findIndex((r) => !r.doneAt);
  const currentEx = nextName ? exercises.find((e) => e.name === nextName) : null;
  // أي تمرين عليه سِت متسجل بيتحفظ، مش بس اللي اتعلّم عليه
  const loggedExNames = Object.keys(setInputs).filter((n) => (setInputs[n] || []).some((r) => r.doneAt));
  const canSave = doneCount > 0 || loggedExNames.length > 0;

  const logSet = () => {
    if (!nextName || currentSetIdx < 0) return;
    const weight = logDraft.weight;
    const reps = logDraft.reps;
    const rows = [...(setInputs[nextName] || [])];
    rows[currentSetIdx] = { ...rows[currentSetIdx], weight_kg: weight, reps, doneAt: Date.now(), fromLast: false };
    const allDone = rows.every((r) => r.doneAt);
    setSetInputs((prev) => ({ ...prev, [nextName]: rows }));
    if (allDone) {
      setChecked((prev) => ({ ...prev, [nextName]: true }));
      const after = trackable.find((e) => e.name !== nextName && !checked[e.name]);
      setActiveName(after ? after.name : null);
    }
  };

  // بنجهّز خانات الوزن والتكرار من السِت الجاي
  useEffect(() => {
    if (!nextName || currentSetIdx < 0) return;
    const row = (setInputs[nextName] || [])[currentSetIdx] || {};
    setLogDraft({ weight: row.weight_kg ?? '', reps: row.reps ?? '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextName, currentSetIdx]);

  const { primary, subtitle } = parseDayLabel(dayLabel);
  const active = isOpen;
  // نفس الاسم اللي بيتعرض في صف التمرين، عشان الشيتات تبقى متسقة مع الليسته
  const displayName = (n) => getEnglishExerciseName(n);

  const checkedExercises = exercises.filter((ex) => checked[ex.name]);
  const isFilled = (r) => (r.reps !== '' && r.reps != null) || (r.weight_kg !== '' && r.weight_kg != null);

  const loggedSets = checkedExercises.reduce(
    (sum, ex) => sum + (setInputs[ex.name] || []).filter(isFilled).length,
    0
  );

  const weightedRows = checkedExercises.flatMap((ex) =>
    (setInputs[ex.name] || [])
      .map((r, i) => ({ ...r, ex: displayName(ex.name), idx: i }))
      .filter((r) => r.weight_kg !== '' && r.weight_kg != null && Number(r.weight_kg) > 0)
  );
  const topRow = weightedRows.reduce(
    (best, r) => (!best || Number(r.weight_kg) > Number(best.weight_kg) ? r : best),
    null
  );


  const setsByExercise = checkedExercises
    .map((ex) => ({
      name: displayName(ex.name),
      count: (setInputs[ex.name] || []).filter(isFilled).length,
      total: (setInputs[ex.name] || []).length,
    }))
    .filter((x) => x.count > 0);

  const doneList = exercises.filter((ex) => checked[ex.name]).map((ex) => displayName(ex.name));
  const leftList = exercises.filter((ex) => !checked[ex.name]).map((ex) => displayName(ex.name));

  const emptyLine = (text) => (
    <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.8rem', color: 'var(--ash)', padding: '10px 0', lineHeight: 1.6 }}>
      {text}
    </div>
  );

  const rowLine = (key, right, left, sub) => (
    <div
      key={key}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '11px 0',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div dir="ltr" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.86rem', color: 'var(--chalk)', textAlign: 'right' }}>
          {right}
        </div>
        {sub && (
          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.68rem', color: 'var(--ash)', marginTop: 3 }}>
            {sub}
          </div>
        )}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.8rem', color: 'var(--volt-bright)', whiteSpace: 'nowrap' }}>
        {left}
      </div>
    </div>
  );

  return (
    <div
      style={{
        marginBottom: 0,
        borderBottom: '1px solid var(--glass-border)',
        background: active ? 'var(--volt-dim)' : 'transparent',
        transition: 'background 0.2s',
      }}
    >
      {confirmDialog}

      {active ? (
        <div onClick={onToggle} style={{ padding: '18px 4px 12px', cursor: 'pointer', direction: 'rtl' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  dir="ltr"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: '1.22rem',
                    color: 'var(--volt)',
                    lineHeight: 1.15,
                    textAlign: 'right',
                  }}
                >
                  {primary}
                </span>
                {savedToday && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      fontSize: '0.58rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: 4,
                      background: 'var(--volt-dim)',
                      border: '1px solid rgba(255, 90, 31, 0.35)',
                      color: 'var(--volt-bright)',
                    }}
                  >
                    <CheckCircle2 size={9} /> اتسجل
                  </span>
                )}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.76rem', color: 'var(--ash-light)', marginTop: 3 }}>
                {subtitle ? `${subtitle} · ` : ''}{totalCount} تمارين
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexShrink: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 11px',
                  borderRadius: 999,
                  background: 'rgba(255, 90, 31, 0.10)',
                  border: '1px solid rgba(255, 90, 31, 0.26)',
                }}
              >
                <span
                  dir="ltr"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', fontWeight: 700, color: 'var(--chalk)', lineHeight: 1 }}
                >
                  {formatTime(elapsed)}
                </span>
                <span style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--volt)' }} />
              </div>

              <div
                aria-label={`${doneCount} من ${totalCount} تمرين خلصت`}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: `conic-gradient(var(--volt) ${pct * 3.6}deg, rgba(255, 255, 255, 0.09) 0)`,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: '#101014',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', fontWeight: 700, color: 'var(--chalk)' }}>
                    {doneCount}/{totalCount}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="progress-bar" style={{ marginTop: 12 }}>
            <motion.div
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.35 }}
              style={{ height: '100%', borderRadius: 2, background: pct === 100 ? 'var(--volt-bright)' : 'var(--volt)' }}
            />
          </div>
        </div>
      ) : (
        <div
          onClick={locked ? undefined : onToggle}
          style={{
            padding: '16px 4px',
            cursor: locked ? 'default' : 'pointer',
            opacity: locked ? 0.55 : 1,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            direction: 'rtl',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '1.5rem',
              color: 'var(--iron-light)',
              width: 34,
              flexShrink: 0,
              lineHeight: 1,
            }}
          >
            {String(dayIndex + 1).padStart(2, '0')}
          </span>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                dir="ltr"
                style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.02rem', color: 'var(--chalk)' }}
              >
                {primary}
              </span>
              {savedToday && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.62rem',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 4,
                    background: 'var(--volt-dim)',
                    border: '1px solid rgba(255, 90, 31, 0.35)',
                    color: 'var(--volt-bright)',
                  }}
                >
                  <CheckCircle2 size={10} /> خلصت جلسة النهاردة
                </span>
              )}
              {locked && !savedToday && (
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.62rem', color: 'var(--ash)' }}>
                  جلسة النهاردة اتسجلت في يوم تاني
                </span>
              )}
            </div>
            {savedToday && savedAt && (
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', color: 'var(--volt-bright)', marginTop: 3 }}>
                اتحفظت الساعة {savedAt}
              </div>
            )}
            {savedToday && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                style={{
                  marginTop: 8,
                  padding: '8px 14px',
                  borderRadius: 10,
                  background: 'var(--volt-dim)',
                  border: '1px solid rgba(255, 90, 31, 0.4)',
                  color: 'var(--volt-bright)',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                افتح الجلسة
              </button>
            )}
            {subtitle && (
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.76rem', color: 'var(--ash-light)', marginTop: 2 }}>
                {subtitle}
              </div>
            )}
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="progress-bar" style={{ flex: 1 }}>
                <motion.div
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.35 }}
                  style={{ height: '100%', borderRadius: 2, background: pct === 100 ? 'var(--volt-bright)' : 'var(--volt)' }}
                />
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash-light)', whiteSpace: 'nowrap' }}>
                {doneCount}/{totalCount}
              </span>
            </div>
          </div>

          <div>
            <ChevronDown size={18} color="var(--ash)" />
          </div>
        </div>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '0 4px 22px', direction: 'rtl' }}>
              <StatRow
                items={[
                  {
                    label: 'أعلى وزن',
                    value: topRow ? `${topRow.weight_kg} كجم` : '—',
                    empty: !topRow,
                    hot: !!topRow,
                    onClick: () => setSheet('top'),
                  },
                  {
                    label: 'سِتات مسجلة',
                    value: loggedSets > 0 ? loggedSets : '—',
                    empty: loggedSets === 0,
                    onClick: () => setSheet('sets'),
                  },
                  {
                    label: 'تمارين خلصت',
                    value: `${doneCount} / ${totalCount}`,
                    empty: doneCount === 0,
                    hot: doneCount > 0,
                    onClick: () => setSheet('done'),
                  },
                ]}
              />

              {exercises.map((ex, i) => {
                const rows = setInputs[ex.name] || [];
                const isEditing = editing?.ex === ex.name;
                const exObj = getExerciseObj(ex.name);
                const loggedCount = rows.filter((r) => r.doneAt).length;
                const isDone = !!checked[ex.name];
                const isNext = !isDone && hasSets(ex) && ex.name === nextName;
                const isExpanded = expanded === ex.name;
                const target = parseSetsTarget(ex.detail);
                return (
                  <div key={ex.name} style={{ borderBottom: i === exercises.length - 1 ? 'none' : '1px solid var(--glass-border)' }}>
                    <div
                      onClick={() => setExpanded(isExpanded ? null : ex.name)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '6px 4px',
                        cursor: 'pointer',
                        direction: 'rtl',
                        background: isNext ? 'rgba(255, 90, 31, 0.09)' : 'transparent',
                        borderInlineStart: isNext ? '3px solid var(--volt)' : '3px solid transparent',
                        transition: 'background 0.2s',
                      }}
                    >
                      <button
                        type="button"
                        aria-label={isDone ? `إلغاء ${displayName(ex.name)}` : `علّم ${displayName(ex.name)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setChecked((prev) => ({ ...prev, [ex.name]: !prev[ex.name] }));
                          if (isDone) setActiveName(ex.name);
                        }}
                        style={{ background: 'transparent', border: 0, padding: 0, display: 'flex', cursor: 'pointer', flexShrink: 0 }}
                      >
                        {isDone
                          ? <CheckCircle2 size={21} color="var(--volt)" />
                          : <Circle size={21} color={isNext ? 'var(--volt)' : 'var(--ash)'} strokeWidth={1.6} />}
                      </button>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          dir="ltr"
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            color: isDone ? 'var(--ash)' : 'var(--chalk)',
                            textAlign: 'right',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.25,
                          }}
                        >
                          {displayName(ex.name)}
                        </div>
                        <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.64rem', color: 'var(--ash)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {hasSets(ex) ? `${rows.length} سِتات · ${target.reps || '—'} تكرار` : 'إحماء / تمدد'}
                          {isNext && <span style={{ color: 'var(--volt)', fontWeight: 700 }}> · التالي</span>}
                        </div>
                      </div>

                      {hasSets(ex) && (
                        <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 700, color: loggedCount ? 'var(--volt-bright)' : 'var(--ash)', flexShrink: 0 }}>
                          {loggedCount}/{rows.length}
                        </span>
                      )}
                      {isExpanded ? <ChevronUp size={15} color="var(--ash)" /> : <ChevronDown size={15} color="var(--ash)" />}
                    </div>

                    {isExpanded && (
                      <div style={{ padding: '2px 4px 14px', direction: 'rtl' }}>
                        {exObj?.img && (
                          <img
                            src={exObj.img}
                            alt={displayName(ex.name)}
                            loading="lazy"
                            style={{ width: '100%', height: 130, objectFit: 'cover', borderRadius: 12, marginBottom: 8, background: 'rgba(255,255,255,0.04)' }}
                          />
                        )}
                        {exObj?.tips && (
                          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.74rem', color: 'var(--ash-light)', lineHeight: 1.6, marginBottom: 6 }}>
                            {exObj.tips}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                          <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.64rem', color: 'var(--ash)', padding: '3px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.04)' }}>
                            راحة مقترحة: {/مركب/.test('') ? '' : (exObj?.muscle_group && ['Chest', 'Back', 'Legs', 'Shoulders'].includes(exObj.muscle_group) ? '2 لـ 3 دقايق' : '60 لـ 90 ثانية')}
                          </span>
                          <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.64rem', color: 'var(--ash)', padding: '3px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.04)' }}>
                            {stripEmoji(ex.detail).split('—')[1]?.trim() || exObj?.muscle_group || 'تمرين'}
                          </span>
                        </div>
                        {hasSets(ex) && rows.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {rows.map((row, si) => (
                              <SetPill
                                key={si}
                                row={row}
                                active={isEditing && editing.idx === si}
                                onTap={() => openEditor(ex.name, si)}
                                onDelete={() => removeSet(ex.name, si)}
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() => addSet(ex.name)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                padding: '8px 11px',
                                borderRadius: 12,
                                background: 'transparent',
                                border: '1px dashed rgba(255, 255, 255, 0.22)',
                                color: 'var(--volt)',
                                fontFamily: 'var(--font-body)',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Plus size={12} /> سِت
                            </button>
                          </div>
                        )}
                        {isEditing && (
                          <SetEditor
                            draft={draft}
                            onChange={(field, value) => setDraft((prev) => ({ ...prev, [field]: value }))}
                            onSave={commitEditor}
                            onCancel={() => setEditing(null)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* تسجيل سِت بزرار واحد */}
              <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)', direction: 'rtl' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
                  <span dir="ltr" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.82rem', color: 'var(--chalk)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {currentEx ? displayName(currentEx.name) : 'خلصت كل التمارين'}
                  </span>
                  {currentEx && currentSetIdx >= 0 && (
                    <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.64rem', color: 'var(--ash)', whiteSpace: 'nowrap' }}>
                      سِت {currentSetIdx + 1} من {currentRows.length}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.5"
                    value={logDraft.weight}
                    onChange={(e) => setLogDraft((p) => ({ ...p, weight: e.target.value }))}
                    placeholder="الوزن"
                    aria-label="الوزن بالكيلو"
                    style={{ width: 72, padding: '11px 8px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 700, textAlign: 'center', direction: 'ltr' }}
                  />
                  <span style={{ color: 'var(--ash)', fontSize: '0.8rem' }}>×</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={logDraft.reps}
                    onChange={(e) => setLogDraft((p) => ({ ...p, reps: e.target.value }))}
                    placeholder="التكرار"
                    aria-label="عدد التكرارات"
                    style={{ width: 72, padding: '11px 8px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.9rem', fontWeight: 700, textAlign: 'center', direction: 'ltr' }}
                  />
                  <button
                    type="button"
                    onClick={logSet}
                    disabled={!currentEx || currentSetIdx < 0}
                    style={{
                      flex: 1,
                      padding: '12px 10px',
                      borderRadius: 12,
                      border: 0,
                      background: currentEx && currentSetIdx >= 0 ? 'linear-gradient(180deg, var(--volt-bright), var(--volt))' : 'rgba(255,255,255,0.05)',
                      color: currentEx && currentSetIdx >= 0 ? '#140a05' : 'var(--ash)',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: currentEx && currentSetIdx >= 0 ? 'pointer' : 'not-allowed',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    سجّل السِت
                  </button>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={canSave ? { scale: 1.01 } : undefined}
                whileTap={canSave ? { scale: 0.98 } : undefined}
                onClick={() => {
                  // بنحفظ سِتات التمارين اللي اتعلّمت واللي عليها سِتات متسجلة
                  const picked = Object.fromEntries(
                    Object.entries(setInputs).filter(([name, rows]) => checked[name] || (rows || []).some((r) => r.doneAt))
                  );
                  onSave(dayLabel, doneCount === totalCount, elapsedMin, picked);
                }}
                disabled={isSaving || !canSave}
                style={{
                  width: '100%',
                  marginTop: 14,
                  padding: '16px',
                  borderRadius: 16,
                  cursor: canSave ? 'pointer' : 'not-allowed',
                  background: canSave
                    ? 'linear-gradient(180deg, var(--volt-bright), var(--volt))'
                    : 'rgba(255, 255, 255, 0.03)',
                  color: canSave ? '#140a05' : 'var(--ash)',
                  border: canSave ? '0' : '1px solid var(--glass-border)',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  transition: 'all 0.2s',
                  boxShadow: canSave ? '0 8px 24px rgba(255, 90, 31, 0.22)' : 'none',
                }}
              >
                {isSaving ? (
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
                    <Flame size={15} />
                  </motion.div>
                ) : (
                  <Save size={15} />
                )}
                {isSaving
                  ? 'بيتسجل...'
                  : !canSave
                    ? 'سجّل سِت الأول'
                    : `سجّل الجلسة (${doneCount}/${totalCount})`}
              </motion.button>

              <div style={{ textAlign: 'center', fontFamily: 'var(--font-body)', fontSize: '0.66rem', color: 'var(--ash)', marginTop: 10 }}>
التمارين اللي علّمت عليها واللي عليها سِتات متسجلة هي اللي بتتحفظ
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {sheet === 'top' && (
        <StatSheet title="أعلى وزن النهارده" subtitle={topRow ? `${weightedRows.length} سِت فيهم وزن` : null} onClose={() => setSheet(null)}>
          {!topRow
            ? emptyLine('مفيش وزن متسجل لسه في الجلسة دي. سجّل وزن في أي سِت وهيبان هنا.')
            : (
              <>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '4px 0 14px' }}>
                  <span dir="ltr" style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', color: 'var(--volt)', lineHeight: 1 }}>
                    {topRow.weight_kg}
                  </span>
                  <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--ash-light)' }}>كجم</span>
                </div>
                {rowLine(
                  'top',
                  topRow.ex,
                  `سِت ${topRow.idx + 1}`,
                  `${topRow.reps ?? '—'} تكرار${topRow.at ? ` · ${fmtClock(topRow.at)}` : topRow.fromLast ? ' · من آخر مرة' : ''}`
                )}
                {weightedRows.filter((r) => r !== topRow).slice(0, 8).map((r, i) =>
                  rowLine(
                    `w${i}`,
                    r.ex,
                    `${r.weight_kg} كجم`,
                    `سِت ${r.idx + 1} · ${r.reps ?? '—'} تكرار${r.at ? ` · ${fmtClock(r.at)}` : r.fromLast ? ' · من آخر مرة' : ''}`
                  )
                )}
              </>
            )}
        </StatSheet>
      )}

      {sheet === 'sets' && (
        <StatSheet title="سِتات مسجلة" subtitle={`${loggedSets} سِت على ${setsByExercise.length} تمرين`} onClose={() => setSheet(null)}>
          {!setsByExercise.length
            ? emptyLine('مفيش سِتات متسجلة لسه. علّم على تمرين واملا التكرار والوزن.')
            : setsByExercise.map((x, i) => rowLine(`s${i}`, x.name, `${x.count} / ${x.total}`))}
        </StatSheet>
      )}

      {sheet === 'done' && (
        <StatSheet title="تمارين خلصت" subtitle={`${doneCount} خلص · ${totalCount - doneCount} فاضل`} onClose={() => setSheet(null)}>
          {doneList.length > 0 && (
            <>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.68rem', color: 'var(--volt)', margin: '2px 0 4px' }}>خلصت</div>
              {doneList.map((ex, i) => rowLine(`d${i}`, ex, '✓'))}
            </>
          )}
          {leftList.length > 0 && (
            <>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.68rem', color: 'var(--ash)', margin: '14px 0 4px' }}>فاضل</div>
              {leftList.map((ex, i) => rowLine(`l${i}`, ex, '—'))}
            </>
          )}
          {!doneList.length && !leftList.length && emptyLine('مفيش تمارين في اليوم ده.')}
        </StatSheet>
      )}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// الصفحة الرئيسية
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function WorkoutPage() {
  const { confirm: askConfirm, dialog: confirmDialog } = useConfirm();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [userPrograms, setUserPrograms]   = useState([]);
  const [sessions, setSessions]           = useState([]);
  const [weightLog, setWeightLog]         = useState([]);
  const [openDay, setOpenDay]             = useState(null);
  const [savingDay, setSavingDay]         = useState(null);
  const [activeProgram] = useState(0);
  const [loading, setLoading]             = useState(true);
  const [deletingProgram, setDeletingProgram] = useState(false);

  const fetchAll = useCallback(async (isMounted = () => true) => {
    if (!user?.id) return;
    setLoading(true);
    const [{ data: progs }, { data: sess }, { data: wlog }] = await Promise.all([
      supabase.from('user_programs').select('*').eq('user_id', user.id).eq('is_active', true).order('started_at', { ascending: false }).limit(1),
      supabase.from('workout_sessions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30),
      supabase.from('weight_log').select('*').eq('user_id', user.id).order('logged_at', { ascending: false }).limit(14),
    ]);
    if (!isMounted()) return;
    if (progs) setUserPrograms(progs);
    if (sess)  setSessions(sess);
    if (wlog)  setWeightLog(wlog);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      router.push('/login?from=/workout');
      return;
    }
    let active = true;
    fetchAll(() => active);
    return () => {
      active = false;
    };
  }, [user?.id, authLoading, router, fetchAll]);

  const saveSession = async (dayLabel, done, durationMin = 0, sets = null) => {
    if (!user?.id) return;
    setSavingDay(dayLabel);
    const program = userPrograms[activeProgram];
    const programTitle = program?.program_title || 'برنامج مخصص';
    // نفس الصيغة اللي صفحة البرامج بتقرأ بيها (كانت اسم اليوم بالعربي فالتقدم ما كانش بيتحرك)
    const sessionDay = localDateKey();

    // صف واحد لكل يوم: لو الجلسة محفوظة خلاص بنحدّثها بدل ما نضيف صف تاني
    const { data: existing, error: findError } = await supabase
      .from('workout_sessions')
      .select('id')
      .eq('user_id', user.id)
      .eq('program_title', programTitle)
      .eq('day_label', dayLabel)
      .eq('session_day', sessionDay)
      .limit(1);

    let error = findError;
    if (!error) {
      if (existing && existing.length) {
        ({ error } = await supabase
          .from('workout_sessions')
          .update({ done, duration_min: durationMin, created_at: new Date().toISOString() })
          .eq('id', existing[0].id));
      } else {
        ({ error } = await supabase.from('workout_sessions').insert({
          user_id:       user.id,
          program_title: programTitle,
          day_label:     dayLabel,
          done,
          session_day:   sessionDay,
          duration_min:  durationMin,
          created_at:    new Date().toISOString(),
        }));
      }
    }

    if (error) {
      toast.error('حصل خطأ، جرب تاني');
    } else {
      if (sets && Object.keys(sets).length) {
        const { error: setsError } = await saveSessionSets({
          userId: user.id,
          programTitle,
          dayLabel,
          sets,
          sessionDay,
        });
        if (setsError) toast.error('الجلسة اتسجلت بس السِتات مش اتحفظت');
      }
      toast.success(done ? 'جلسة كاملة — عظيم' : 'اتسجلت الجلسة');
      setOpenDay(null);
      await fetchAll();
    }
    setSavingDay(null);
  };

  // برنامج واحد بس — المسح بيرجعك لحالة "مفيش برنامج"
  const deleteProgram = async () => {
    const prog = userPrograms[0];
    if (!user?.id || !prog) return;
    if (!(await askConfirm(`هتمسح ${prog.program_title}. سجل تمارينك هيفضل زي ما هو. تمام؟`))) return;
    setDeletingProgram(true);
    await supabase.from('user_programs').delete().eq('id', prog.id).eq('user_id', user.id);
    const { data: left } = await supabase.from('user_programs').select('id').eq('id', prog.id);
    setDeletingProgram(false);
    if (left && left.length > 0) {
      toast.error('مقدرناش نمسح البرنامج — صلاحية الحذف ناقصة في Supabase');
      return;
    }
    toast.success('تمسح البرنامج');
    setOpenDay(null);
    await fetchAll();
  };

  const now = new Date();
  const todayStr = now.toDateString();
  const todaySessions = sessions.filter((s) => new Date(s.created_at).toDateString() === todayStr);
  const currentWeight = weightLog[0]?.weight;
  const prevWeight = weightLog[1]?.weight;

  const savedTodayLabels = new Set(todaySessions.map((s) => s.day_label));
  const savedAtByLabel = {};
  todaySessions.forEach((s) => {
    if (savedAtByLabel[s.day_label]) return;
    const d = new Date(s.created_at);
    savedAtByLabel[s.day_label] = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const activeProgObj = userPrograms[activeProgram];
  const activeProgramName = activeProgObj?.program_title || '';
  const programDays = getProgramDays(activeProgramName);


  if (authLoading || loading) {
    return <WorkoutSkeleton />;
  }

  if (!user) return null;

  return (
    <>
      {confirmDialog}
      <Head>
        <title>سجل الجلسة — GYMZ</title>
      </Head>

      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 60% 40% at 20% 20%, var(--volt-glow) 0%, transparent 60%), radial-gradient(ellipse 40% 40% at 80% 80%, var(--volt-glow) 0%, transparent 60%)',
        }}
      />

      <div className="page-shell" style={{ paddingBottom: 100, paddingTop: openDay ? 58 : undefined }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', padding: '0 20px' }}>
          {/* HEADER — بيختفي لما اليوم يتفتح عشان التمارين تبان في شاشة واحدة */}
          {!openDay && (
            <Reveal>
            <div className="section" style={{ direction: 'rtl' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: openDay ? 4 : 10 }}>
                <div className="rule-orange" />
                <span className="label-tag">جلسة اليوم</span>
              </div>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 'clamp(2rem,5vw,2.8rem)',
                  color: 'var(--chalk)',
                  lineHeight: 1.05,
                  marginBottom: 6,
                }}
              >
                وقت <span style={{ color: 'var(--volt)' }}>الجيم</span>
              </h1>
              <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.82rem', color: 'var(--ash-light)' }}>
                {now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            </Reveal>
          )}

          <div className="workout-grid">
            <div className="workout-grid__main">
              {/* أيام البرنامج */}
              <Reveal delay={0.12}>
                <div className="section">
                  <div className="section-header" style={{ direction: 'rtl' }}>
                    <span className="section-header__label">
                      {programDays ? 'اختار يوم تمرينك' : 'سجل جلسة سريعة'}
                    </span>
                  </div>

                  {programDays ? (
                    <GlassCard style={{ padding: '0 20px' }}>
                      {Object.entries(programDays).map(([dayLabel, exercises], i) => (
                        <DayCard
                          key={dayLabel}
                          dayIndex={i}
                          dayLabel={dayLabel}
                          exercises={exercises}
                          isOpen={openDay === dayLabel}
                          onToggle={() => setOpenDay((prev) => (prev === dayLabel ? null : dayLabel))}
                          onSave={saveSession}
                          isSaving={savingDay === dayLabel}
                          savedToday={savedTodayLabels.has(dayLabel)}
                          savedAt={savedAtByLabel[dayLabel] || ''}
                          locked={todaySessions.length > 0 && !savedTodayLabels.has(dayLabel)}
                          userId={user?.id}
                        />
                      ))}
                    </GlassCard>
                  ) : (
                    <GlassCard style={{ padding: 20 }}>
                      <div style={{ direction: 'rtl' }}>
                        <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--ash-light)', marginBottom: 14, lineHeight: 1.6 }}>
                          {userPrograms.length === 0
                            ? 'مش مسجل في برنامج لسه — روح صفحة البرامج واختار برنامجك أولاً.'
                            : 'تمارين برنامجك مش متاحة في القائمة، بس تقدر تسجل الجلسة.'}
                        </p>
                        {userPrograms.length === 0 ? (
                          <Link href="/programs" style={{ textDecoration: 'none' }}>
                            <motion.div
                              whileHover={{ x: -4 }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                color: 'var(--volt)',
                                fontFamily: 'var(--font-mono)',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              اختار برنامج <ArrowRight size={13} style={{ transform: 'rotate(180deg)' }} />
                            </motion.div>
                          </Link>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => saveSession(activeProgramName || 'جلسة', true)}
                            disabled={!!savingDay}
                            className="btn btn-primary"
                            style={{ padding: '11px 20px', fontSize: '0.88rem' }}
                          >
                            <CheckCircle2 size={16} />
                            سجل جلسة اليوم
                          </motion.button>
                        )}
                      </div>
                    </GlassCard>
                  )}
                </div>
              </Reveal>

              {/* آخر الجلسات */}
              {sessions.length > 0 && (
                <Reveal delay={0.18}>
                  <div className="section">
                    <div className="section-header" style={{ direction: 'rtl' }}>
                      <span className="section-header__label">آخر الجلسات</span>
                    </div>
                    <GlassCard style={{ padding: '0 18px' }}>
                      {sessions.slice(0, 5).map((s, i, arr) => {
                        const { primary } = parseDayLabel(s.day_label || s.program_title || '');
                        return (
                          <div
                            key={s.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '13px 0',
                              borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--glass-border)',
                              direction: 'rtl',
                            }}
                          >
                            <div className="no-shrink-text" style={{ minWidth: 0 }}>
                              <div
                                className="truncate-1"
                                style={{
                                  fontFamily: 'var(--font-display)',
                                  fontWeight: 700,
                                  fontSize: '0.88rem',
                                  color: 'var(--chalk)',
                                  marginBottom: 3,
                                }}
                              >
                                {primary}
                              </div>
                              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)' }}>
                                {new Date(s.created_at).toLocaleDateString('ar-EG', {
                                  weekday: 'long',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                                {s.duration_min > 0 && <> · {s.duration_min} دقيقة</>}
                              </div>
                            </div>
                            {s.done
                              ? <CheckCircle2 size={15} color="var(--volt)" style={{ flexShrink: 0 }} />
                              : <Circle size={15} color="var(--ash)" style={{ flexShrink: 0 }} />}
                          </div>
                        );
                      })}
                    </GlassCard>
                  </div>
                </Reveal>
              )}
            </div>

            <div className="workout-grid__side">
              {/* STATS QUICK */}
              <Reveal delay={0.06}>
                <div className="section-tight workout-stats-grid">
                  {[
                    { icon: Flame,    label: 'النهارده', value: todaySessions.length, color: 'var(--volt)' },
                    {
                      icon: Calendar,
                      label: 'الشهر',
                      value: sessions.filter((s) => new Date(s.created_at).getMonth() === now.getMonth()).length,
                      color: 'var(--volt-bright)',
                    },
                    {
                      icon: Scale,
                      label: 'الوزن',
                      value: currentWeight ? `${currentWeight}kg` : '—',
                      color: 'var(--chalk)',
                    },
                  ].map(({ icon: Icon, label, value, color }) => (
                    <GlassCard key={label} style={{ padding: '16px', textAlign: 'center' }}>
                      <Icon size={20} color={color} style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.45rem', color: 'var(--chalk)', lineHeight: 1 }}>
                        {value}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: 'var(--ash)', marginTop: 4 }}>
                        {label}
                      </div>
                    </GlassCard>
                  ))}
                </div>
              </Reveal>

              {/* برنامجك — برنامج واحد بس */}
              {userPrograms.length > 0 && (
                <Reveal delay={0.12}>
                  <div className="section-tight" style={{ direction: 'rtl' }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)', marginBottom: 10 }}>
                      برنامجك
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          padding: '7px 14px',
                          borderRadius: 8,
                          background: 'var(--volt-dim)',
                          border: '1px solid var(--glass-border-hover)',
                          color: 'var(--volt)',
                          fontFamily: 'var(--font-display)',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                        }}
                      >
                        {userPrograms[0].program_title}
                      </span>
                      <Link
                        href="/programs"
                        style={{
                          padding: '7px 12px',
                          borderRadius: 8,
                          background: 'var(--glass-bg)',
                          border: '1px solid var(--glass-border)',
                          color: 'var(--ash-light)',
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.7rem',
                          textDecoration: 'none',
                        }}
                      >
                        غيّر البرنامج
                      </Link>
                      <button
                        type="button"
                        onClick={deleteProgram}
                        disabled={deletingProgram}
                        aria-label={`امسح برنامج ${userPrograms[0].program_title}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '7px 12px',
                          borderRadius: 8,
                          background: 'rgba(248, 113, 113, 0.07)',
                          border: '1px solid rgba(248, 113, 113, 0.3)',
                          color: '#f87171',
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.7rem',
                          cursor: deletingProgram ? 'default' : 'pointer',
                        }}
                      >
                        <Trash2 size={12} /> امسح
                      </button>
                    </div>
                  </div>
                </Reveal>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .workout-grid { display: block; }
        .workout-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        @media (min-width: 900px) {
          .workout-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: var(--space-7); align-items: start; }
          .workout-grid__side { position: sticky; top: calc(var(--page-top-desktop) + 4px); display: flex; flex-direction: column; }
        }
      `}</style>
    </>
  );
}
