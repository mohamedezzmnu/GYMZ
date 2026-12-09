// src/pages/nutrition/index.jsx
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useAnimation } from 'motion/react';
import {
  RefreshCw, ChevronDown, ChevronUp, Loader, Calculator, Droplets,
  Zap, Barcode, Search, Check, AlertTriangle, Camera, X, CalendarDays, Plus,
  ScanLine, Trash2, Dumbbell, Lightbulb, CheckCircle2, Lock, MessageCircle,
  Beef, Wheat, Nut, Egg, UtensilsCrossed, Sandwich, CakeSlice, CupSoda, Soup,
  Flame, Scale, Trophy,
} from 'lucide-react';
import Head from 'next/head';
import { useAuth } from '../../context/AuthContext';
import { NutritionSkeleton } from '../../components/ui/Skeleton';
import { useRouter } from 'next/router';
import { supabase } from '../../lib/supabaseClient';
import { PROTEIN_OPTIONS, CARB_OPTIONS, FAT_OPTIONS, EGYPTIAN_DISHES } from '../../data/foods';
import { normalizeArabic } from '../../utils/arabic';
import { mealBaseCalories, scaleFoodItem, sumDay } from '../../utils/portions';
import { MEALS, totals } from '../../lib/mealLog';
import { fetchDay, insertDayItem, deleteDayItem, insertPlanMeal, deletePlanMeal } from '../../lib/mealLogDb';
import { fetchDayOverrides, saveDayOverride, overrideKey } from '../../lib/dayItems';
import { calculateCalorieEstimate, validateCalorieInput, CALORIE_SCOPE, SCOPE_CONFIRMATION } from '../../utils/calories';
import { readNutritionCache, writeNutritionCache, clearNutritionCache, readScopeAck, writeScopeAck, readSelections, writeSelections, clearSelections, readGoal, writeGoal, clearGoal, GOALS } from '../../utils/nutritionCache';
import PremiumGate from '../../components/PremiumGate';

// ── كل الأكلات مجمّعة (للبحث السريع) ──────────────────────
const CATEGORY_META = {
  'بروتين': { icon: Beef, color: '#f87171' },
  'كارب': { icon: Wheat, color: '#facc15' },
  'دهون': { icon: Nut, color: '#4ade80' },
  'فطار': { icon: Egg, color: '#fb923c' },
  'أطباق رئيسية': { icon: UtensilsCrossed, color: '#f472b6' },
  'شارع وسندوتشات': { icon: Sandwich, color: '#fbbf24' },
  'حلويات': { icon: CakeSlice, color: '#c084fc' },
  'مشروبات': { icon: CupSoda, color: '#38bdf8' },
  'إضافات': { icon: Soup, color: '#a3e635' },
};

// توحيد الاسم عشان نمسك نفس الأكلة بصيغتها في القايمتين (٢٠٠ جم / 200جم / قوسين / شرطة)
const normalizeFoodName = (s) => String(s)
  .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[0-9]+\s*جم/g, '')
  .replace(/[()\-–—]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .split(' ')
  .sort()
  .join(' ');
// الأكلات المصرية موجودة أصلًا في EGYPTIAN_DISHES بقسمها الصح، فمنخليش توأمها من قوائم الماكروز يظهر تاني
const dishNames = new Set(EGYPTIAN_DISHES.map((f) => normalizeFoodName(f.name)));
const notDishTwin = (f) => !dishNames.has(normalizeFoodName(f.name));
const ALL_FOODS = [
  ...PROTEIN_OPTIONS.filter(notDishTwin).map(f => ({ ...f, category: 'بروتين' })),
  ...CARB_OPTIONS.filter(notDishTwin).map(f => ({ ...f, category: 'كارب' })),
  ...FAT_OPTIONS.filter(notDishTwin).map(f => ({ ...f, category: 'دهون' })),
  ...EGYPTIAN_DISHES,
].map(f => ({ ...f, ...(CATEGORY_META[f.category] || {}) }));

// ── مكملات مقترحة حسب الهدف ──────────────────────────────
const SUPPLEMENTS = {
  cut: [
    { name: 'كرياتين مونوهيدرات', dose: '5g يومياً', reason: 'يحافظ على العضل وانت بتنزل وزن', important: true },
    { name: 'بروتين واي', dose: '1-2 سكوب بعد التمرين', reason: 'لو صعب توصل للبروتين من الأكل', important: false },
    { name: 'أوميجا 3', dose: '2-3 كبسولة مع الأكل', reason: 'يقلل الالتهاب ويحسن حرق الدهون', important: false },
  ],
  bulk: [
    { name: 'كرياتين مونوهيدرات', dose: '5g يومياً', reason: 'يزود القوة وحجم العضل', important: true },
    { name: 'بروتين واي', dose: '1-2 سكوب بعد التمرين', reason: 'يساعد توصل للبروتين المطلوب', important: true },
    { name: 'كارب باودر / مالتوديكسترين', dose: '30-50g بعد التمرين', reason: 'يعيد الجليكوجين بسرعة', important: false },
    { name: 'أوميجا 3', dose: '2-3 كبسولة مع الأكل', reason: 'صحة المفاصل وهرمونات أفضل', important: false },
  ],
  maintain: [
    { name: 'كرياتين مونوهيدرات', dose: '5g يومياً', reason: 'يحافظ على الأداء والقوة', important: true },
    { name: 'أوميجا 3', dose: '2-3 كبسولة مع الأكل', reason: 'صحة عامة وقلب', important: false },
    { name: 'فيتامين D3', dose: '2000-4000 IU يومياً', reason: 'الأغلبية ناقصاه خصوصاً في مصر', important: false },
  ],
};

async function loadUserDataFromSupabase(userId) {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from('nutrition_user_data')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return { data, goal: GOALS.includes(data.active_goal) ? data.active_goal : null };
  } catch {
    return null;
  }
}

async function saveUserDataToSupabase(userId, data, goal = null) {
  if (!userId) return false;
  try {
    const row = {
      user_id: userId,
      weight: data.weight,
      height: data.height,
      age: data.age,
      gender: data.gender,
      activity: data.activity,
      updated_at: new Date().toISOString(),
    };
    if (GOALS.includes(goal)) row.active_goal = goal;
    const { error } = await supabase.from('nutrition_user_data').upsert(row);
    return !error;
  } catch {
    // البيانات محفوظة محلياً في localStorage
    return false;
  }
}

async function clearUserDataFromSupabase(userId) {
  if (!userId) return;
  try {
    await supabase.from('nutrition_user_data').delete().eq('user_id', userId);
  } catch {
    // تجاهل
  }
}

function isValidBarcode(str = '') {
  const digits = str.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14;
}

