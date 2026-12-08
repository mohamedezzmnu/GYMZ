import { PROGRAMS } from '../data/programs';

// مدة البرنامج الافتراضية: شهر = 4 أسابيع
export const DEFAULT_DURATION_WEEKS = 4;

function findDef(program) {
  return PROGRAMS.find(
    (p) =>
      p.subtitle === program?.program_title ||
      p.title === program?.program_title_ar ||
      p.title === program?.program_title
  );
}

// مدة البرنامج بالأسابيع: من صف المستخدم لو موجود، وإلا من بيانات البرنامج، وإلا شهر
export function programDurationWeeks(program) {
  const def = findDef(program);
  const raw = program?.duration_weeks ?? def?.durationWeeks ?? DEFAULT_DURATION_WEEKS;
  const weeks = Number(raw);
  return weeks > 0 ? weeks : DEFAULT_DURATION_WEEKS;
}

// إجمالي الجلسات في البرنامج = أيام التمرين في الأسبوع × عدد الأسابيع
export function programTotalSessions(program) {
  const def = findDef(program);
  const days = def?.days_detail?.length || Number(program?.days_per_week) || 0;
  const total = days * programDurationWeeks(program);
  return total > 0 ? total : 0;
}

export function programProgress(program, sessions) {
  const total = programTotalSessions(program);
  if (!total) return 0;
  const title = program?.program_title;
  const done = (sessions || []).filter(
    (s) => s.done !== false && (!title || s.program_title === title)
  ).length;
  return Math.min(100, Math.round((done / total) * 100));
}

// تاريخ البداية والنهاية والمتبقي — بيرجع null لو مفيش تاريخ بداية
export function programTimeline(program, now = new Date()) {
  const started = program?.started_at ? new Date(program.started_at) : null;
  if (!started || Number.isNaN(started.getTime())) return null;
  const weeks = programDurationWeeks(program);
  const endDate = new Date(started.getTime());
  endDate.setDate(endDate.getDate() + weeks * 7);
  const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / 86400000);
  return { weeks, startDate: started, endDate, daysLeft, finished: daysLeft <= 0 };
}

// سطر قصير يتحط تحت شريط التقدم
export function programTimelineText(program, ar = true, now = new Date()) {
  const t = programTimeline(program, now);
  if (!t) return '';
  const date = t.endDate.toLocaleDateString(ar ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'long' });
  if (t.finished) {
    return ar ? `المدة خلصت · جدد البرنامج` : 'Duration finished · renew it';
  }
  if (t.daysLeft <= 7) {
    return ar ? `باقي ${t.daysLeft} يوم · بينتهي ${date}` : `${t.daysLeft} days left · ends ${date}`;
  }
  const weeksLeft = Math.round(t.daysLeft / 7);
  return ar ? `باقي ${weeksLeft} أسابيع · بينتهي ${date}` : `${weeksLeft} weeks left · ends ${date}`;
}

export default programProgress;
