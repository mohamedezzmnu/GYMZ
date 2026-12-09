// تعديلات اليوم على أصناف الخطة — «بدّل» و«شيله» لليوم الحالي بس، والخطة الأصلية متتلمسش.
import { supabase } from './supabaseClient';
import { todayKey } from './mealLog';

const TABLE = 'nutrition_day_items';
const COLUMNS = 'plan_key, meal, item_index, food_name, kcal, protein, carbs, fat, removed';

export const overrideKey = (meal, index) => `${meal}|${index}`;

function rowToOverride(row) {
  return {
    meal: row.meal,
    index: row.item_index,
    name: row.food_name || '',
    cal: Math.round(Number(row.kcal) || 0),
    protein: Number(row.protein) || 0,
    carbs: Number(row.carbs) || 0,
    fat: Number(row.fat) || 0,
    removed: !!row.removed,
  };
}

export async function fetchDayOverrides(userId, day = todayKey()) {
  if (!userId) return { overrides: {}, error: null };
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select(COLUMNS)
      .eq('user_id', userId)
      .eq('log_date', day);
    if (error) return { overrides: {}, error: null }; // الشاشة بتكمل بالخطة الأصلية
    const overrides = {};
    for (const row of data || []) {
      const o = rowToOverride(row);
      overrides[overrideKey(o.meal, o.index)] = o;
    }
    return { overrides, error: null };
  } catch {
    return { overrides: {}, error: null };
  }
}

export async function saveDayOverride(userId, planKey, meal, index, food, removed, day = todayKey()) {
  if (!userId) return { error: 'لازم تسجل دخول الأول.' };
  try {
    const { error } = await supabase.from(TABLE).upsert(
      {
        user_id: userId,
        log_date: day,
        plan_key: planKey,
        meal,
        item_index: index,
        food_name: food?.name || '',
        kcal: Math.round(Number(food?.cal) || 0),
        protein: Number(food?.protein) || 0,
        carbs: Number(food?.carbs) || 0,
        fat: Number(food?.fat) || 0,
        removed: !!removed,
      },
      { onConflict: 'user_id,log_date,plan_key,meal,item_index' },
    );
    if (error) return { error: 'التعديل مش اتحفظ. جرّب تاني.' };
    return { error: null };
  } catch {
    return { error: 'التعديل مش اتحفظ. جرّب تاني.' };
  }
}