// تأكد إن رقم الباركود (EAN/UPC) سليم بالـ check digit — بيمنع رسالة "مش موجود" على رقم غلط
function hasValidChecksum(str = '') {
  const d = str.replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(d.length)) return true; // أطوال تانية منفحصهاش
  const nums = d.split('').map(Number);
  const check = nums.pop();
  const sum = nums.reverse().reduce((acc, n, i) => acc + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// بترجع: { kind: 'found', food } | { kind: 'partial', draft } | { kind: 'notfound' } | { kind: 'error' }
async function lookupOpenFoodFacts(barcode) {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`);
    if (res.status === 404) return { kind: 'notfound' };
    if (!res.ok) return { kind: 'error' };
    const data = await res.json();
    if (data?.status !== 1 || !data.product) return { kind: 'notfound' };

    const p = data.product;
    const n = p.nutriments || {};
    const round1 = (v) => Math.round(v * 10) / 10;
    const name = (p.product_name_ar || p.product_name || p.generic_name_ar || p.generic_name || '').trim();
    let cal = n['energy-kcal_100g'];
    if (cal == null && n['energy_100g'] != null) cal = n['energy_100g'] / 4.184;

    if (cal == null) {
      // المنتج موجود من غير سعرات — نملا اللي موجود ونسيب المستخدم يكمل
      return {
        kind: 'partial',
        draft: {
          name,
          protein: n['proteins_100g'] != null ? String(round1(n['proteins_100g'])) : '',
          carbs: n['carbohydrates_100g'] != null ? String(round1(n['carbohydrates_100g'])) : '',
          fat: n['fat_100g'] != null ? String(round1(n['fat_100g'])) : '',
        },
      };
    }

    return {
      kind: 'found',
      food: {
        barcode,
        name: name || 'منتج بدون اسم',
        cal: Math.round(cal),
        protein: round1(n['proteins_100g'] ?? 0),
        carbs: round1(n['carbohydrates_100g'] ?? 0),
        fat: round1(n['fat_100g'] ?? 0),
        serving: '100 جرام',
        source: 'openfoodfacts',
      },
    };
  } catch {
    return { kind: 'error' };
  }
}

async function lookupCommunityFood(barcode) {
  try {
    const { data, error } = await supabase
      .from('community_foods')
      .select('barcode, name, cal, protein, carbs, fat, serving')
      .eq('barcode', barcode)
      .maybeSingle();
    if (error || !data) return null;
    return { ...data, source: 'community' };
  } catch {
    return null;
  }
}

async function saveCommunityFood(barcode, food, userId) {
  // من غير user_id مفيش مالك للصف، وسياسة الأمان هترفض الإضافة
  if (!userId) return false;
  try {
    const { error } = await supabase.from('community_foods').upsert({
      barcode,
      name: food.name,
      cal: food.cal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      serving: food.serving || '100 جرام',
      created_by: userId,
      updated_at: new Date().toISOString(),
    });
    if (!error) return true;
    // الصف موجود بالفعل ومسجّل باسم مستخدم تاني — الأكل موجود في الداتابيز، مش مشكلة
    return !!(await lookupCommunityFood(barcode));
  } catch {
    return false;
  }
}

function generatePlans(estimate) {
  const { tdee, goals } = estimate;
  const plans = {
    cut_strong: {
      label: `${goals.cut_strong.targetCal} سعرة`,
      goal: 'نزول تقديري 20٪',
      goalType: 'cut',
      color: '#f87171',
      icon: Flame,
      deficit: goals.cut_strong.deficit,
      targetCal: goals.cut_strong.targetCal,
      available: goals.cut_strong.available,
      reason: goals.cut_strong.reason,
      macros: {
        protein: Math.round(((goals.cut_strong.targetCal) * 0.40) / 4),
        carbs:   Math.round(((goals.cut_strong.targetCal) * 0.35) / 4),
        fat:     Math.round(((goals.cut_strong.targetCal) * 0.25) / 9),
      },
      meals: buildMeals('cut_strong'),
    },
    cut_light: {
      label: `${goals.cut_light.targetCal} سعرة`,
      goal: 'نزول تقديري 10٪',
      goalType: 'cut',
      color: '#fb923c',
      icon: Zap,
      deficit: goals.cut_light.deficit,
      targetCal: goals.cut_light.targetCal,
      available: goals.cut_light.available,
      reason: goals.cut_light.reason,
      macros: {
        protein: Math.round(((goals.cut_light.targetCal) * 0.38) / 4),
        carbs:   Math.round(((goals.cut_light.targetCal) * 0.37) / 4),
        fat:     Math.round(((goals.cut_light.targetCal) * 0.25) / 9),
      },
      meals: buildMeals('cut_light'),
    },
    maintain: {
      label: `${goals.maintain.targetCal} سعرة`,
      goal: 'ثبات على وزنك',
      goalType: 'maintain',
      color: '#facc15',
      icon: Scale,
      deficit: goals.maintain.deficit,
      targetCal: goals.maintain.targetCal,
      available: goals.maintain.available,
      reason: goals.maintain.reason,
      macros: {
        protein: Math.round((goals.maintain.targetCal * 0.30) / 4),
        carbs:   Math.round((goals.maintain.targetCal * 0.45) / 4),
        fat:     Math.round((goals.maintain.targetCal * 0.25) / 9),
      },
      meals: buildMeals('maintain'),
    },
    bulk_lean: {
      label: `${goals.bulk_lean.targetCal} سعرة`,
      goal: 'زيادة تقديرية 10٪',
      goalType: 'bulk',
      color: '#4ade80',
      icon: Dumbbell,
      deficit: goals.bulk_lean.deficit,
      targetCal: goals.bulk_lean.targetCal,
      available: goals.bulk_lean.available,
      reason: goals.bulk_lean.reason,
      macros: {
        protein: Math.round(((goals.bulk_lean.targetCal) * 0.30) / 4),
        carbs:   Math.round(((goals.bulk_lean.targetCal) * 0.48) / 4),
        fat:     Math.round(((goals.bulk_lean.targetCal) * 0.22) / 9),
      },
      meals: buildMeals('bulk_lean'),
    },
    bulk_strong: {
      label: `${goals.bulk_strong.targetCal} سعرة`,
      goal: 'زيادة تقديرية 20٪',
      goalType: 'bulk',
      color: '#a78bfa',
      icon: Trophy,
      deficit: goals.bulk_strong.deficit,
      targetCal: goals.bulk_strong.targetCal,
      available: goals.bulk_strong.available,
      reason: goals.bulk_strong.reason,
      macros: {
        protein: Math.round(((goals.bulk_strong.targetCal) * 0.28) / 4),
        carbs:   Math.round(((goals.bulk_strong.targetCal) * 0.50) / 4),
        fat:     Math.round(((goals.bulk_strong.targetCal) * 0.22) / 9),
      },
      meals: buildMeals('bulk_strong'),
    },
  };
  // كميات القوالب ثابتة، فبنحسب معامل لكل خطة يخلي مجموع الوجبات يطابق الهدف
  for (const key of Object.keys(plans)) {
    const baseCal = mealBaseCalories(plans[key].meals);
    plans[key].baseCal = baseCal;
    let scale = baseCal > 0 ? plans[key].targetCal / baseCal : 1;
    // تقريب الكميات (5 جم / نص حبة) بيزوّد السعرات شوية، فبننزل بالمعامل لحد ما المجموع يبقى ≤ الهدف.
    let guard = 0;
    while (scale > 0.2 && sumDay(plans[key].meals, {}, scale).cal > plans[key].targetCal && guard < 400) {
      scale -= 0.0025;
      guard += 1;
    }
    plans[key].scale = scale;
    if (plans[key].available && sumDay(plans[key].meals, {}, plans[key].scale).cal < estimate.minimum) {
      plans[key].available = false;
      plans[key].reason = 'إجمالي الوجبات بعد تقريب الكميات أقل من حد العرض للتطبيق. راجع مختص.';
    }
  }
  return plans;
}

function buildMeals(type) {
  const templates = {
    cut_strong: [
      { name: 'الفطار',                   time: '8:00 ص',  proteinKey: 3, carbKey: 2,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'سناك',                     time: '11:00 ص', proteinKey: 1, carbKey: null, fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'الغداء',                   time: '2:00 م',  proteinKey: 0, carbKey: 0,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'قبل التمرين (بساعة)',     time: '5:00 م',  proteinKey: 3, carbKey: 6,    fatKey: null, preWorkout: true,  postWorkout: false },
      { name: 'بعد التمرين',             time: '7:30 م',  proteinKey: 0, carbKey: 3,    fatKey: null, preWorkout: false, postWorkout: true  },
      { name: 'العشاء',                   time: '9:00 م',  proteinKey: 2, carbKey: null, fatKey: 0,    preWorkout: false, postWorkout: false },
    ],
    cut_light: [
      { name: 'الفطار',                   time: '8:00 ص',  proteinKey: 2, carbKey: 2,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'سناك صباحي',              time: '11:00 ص', proteinKey: 3, carbKey: 6,    fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'الغداء',                   time: '2:00 م',  proteinKey: 0, carbKey: 0,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'قبل التمرين (بساعة)',     time: '5:00 م',  proteinKey: 3, carbKey: 3,    fatKey: null, preWorkout: true,  postWorkout: false },
      { name: 'بعد التمرين',             time: '7:00 م',  proteinKey: 1, carbKey: 4,    fatKey: null, preWorkout: false, postWorkout: true  },
      { name: 'العشاء',                   time: '9:00 م',  proteinKey: 5, carbKey: null, fatKey: 0,    preWorkout: false, postWorkout: false },
    ],
    maintain: [
      { name: 'الفطار',                   time: '8:00 ص',  proteinKey: 2, carbKey: 2,    fatKey: 1,    preWorkout: false, postWorkout: false },
      { name: 'سناك',                     time: '11:00 ص', proteinKey: 3, carbKey: 3,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'الغداء',                   time: '2:00 م',  proteinKey: 0, carbKey: 0,    fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'قبل التمرين (بساعة)',     time: '5:00 م',  proteinKey: 3, carbKey: 6,    fatKey: null, preWorkout: true,  postWorkout: false },
      { name: 'بعد التمرين',             time: '7:00 م',  proteinKey: 1, carbKey: 4,    fatKey: null, preWorkout: false, postWorkout: true  },
      { name: 'العشاء',                   time: '9:00 م',  proteinKey: 6, carbKey: 1,    fatKey: 0,    preWorkout: false, postWorkout: false },
    ],
    bulk_lean: [
      { name: 'الفطار',                   time: '8:00 ص',  proteinKey: 2, carbKey: 2,    fatKey: 1,    preWorkout: false, postWorkout: false },
      { name: 'سناك صباحي',              time: '10:30 ص', proteinKey: 3, carbKey: 6,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'الغداء',                   time: '1:00 م',  proteinKey: 4, carbKey: 0,    fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'قبل التمرين (بساعة)',     time: '4:30 م',  proteinKey: 1, carbKey: 4,    fatKey: null, preWorkout: true,  postWorkout: false },
      { name: 'بعد التمرين',             time: '6:30 م',  proteinKey: 0, carbKey: 2,    fatKey: null, preWorkout: false, postWorkout: true  },
      { name: 'العشاء',                   time: '8:30 م',  proteinKey: 5, carbKey: 1,    fatKey: 1,    preWorkout: false, postWorkout: false },
      { name: 'قبل النوم',                time: '11:00 م', proteinKey: 3, carbKey: null, fatKey: 3,    preWorkout: false, postWorkout: false },
    ],
    bulk_strong: [
      { name: 'الفطار',                   time: '7:30 ص',  proteinKey: 2, carbKey: 2,    fatKey: 1,    preWorkout: false, postWorkout: false },
      { name: 'سناك 1',                   time: '10:00 ص', proteinKey: 3, carbKey: 4,    fatKey: null, preWorkout: false, postWorkout: false },
      { name: 'الغداء',                   time: '1:00 م',  proteinKey: 4, carbKey: 0,    fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'قبل التمرين (بساعة)',     time: '4:00 م',  proteinKey: 1, carbKey: 6,    fatKey: null, preWorkout: true,  postWorkout: false },
      { name: 'بعد التمرين',             time: '6:00 م',  proteinKey: 0, carbKey: 1,    fatKey: null, preWorkout: false, postWorkout: true  },
      { name: 'سناك 2',                   time: '8:00 م',  proteinKey: 3, carbKey: 4,    fatKey: 1,    preWorkout: false, postWorkout: false },
      { name: 'العشاء',                   time: '9:30 م',  proteinKey: 5, carbKey: 2,    fatKey: 0,    preWorkout: false, postWorkout: false },
      { name: 'قبل النوم',                time: '11:30 م', proteinKey: 3, carbKey: null, fatKey: 3,    preWorkout: false, postWorkout: false },
    ],
  };
  return templates[type] || templates.maintain;
}

// كلمة لاتينية أو رقم بوحدة لاتينية جوه سطر عربي: بنعزلها عشان متتقلبش (bidi isolate).
function Ltr({ children }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>{children}</span>
  );
}

// ── Meal Card ──────────────────────────────────────────────
function MealCard({ meal, planColor, mealIndex, scale = 1, selection, onSelect }) {
  // اختيار محفوظ قديم (مش موجود في القايمة دلوقتي) بنتجاهله ونرجع للافتراضي.
  const pick = (saved, list, fallback) => (saved != null && list[saved] ? saved : fallback);
  const proteinChoice = pick(selection?.protein, PROTEIN_OPTIONS, meal.proteinKey);
  const carbChoice    = pick(selection?.carb, CARB_OPTIONS, meal.carbKey);
  const fatChoice     = pick(selection?.fat, FAT_OPTIONS, meal.fatKey);
  const [open, setOpen]                   = useState(false);
  const [swapping, setSwapping]           = useState(null);

  const currentProtein = proteinChoice !== null ? scaleFoodItem(PROTEIN_OPTIONS[proteinChoice], scale) : null;
  const currentCarb    = carbChoice !== null ? scaleFoodItem(CARB_OPTIONS[carbChoice], scale) : null;
  const currentFat     = fatChoice !== null ? scaleFoodItem(FAT_OPTIONS[fatChoice], scale) : null;

  const mealCal = (currentProtein?.cal || 0) + (currentCarb?.cal || 0) + (currentFat?.cal || 0);

  const cardBorderColor = meal.preWorkout
    ? 'rgba(250,204,21,0.25)'
    : meal.postWorkout
      ? 'rgba(74,222,128,0.25)'
      : 'var(--glass-border)';

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: mealIndex * 0.05 }}
      className="glass-card"
      style={{
        borderColor: cardBorderColor,
        borderRadius: 10,
        overflow: 'hidden',
        marginBottom: 10,
      }}
    >
      <div
        onClick={() => setOpen(p => !p)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          cursor: 'pointer',
          borderBottom: open ? '1px solid var(--glass-border)' : 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--ash)', minWidth: 46 }}>
            {meal.time}
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.96rem', color: 'var(--chalk)' }}>
            {meal.name}
          </span>
          {meal.preWorkout && <Dumbbell size={12} color="#facc15" style={{ flexShrink: 0 }} />}
          {meal.postWorkout && <CheckCircle2 size={12} color="#4ade80" style={{ flexShrink: 0 }} />}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 700, color: planColor }}>
            {mealCal} كال
          </span>
          {open ? <ChevronUp size={14} color="var(--ash)" /> : <ChevronDown size={14} color="var(--ash)" />}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '14px 18px', direction: 'rtl' }}>
              {meal.preWorkout && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    marginBottom: 12,
                    padding: '8px 12px',
                    background: 'rgba(250,204,21,0.06)',
                    border: '1px solid rgba(250,204,21,0.2)',
                    borderRadius: 8,
                    fontSize: '0.75rem',
                    color: '#facc15',
                  }}
                >
                  <Lightbulb size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                  تجنب الدهون قبل التمرين — بتبطئ الهضم وبتأثر على الأداء
                </div>
              )}

              {meal.postWorkout && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    marginBottom: 12,
                    padding: '8px 12px',
                    background: 'rgba(74,222,128,0.06)',
                    border: '1px solid rgba(74,222,128,0.2)',
                    borderRadius: 8,
                    fontSize: '0.75rem',
                    color: '#4ade80',
                  }}
                >
                  <Lightbulb size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                  النافذة الذهبية — بروتين سريع + كارب بسيط خلال 30-60 دقيقة بعد التمرين
                </div>
              )}

              {currentProtein && (
                <FoodRow
                  label="البروتين"
                  item={currentProtein}
                  color="#f87171"
                  swapKey="protein"
                  swapping={swapping}
                  setSwapping={setSwapping}
                  options={PROTEIN_OPTIONS}
                  currentIndex={proteinChoice}
                  scale={scale}
                  onSelect={(i) => {
                    onSelect?.('protein', i);
                    setSwapping(null);
                  }}
                />
              )}

              {currentCarb && (
                <FoodRow
                  label="الكارب"
                  item={currentCarb}
                  color="#facc15"
                  swapKey="carb"
                  swapping={swapping}
                  setSwapping={setSwapping}
                  options={CARB_OPTIONS}
                  currentIndex={carbChoice}
                  scale={scale}
                  onSelect={(i) => {
                    onSelect?.('carb', i);
                    setSwapping(null);
                  }}
                />
              )}

              {currentFat && (
                <FoodRow
                  label="الدهون الصحية"
                  item={currentFat}
                  color="#4ade80"
                  swapKey="fat"
                  swapping={swapping}
                  setSwapping={setSwapping}
                  options={FAT_OPTIONS}
                  currentIndex={fatChoice}
                  scale={scale}
                  onSelect={(i) => {
                    onSelect?.('fat', i);
                    setSwapping(null);
                  }}
                />
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--glass-border)',
                }}
              >
                {[
                  { label: 'سعرات', val: mealCal, unit: '', color: planColor },
                  {
                    label: 'بروتين',
                    val: Math.round((currentProtein?.protein || 0) + (currentCarb?.protein || 0) + (currentFat?.protein || 0)),
                    unit: 'g',
                    color: '#f87171',
                  },
                  {
                    label: 'كارب',
                    val: Math.round((currentProtein?.carbs || 0) + (currentCarb?.carbs || 0) + (currentFat?.carbs || 0)),
                    unit: 'g',
                    color: '#facc15',
                  },
                  {
                    label: 'دهون',
                    val: Math.round((currentProtein?.fat || 0) + (currentCarb?.fat || 0) + (currentFat?.fat || 0)),
                    unit: 'g',
                    color: '#4ade80',
                  },
                ].map(({ label, val, unit, color }) => (
                  <div key={label} style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem', color }}>
                      {val}
                      <span style={{ fontSize: '0.62rem' }}>{unit}</span>
                    </div>
                    <div style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginTop: 2 }}>
                      {label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── مكون صف الأكل القابل للتبديل ─────────────────────────
function FoodRow({ label, item, color, swapKey, swapping, setSwapping, options, currentIndex, onSelect, scale = 1 }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: '0.62rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginBottom: 6 }}>
        {label}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid var(--glass-border)',
          borderRadius: 'var(--radius-sm)',
        }}
      >
        <span style={{ fontSize: '0.82rem', color: 'var(--chalk)' }}>{item.name}</span>
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.92 }}
          transition={{ duration: 0.12 }}
          onClick={() => setSwapping(swapping === swapKey ? null : swapKey)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '5px 10px',
            background: 'transparent',
            border: `1px solid ${color}40`,
            borderRadius: 6,
            color,
            cursor: 'pointer',
            fontSize: '0.68rem',
            fontFamily: 'var(--font-mono)',
            whiteSpace: 'nowrap',
          }}
        >
          <RefreshCw size={11} /> بدّل
        </motion.button>
      </div>

      <AnimatePresence>
        {swapping === swapKey && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}
          >
            {options.map((opt, i) => {
              const scaled = scaleFoodItem(opt, scale);
              return (
              <motion.button
                type="button"
                key={opt.name || i}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => onSelect(i)}
                style={{
                  textAlign: 'right',
                  padding: '8px 12px',
                  background: i === currentIndex ? `${color}18` : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${i === currentIndex ? `${color}55` : 'var(--glass-border)'}`,
                  borderRadius: 6,
                  color: 'var(--chalk)',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.62rem', color: 'var(--ash-light)', fontFamily: 'var(--font-mono)' }}>
                  {scaled.cal} كال · {scaled.protein}g بروتين
                </span>
                {scaled.name}
              </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── إجمالي وجبات اليوم (فعليًا، بعد ضبط الكميات) ──────────
function DayTotalsCard({ totals, targetCal, planColor }) {
  const diff = totals.cal - targetCal;
  const within = Math.abs(diff) <= targetCal * 0.1;
  return (
    <div
      className="glass-card"
      style={{
        marginBottom: 24,
        borderRadius: 10,
        padding: '14px 16px',
        borderInlineStart: `2px solid ${within ? '#4ade80' : '#facc15'}`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)', letterSpacing: '0.1em' }}>
          إجمالي وجبات اليوم
        </span>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', color: planColor }}>
          ≈ {totals.cal} كال
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 400, fontSize: '0.68rem', color: 'var(--ash-light)' }}>
            {' '}من أصل {targetCal} هدفك
          </span>
        </span>
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 8, fontFamily: 'var(--font-mono)', fontSize: '0.68rem', flexWrap: 'wrap' }}>
        <span style={{ color: '#f87171' }}>بروتين {totals.protein}g</span>
        <span style={{ color: '#facc15' }}>كارب {totals.carbs}g</span>
        <span style={{ color: '#4ade80' }}>دهون {totals.fat}g</span>
      </div>
    </div>
  );
}

