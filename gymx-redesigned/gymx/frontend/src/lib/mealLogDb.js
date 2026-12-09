// سجل أكل اليوم في جدول nutrition_log (Supabase) — بديل التخزين على الجهاز للمستخدم المسجل.
import { supabase } from './supabaseClient';
import { todayKey } from './mealLog';

const TABLE = 'nutrition_log';
const COLUMNS = 'id, meal, food_name, kcal, protein, carbs, fat, source, created_at';

function rowToItem(row) {
  return {
    id: row.id,
    meal: row.meal,
    name: row.food_name || '',
    cal: Math.round(Number(row.kcal) || 0),
    protein: Number(row.protein) || 0,
    carbs: Number(row.carbs) || 0,
    fat: Number(row.fat) || 0,
    source: row.source === 'plan' ? 'plan' : 'manual',
  };
}

// بترجع { items, error } — error نص عربي جاهز للعرض، ومفيش رمي استثناء عشان الصفحة متكسرش.
export async function fetchDay(userId, day = todayKey()) {
  if (!userId) return { items: [], error: null };
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select(COLUMNS)
      .eq('user_id', userId)
      .eq('log_date', day)
      .order('created_at', { ascending: true });
    if (error) return { items: [], error: 'مش قادرين نجيب سجل النهاردة. جرّب تحدّث الصفحة.' };
    return { items: (data || []).map(rowToItem), error: null };
  } catch {
    return { items: [], error: 'مش قادرين نجيب سجل النهاردة. جرّب تحدّث الصفحة.' };
  }
}

export async function insertDayItem(userId, meal, food, day = todayKey()) {
  if (!userId) return { item: null, error: 'لازم تسجل دخول الأول عشان يتحفظ سجلك.' };
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .insert({
        user_id: userId,
        log_date: day,
        meal,
        food_name: food.name || '',
        kcal: Math.round(Number(food.cal) || 0),
        protein: Number(food.protein) || 0,
        carbs: Number(food.carbs) || 0,
        fat: Number(food.fat) || 0,
        source: 'manual',
      })
      .select(COLUMNS)
      .single();
    if (error || !data) return { item: null, error: 'الحفظ مش تم. جرّب تاني.' };
    return { item: rowToItem(data), error: null };
  } catch {
    return { item: null, error: 'الحفظ مش تم. جرّب تاني.' };
  }
}

export async function deleteDayItem(userId, id) {
  if (!userId) return { error: 'لازم تسجل دخول الأول.' };
  try {
    const { error } = await supabase.from(TABLE).delete().eq('id', id).eq('user_id', userId);
    if (error) return { error: 'المسح مش تم. جرّب تاني.' };
    return { error: null };
  } catch {
    return { error: 'المسح مش تم. جرّب تاني.' };
  }
}

// صفوف وجبة الخطة لما المستخدم يعلّم إنه أكلها.
export async function insertPlanMeal(userId, meal, foods, day = todayKey()) {
  if (!userId) return { items: [], error: 'لازم تسجل دخول الأول.' };
  const list = (foods || []).filter((f) => f && f.name);
  if (!list.length) return { items: [], error: null };
  try {
    const rows = list.map((f) => ({
      user_id: userId,
      log_date: day,
      meal,
      food_name: f.name || '',
      kcal: Math.round(Number(f.cal) || 0),
      protein: Number(f.protein) || 0,
      carbs: Number(f.carbs) || 0,
      fat: Number(f.fat) || 0,
      source: 'plan',
    }));
    const { data, error } = await supabase.from(TABLE).insert(rows).select(COLUMNS);
    if (error || !data) return { items: [], error: 'التعلّم مش اتحفظ. جرّب تاني.' };
    return { items: data.map(rowToItem), error: null };
  } catch {
    return { items: [], error: 'التعلّم مش اتحفظ. جرّب تاني.' };
  }
}

export async function deletePlanMeal(userId, meal, day = todayKey()) {
  if (!userId) return { error: 'لازم تسجل دخول الأول.' };
  try {
    const { error } = await supabase
      .from(TABLE)
      .delete()
      .eq('user_id', userId)
      .eq('log_date', day)
      .eq('meal', meal)
      .eq('source', 'plan');
    if (error) return { error: 'مش قادرين نلغي التعلّم. جرّب تاني.' };
    return { error: null };
  } catch {
    return { error: 'مش قادرين نلغي التعلّم. جرّب تاني.' };
  }
}
