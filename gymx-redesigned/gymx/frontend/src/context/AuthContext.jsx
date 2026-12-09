import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabaseClient';
import { clearNutritionCache, removeLegacyNutritionCache } from '../utils/nutritionCache';
import { readPremiumRow, isPremiumFrom } from '../lib/premiumLookup';
import { authError } from '../lib/authErrors';

// هل جداول الاشتراك فيها عمود user_id؟
// بنفتكر النتيجة في المتصفح لمدة ساعة، عشان لو العمود لسه مش متضاف في القاعدة
// ما نكررش الطلب اللي بيرجع 400 في كل صفحة، ولو اتضاف بعدين بنكتشفه خلال ساعة على الأكثر.
const PREMIUM_UID_KEY = 'gymez:premium_uid';
function readPremiumUidSupport() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PREMIUM_UID_KEY);
    if (!raw) return null;
    const [flag, ts] = raw.split(':');
    if (!ts || Date.now() - Number(ts) > 3600000) return null;
    return flag === '1';
  } catch (e) { return null; }
}
function writePremiumUidSupport(ok) {
  try { window.localStorage.setItem(PREMIUM_UID_KEY, `${ok ? '1' : '0'}:${Date.now()}`); } catch (e) {}
}
const premiumState = { supportsUserId: readPremiumUidSupport() };

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // بريميوم = الإيميل موجود في exercise_premium أو nutrition_premium.
  // بيتقرأ مرة عند الدخول، وبيتحدث من غير refresh عن طريق refreshPremium.
  const [premium, setPremium] = useState(false);

  const previousNutritionOwner = useRef(null);
  useEffect(() => {
    const previous = previousNutritionOwner.current;
    if (previous && previous !== user?.id) clearNutritionCache(previous);
    previousNutritionOwner.current = user?.id || null;
  }, [user?.id]);

  async function buildUser(supabaseUser) {
    if (!supabaseUser) return null;

    // اقرأ الـ role من الـ app_metadata أولاً (أسرع وأضمن)
    const metaRole = supabaseUser.app_metadata?.role;

    if (metaRole) {
      return {
        id: supabaseUser.id,
        email: supabaseUser.email,
        name: supabaseUser.user_metadata?.name || supabaseUser.email.split('@')[0],
        role: metaRole,
      };
    }

    // fallback — اقرأ من جدول users
    const { data } = await supabase
      .from('users')
      .select('role, name')
      .eq('id', supabaseUser.id)
      .maybeSingle();

    return {
      id: supabaseUser.id,
      email: supabaseUser.email,
      name: data?.name || supabaseUser.user_metadata?.name || supabaseUser.email.split('@')[0],
      role: data?.role || 'user',
    };
  }

  const checkPremium = useCallback(async (account) => {
    const mail = account?.email ? String(account.email).toLowerCase() : null;
    const uid = account?.id || null;
    if (!mail && !uid) { setPremium(false); return false; }
    try {
      // التجربة المجانية: الصف ممكن يكون ليه expires_at. الصف من غيره (اشتراك مدفوع) بيفضل شغال.
      const nowIso = new Date().toISOString();
      const before = premiumState.supportsUserId;
      const read = (table) =>
        readPremiumRow(supabase, table, { uid, mail, nowIso, state: premiumState });
      const [videos, nutrition] = await Promise.all([read('exercise_premium'), read('nutrition_premium')]);
      if (premiumState.supportsUserId !== before) writePremiumUidSupport(premiumState.supportsUserId);
      const isPremium = isPremiumFrom([videos, nutrition]);
      setPremium(isPremium);
      return isPremium;
    } catch (e) {
      return false;
    }
  }, []);

  const refreshPremium = useCallback(() => checkPremium(user), [checkPremium, user]);

  useEffect(() => {
    removeLegacyNutritionCache();
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const built = await buildUser(session.user);
        setUser(built);
        await checkPremium(built);
      }
      setLoading(false);
    });

    // مهم: الـ callback ده بيتنده وسط signInWithPassword وهو ماسك lock الـ auth.
    // لو عملنا فيه await لأي استعلام supabase هيستنى نفس الـ lock والدخول يعلّق.
    // الحل المعتمد من supabase: نخرج من الـ callback الأول ونكمل بعده (setTimeout).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        removeLegacyNutritionCache();
        setUser(null);
        setPremium(false);
        setLoading(false);
        return;
      }
      setTimeout(async () => {
        try {
          if (session?.user) {
            const built = await buildUser(session.user);
            setUser(built);
            await checkPremium(built);
          }
        } finally {
          setLoading(false);
        }
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, [checkPremium]);

  const register = async (name, email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) throw authError(error);

    // لو إعدادات Supabase تطلب تأكيد الإيميل، مفيش session هنا —
    // المستخدم لسه مش مسجل دخول فعليًا.
    if (!data.session) {
      return {
        id: data.user?.id,
        email,
        name,
        role: 'user',
        needsEmailConfirmation: true,
      };
    }

    const built = await buildUser(data.user);
    setUser(built);
    await checkPremium(built);
    return { ...built, needsEmailConfirmation: false };
  };

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
    const built = await buildUser(data.user);
    setUser(built);
    await checkPremium(built);
    return built;
  };

  const logout = async () => {
    clearNutritionCache(user?.id);
    await supabase.auth.signOut();
    setUser(null);
    setPremium(false);
    toast.success('تم تسجيل الخروج');
  };

  const api = {
    get: async () => ({ data: {} }),
    post: async () => ({ data: {} }),
  };

  return (
    <AuthContext.Provider value={{ user, loading, premium, refreshPremium, login, register, logout, api }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};

export { AuthContext };
