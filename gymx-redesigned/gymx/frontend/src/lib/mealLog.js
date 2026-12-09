// سجل أكل اليوم — محفوظ على الجهاز لحد ما يبقى ليه جدول في قاعدة البيانات
const KEY = (uid, day) => `gymez:day:${uid || 'guest'}:${day}`;

export const MEALS = ['فطار', 'سناك', 'غداء', 'عشاء'];

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function readDay(uid, day = todayKey()) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEY(uid, day));
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function writeDay(uid, items, day = todayKey()) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY(uid, day), JSON.stringify(items));
  } catch {
    // التخزين ممتلئ أو ممنوع — نسيب الحالة في الذاكرة بس
  }
}

export function addItem(items, meal, food) {
  return [
    ...items,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      meal,
      name: food.name || '',
      cal: Math.round(Number(food.cal) || 0),
      protein: Number(food.protein) || 0,
      carbs: Number(food.carbs) || 0,
      fat: Number(food.fat) || 0,
    },
  ];
}

export function totals(items) {
  return items.reduce(
    (a, it) => ({
      cal: a.cal + (Number(it.cal) || 0),
      protein: a.protein + (Number(it.protein) || 0),
      carbs: a.carbs + (Number(it.carbs) || 0),
      fat: a.fat + (Number(it.fat) || 0),
    }),
    { cal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
