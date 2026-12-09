// حفظ وقراءة السِتات (تكرارات + وزن) لكل تمرين.
// الجدول: set_logs — الصفوف بتاعت المستخدم بس (RLS).
import { supabase } from './supabaseClient';
import { localDateKey } from './dateKey';

// آخر مرة اتعمل فيها كل تمرين، عشان نعبّي القيم قبل ما يبدأ.
// بيرجع { 'Barbell Squat': [{ set_index, reps, weight_kg }], ... }
export async function fetchLastSets(userId, exerciseNames) {
  const names = (exerciseNames || []).filter(Boolean);
  if (!userId || !names.length) return {};

  const { data, error } = await supabase
    .from('set_logs')
    .select('exercise_name, set_index, reps, weight_kg, session_day, created_at')
    .eq('user_id', userId)
    .in('exercise_name', names)
    .order('created_at', { ascending: false })
    .limit(600);

  if (error || !data) return {};

  const latestDay = {};   // exercise -> session_day لأحدث صف
  const out = {};
  for (const row of data) {
    const ex = row.exercise_name;
    if (!latestDay[ex]) latestDay[ex] = row.session_day;
    if (row.session_day !== latestDay[ex]) continue;
    (out[ex] = out[ex] || []).push({
      set_index: row.set_index,
      reps: row.reps,
      weight_kg: row.weight_kg,
    });
  }
  for (const ex of Object.keys(out)) out[ex].sort((a, b) => a.set_index - b.set_index);
  return out;
}

// بيحفظ سِتات جلسة واحدة. بيشيل أي سِتات قديمة لنفس اليوم/البرنامج/اليوم عشان
// إعادة الحفظ متكررش الصفوف.
// sets: { 'Barbell Squat': [{ reps, weight_kg }, ...] }
export async function saveSessionSets({ userId, programTitle, dayLabel, sets, sessionDay }) {
  if (!userId) return { error: new Error('no user') };
  const day = sessionDay || localDateKey();

  const rows = [];
  for (const [exerciseName, list] of Object.entries(sets || {})) {
    (list || []).forEach((set, i) => {
      const reps = set.reps === '' || set.reps == null ? null : Number(set.reps);
      const weight = set.weight_kg === '' || set.weight_kg == null ? null : Number(set.weight_kg);
      if (reps == null && weight == null) return; // سِت فاضي — مش بنحفظه
      rows.push({
        user_id: userId,
        program_title: programTitle,
        day_label: dayLabel,
        exercise_name: exerciseName,
        set_index: i + 1,
        reps,
        weight_kg: weight,
        session_day: day,
      });
    });
  }

  // بنمسح صفوف التمارين اللي بتتحفظ دلوقتي بس، عشان سِتات التمارين التانية متتمسحش
  const names = Object.keys(sets || {});
  if (names.length) {
    const { error: clearError } = await supabase
      .from('set_logs')
      .delete()
      .eq('user_id', userId)
      .eq('session_day', day)
      .eq('program_title', programTitle)
      .eq('day_label', dayLabel)
      .in('exercise_name', names);
    if (clearError) return { error: clearError };
  }

  if (!rows.length) return { error: null, saved: 0 };

  const { error } = await supabase.from('set_logs').insert(rows);
  return { error, saved: error ? 0 : rows.length };
}
