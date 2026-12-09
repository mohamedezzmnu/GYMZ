import { validateCalorieInput } from './calories';
export const LEGACY_NUTRITION_KEY = 'gymz_nutrition_userdata';
const PREFIX = 'gymz_nutrition_userdata:v2:';
export function nutritionCacheKey(userId) {
  return typeof userId === 'string' && userId.trim() ? PREFIX + encodeURIComponent(userId) : null;
}
function storageOrNull() {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}
export function removeLegacyNutritionCache(storage = storageOrNull()) {
  try { storage?.removeItem(LEGACY_NUTRITION_KEY); } catch { /* storage can be disabled */ }
}
export function readNutritionCache(userId, storage = storageOrNull()) {
  removeLegacyNutritionCache(storage); // Never migrate unowned legacy data into an account.
  const key = nutritionCacheKey(userId);
  if (!key || !storage) return null;
  try {
    const saved = JSON.parse(storage.getItem(key));
    const checked = validateCalorieInput(saved?.data);
    if (saved?.version !== 2 || saved.userId !== userId || checked.error) return null;
    return checked.data;
  } catch { return null; }
}
export function writeNutritionCache(userId, data, storage = storageOrNull()) {
  const key = nutritionCacheKey(userId);
  const checked = validateCalorieInput(data);
  if (!key || !storage || checked.error) return false;
  try {
    removeLegacyNutritionCache(storage);
    storage.setItem(key, JSON.stringify({ version: 2, userId, data: checked.data }));
    return true;
  } catch { return false; }
}
export function clearNutritionCache(userId, storage = storageOrNull()) {
  removeLegacyNutritionCache(storage);
  const key = nutritionCacheKey(userId);
  try { if (key) storage?.removeItem(key); } catch { /* storage can be disabled */ }
}

// ── موافقة شروط الاستخدام التقديري ────────────────────────
// بتتحفظ عشان المستخدم ميتسألش كل مرة يفتح الصفحة.
// لو نص الشروط اتغير، غيّر SCOPE_VERSION عشان الكل يوافق تاني مرة واحدة.
export const SCOPE_VERSION = '2026-11';
const SCOPE_PREFIX = 'gymz_nutrition_scope:v1:';
export function scopeCacheKey(userId) {
  return typeof userId === 'string' && userId.trim() ? SCOPE_PREFIX + encodeURIComponent(userId) : null;
}
export function readScopeAck(userId, storage = storageOrNull()) {
  const key = scopeCacheKey(userId);
  if (!key || !storage) return false;
  try {
    const saved = JSON.parse(storage.getItem(key));
    return saved?.version === SCOPE_VERSION && !!saved?.acceptedAt;
  } catch { return false; }
}
export function writeScopeAck(userId, storage = storageOrNull()) {
  const key = scopeCacheKey(userId);
  if (!key || !storage) return false;
  try {
    storage.setItem(key, JSON.stringify({ version: SCOPE_VERSION, acceptedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }
}

// ── تبديلات الأكلات في الوجبات ────────────────────────────
// شكلها: { 'maintain-2': { protein: 5, carb: 1 } }. بتتحفظ لكل مستخدم في المتصفح.
const SEL_PREFIX = 'gymz_nutrition_selections:v1:';
function selKey(userId) {
  return typeof userId === 'string' && userId.trim() ? SEL_PREFIX + encodeURIComponent(userId) : null;
}
function cleanSelections(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^[a-z_]+-\d+$/.test(k) || !v || typeof v !== 'object') continue;
    const inner = {};
    for (const [f, idx] of Object.entries(v)) {
      if (Number.isInteger(idx) && idx >= 0 && idx < 1000) inner[f] = idx;
    }
    if (Object.keys(inner).length) out[k] = inner;
  }
  return out;
}
export function readSelections(userId, storage = storageOrNull()) {
  const key = selKey(userId);
  if (!key || !storage) return {};
  try { return cleanSelections(JSON.parse(storage.getItem(key))); } catch { return {}; }
}
export function writeSelections(userId, selections, storage = storageOrNull()) {
  const key = selKey(userId);
  if (!key || !storage) return false;
  try { storage.setItem(key, JSON.stringify(cleanSelections(selections))); return true; } catch { return false; }
}
export function clearSelections(userId, storage = storageOrNull()) {
  const key = selKey(userId);
  try { if (key) storage?.removeItem(key); } catch { /* storage can be disabled */ }
}

// ── هدف الوزن اللي اختاره المستخدم ─────────────────────────
// النسخة المحلية دي مجرد مرآة سريعة؛ المصدر الحقيقي عمود active_goal في nutrition_user_data.
export const GOALS = Object.freeze(['cut_strong', 'cut_light', 'maintain', 'bulk_lean', 'bulk_strong']);
const GOAL_PREFIX = 'gymz_nutrition_goal:v1:';
function goalKey(userId) {
  return typeof userId === 'string' && userId.trim() ? GOAL_PREFIX + encodeURIComponent(userId) : null;
}
export function readGoal(userId, storage = storageOrNull()) {
  const key = goalKey(userId);
  if (!key || !storage) return null;
  try {
    const v = storage.getItem(key);
    return GOALS.includes(v) ? v : null;
  } catch { return null; }
}
export function writeGoal(userId, goal, storage = storageOrNull()) {
  const key = goalKey(userId);
  if (!key || !storage || !GOALS.includes(goal)) return false;
  try { storage.setItem(key, goal); return true; } catch { return false; }
}
export function clearGoal(userId, storage = storageOrNull()) {
  const key = goalKey(userId);
  try { if (key) storage?.removeItem(key); } catch { /* storage can be disabled */ }
}