// ── Supplements Card ──────────────────────────────────────
function SupplementsCard({ goalType }) {
  const supps = SUPPLEMENTS[goalType] || SUPPLEMENTS.maintain;
  const [open, setOpen] = useState(false);

  return (
    <div
      className="glass-card"
      style={{
        marginBottom: 16,
        borderRadius: 10,
        overflow: 'hidden',
      }}
    >
      <div
        onClick={() => setOpen(p => !p)}
        style={{
          padding: '14px 18px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Zap size={15} color="var(--volt)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--chalk)' }}>
            مكملات مقترحة لهدفك
          </span>
          <span
            style={{
              fontSize: '0.58rem',
              fontFamily: 'var(--font-mono)',
              padding: '2px 7px',
              borderRadius: 4,
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--glass-border)',
              color: 'var(--ash-light)',
            }}
          >
            اختياري
          </span>
        </div>
        {open ? <ChevronUp size={14} color="var(--ash)" /> : <ChevronDown size={14} color="var(--ash)" />}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ padding: '0 18px 18px', direction: 'rtl', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {supps.map((s, i) => (
                <div
                  key={s.name || i}
                  style={{
                    padding: '12px 14px',
                    background: s.important ? 'var(--volt-dim)' : 'rgba(255, 255, 255, 0.03)',
                    border: `1px solid ${s.important ? 'var(--glass-border-hover)' : 'var(--glass-border)'}`,
                    borderRadius: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--chalk)' }}>
                      {s.name}
                    </span>
                    {s.important && (
                      <span
                        style={{
                          fontSize: '0.55rem',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: 3,
                          background: 'var(--volt-dim)',
                          border: '1px solid var(--glass-border-hover)',
                          color: 'var(--volt)',
                        }}
                      >
                        مهم
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--volt)', marginBottom: 4 }}>
                    {s.dose}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ash-light)', lineHeight: 1.5 }}>
                    {s.reason}
                  </div>
                </div>
              ))}
              <p style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: '0.7rem', color: 'var(--ash)', lineHeight: 1.6, marginTop: 4 }}>
                <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
                المكملات مش إلزامية — الأكل الطبيعي هو الأساس. استشر دكتور قبل ما تاخد أي مكمل لو عندك أي حالة صحية.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Water Intake Card ─────────────────────────────────────
function WaterCard({ weight }) {
  const liters = ((weight * 33) / 1000).toFixed(1);
  const glasses = Math.round((weight * 33) / 250);

  return (
    <div
      className="glass-card"
      style={{
        marginBottom: 16,
        padding: '16px 18px',
        borderRadius: 10,
        direction: 'rtl',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Droplets size={16} color="#38bdf8" style={{ flexShrink: 0 }} />
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--chalk)', marginBottom: 2 }}>
            احتياجك اليومي من المياه
          </div>
          <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)' }}>
            وزن (<Ltr>{weight}kg</Ltr>) × <Ltr>33ml</Ltr>
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.9rem', color: 'var(--chalk)', lineHeight: 1 }}>
          {liters}
          <span style={{ fontSize: '0.9rem', color: 'var(--ash-light)' }}>L</span>
        </div>
        <div style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginTop: 2 }}>
          ≈ {glasses} كوب
        </div>
      </div>
    </div>
  );
}

