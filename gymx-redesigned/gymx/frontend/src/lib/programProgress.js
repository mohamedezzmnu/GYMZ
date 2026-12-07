import { PROGRAMS } from '../data/programs';

// تقدم البرنامج = الجلسات المكتملة من إجمالي جلسات البرنامج (تراكمي، مش نافذة أسبوع).
// إجمالي جلسات البرنامج = عدد أيام البرنامج في تعريفه في data/programs.js،
// ولو البرنامج مش موجود في التعريف بنرجع لعدد أيام الأسبوع المسجّل في user_programs.
export function programProgress(program, sessions) {
  const def = PROGRAMS.find(
    (p) =>
      p.subtitle === program?.program_title ||
      p.title === program?.program_title_ar ||
      p.title === program?.program_title
  );
  const totalDays = (def?.days_detail?.length) || Number(program?.days_per_week) || 0;
  if (!totalDays) return 0;
  const title = program?.program_title;
  const done = (sessions || []).filter(
    (s) => s.done !== false && (!title || s.program_title === title)
  ).length;
  return Math.min(100, Math.round((done / totalDays) * 100));
}

export default programProgress;
