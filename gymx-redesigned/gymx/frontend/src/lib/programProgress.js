// نسبة تقدم البرنامج = أيام البرنامج اللي اتخلصت في آخر 7 أيام ÷ أيام البرنامج الأسبوعية.
// عمود user_programs.progress عمره ما كان بيتحدّث، فبنحسبها من الجلسات المكتملة فعلاً.
export function programProgress(program, sessions) {
  const daysPerWeek = Number(program?.days_per_week) || 0;
  if (!daysPerWeek) return 0;
  const since = Date.now() - 7 * 86400000;
  const title = program?.program_title;
  const done = (sessions || []).filter((s) => {
    if (s.done === false) return false;
    const t = new Date(s.created_at).getTime();
    if (!(t >= since)) return false;
    return !title || s.program_title === title;
  }).length;
  return Math.min(100, Math.round((done / daysPerWeek) * 100));
}

export default programProgress;