// ── بحث ذكي في قاعدة بيانات الأكلات ───────────────────────
function FoodSearch({ onAddFood }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState(null);

  const results = useMemo(() => {
    const nq = normalizeArabic(query).trim();
    if (!nq) {
      if (!cat) return [];
      return ALL_FOODS.filter(f => f.category === cat).slice(0, 40);
    }
    const tokens = nq.split(/\s+/).filter(Boolean);
    const stripAl = (w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w);
    // بنطابق على بداية الكلمة، عشان «لحم» ميجيبش «الحمص»
    const wordsOf = (n) => normalizeArabic(n).split(/\s+/).map(stripAl).filter(Boolean);
    const all = ALL_FOODS.map(f => {
      const w = wordsOf(f.name);
      return { ...f, _n: w.join(' '), _w: w };
    });
    const hasToken = (f, t) => f._w.some(w => w.startsWith(t));
    let hits = all.filter(f => tokens.every(t => hasToken(f, t)));
    if (hits.length === 0) {
      // مفيش مطابقة كاملة: نجيب اللي فيه أي كلمة، بس بترتيب حسب عدد الكلمات المطابقة
      hits = all
        .map(f => ({ ...f, _score: tokens.filter(t => hasToken(f, t)).length }))
        .filter(f => f._score > 0);
    }
    return hits
      .sort((a, b) => {
        const aStarts = a._n.startsWith(tokens[0]) ? 0 : 1;
        const bStarts = b._n.startsWith(tokens[0]) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        const aScore = a._score || tokens.length;
        const bScore = b._score || tokens.length;
        if (aScore !== bScore) return bScore - aScore;
        return a.name.length - b.name.length;
      })
      .slice(0, 40);
  }, [query, cat]);

  const categories = useMemo(() => {
    const m = new Map();
    ALL_FOODS.forEach(f => m.set(f.category, (m.get(f.category) || 0) + 1));
    return [...m.entries()];
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card"
      style={{ borderRadius: 10, padding: '18px 18px 20px', marginBottom: 16 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Search size={15} color="var(--volt)" />
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--chalk)' }}>
          دوّر على أكلة
        </span>
      </div>
      <input
        type="text"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="اكتب اسم الأكلة... (مثلاً: فراخ، أرز، لوز)"
        className="input"
        style={{ direction: 'rtl' }}
      />
      {(
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {categories.map(([c, n]) => (
            <button
              key={c}
              onClick={() => setCat(p => (p === c ? null : c))}
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                border: `1px solid ${cat === c ? (CATEGORY_META[c]?.color || 'var(--glass-border)') : 'var(--glass-border)'}`,
                background: cat === c ? 'rgba(255,255,255,0.08)' : 'transparent',
                color: cat === c ? (CATEGORY_META[c]?.color || 'var(--chalk)') : 'var(--ash-light)',
                fontSize: '0.7rem',
                cursor: 'pointer',
              }}
            >
              {CATEGORY_META[c]?.icon && (() => { const CatIcon = CATEGORY_META[c].icon; return <CatIcon size={13} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />; })()}{c} ({n})
            </button>
          ))}
        </div>
      )}
      <AnimatePresence>
        {(query.trim() || cat) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{ overflow: 'hidden' }}
          >
            {results.length === 0 ? (
              <div style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--ash-light)' }}>
                ملقيناش حاجة مطابقة، جرّب اسم تاني.
              </div>
            ) : (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column' }}>
                {results.map((f, i) => (
                  <div
                    key={`${f.category}-${f.name}-${i}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 4px',
                      borderTop: i > 0 ? '1px solid var(--glass-border)' : 'none',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--chalk)' }}>{f.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash-light)', marginTop: 3 }}>
                        <span style={{ color: f.color }}>{f.category}</span>
                        <span>{f.cal} كال</span>
                        <span>{f.protein}g بروتين</span>
                        {typeof f.fat === 'number' && <span>{f.fat}g دهون</span>}
                      </div>
                    </div>
                    {onAddFood && (
                      <button
                        type="button"
                        onClick={() => onAddFood(f)}
                        aria-label={`أضف ${f.name} للوجبة`}
                        style={{
                          flexShrink: 0,
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          border: '1px solid rgba(255,90,31,0.45)',
                          background: 'var(--volt-dim)',
                          color: 'var(--volt-bright)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── مسح الباركود بالكاميرا ─────────────────────────────────
function BarcodeScannerModal({ onDetected, onClose, onManual }) {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const [scanState, setScanState] = useState('starting');
  const [slow, setSlow] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [torch, setTorch] = useState({ available: false, on: false });
  // إعادة تشغيل التراك بتجبر الكاميرا تعمل فوكس جديد — الطريقة الوحيدة على iOS
  const refocusRef = useRef(null);

  useEffect(() => { onDetectedRef.current = onDetected; }, [onDetected]);

  useEffect(() => {
    let alive = true;
    let timerSlow = null;
    let timerManual = null;

    const stopAll = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      const stream = streamRef.current;
      if (stream) stream.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    };

    (async () => {
      try {
        const [zxingBrowser, zxing] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ]);
        if (!alive) return;

        const { HTMLCanvasElementLuminanceSource } = zxingBrowser;
        const { MultiFormatReader, BinaryBitmap, HybridBinarizer, DecodeHintType, BarcodeFormat } = zxing;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            focusMode: { ideal: 'continuous' },
          },
          audio: false,
        });
        if (!alive) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;

        // autofocus مستمر لو الجهاز بيسمح — أهم حاجة عشان الباركود يبقى واضح
        const track = stream.getVideoTracks()[0];
        try {
          await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
        } catch {
          // الجهاز مش بيدعم — نكمل عادي
        }
        try {
          const caps = track.getCapabilities ? track.getCapabilities() : {};
          if (caps && caps.torch) setTorch(t => ({ ...t, available: true }));
        } catch {
          // تجاهل
        }

        const video = videoRef.current;
        video.srcObject = stream;
        await video.play().catch(() => {});
        if (!alive) return;

        refocusRef.current = async () => {
          try {
            const old = streamRef.current;
            if (old) old.getTracks().forEach(t => t.stop());
            const fresh = await navigator.mediaDevices.getUserMedia({
              video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
              audio: false,
            });
            if (!alive) {
              fresh.getTracks().forEach(t => t.stop());
              return;
            }
            streamRef.current = fresh;
            if (videoRef.current) {
              videoRef.current.srcObject = fresh;
              await videoRef.current.play().catch(() => {});
            }
          } catch {
            // فشلت الإعادة — نسيب الكاميرا الحالية شغالة
          }
        };

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.EAN_8, BarcodeFormat.UPC_E,
        ]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new MultiFormatReader();
        reader.setHints(hints);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        setScanState('scanning');

        let lastAt = 0;
        const loop = (now) => {
          if (!alive) return;
          rafRef.current = requestAnimationFrame(loop);
          if (now - lastAt < 110) return; // ~9 محاولات في الثانية
          lastAt = now;

          const vw = video.videoWidth;
          const vh = video.videoHeight;
          if (!vw || !vh) return;

          // نحسب المنطقة اللي جوه الكادر اللي على الشاشة (object-fit: contain)
          const vr = video.getBoundingClientRect();
          const scale = Math.min(vr.width / vw, vr.height / vh) || 1;
          const offX = (vr.width - vw * scale) / 2;
          const offY = (vr.height - vh * scale) / 2;
          const fr = frameRef.current ? frameRef.current.getBoundingClientRect() : null;
          let sx = 0, sy = 0, sw = vw, sh = vh;
          if (fr && scale > 0) {
            sx = Math.max(0, (fr.left - vr.left - offX) / scale);
            sy = Math.max(0, (fr.top - vr.top - offY) / scale);
            sw = Math.min(vw - sx, fr.width / scale);
            sh = Math.min(vh - sy, fr.height / scale);
          }
          if (sw < 40 || sh < 20) { sx = 0; sy = 0; sw = vw; sh = vh; }

          // بنفكّ نفس المنطقة اللي جوّه المربع بس، وبمقاس صغير (أقصى 800px عرض).
          // الصورة الكاملة كانت بتخلي الباركود صغير جدًا على المستشعر والتفكيك بطيء.
          const maxW = 800;
          const ds = Math.min(1, maxW / Math.max(1, sw));
          const cw = Math.max(1, Math.round(sw * ds));
          const ch = Math.max(1, Math.round(sh * ds));

          canvas.width = cw;
          canvas.height = ch;
          try {
            ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cw, ch);
            const source = new HTMLCanvasElementLuminanceSource(canvas);
            const bitmap = new BinaryBitmap(new HybridBinarizer(source));
            const result = reader.decode(bitmap);
            const text = (result && result.getText ? result.getText() : '').replace(/\D/g, '');
            if (text.length >= 8 && text.length <= 14 && !detectedRef.current) {
              detectedRef.current = true;
              setScanState('success');
              if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate([40, 30, 60]);
              }
              stopAll();
              setTimeout(() => {
                if (alive && onDetectedRef.current) onDetectedRef.current(text);
              }, 400);
            }
          } catch {
            // مفيش باركود في الفريم ده — نكمل
          }
        };
        rafRef.current = requestAnimationFrame(loop);

        timerSlow = setTimeout(() => {
          if (!alive) return;
          setSlow(true);
          // جرّب فوكس جديد تلقائيًا مرة واحدة بدل ما المستخدم يلف بالكاميرا
          if (refocusRef.current) refocusRef.current();
        }, 1500);
        timerManual = setTimeout(() => { if (alive) setShowManual(true); }, 4000);
      } catch (err) {
        if (!alive) return;
        const name = err && err.name;
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
          setScanState('denied');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
          setScanState('notfound');
        } else {
          setScanState('error');
        }
      }
    })();

    return () => {
      alive = false;
      if (timerSlow) clearTimeout(timerSlow);
      if (timerManual) clearTimeout(timerManual);
      refocusRef.current = null;
      stopAll();
    };
  }, []);

  const toggleTorch = async () => {
    const stream = streamRef.current;
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    const next = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorch(t => ({ ...t, on: next }));
    } catch {
      // الجهاز رفض — نسيب الزرار زي ما هو
    }
  };

  const statusText = {
    starting: 'بنفتح الكاميرا...',
    scanning: slow ? 'قرّب الكاميرا وثبّتها على الباركود' : 'وجّه الكاميرا على الباركود',
    success: 'تمام! اتقرا الباركود',
    denied: 'محتاجين إذن الكاميرا عشان نقدر نمسح',
    notfound: 'مقدرناش نلاقي كاميرا على الجهاز ده',
    error: 'حصلت مشكلة في فتح الكاميرا',
  }[scanState];

  if (typeof document === 'undefined') return null;
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999,
        background: 'rgba(8, 8, 8, 0.90)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={e => e.stopPropagation()}
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="قفل"
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            zIndex: 3,
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: 'rgba(8, 8, 8, 0.65)',
            border: '1px solid var(--glass-border)',
            color: 'var(--chalk)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>

        {torch.available && (scanState === 'scanning' || scanState === 'success') && (
          <button
            type="button"
            onClick={toggleTorch}
            aria-label="فلاش"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 3,
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: torch.on ? 'var(--volt)' : 'rgba(8, 8, 8, 0.65)',
              border: '1px solid var(--glass-border)',
              color: torch.on ? '#0a0a0a' : 'var(--chalk)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Zap size={16} />
          </button>
        )}

        {/* نسبة ثابتة بالـ padding بدل aspect-ratio — بتشتغل على كل المتصفحات */}
        <div style={{ position: 'relative', width: '100%', paddingTop: '133.33%', background: '#000', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0 }}>
            <video
              ref={videoRef}
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: scanState === 'scanning' || scanState === 'success' ? 'block' : 'none',
              }}
            />
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            {scanState === 'starting' && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center' }}>
                <Loader size={26} color="var(--volt)" style={{ animation: 'spin 1s linear infinite' }} />
                <span style={{ color: 'var(--ash-light)', fontSize: '0.72rem', lineHeight: 1.8 }}>
                  لو ظهرت نافذة إذن الكاميرا، اختار «السماح».
                </span>
              </div>
            )}

            {(scanState === 'denied' || scanState === 'notfound' || scanState === 'error') && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, textAlign: 'center' }}>
                <AlertTriangle size={28} color="#f87171" />
                <span style={{ color: '#f87171', fontSize: '0.82rem', lineHeight: 1.7 }}>{statusText}</span>
                {scanState === 'denied' && (
                  <span style={{ color: 'var(--ash-light)', fontSize: '0.7rem', lineHeight: 1.7 }}>
                    فعّل إذن الكاميرا من إعدادات المتصفح وجرب تاني.
                  </span>
                )}
              </div>
            )}

            {(scanState === 'scanning' || scanState === 'success') && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    boxShadow: 'inset 0 0 0 2000px rgba(0,0,0,0.28)',
                    maskImage: 'radial-gradient(ellipse 46% 26% at 50% 50%, transparent 60%, black 61%)',
                    WebkitMaskImage: 'radial-gradient(ellipse 46% 26% at 50% 50%, transparent 60%, black 61%)',
                    pointerEvents: 'none',
                  }}
                />

                <div
                  ref={frameRef}
                  style={{
                    position: 'absolute',
                    top: '37%',
                    left: '10%',
                    right: '10%',
                    height: '26%',
                    border: `2px solid ${scanState === 'success' ? '#4ade80' : 'var(--volt)'}`,
                    borderRadius: 10,
                    transition: 'border-color 0.25s ease',
                    pointerEvents: 'none',
                  }}
                >
                  {['top-left', 'top-right', 'bottom-left', 'bottom-right'].map(corner => {
                    const [v, h] = corner.split('-');
                    return (
                      <div
                        key={corner}
                        style={{
                          position: 'absolute',
                          width: 18,
                          height: 18,
                          [v]: -2,
                          [h]: -2,
                          borderTop: v === 'top' ? `3px solid ${scanState === 'success' ? '#4ade80' : 'var(--volt)'}` : 'none',
                          borderBottom: v === 'bottom' ? `3px solid ${scanState === 'success' ? '#4ade80' : 'var(--volt)'}` : 'none',
                          borderLeft: h === 'left' ? `3px solid ${scanState === 'success' ? '#4ade80' : 'var(--volt)'}` : 'none',
                          borderRight: h === 'right' ? `3px solid ${scanState === 'success' ? '#4ade80' : 'var(--volt)'}` : 'none',
                          borderRadius: 4,
                        }}
                      />
                    );
                  })}

                  {scanState === 'scanning' && (
                    <motion.div
                      initial={{ top: '6%' }}
                      animate={{ top: ['6%', '90%', '6%'] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      style={{
                        position: 'absolute',
                        left: '4%',
                        right: '4%',
                        height: 2,
                        background: 'linear-gradient(90deg, transparent, var(--volt), transparent)',
                        boxShadow: '0 0 8px 1px var(--volt-glow)',
                      }}
                    />
                  )}

                  {scanState === 'success' && (
                    <motion.div
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'rgba(74,222,128,0.15)',
                        borderRadius: 8,
                      }}
                    >
                      <Check size={34} color="#4ade80" />
                    </motion.div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <ScanLine size={14} color={scanState === 'success' ? '#4ade80' : 'var(--volt)'} />
            <span style={{ fontSize: '0.8rem', color: scanState === 'success' ? '#4ade80' : 'var(--chalk)' }}>
              {statusText}
            </span>
          </div>

          {scanState === 'scanning' && slow && (
            <button
              type="button"
              onClick={() => { if (refocusRef.current) refocusRef.current(); }}
              style={{
                marginTop: 2,
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(255, 90, 31, 0.45)',
                background: 'var(--volt-dim)',
                color: 'var(--chalk)',
                fontSize: '0.76rem',
                cursor: 'pointer',
              }}
            >
              ثبّت الفوكس
            </button>
          )}

          {showManual && scanState === 'scanning' && (
            <button
              type="button"
              onClick={onManual}
              style={{
                marginTop: 2,
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--glass-border)',
                background: 'rgba(255,255,255,0.04)',
                color: 'var(--ash-light)',
                fontSize: '0.76rem',
                cursor: 'pointer',
              }}
            >
              مش قادر يقرا؟ اكتب الرقم بنفسك
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function BarcodeSearch({ userId }) {
  const [barcode, setBarcode]       = useState('');
  const [status, setStatus]         = useState('idle');
  const [result, setResult]         = useState(null);
  const [manualErr, setManualErr]   = useState('');
  const [manual, setManual]         = useState({ name: '', cal: '', protein: '', carbs: '', fat: '', serving: '100 جرام' });
  const [scannerOpen, setScannerOpen] = useState(false);
  const [fromCamera, setFromCamera] = useState(false);
  const [lookupNote, setLookupNote] = useState('');
  const shakeControls = useAnimation();

  const resetManual = () => setManual({ name: '', cal: '', protein: '', carbs: '', fat: '', serving: '100 جرام' });

  const handleSearch = useCallback(async (codeOverride) => {
    const clean = (codeOverride ?? barcode).replace(/\D/g, '');
    if (!isValidBarcode(clean) || !hasValidChecksum(clean)) {
      setStatus('error');
      setResult(null);
      shakeControls.start({ x: [0, -9, 9, -6, 6, -3, 3, 0], transition: { duration: 0.45 } });
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(70);
      return;
    }
    setStatus('loading');
    setResult(null);
    setManualErr('');
    setLookupNote('');

    const off = await lookupOpenFoodFacts(clean);
    if (off.kind === 'found') {
      setResult(off.food);
      setStatus('found');
      return;
    }

    const community = await lookupCommunityFood(clean);
    if (community) {
      setResult(community);
      setStatus('found');
      return;
    }

    resetManual();
    if (off.kind === 'partial') {
      setManual((m) => ({ ...m, ...off.draft }));
      setLookupNote('لقينا المنتج بس من غير سعرات — كمّل الأرقام من العلبة.');
    } else if (off.kind === 'error') {
      setLookupNote('مقدرناش نوصل لقاعدة البيانات (النت أو الخدمة واقفة). جرب تاني بعد شوية، أو اكتب بيانات المنتج بإيدك.');
    }
    setStatus('manual');
  }, [barcode, shakeControls]);

  const handleManualSave = async () => {
    const name = manual.name.trim();
    const cal = parseFloat(manual.cal);
    const protein = parseFloat(manual.protein || 0);
    const carbs = parseFloat(manual.carbs || 0);
    const fat = parseFloat(manual.fat || 0);

    if (!name) {
      setManualErr('اكتب اسم المنتج');
      return;
    }
    if (!cal || cal <= 0 || cal > 3000) {
      setManualErr('اكتب سعرات حرارية منطقية (1-3000)');
      return;
    }
    if ([protein, carbs, fat].some(v => Number.isNaN(v) || v < 0 || v > 500)) {
      setManualErr('اكتب أرقام موجبة ومنطقية للبروتين/الكارب/الدهون');
      return;
    }

    const calcCal = protein * 4 + carbs * 4 + fat * 9;
    if (calcCal > 0 && Math.abs(calcCal - cal) / cal > 0.35) {
      setManualErr('الأرقام مش متطابقة منطقياً — السعرات المحسوبة من البروتين/الكارب/الدهون بعيدة عن السعرات اللي كتبتها. راجع الأرقام من العلبة تاني.');
      return;
    }

    setManualErr('');
    setStatus('saving');
    const clean = barcode.replace(/\D/g, '');
    const food = { name, cal: Math.round(cal), protein, carbs, fat, serving: manual.serving.trim() || '100 جرام' };
    const ok = await saveCommunityFood(clean, food, userId);

    setResult({ ...food, barcode: clean, source: 'community' });
    setStatus(ok ? 'saved' : 'error-save');
  };

  const handleDetected = useCallback((code) => {
    setScannerOpen(false);
    setBarcode(code);
    setFromCamera(true);
    handleSearch(code);
  }, [handleSearch]);

  // لو الكاميرا عيّت: نقفل السكانر ونروح لحقل الكتابة اليدوية
  const handleManualEntry = useCallback(() => {
    setScannerOpen(false);
    setTimeout(() => {
      const el = document.getElementById('barcode-manual-input');
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.focus();
      }
    }, 260);
  }, []);

  const sourceLabel = result?.source === 'openfoodfacts'
    ? { text: 'المصدر: Open Food Facts', color: '#38bdf8' }
    : { text: 'مضاف من مستخدمين — راجع الأرقام من العلبة لو مش متأكد', color: '#a78bfa' };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card"
      style={{ borderRadius: 10, padding: '18px 18px 20px', marginBottom: 24 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Barcode size={16} color="var(--volt)" />
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--chalk)' }}>
          دوّر بالباركود
        </span>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <motion.div animate={shakeControls} style={{ flex: 1 }}>
          <input
            id="barcode-manual-input"
            type="text"
            inputMode="numeric"
            value={barcode}
            onChange={e => {
              setBarcode(e.target.value.replace(/[^\d]/g, ''));
              setFromCamera(false);
              if (status !== 'idle') setStatus('idle');
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') handleSearch();
            }}
            placeholder="اكتب رقم الباركود (8-14 رقم)"
            className="input"
            style={{
              borderColor: status === 'error' ? 'rgba(248,113,113,0.55)' : undefined,
              fontFamily: 'var(--font-mono)',
              fontSize: '0.9rem',
              direction: 'ltr',
              textAlign: 'center',
            }}
          />
        </motion.div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          transition={{ duration: 0.12 }}
          onClick={() => handleSearch()}
          disabled={status === 'loading'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '0 18px',
            background: 'var(--volt-dim)',
            border: '1px solid var(--glass-border-hover)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--volt)',
            cursor: status === 'loading' ? 'default' : 'pointer',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '0.85rem',
            whiteSpace: 'nowrap',
          }}
        >
          {status === 'loading' ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Search size={14} />}
          دور
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.92 }}
          transition={{ duration: 0.12 }}
          onClick={() => setScannerOpen(true)}
          disabled={status === 'loading'}
          title="امسح بالكاميرا"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 46,
            padding: 0,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--glass-border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--ash-light)',
            cursor: status === 'loading' ? 'default' : 'pointer',
            flexShrink: 0,
          }}
        >
          <Camera size={17} />
        </motion.button>
      </div>

      <AnimatePresence>
        {scannerOpen && (
          <BarcodeScannerModal
            onDetected={handleDetected}
            onClose={() => setScannerOpen(false)}
            onManual={handleManualEntry}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {status === 'error' && (
          <motion.div
            key="err"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{
              marginTop: 12,
              padding: '10px 14px',
              background: 'rgba(248,113,113,0.1)',
              border: '1px solid rgba(248,113,113,0.3)',
              borderRadius: 'var(--radius-sm)',
              color: '#f87171',
              fontSize: '0.78rem',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <AlertTriangle size={14} /> الباركود مش صح — لازم يكون بين 8 و14 رقم وسليم. راجع الرقم أو اعمل مسح تاني.
          </motion.div>
        )}

        {status === 'loading' && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              marginTop: 12,
              fontSize: '0.78rem',
              color: 'var(--ash-light)',
              fontFamily: 'var(--font-mono)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> بندور على المنتج...
          </motion.div>
        )}

        {(status === 'found' || status === 'saved') && result && (
          <motion.div
            key="found"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{
              marginTop: 14,
              padding: '14px 16px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${fromCamera ? 'rgba(74,222,128,0.35)' : 'var(--glass-border)'}`,
              borderRadius: 'var(--radius-sm)',
            }}
          >
            {fromCamera && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: '#4ade80', fontSize: '0.72rem' }}>
                <Camera size={13} /> اتقرا بالكاميرا
              </div>
            )}
            {status === 'saved' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: '#4ade80', fontSize: '0.75rem' }}>
                <Check size={13} /> اتحفظ المنتج — هيظهر لباقي المستخدمين لما يدوروا على نفس الباركود.
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem', color: 'var(--chalk)' }}>
                {result.name}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash-light)', direction: 'ltr' }}>
                {result.barcode}
              </span>
            </div>
            <div style={{ fontSize: '0.65rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginBottom: 10 }}>
              لكل {result.serving || '100 جرام'}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              {[
                { label: 'سعرات', val: result.cal, unit: '', color: 'var(--chalk)' },
                { label: 'بروتين', val: result.protein, unit: 'g', color: '#f87171' },
                { label: 'كارب', val: result.carbs, unit: 'g', color: '#facc15' },
                { label: 'دهون', val: result.fat, unit: 'g', color: '#4ade80' },
              ].map(({ label, val, unit, color }) => (
                <div key={label} style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', color }}>
                    {val}
                    <span style={{ fontSize: '0.6rem' }}>{unit}</span>
                  </div>
                  <div style={{ fontSize: '0.58rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginTop: 2 }}>
                    {label}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10, fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: sourceLabel.color }}>
              {sourceLabel.text}
            </div>
          </motion.div>
        )}

        {(status === 'manual' || status === 'saving' || status === 'error-save') && (
          <motion.div
            key="manual"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{
              marginTop: 14,
              padding: '14px 16px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid var(--glass-border)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, fontSize: '0.78rem', color: 'var(--ash-light)' }}>
              <Barcode size={13} color="var(--ash-light)" />
              {lookupNote || 'المنتج مش موجود — اكتب بياناته من علبة المنتج وهنحفظها عشان تفيد غيرك بعدين.'}
            </div>

            {status === 'error-save' && (
              <div
                style={{
                  marginTop: 8,
                  marginBottom: 8,
                  padding: '8px 12px',
                  background: 'rgba(248,113,113,0.1)',
                  border: '1px solid rgba(248,113,113,0.3)',
                  borderRadius: 8,
                  color: '#f87171',
                  fontSize: '0.72rem',
                }}
              >
                <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
                حصلت مشكلة في حفظ المنتج في قاعدة البيانات. البيانات ظاهرة تحت عشان تكمل نظامك دلوقتي.
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              <input
                type="text"
                placeholder="اسم المنتج"
                value={manual.name}
                onChange={e => setManual(m => ({ ...m, name: e.target.value }))}
                className="input"
                style={{ padding: '10px 12px', fontSize: '0.82rem', direction: 'rtl' }}
              />

              <input
                type="text"
                placeholder="حجم الحصة (مثلاً: 100 جرام، علبة واحدة)"
                value={manual.serving}
                onChange={e => setManual(m => ({ ...m, serving: e.target.value }))}
                className="input"
                style={{ padding: '10px 12px', fontSize: '0.82rem', direction: 'rtl' }}
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
                {[
                  { key: 'cal', ph: 'السعرات' },
                  { key: 'protein', ph: 'بروتين (جم)' },
                  { key: 'carbs', ph: 'كارب (جم)' },
                  { key: 'fat', ph: 'دهون (جم)' },
                ].map(({ key, ph }) => (
                  <input
                    key={key}
                    type="number"
                    placeholder={ph}
                    value={manual[key]}
                    onChange={e => setManual(m => ({ ...m, [key]: e.target.value }))}
                    className="input"
                    style={{
                      padding: '10px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.78rem',
                      textAlign: 'center',
                      direction: 'ltr',
                    }}
                  />
                ))}
              </div>

              {manualErr && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#f87171', fontSize: '0.72rem' }}>
                  <AlertTriangle size={12} /> {manualErr}
                </div>
              )}

              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={handleManualSave}
                disabled={status === 'saving'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '11px',
                  background: 'var(--volt-dim)',
                  border: '1px solid var(--glass-border-hover)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--volt)',
                  cursor: status === 'saving' ? 'default' : 'pointer',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                {status === 'saving' ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={14} />}
                احفظ المنتج
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── فورم البيانات ─────────────────────────────────────────
function UserDataForm({ onCalculate, initialData, onClear, scopeAcceptedDefault = false, onScopeAccepted }) {
  const [weight, setWeight]     = useState('');
  const [height, setHeight]     = useState('');
  const [age, setAge]           = useState('');
  const [gender, setGender]     = useState('male');
  const [activity, setActivity] = useState('moderate');
  const [error, setError]       = useState('');
  const [scopeAccepted, setScopeAccepted] = useState(scopeAcceptedDefault);
  const [expanded, setExpanded] = useState(!initialData);
  const autoCollapsedRef = useRef(false);

  useEffect(() => {
    if (initialData) {
      setWeight(initialData.weight ?? '');
      setHeight(initialData.height ?? '');
      setAge(initialData.age ?? '');
      setGender(initialData.gender ?? 'male');
      setActivity(initialData.activity ?? 'moderate');
      if (!autoCollapsedRef.current) {
        setExpanded(false);
        autoCollapsedRef.current = true;
      }
    }
  }, [initialData]);

  // الموافقة المحفوظة بتوصل بعد أول render (قراءة من التخزين)
  useEffect(() => {
    if (scopeAcceptedDefault) setScopeAccepted(true);
  }, [scopeAcceptedDefault]);

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid var(--glass-border)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--chalk)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.9rem',
    outline: 'none',
    boxSizing: 'border-box',
    direction: 'ltr',
    textAlign: 'center',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.62rem',
    fontFamily: 'var(--font-mono)',
    color: 'var(--ash-light)',
    marginBottom: 6,
  };

  const activities = [
    { id: 'sedentary',  label: 'مش بتتحرك', desc: 'مكتب طول اليوم' },
    { id: 'light',      label: 'خفيف',      desc: '1-3 أيام أسبوعياً' },
    { id: 'moderate',   label: 'متوسط',     desc: '3-5 أيام أسبوعياً' },
    { id: 'active',     label: 'نشيط',      desc: '6-7 أيام أسبوعياً' },
    { id: 'veryActive', label: 'نشيط جداً', desc: 'رياضيين أو شغل جسدي' },
  ];

  const handleCalc = () => {
    const checked = validateCalorieInput({ weight, height, age, gender, activity });
    if (checked.error) { setError(checked.error); return; }
    if (!scopeAccepted) { setError('راجع شروط الاستخدام التقديري ووافق عليها الأول.'); return; }
    setError('');
    onCalculate(checked.data);
    setExpanded(false);
  };

  if (!expanded && initialData) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setExpanded(true)}
        className="glass-card"
        style={{
          cursor: 'pointer',
          borderRadius: 10,
          padding: '16px 20px',
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash)', letterSpacing: '0.1em', marginBottom: 6 }}>
            YOUR DATA
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, direction: 'ltr' }}>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem', color: 'var(--chalk)' }}>
              {weight}
              <span style={{ fontSize: '0.6rem', color: 'var(--ash-light)' }}> KG</span>
            </span>
            <span style={{ color: 'var(--ash)' }}>·</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem', color: 'var(--chalk)' }}>
              {height}
              <span style={{ fontSize: '0.6rem', color: 'var(--ash-light)' }}> CM</span>
            </span>
            <span style={{ color: 'var(--ash)' }}>·</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem', color: 'var(--chalk)' }}>
              {age}
              <span style={{ fontSize: '0.6rem', color: 'var(--ash-light)' }}> YRS</span>
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--ash-light)', fontFamily: 'var(--font-mono)', fontSize: '0.66rem' }}>
          عدّل
          <ChevronDown size={15} color="var(--ash-light)" />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card"
      style={{ borderRadius: 10, padding: '24px 22px', marginBottom: 24 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Calculator size={18} color="var(--volt)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--chalk)' }}>
            احسب نظامك
          </span>
        </div>
        {initialData && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.12 }}
            onClick={() => setExpanded(false)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '5px 10px',
              background: 'transparent',
              border: '1px solid var(--glass-border)',
              borderRadius: 8,
              color: 'var(--ash-light)',
              cursor: 'pointer',
              fontSize: '0.66rem',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <ChevronUp size={12} /> اقفل
          </motion.button>
        )}
      </div>

      <div style={{ marginBottom: 16 }}>
        <span style={labelStyle}>الجنس</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {[{ id: 'male', label: 'ذكر' }, { id: 'female', label: 'أنثى' }].map(g => (
            <motion.button
              type="button"
              key={g.id}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.94 }}
              transition={{ duration: 0.12 }}
              onClick={() => setGender(g.id)}
              style={{
                flex: 1,
                padding: '10px',
                background: gender === g.id ? 'var(--volt-dim)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${gender === g.id ? 'var(--glass-border-hover)' : 'var(--glass-border)'}`,
                borderRadius: 'var(--radius-sm)',
                color: gender === g.id ? 'var(--volt)' : 'var(--ash-light)',
                cursor: 'pointer',
                fontSize: '0.85rem',
                transition: 'all 180ms',
              }}
            >
              {g.label}
            </motion.button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 16 }}>
        {[
          { key: 'weight', label: 'الوزن (كجم)', val: weight, set: setWeight, ph: '75', min: 30, max: 250 },
          { key: 'height', label: 'الطول (سم)', val: height, set: setHeight, ph: '175', min: 100, max: 250 },
          { key: 'age', label: 'السن', val: age, set: setAge, ph: '25', min: 18, max: 100 },
        ].map(({ key, label, val, set, ph, min, max }) => (
          <div key={label}>
            <label htmlFor={`nutrition-${key}`} style={labelStyle}>{label}</label>
            <input id={`nutrition-${key}`} min={min} max={max} step={key === 'age' ? 1 : 'any'} type="number" value={val} onChange={e => set(e.target.value)} placeholder={ph} style={inputStyle} />
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 20 }}>
        <span style={labelStyle}>مستوى النشاط</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {activities.map(a => (
            <motion.button
              type="button"
              key={a.id}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.12 }}
              onClick={() => setActivity(a.id)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 14px',
                background: activity === a.id ? 'var(--volt-dim)' : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${activity === a.id ? 'var(--glass-border-hover)' : 'var(--glass-border)'}`,
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer',
                transition: 'all 180ms',
                direction: 'rtl',
              }}
            >
              <span style={{ fontSize: '0.85rem', color: activity === a.id ? 'var(--volt)' : 'var(--chalk)' }}>
                {a.label}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash-light)' }}>
                {a.desc}
              </span>
            </motion.button>
          ))}
        </div>
      </div>

      <p style={{ fontSize: '0.78rem', lineHeight: 1.8, color: 'var(--ash-light)' }}>{CALORIE_SCOPE}</p>
      <label style={{ display: 'flex', gap: 8, fontSize: '0.78rem', lineHeight: 1.8, margin: '12px 0' }}>
        <input
          type="checkbox"
          checked={scopeAccepted}
          onChange={e => {
            setScopeAccepted(e.target.checked);
            if (e.target.checked) onScopeAccepted?.(true);
          }}
        />{SCOPE_CONFIRMATION}
      </label>
      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px',
            background: 'rgba(248,113,113,0.1)',
            border: '1px solid rgba(248,113,113,0.3)',
            borderRadius: 'var(--radius-sm)',
            color: '#f87171',
            fontSize: '0.78rem',
            marginBottom: 14,
            direction: 'rtl',
          }}
        >
          <AlertTriangle size={13} style={{ flexShrink: 0 }} /> {error}
        </div>
      )}

      <button type="button" onClick={handleCalc} className="btn btn-primary" style={{ width: '100%' }}>
        احسب احتياجك وشوف خطتك
      </button>

      {initialData && (
        <motion.button
          type="button"
          whileHover={{ opacity: 0.8 }}
          whileTap={{ scale: 0.95 }}
          transition={{ duration: 0.12 }}
          onClick={() => {
            onClear?.();
            setWeight('');
            setHeight('');
            setAge('');
            setGender('male');
            setActivity('moderate');
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            width: '100%',
            marginTop: 10,
            padding: '8px',
            background: 'transparent',
            border: 'none',
            color: 'var(--ash-light)',
            cursor: 'pointer',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.66rem',
            textDecoration: 'underline',
          }}
        >
          <Trash2 size={11} /> امسح البيانات المحفوظة وابدأ من جديد
        </motion.button>
      )}
    </motion.div>
  );
}

// ── Main Page ──────────────────────────────────────────────
// بدائل الصنف من نفس نوعه (بروتين/كارب/دهون) — مفيش داتا مخترعة، دي نفس القوايم اللي الخطة بتتبني منها.
export function itemAlternatives(kind, currentCal, optionIndex, currentName) {
  const list = kind === 'protein' ? PROTEIN_OPTIONS : kind === 'carb' ? CARB_OPTIONS : kind === 'fat' ? FAT_OPTIONS : [];
  const near = (pct) => list.filter((o, i) => i !== optionIndex && o.name !== currentName && Math.abs(o.cal - currentCal) <= currentCal * pct);
  const tight = near(0.15);
  if (tight.length >= 2) return { list: tight, widened: false };
  const wide = near(0.25);
  return { list: wide.length ? wide : tight, widened: true };
}

// وجبات الخطة جاهزة للعرض في شاشة اليوم: نفس ترتيب الخطة، وبعد تطبيق تعديلات النهاردة.
function buildPlannedMeals(plan, planKey, selections, overrides = {}) {
  if (!plan || !planKey) return null;
  const scale = plan.scale || 1;
  const pick = (saved, list, fallback) => (saved != null && list[saved] ? saved : fallback);
  return plan.meals.map((meal, i) => {
    const sel = selections[`${planKey}-${i}`];
    const slots = [
      meal.proteinKey !== null && meal.proteinKey !== undefined
        ? { kind: 'protein', optionIndex: pick(sel?.protein, PROTEIN_OPTIONS, meal.proteinKey) }
        : null,
      meal.carbKey !== null && meal.carbKey !== undefined
        ? { kind: 'carb', optionIndex: pick(sel?.carb, CARB_OPTIONS, meal.carbKey) }
        : null,
      meal.fatKey !== null && meal.fatKey !== undefined
        ? { kind: 'fat', optionIndex: pick(sel?.fat, FAT_OPTIONS, meal.fatKey) }
        : null,
    ].filter(Boolean);
    const items = [];
    slots.forEach((slot, slotIndex) => {
      const source = slot.kind === 'protein' ? PROTEIN_OPTIONS : slot.kind === 'carb' ? CARB_OPTIONS : FAT_OPTIONS;
      const base = scaleFoodItem(source[slot.optionIndex], scale);
      if (!base) return;
      const ov = overrides[overrideKey(meal.name, slotIndex)];
      if (ov?.removed) return;
      const item = ov && !ov.removed ? { ...base, name: ov.name, cal: ov.cal, protein: ov.protein, carbs: ov.carbs, fat: ov.fat } : base;
      items.push({ ...item, kind: slot.kind, slotIndex, optionIndex: slot.optionIndex, edited: !!ov && !ov.removed });
    });
    return {
      name: meal.name,
      time: meal.time,
      items,
      cal: items.reduce((a, b) => a + (Number(b.cal) || 0), 0),
      protein: Math.round(items.reduce((a, b) => a + (Number(b.protein) || 0), 0)),
      carbs: Math.round(items.reduce((a, b) => a + (Number(b.carbs) || 0), 0)),
      fat: Math.round(items.reduce((a, b) => a + (Number(b.fat) || 0), 0)),
    };
  });
}

// ── شاشة اليوم: لستة وجبات مضغوطة + اللي اتاكل + إضافة أكل ──
function TodayCard({ items, plannedMeals, selectedMeal, onSelectMeal, onRemove, onToggleMeal, onEditItem, busyMeal = null, status = 'ready', error = '' }) {
  const t = totals(items);
  const dayName = new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  const meals = plannedMeals && plannedMeals.length
    ? plannedMeals.map((m) => ({ ...m, planned: true }))
    : MEALS.map((name) => ({ name, planned: false, items: [] }));
  // كل الوجبات مقفولة من الأول؛ فتح وجبة بيخليها هي اللي الإضافة اليدوية بتروح لها.
  const [openMeal, setOpenMeal] = useState(null);
  const [editKey, setEditKey] = useState(null);
  const toggleOpen = (name) => {
    setOpenMeal((prev) => (prev === name ? null : name));
    onSelectMeal(name);
  };

  return (
    <div className="glass-card" style={{ borderRadius: 10, padding: '16px 14px 14px', marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CalendarDays size={16} color="var(--volt)" />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--chalk)' }}>
            نهاردة
          </span>
        </div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)' }}>{dayName}</span>
      </div>

      {error && (
        <p
          role="alert"
          style={{
            margin: '0 0 10px',
            padding: '8px 10px',
            borderRadius: 8,
            background: 'rgba(248,113,113,0.1)',
            border: '1px solid rgba(248,113,113,0.35)',
            color: '#fca5a5',
            fontSize: '0.72rem',
            lineHeight: 1.7,
          }}
        >
          {error}
        </p>
      )}
      {status === 'loading' && (
        <p style={{ margin: '0 0 10px', fontSize: '0.72rem', color: 'var(--ash-light)' }}>بنجيب سجل النهاردة…</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {meals.map((meal) => {
          const name = meal.name;
          const rows = items.filter((it) => it.meal === name);
          const eaten = rows.some((it) => it.source === 'plan');
          const mealCal = rows.reduce((a, b) => a + (Number(b.cal) || 0), 0);
          const shownCal = meal.planned ? meal.cal : mealCal;
          const open = openMeal === name;
          const busy = busyMeal === name;
          const dim = meal.planned && !eaten;
          return (
            <div key={name}>
              <div
                role="button"
                tabIndex={0}
                aria-expanded={open}
                aria-label={`${name}${open ? ' — اقفل' : ' — افتح'}`}
                onClick={() => toggleOpen(name)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleOpen(name); } }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 10px',
                  borderRadius: 8,
                  border: `1px solid ${open ? 'rgba(255,90,31,0.45)' : 'var(--glass-border)'}`,
                  background: open ? 'var(--volt-dim)' : 'rgba(255,255,255,0.02)',
                  cursor: 'pointer',
                  opacity: dim ? 0.72 : 1,
                }}
              >
                {open ? <ChevronUp size={13} color="var(--ash)" /> : <ChevronDown size={13} color="var(--ash)" />}
                <span style={{ flex: 1, minWidth: 0, fontSize: '0.8rem', color: open ? 'var(--chalk)' : 'var(--ash-light)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {name}
                </span>
                {meal.time && (
                  <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: '0.56rem', color: 'var(--ash)' }}>{meal.time}</span>
                )}
                <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: eaten ? 'var(--volt-bright)' : 'var(--ash)' }}>
                  {shownCal ? `${shownCal} كال` : ''}
                </span>
                {meal.planned ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onToggleMeal(name); }}
                    aria-pressed={eaten}
                    aria-label={eaten ? `إلغاء تعليم ${name}` : `علّم ${name} كاتاكل`}
                    disabled={busy || status !== 'ready'}
                    style={{
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 3,
                      padding: '4px 8px',
                      borderRadius: 6,
                      border: `1px solid ${eaten ? 'rgba(74,222,128,0.5)' : 'var(--glass-border)'}`,
                      background: eaten ? 'rgba(74,222,128,0.12)' : 'transparent',
                      color: eaten ? '#4ade80' : 'var(--ash-light)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.58rem',
                      cursor: busy ? 'wait' : 'pointer',
                      opacity: busy ? 0.6 : 1,
                    }}
                  >
                    {eaten ? <Check size={11} /> : <CheckCircle2 size={11} />}
                    {busy ? '…' : eaten ? 'اتاكل' : 'علّم'}
                  </button>
                ) : (
                  <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: 'var(--ash)' }}>
                    {rows.length > 0 ? `${rows.length} صنف` : ''}
                  </span>
                )}
              </div>

              {open && (
                <div style={{ padding: '8px 10px 4px' }}>
                  {meal.planned && meal.items.length > 0 && (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, opacity: eaten ? 1 : 0.62 }}>
                      {meal.items.map((it) => {
                        const rowId = `${name}-${it.slotIndex}`;
                        const editing = editKey === rowId;
                        const alts = editing ? itemAlternatives(it.kind, it.cal, it.optionIndex, it.name) : null;
                        return (
                          <li key={rowId} style={{ padding: '2px 0' }}>
                            <button
                              type="button"
                              onClick={() => setEditKey(editing ? null : rowId)}
                              aria-expanded={editing}
                              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 'none', padding: 0, font: 'inherit', cursor: 'pointer', textAlign: 'start' }}
                            >
                              <span className="truncate-1" style={{ flex: 1, fontSize: '0.72rem', color: eaten ? 'var(--ash-light)' : 'var(--ash)' }}>{it.name}</span>
                              {it.edited && (
                                <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: '0.52rem', color: 'var(--volt)' }}>معدّل</span>
                              )}
                              <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: 'var(--ash)' }}>{it.cal} كال</span>
                            </button>
                            {editing && (
                              <div style={{ padding: '6px 0 2px' }}>
                                <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    onClick={() => onEditItem(name, it.slotIndex, { removed: true })}
                                    style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(248,113,113,0.45)', background: 'rgba(248,113,113,0.1)', color: '#fca5a5', fontFamily: 'var(--font-mono)', fontSize: '0.58rem', cursor: 'pointer' }}
                                  >
                                    شيله
                                  </button>
                                  <span style={{ alignSelf: 'center', fontFamily: 'var(--font-mono)', fontSize: '0.56rem', color: 'var(--ash)' }}>
                                    أو بدّل بـ:
                                  </span>
                                </div>
                                {alts && alts.list.length > 0 ? (
                                  <>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                      {alts.list.slice(0, 6).map((a) => (
                                        <button
                                          key={`${rowId}-${a.name}`}
                                          type="button"
                                          onClick={() => onEditItem(name, it.slotIndex, a)}
                                          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.03)', color: 'var(--ash-light)', fontFamily: 'var(--font-mono)', fontSize: '0.56rem', cursor: 'pointer' }}
                                        >
                                          {a.name} · {a.cal} كال
                                        </button>
                                      ))}
                                    </div>
                                    {alts.widened && (
                                      <p style={{ margin: '5px 0 0', fontSize: '0.56rem', color: 'var(--ash)' }}>
                                        دي أقرب بدائل متاحة (±25٪)، مفيش بديل أقرب في السعرات.
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p style={{ margin: 0, fontSize: '0.58rem', color: 'var(--ash)' }}>مفيش بديل قريب متاح للصنف ده — ينفع تشيله.</p>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {rows.filter((it) => it.source !== 'plan').length > 0 && (
                    <ul style={{ listStyle: 'none', margin: meal.planned ? '6px 0 0' : 0, padding: 0 }}>
                      {rows.filter((it) => it.source !== 'plan').map((it) => (
                        <li key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 0' }}>
                          <span className="truncate-1" style={{ flex: 1, fontSize: '0.72rem', color: 'var(--ash-light)' }}>{it.name}</span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.52rem', color: 'var(--ash)' }}>إضافة</span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.58rem', color: 'var(--ash)' }}>{it.cal} كال</span>
                          <button
                            type="button"
                            onClick={() => onRemove(it.id)}
                            aria-label={`شيل ${it.name}`}
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ash)', padding: 2, display: 'flex' }}
                          >
                            <X size={11} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {meal.planned && (
                    <p style={{ margin: '6px 0 2px', fontSize: '0.58rem', color: 'var(--ash)' }}>
                      {eaten
                        ? 'التعديل بيخص النهاردة بس، والخطة الأصلية زي ما هي.'
                        : 'لسه مخطط — مش داخل في مجموعك. دوس «علّم» لما تاكلها.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)' }}>
          {plannedMeals ? 'اتاكل من الخطة + إضافاتك' : 'مجموع النهاردة'}
        </span>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1rem', color: 'var(--chalk)' }}>
          {status === 'ready' ? `${t.cal} كال` : '—'}
          <span style={{ display: 'block', fontFamily: 'var(--font-mono)', fontWeight: 400, fontSize: '0.62rem', color: 'var(--ash-light)', marginTop: 4 }}>
            {status === 'ready'
              ? `${Math.round(t.protein)}g بروتين · ${Math.round(t.carbs)}g كارب · ${Math.round(t.fat)}g دهون`
              : 'المجموع مش متاح دلوقتي'}
          </span>
        </span>
      </div>

      <p style={{ margin: '10px 0 0', fontSize: '0.66rem', color: 'var(--ash)', lineHeight: 1.7 }}>
        {plannedMeals
          ? 'دوس على أي وجبة تفتح أصنافها وتختارها للإضافة، و«علّم» لما تاكلها عشان سعراتها تدخل في مجموعك.'
          : items.length === 0
            ? 'اختار وجبة فوق، وبعدين دوّر على أكلة تحت ودوس + عشان تضيفها.'
            : 'دوس على أي وجبة فوق تفتح أصنافها، وبعدين + جنب أي أكلة تحتها تضيفها.'}
      </p>
    </div>
  );
}

export default function NutritionPage() {
  const { user } = useAuth();
  // A new identity gets a fresh tree before any previous plan can render.
  return <NutritionForUser key={user?.id || 'signed-out'} />;
}

function NutritionForUser() {
  const { user, loading: authLoading, premium } = useAuth();
  const router = useRouter();
  // البريميوم بقى مصدر واحد في AuthContext، فالتغذية ومكتبة التمارين بيفتحوا مع بعض.
  const isPremium = premium;
  const checking  = authLoading;
  const [scopeAck, setScopeAck] = useState(false);
  const [tdee, setTdee]           = useState(null);
  const [plans, setPlans]         = useState(null);
  const [activePlan, setActivePlan] = useState(null);
  const [userData, setUserData]   = useState(null);
  const [savedData, setSavedData] = useState(null);
  const [autoLoaded, setAutoLoaded] = useState(false);
  const [calculationError, setCalculationError] = useState('');
  // اختيارات المستخدم في الوجبات لكل خطة: { 'cut_light-2': { protein: 5 } }
  const [selections, setSelections] = useState({});
  const [selectionsLoaded, setSelectionsLoaded] = useState(false);
  // سجل أكل اليوم + الوجبة اللي بيضيف فيها
  const [dayLog, setDayLog] = useState([]);
  const [dayMeal, setDayMeal] = useState(MEALS[0]);
  const [dayStatus, setDayStatus] = useState('loading'); // loading | ready | error
  const [dayError, setDayError] = useState('');
  const [goalNote, setGoalNote] = useState('');
  const [busyMeal, setBusyMeal] = useState(null);
  const [dayOverrides, setDayOverrides] = useState({});

  // رجّع تبديلات الأكلات المحفوظة بعد الـ refresh، واحفظ أي تبديل جديد.
  useEffect(() => {
    if (!user?.id) return;
    setSelections(readSelections(user.id));
    setSelectionsLoaded(true);
  }, [user?.id]);

  // سجل النهاردة من الجدول، مش من الجهاز.
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    if (!user?.id) {
      setDayLog([]);
      setDayStatus('ready');
      setDayError('');
      return () => { cancelled = true; };
    }
    setDayStatus('loading');
    setDayError('');
    (async () => {
      const [{ items, error }, ov] = await Promise.all([fetchDay(user.id), fetchDayOverrides(user.id)]);
      if (cancelled) return;
      setDayLog(items);
      setDayOverrides(ov.overrides || {});
      setDayStatus(error ? 'error' : 'ready');
      setDayError(error || '');
    })();
    return () => { cancelled = true; };
  }, [user?.id, authLoading]);

  const addFoodToDay = useCallback(async (food) => {
    if (!user?.id) {
      setDayError('لازم تسجل دخول الأول عشان يتحفظ سجلك.');
      return;
    }
    setDayError('');
    const { item, error } = await insertDayItem(user.id, dayMeal, food);
    if (error || !item) {
      setDayError(error || 'الحفظ مش تم. جرّب تاني.');
      return;
    }
    setDayLog((prev) => [...prev, item]);
  }, [dayMeal, user?.id]);

  const removeFromDay = useCallback(async (id) => {
    if (!user?.id) return;
    setDayError('');
    const { error } = await deleteDayItem(user.id, id);
    if (error) {
      setDayError(error);
      return;
    }
    setDayLog((prev) => prev.filter((it) => it.id !== id));
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id || !selectionsLoaded) return;
    writeSelections(user.id, selections);
  }, [selections, selectionsLoaded, user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login?from=/nutrition');
    }
  }, [user, authLoading, router]);

  // موافقة شروط الاستخدام التقديري بتتحفظ، فمش بنسأل كل مرة.
  useEffect(() => {
    if (!user?.id) return;
    setScopeAck(readScopeAck(user.id));
  }, [user?.id]);

  const handleCalculate = useCallback(({ weight, height, age, gender, activity }) => {
    if (!user?.id || !isPremium) return;
    let estimate;
    try { estimate = calculateCalorieEstimate({ weight, height, age, gender, activity }); }
    catch (e) { setCalculationError(e.message); return; }
    const nextPlans = generatePlans(estimate);
    setCalculationError('');
    setTdee(estimate.tdee);
    setPlans(nextPlans);
    // لو الهدف الحالي لسه متاح نفضل عليه، وإلا الافتراضي.
    const previousGoal = activePlan || readGoal(user?.id);
    const keptGoal = previousGoal && nextPlans[previousGoal]?.available
      ? previousGoal
      : nextPlans.maintain?.available
        ? 'maintain'
        : Object.keys(nextPlans).find((k) => nextPlans[k]?.available) || null;
    setActivePlan(keptGoal);
    // التبديلات بتفضل زي ما هي لو البيانات اتغيرت؛ الأرقام بس بتتحسب تاني.
    const data = { weight, height, age, gender, activity };
    setUserData(data);
    setSavedData(data);
    writeNutritionCache(user.id, data);
    // Only an explicit calculate action saves remotely. Loading never uploads.
    saveUserDataToSupabase(user.id, data, keptGoal);
    if (keptGoal) writeGoal(user.id, keptGoal);
    setTimeout(() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, [user?.id, isPremium, activePlan]);

  // اختيار الهدف: بيتحفظ على الحساب فوراً، والصفحة بترجع عليه بعد أي reload.
  const pickGoal = useCallback(async (key) => {
    if (!plans?.[key]?.available) return;
    setActivePlan(key);
    setGoalNote('');
    if (user?.id) writeGoal(user.id, key);
    if (user?.id && savedData) {
      const saved = await saveUserDataToSupabase(user.id, savedData, key);
      if (!saved) setGoalNote('الهدف اتحفظ على الجهاز ده بس — مش قادرين نحفظه على حسابك دلوقتي.');
    }
  }, [plans, user?.id, savedData]);

  useEffect(() => {
    if (!isPremium || !user?.id || autoLoaded) return;
    let cancelled = false;
    (async () => {
      const acked = readScopeAck(user.id);
      const remote = await loadUserDataFromSupabase(user.id);
      if (cancelled) return;
      const checked = remote ? validateCalorieInput(remote.data) : null;
      const data = checked?.data || readNutritionCache(user.id);
      const savedGoal = remote?.goal || readGoal(user.id);
      if (data) {
        setSavedData(data);
        writeNutritionCache(user.id, data);
        // الخطة بتتحسب تاني من نفس البيانات المحفوظة (دالة صافية، مفيش نت)،
        // فاللي فتح الصفحة بيلاقي خطته زي ما هي بدل ما يوافق ويحسب من الأول.
        if (acked) {
          try {
            const estimate = calculateCalorieEstimate(data);
            const nextPlans = generatePlans(estimate);
            const firstPlan = savedGoal && nextPlans[savedGoal]?.available
              ? savedGoal
              : nextPlans.maintain?.available
                ? 'maintain'
                : Object.keys(nextPlans).find((k) => nextPlans[k]?.available) || null;
            setTdee(estimate.tdee);
            setUserData(data);
            setPlans(nextPlans);
            setActivePlan(firstPlan);
          } catch (e) {
            // بيانات قديمة مش صالحة - نسيب الفورم يظهر عادي
          }
        }
      }
      setAutoLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [isPremium, autoLoaded, user?.id]);

  const plan = plans && activePlan ? plans[activePlan] : null;

  // وجبات الخطة زي ما هي معروضة تحت، بنفس الترتيب والكميات، عشان شاشة اليوم تفتح متعبّية.
  const plannedMeals = useMemo(
    () => (plan && activePlan ? buildPlannedMeals(plan, activePlan, selections, dayOverrides) : null),
    [plan, activePlan, selections, dayOverrides],
  );

  // بعد أي تعديل: لو الوجبة متعلّمة «اتاكل»، بنعيد كتابة صفوفها من الخطة المعدّلة.
  const resyncMealIfEaten = useCallback(async (mealName, nextItems) => {
    if (!user?.id) return;
    const eaten = dayLog.some((it) => it.source === 'plan' && it.meal === mealName);
    if (!eaten) return;
    await deletePlanMeal(user.id, mealName);
    const { items, error } = await insertPlanMeal(user.id, mealName, nextItems);
    if (error) { setDayError(error); return; }
    setDayLog((prev) => [...prev.filter((it) => !(it.source === 'plan' && it.meal === mealName)), ...items]);
  }, [user?.id, dayLog]);

  const editPlanItem = useCallback(async (mealName, slotIndex, change) => {
    if (!user?.id || !activePlan || !plannedMeals) return;
    const meal = plannedMeals.find((m) => m.name === mealName);
    if (!meal) return;
    const current = meal.items.find((it) => it.slotIndex === slotIndex);
    if (!current) return;
    const nextItem = change.removed
      ? null
      : { name: change.name, cal: change.cal, protein: change.protein, carbs: change.carbs, fat: change.fat };
    if (nextItem && plan) {
      const dayTotal = plannedMeals.reduce((a, m) => a + m.cal, 0);
      const delta = nextItem.cal - current.cal;
      if (delta > 0 && dayTotal + delta > plan.targetCal) {
        setDayError('التبديل ده هيخلي مجموع الخطة فوق هدفك. اختار حاجة أقل في السعرات.');
        return;
      }
    }
    setDayError('');
    const { error } = await saveDayOverride(user.id, activePlan, mealName, slotIndex, nextItem || current, !!change.removed);
    if (error) { setDayError(error); return; }
    const nextOverrides = {
      ...dayOverrides,
      [overrideKey(mealName, slotIndex)]: change.removed
        ? { meal: mealName, index: slotIndex, removed: true, name: current.name, cal: 0, protein: 0, carbs: 0, fat: 0 }
        : { meal: mealName, index: slotIndex, removed: false, ...nextItem },
    };
    setDayOverrides(nextOverrides);
    const nextMeals = buildPlannedMeals(plan, activePlan, selections, nextOverrides) || [];
    const nextMeal = nextMeals.find((m) => m.name === mealName);
    if (nextMeal) await resyncMealIfEaten(mealName, nextMeal.items);
  }, [user?.id, activePlan, plan, plannedMeals, dayOverrides, selections, resyncMealIfEaten]);

  useEffect(() => {
    if (!plannedMeals?.length) return;
    if (!plannedMeals.some((m) => m.name === dayMeal)) setDayMeal(plannedMeals[0].name);
  }, [plannedMeals, dayMeal]);

  const toggleMeal = useCallback(async (mealName) => {
    if (!user?.id) {
      setDayError('لازم تسجل دخول الأول عشان يتحفظ سجلك.');
      return;
    }
    const eaten = dayLog.some((it) => it.source === 'plan' && it.meal === mealName);
    setDayError('');
    setBusyMeal(mealName);
    try {
      if (eaten) {
        const { error } = await deletePlanMeal(user.id, mealName);
        if (error) { setDayError(error); return; }
        setDayLog((prev) => prev.filter((it) => !(it.source === 'plan' && it.meal === mealName)));
      } else {
        const meal = plannedMeals?.find((m) => m.name === mealName);
        if (!meal) return;
        const { items, error } = await insertPlanMeal(user.id, mealName, meal.items);
        if (error) { setDayError(error); return; }
        setDayLog((prev) => [...prev, ...items]);
      }
    } finally {
      setBusyMeal(null);
    }
  }, [user?.id, dayLog, plannedMeals]);

  if (authLoading || checking) {
    // أول ما الصفحة تفتح: هيدر الصفحة الحقيقي + كارت واحد بنص واضح، مش بلوكات رمادية
    return (
      <>
        <Head>
          <title>الأنظمة الغذائية — GYMZ</title>
        </Head>
        <div style={{ minHeight: '100vh', background: 'var(--bg)', paddingTop: 88, paddingBottom: 60, position: 'relative', direction: 'rtl' }}>
          <div style={{ maxWidth: 1080, margin: '0 auto', padding: '0 20px', position: 'relative', zIndex: 1 }}>
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div className="rule-orange" />
                <span className="label-tag">NUTRITION</span>
              </div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'clamp(2rem, 6vw, 3rem)', color: 'var(--chalk)', margin: 0, lineHeight: 1.15 }}>
                تغذية <span style={{ color: 'var(--volt)' }}>على قد إيدك</span>
              </h1>
              <p style={{ color: 'var(--ash-light)', fontSize: '0.85rem', lineHeight: 1.8, marginTop: 10 }}>
                تقدير مبدئي للسعرات حسب بياناتك وهدفك، مش نظام علاجي أو ضمان ملاءمة طبية.
              </p>
            </div>
            <div className="glass-card" style={{ borderRadius: 10, padding: '22px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <Loader size={18} color="var(--volt)" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} />
              <span style={{ fontSize: '0.84rem', color: 'var(--ash-light)' }}>بنجهّز صفحتك… ثانية واحدة.</span>
            </div>
          </div>
        </div>
      </>
    );
  }


  if (!isPremium) {
    return (
      <>
        <Head>
          <title>الأنظمة الغذائية — GYMZ</title>
        </Head>
        <PremiumGate
          user={user}
          accent="#facc15"
          product="nutrition"
          description="الأنظمة الغذائية متاحة للمشتركين. اشترك دلوقتي عن طريق فودافون كاش ويتفعّلك الاشتراك."
          preview={
            <div style={{ marginBottom: 18 }}>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: '#facc15', letterSpacing: '0.06em' }}>معاينة</span>
              </div>
              {['فطار', 'أطباق رئيسية', 'حلويات'].map((cat) => {
                const dish = EGYPTIAN_DISHES.find((d) => d.category === cat);
                if (!dish) return null;
                return (
                  <div
                    key={dish.name}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: 8, marginBottom: 6 }}
                  >
                    <div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--chalk)' }}>{dish.name}</div>
                      <div style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: 'var(--ash)', marginTop: 2 }}>{dish.category}</div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: '#facc15', flexShrink: 0 }}>{dish.cal} كالوري</div>
                  </div>
                );
              })}
              <p style={{ margin: '8px 0 0', fontSize: '0.68rem', color: 'var(--ash-light)', lineHeight: 1.7 }}>
                دي ٣ وجبات بس من الخطة. بعد الاشتراك بتوصلك خطة اليوم كامل + تعديل الوجبات زي ما تحب.
              </p>
            </div>
          }
        />
      </>
    );
  }

  const activeSelections = plan
    ? Object.fromEntries(
        plan.meals
          .map((_, i) => [i, selections[`${activePlan}-${i}`]])
          .filter(([, sel]) => sel)
      )
    : {};
  const dayTotals = plan ? sumDay(plan.meals, activeSelections, plan.scale) : null;
  const goalBadge = plan
    ? plan.goalType === 'cut'
      ? { label: 'نزول وزن', color: '#f87171', bg: 'rgba(248,113,113,0.1)' }
      : plan.goalType === 'bulk'
        ? { label: 'زيادة عضل', color: '#4ade80', bg: 'rgba(74,222,128,0.1)' }
        : { label: 'ثبات على وزنك', color: '#facc15', bg: 'rgba(250,204,21,0.1)' }
    : null;

  return (
    <>
      <Head>
        <title>الأنظمة الغذائية — GYMZ</title>
      </Head>

      <div style={{ minHeight: '100vh', background: 'var(--bg)', paddingTop: 88, paddingBottom: 60, position: 'relative', direction: 'rtl' }}>
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            background: 'radial-gradient(ellipse 45% 30% at 50% 15%, var(--volt-glow) 0%, transparent 60%)',
          }}
        />

        <div style={{ maxWidth: 1080, margin: '0 auto', padding: '0 20px', position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column' }}>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div className="rule-orange" />
              <span className="label-tag">NUTRITION</span>
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'clamp(2rem,4.6vw,3.2rem)', lineHeight: 1.05 }}>
              تغذية
              <br />
              <span style={{ color: 'var(--volt)' }}>على قد إيدك</span>
            </h1>
            <p style={{ color: 'var(--ash-light)', marginTop: 10, fontSize: '0.85rem', lineHeight: 1.7 }}>
              تقدير مبدئي للسعرات حسب بياناتك وهدفك، مش نظام علاجي أو ضمان ملاءمة طبية.
            </p>
          </motion.div>

          <TodayCard
            items={dayLog}
            plannedMeals={plannedMeals}
            selectedMeal={dayMeal}
            onSelectMeal={setDayMeal}
            onRemove={removeFromDay}
            onToggleMeal={toggleMeal}
            onEditItem={editPlanItem}
            busyMeal={busyMeal}
            status={dayStatus}
            error={dayError}
          />

          <div style={{ order: 2 }}>
          <FoodSearch onAddFood={addFoodToDay} />

          <BarcodeSearch userId={user?.id} onAddFood={addFoodToDay} />

          <UserDataForm
            onCalculate={handleCalculate}
            initialData={savedData}
            scopeAcceptedDefault={scopeAck}
            onScopeAccepted={(v) => { setScopeAck(v); if (v && user?.id) writeScopeAck(user.id); }}
            onClear={() => {
              setSavedData(null);
              setPlans(null); setTdee(null); setActivePlan(null); setUserData(null); setSelections({});
              clearNutritionCache(user?.id); clearSelections(user?.id); clearGoal(user?.id);
              clearUserDataFromSupabase(user?.id);
            }}
          />

          {calculationError && <p role="alert" style={{ color: '#f87171' }}>{calculationError}</p>}
          </div>
          {plans && <div style={{ order: 1, fontSize: '0.78rem', lineHeight: 1.8, marginBottom: 18, color: 'var(--ash-light)' }}>
            التقدير بمعادلة <Ltr>Mifflin-St Jeor</Ltr> × النشاط. النزول 10٪ أو 20٪، والزيادة 10٪ أو 20٪. حدود العرض 1200 للأنثى و1500 للذكر احتياط للتطبيق، مش ضمان أمان أو بديل لمختص.
            {Object.values(plans).filter(p => !p.available).map(p => <p key={p.goal}>{p.goal}: {p.reason}</p>)}
            {!activePlan && <p>مش هننشئ خطة آلية للحالة دي. راجع مختص.</p>}
          </div>}
          {plans && activePlan && plan && (
            <div id="plans-section" style={{ order: 1 }}>
              {userData && <WaterCard weight={userData.weight} />}

              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} style={{ marginBottom: 20 }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)', letterSpacing: '0.1em', marginBottom: 6 }}>
                  DAILY CALORIES
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'clamp(2.6rem,7vw,3.4rem)', color: 'var(--volt)', lineHeight: 1 }}>
                      {plan.targetCal}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--ash-light)' }}>
                      <Ltr>kcal / day</Ltr>
                    </span>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ duration: 0.12 }}
                    onClick={() => {
                      setPlans(null);
                      setTdee(null);
                      setActivePlan(null);
                      setUserData(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '8px 14px',
                      background: 'var(--glass-bg)',
                      border: '1px solid var(--glass-border)',
                      borderRadius: 8,
                      color: 'var(--ash-light)',
                      cursor: 'pointer',
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    <RefreshCw size={11} /> غيّر
                  </motion.button>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ash-light)', marginTop: 6 }}>
                  {plan.label} — {plan.goal} · على أساس {tdee} سعرة/يوم احتياجك اليومي التقديري
                </div>
              </motion.div>

              <div
                className="glass-card"
                style={{
                  marginBottom: 24,
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--glass-border)', fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash)', letterSpacing: '0.1em' }}>
                  YOUR GOAL
                </div>
                {goalNote && (
                  <div
                    role="status"
                    style={{ padding: '8px 16px', fontSize: '0.7rem', lineHeight: 1.7, color: '#fca5a5', background: 'rgba(248,113,113,0.08)', borderBottom: '1px solid var(--glass-border)' }}
                  >
                    {goalNote}
                  </div>
                )}
                {Object.entries(plans).map(([key, p], i, arr) => {
                  const active = activePlan === key;
                  return (
                    <div
                      key={key}
                      onClick={() => pickGoal(key)}
                      role="button" tabIndex={p.available ? 0 : -1} aria-disabled={!p.available}
                      onKeyDown={e => { if (p.available && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickGoal(key); } }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '13px 16px',
                        cursor: p.available ? 'pointer' : 'not-allowed',
                        opacity: p.available ? 1 : 0.55,
                        background: active ? 'var(--volt-dim)' : 'transparent',
                        borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--glass-border)',
                        borderInlineStart: active ? '2px solid var(--volt)' : '2px solid transparent',
                        transition: 'background 0.2s',
                      }}
                    >
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.88rem', color: active ? 'var(--volt)' : 'var(--chalk)' }}>
                        {p.goal}{!p.available && ' (غير متاح)'}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: active ? 'var(--volt)' : 'var(--ash-light)' }}>
                        {p.targetCal}
                      </span>
                    </div>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activePlan}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  style={{
                    marginBottom: 24,
                    padding: '18px 4px',
                    borderTop: '1px solid var(--glass-border)',
                    borderBottom: '1px solid var(--glass-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash)', letterSpacing: '0.1em' }}>
                      MACROS
                    </span>
                    {goalBadge && (
                      <span
                        style={{
                          padding: '2px 8px',
                          background: goalBadge.bg,
                          border: `1px solid ${goalBadge.color}40`,
                          borderRadius: 10,
                          fontSize: '0.58rem',
                          fontFamily: 'var(--font-mono)',
                          color: goalBadge.color,
                        }}
                      >
                        {goalBadge.label}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)' }}>
                    {[
                      { label: 'PROTEIN', val: plan.macros.protein, color: '#f87171' },
                      { label: 'CARBS',   val: plan.macros.carbs,   color: '#facc15' },
                      { label: 'FAT',     val: plan.macros.fat,     color: '#4ade80' },
                    ].map(({ label, val, color }) => (
                      <div key={label} style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.7rem', color }}>
                          {val}
                          <span style={{ fontSize: '0.75rem' }}>g</span>
                        </div>
                        <div style={{ fontSize: '0.6rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', marginTop: 3 }}>
                          {label}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>

              <DayTotalsCard totals={dayTotals} targetCal={plan.targetCal} planColor={plan.color} />

              <SupplementsCard goalType={plan.goalType} />

              <div style={{ marginBottom: 8, fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--ash-light)' }}>
                الوجبات — اضغط على الوجبة للتفاصيل والبدائل
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={activePlan} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {plan.meals.map((meal, i) => (
                    <MealCard
                      key={`${activePlan}-${meal.name}-${i}`}
                      meal={meal}
                      planColor={plan.color}
                      mealIndex={i}
                      scale={plan.scale}
                      selection={selections[`${activePlan}-${i}`]}
                      onSelect={(swapKey, idx) =>
                        setSelections((prev) => ({
                          ...prev,
                          [`${activePlan}-${i}`]: { ...prev[`${activePlan}-${i}`], [swapKey]: idx },
                        }))
                      }
                    />
                  ))}
                </motion.div>
              </AnimatePresence>

              <div
                className="glass-card"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  marginTop: 16,
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.78rem',
                  color: 'var(--ash-light)',
                  lineHeight: 1.7,
                }}
              >
                <Lightbulb size={14} color="var(--volt)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong style={{ color: 'var(--chalk)' }}>نصيحة:</strong> الأرقام تقريبية بناءً على معادلة <Ltr>Mifflin-St Jeor</Ltr> ومعامل النشاط. لو وزنك اتغير، اضغط &quot;غيّر&quot; وحسب من جديد.
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// exports for the local preview page and tests
export { generatePlans, MealCard, DayTotalsCard };
