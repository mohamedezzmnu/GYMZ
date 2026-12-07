// نقل بيانات المستخدم (GYMZ): تصدير واستيراد بيانات الحساب.
// التصدير بيجمع بيانات المستخدم الحالي في ملف JSON بينزّل على جهازه.
// الاستيراد بيرفع نفس الملف لحساب (جديد أو قديم): بيتجاهل أي user_id أو
// بيانات حساسة جوه الملف، وبيشتغل دايمًا بـ المستخدم المسجل حاليًا
// (سياسات RLS بتفرض كده أصلًا)، مع تحقق من الشكل والقيم ومنع التكرار.
// مفيش أي SQL جديد: الاستيراد بيستخدم نفس صلاحيات الإدخال الموجودة
// للتطبيق + دالة set_goal_weight الموجودة.

export const EXPORT_VERSION = 1;

const MEAS_KINDS = ['waist', 'chest', 'arm', 'hips', 'thigh', 'shoulders'];
const MAX_ROWS_PER_TABLE = 5000; // حد أمان ضد ملفات ضخمة
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toIso = (v) => {
  if (typeof v !== 'string' && !(v instanceof Date)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

const toDay = (v) => {
  if (typeof v !== 'string') return null;
  const m = v.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m)) return null;
  return Number.isNaN(Date.parse(m)) ? null : m;
};

const toText = (v, max = 120) => {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || s.length > max) return null;
  return s;
};

// ── التصدير ────────────────────────────────────────────────
export async function buildExportData(supabase, user) {
  if (!user?.id) throw new Error('not_logged_in');
  const uid = user.id;

  const [profileRes, weightRes, measRes, sessRes, progRes, onbRes, achRes, nutrRes] = await Promise.all([
    supabase.from('users').select('name, goal_weight').eq('id', uid).maybeSingle(),
    supabase.from('weight_log').select('weight, logged_at').eq('user_id', uid).order('logged_at', { ascending: true }),
    supabase.from('measurements').select('kind, value_cm, measured_at').eq('user_id', uid).order('measured_at', { ascending: true }),
    supabase.from('workout_sessions').select('program_title, day_label, done, session_day, duration_min, created_at').eq('user_id', uid).order('created_at', { ascending: true }),
    supabase.from('user_programs').select('program_title, program_title_ar, days_per_week, level, progress, is_active, started_at').eq('user_id', uid),
    supabase.from('user_onboarding').select('goal, level, days_per_week, recommended_program').eq('user_id', uid).maybeSingle(),
    supabase.from('user_achievements').select('achievement_key, earned_at').eq('user_id', uid),
    supabase.from('nutrition_user_data').select('weight, height, age, gender, activity').eq('user_id', uid).maybeSingle(),
  ]);

  return {
    app: 'gymez',
    kind: 'gymez-data-export',
    version: EXPORT_VERSION,
    exported_at: new Date().toISOString(),
    data: {
      profile: {
        name: profileRes.data?.name || null,
        goal_weight: profileRes.data?.goal_weight ?? null,
      },
      weight_log: weightRes.data || [],
      measurements: measRes.data || [],
      workout_sessions: sessRes.data || [],
      user_programs: progRes.data || [],
      user_onboarding: onbRes.data || null,
      user_achievements: achRes.data || [],
      nutrition_user_data: nutrRes.data || null,
    },
  };
}

export async function downloadMyData(supabase, user) {
  const payload = await buildExportData(supabase, user);
  const day = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gymez-data-${day}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return payload;
}

// ── الاستيراد ──────────────────────────────────────────────
// بيرجع ملخص: { added: {table: n}, skipped: n, goalSet: bool }
// بيرمي Error برسالة عربية لو الملف نفسه مش صالح.
export async function importMyDataFile(supabase, user, file) {
  if (!user?.id) throw new Error('لازم تكون مسجل دخول');
  if (!file) throw new Error('اختار ملف البيانات الأول');
  if (file.size > MAX_FILE_BYTES) throw new Error('الملف كبير أوي — المفروض يكون ملف بيانات GYMZ');

  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('الملف ده مش ملف بيانات صالح');
  }
  if (!parsed || parsed.app !== 'gymez' || parsed.kind !== 'gymez-data-export' || parsed.version !== EXPORT_VERSION || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('الملف ده مش ملف بيانات GYMZ');
  }

  const uid = user.id;
  const d = parsed.data;
  const added = {};
  const updated = {};
  let skipped = 0;
  let goalSet = false;

  const capRows = (rows) => {
    if (!Array.isArray(rows)) return [];
    if (rows.length > MAX_ROWS_PER_TABLE) {
      skipped += rows.length - MAX_ROWS_PER_TABLE;
      return rows.slice(0, MAX_ROWS_PER_TABLE);
    }
    return rows;
  };

  // ── سجل الوزن: مفتاح منع التكرار = logged_at
  const weights = capRows(d.weight_log)
    .map((r) => ({ weight: toNum(r?.weight), logged_at: toIso(r?.logged_at) }))
    .filter((r) => r.weight !== null && r.weight >= 20 && r.weight <= 500 && r.logged_at);
  skipped += capRows(d.weight_log).length - weights.length;
  if (weights.length) {
    const { data: existing } = await supabase.from('weight_log').select('logged_at').eq('user_id', uid);
    const have = new Set((existing || []).map((r) => Date.parse(r.logged_at)));
    const fresh = weights.filter((r) => !have.has(Date.parse(r.logged_at)));
    skipped += weights.length - fresh.length;
    if (fresh.length) {
      const { error } = await supabase.from('weight_log').insert(fresh.map((r) => ({ user_id: uid, ...r })));
      if (error) throw new Error('حصل خطأ أثناء استيراد الوزن');
      added.weight_log = fresh.length;
    }
  }

  // ── القياسات: مفتاح منع التكرار = kind + measured_at + value_cm
  const measRaw = capRows(d.measurements);
  const meas = measRaw
    .map((r) => ({
      kind: toText(r?.kind, 20),
      value_cm: toNum(r?.value_cm),
      measured_at: toDay(r?.measured_at) || toDay(toIso(r?.measured_at)),
    }))
    .filter((r) => r.kind && MEAS_KINDS.includes(r.kind) && r.value_cm !== null && r.value_cm > 0 && r.value_cm < 400 && r.measured_at);
  skipped += measRaw.length - meas.length;
  if (meas.length) {
    const { data: existing } = await supabase.from('measurements').select('kind, value_cm, measured_at').eq('user_id', uid);
    const have = new Set((existing || []).map((r) => `${r.kind}|${String(r.measured_at).slice(0, 10)}|${Number(r.value_cm)}`));
    const fresh = meas.filter((r) => !have.has(`${r.kind}|${r.measured_at}|${r.value_cm}`));
    skipped += meas.length - fresh.length;
    if (fresh.length) {
      const { error } = await supabase.from('measurements').insert(fresh.map((r) => ({ user_id: uid, ...r })));
      if (error) throw new Error('حصل خطأ أثناء استيراد القياسات');
      added.measurements = fresh.length;
    }
  }

  // ── جلسات التمرين: مفتاح منع التكرار = created_at
  const sessRaw = capRows(d.workout_sessions);
  const sessions = sessRaw
    .map((r) => ({
      program_title: toText(r?.program_title, 120) || 'برنامج مخصص',
      day_label: toText(r?.day_label, 60) || '-',
      done: r?.done === true,
      session_day: toText(r?.session_day, 30) || '-',
      duration_min: Math.min(Math.max(toNum(r?.duration_min) ?? 0, 0), 1440),
      created_at: toIso(r?.created_at),
    }))
    .filter((r) => r.created_at);
  skipped += sessRaw.length - sessions.length;
  if (sessions.length) {
    const { data: existing } = await supabase.from('workout_sessions').select('created_at').eq('user_id', uid);
    const have = new Set((existing || []).map((r) => Date.parse(r.created_at)));
    const fresh = sessions.filter((r) => !have.has(Date.parse(r.created_at)));
    skipped += sessions.length - fresh.length;
    if (fresh.length) {
      const { error } = await supabase.from('workout_sessions').insert(fresh.map((r) => ({ user_id: uid, ...r })));
      if (error) throw new Error('حصل خطأ أثناء استيراد الجلسات');
      added.workout_sessions = fresh.length;
    }
  }

  // ── البرامج: upsert على (user_id, program_title) زي التطبيق بالظبط
  const progRaw = capRows(d.user_programs);
  const programs = progRaw
    .map((r) => ({
      program_title: toText(r?.program_title, 120),
      program_title_ar: toText(r?.program_title_ar, 120),
      days_per_week: Math.min(Math.max(toNum(r?.days_per_week) ?? 3, 1), 7),
      level: toText(r?.level, 30) || 'beginner',
      progress: Math.min(Math.max(toNum(r?.progress) ?? 0, 0), 100),
      is_active: r?.is_active === true,
      started_at: toIso(r?.started_at) || new Date().toISOString(),
    }))
    .filter((r) => r.program_title);
  skipped += progRaw.length - programs.length;
  if (programs.length) {
    const { data: existingProgs } = await supabase.from('user_programs').select('program_title').eq('user_id', uid);
    const haveTitles = new Set((existingProgs || []).map((r) => r.program_title));
    const { error } = await supabase.from('user_programs').upsert(
      programs.map((r) => ({ user_id: uid, ...r })),
      { onConflict: 'user_id,program_title' }
    );
    if (error) throw new Error('حصل خطأ أثناء استيراد البرامج');
    const isNew = programs.filter((r) => !haveTitles.has(r.program_title)).length;
    if (isNew) added.user_programs = isNew;
    if (programs.length - isNew) updated.user_programs = programs.length - isNew;
  }

  // ── الأونبوردينج: upsert على user_id
  if (d.user_onboarding && typeof d.user_onboarding === 'object') {
    const o = d.user_onboarding;
    const row = {
      user_id: uid,
      goal: toText(o.goal, 60),
      level: toText(o.level, 60),
      days_per_week: Math.min(Math.max(toNum(o.days_per_week) ?? 3, 1), 7),
      recommended_program: toText(o.recommended_program, 120),
      updated_at: new Date().toISOString(),
    };
    if (row.goal || row.level || row.recommended_program) {
      const { data: existingOnb } = await supabase.from('user_onboarding').select('user_id').eq('user_id', uid).maybeSingle();
      const { error } = await supabase.from('user_onboarding').upsert(row, { onConflict: 'user_id' });
      if (!error) (existingOnb ? (updated.user_onboarding = 1) : (added.user_onboarding = 1));
    }
  }

  // ── الإنجازات: مفتاح منع التكرار = achievement_key
  const achRaw = capRows(d.user_achievements);
  const ach = achRaw
    .map((r) => ({ achievement_key: toText(r?.achievement_key, 60), earned_at: toIso(r?.earned_at) || new Date().toISOString() }))
    .filter((r) => r.achievement_key);
  skipped += achRaw.length - ach.length;
  if (ach.length) {
    const { data: existing } = await supabase.from('user_achievements').select('achievement_key').eq('user_id', uid);
    const have = new Set((existing || []).map((r) => r.achievement_key));
    const fresh = ach.filter((r) => !have.has(r.achievement_key));
    skipped += ach.length - fresh.length;
    if (fresh.length) {
      const { error } = await supabase.from('user_achievements').insert(fresh.map((r) => ({ user_id: uid, ...r })));
      if (!error) added.user_achievements = fresh.length;
    }
  }

  // ── بيانات التغذية: upsert على user_id
  if (d.nutrition_user_data && typeof d.nutrition_user_data === 'object') {
    const n = d.nutrition_user_data;
    const row = {
      user_id: uid,
      weight: toNum(n.weight),
      height: toNum(n.height),
      age: toNum(n.age),
      gender: toText(n.gender, 20),
      activity: toText(n.activity, 40),
      updated_at: new Date().toISOString(),
    };
    if (row.weight || row.height || row.age) {
      const { data: existingNutr } = await supabase.from('nutrition_user_data').select('user_id').eq('user_id', uid).maybeSingle();
      const { error } = await supabase.from('nutrition_user_data').upsert(row, { onConflict: 'user_id' });
      if (!error) (existingNutr ? (updated.nutrition_user_data = 1) : (added.nutrition_user_data = 1));
    }
  }

  // ── الوزن المستهدف: عبر الدالة الموجودة (مفيش update مباشر على users)
  const goal = toNum(d.profile?.goal_weight);
  if (goal !== null && goal >= 20 && goal <= 400) {
    const { data: res } = await supabase.rpc('set_goal_weight', { goal });
    if (res === 'ok') goalSet = true;
  }

  // اسم الحساب مش بينتقل: الحساب الجديد ليه اسمه من التسجيل.

  return { added, updated, skipped, goalSet };
}
