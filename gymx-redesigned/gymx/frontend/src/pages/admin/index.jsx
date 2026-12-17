import { useState, useEffect, useRef } from 'react';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { motion, useInView } from 'motion/react';
import {
  Users, Dumbbell, LayoutGrid, ShieldAlert,
  TrendingUp, Trash2, Search, RefreshCw, Crown,
  UserCheck, UserX, ChevronDown, Activity, Apple, Plus, Play,
  Barcode, Pencil, Send, Check, X,
} from 'lucide-react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import toast from 'react-hot-toast';

// ── helpers ──────────────────────────────────────────────
function Reveal({ children, delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
    >{children}</motion.div>
  );
}

function GlassCard({ children, style = {}, accent }) {
  return (
    <div style={{
      background: 'var(--glass-bg)',
      border: `1px solid ${accent ? accent + '30' : 'var(--glass-border)'}`,
      borderRadius: 'var(--radius-md)',
      boxShadow: 'var(--glass-shadow)',
      position: 'relative',
      overflow: 'hidden',
      ...style,
    }}>
      {children}
    </div>
  );
}

function StatBox({ icon: Icon, label, value, accent = 'var(--accent)', delay = 0 }) {
  return (
    <Reveal delay={delay}>
      <GlassCard accent={accent} style={{ padding: '20px 22px' }}>
        <div style={{ width: 38, height: 38, borderRadius: 10, background: accent + '18', border: `1px solid ${accent}35`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Icon size={17} color={accent} />
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', letterSpacing: '0.02em', color: 'var(--chalk)', lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--ash-light)', letterSpacing: '0.07em', marginTop: 6 }}>{label}</div>
      </GlassCard>
    </Reveal>
  );
}

// ── ستايل موحد لخانات فورم المنتجات ─────────────────────────
const foodInputStyle = {
  padding: '10px 12px', background: 'rgba(255,255,255,0.04)',
  border: '1px solid var(--glass-border)', borderRadius: 8,
  color: 'var(--chalk)', fontFamily: 'var(--font-mono)',
  fontSize: '0.75rem', outline: 'none',
};

// ── role badge ────────────────────────────────────────────
function RoleBadge({ role }) {
  const isAdmin = role === 'admin';
  return (
    <span style={{
      fontSize: '0.6rem', fontFamily: 'var(--font-mono)', letterSpacing: '0.02em',
      padding: '3px 8px', borderRadius: 4,
      background: isAdmin ? 'rgba(255,77,46,0.12)' : 'rgba(255,77,46,0.10)',
      border: `1px solid ${isAdmin ? 'rgba(255,77,46,0.35)' : 'rgba(255,77,46,0.25)'}`,
      color: isAdmin ? 'var(--accent)' : 'var(--accent)',
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {isAdmin && <Crown size={9} />}
      {isAdmin ? 'ADMIN' : 'USER'}
    </span>
  );
}

// ── main ──────────────────────────────────────────────────
export default function AdminPage() {
  const { confirm: askConfirm, dialog: confirmDialog } = useConfirm();
  const { user, loading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalPrograms: 0, totalSessions: 0, newToday: 0 });
  const [search, setSearch] = useState('');
  const [loadingData, setLoadingData] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody]   = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // ── nutrition premium ─────────────────────────────────────
  const [premiumEmails, setPremiumEmails] = useState([]);
  const [newEmail, setNewEmail] = useState('');
  const [addingEmail, setAddingEmail] = useState(false);
  const [removingEmail, setRemovingEmail] = useState(null);
  const [showPremiumList, setShowPremiumList] = useState(false);

  // ── exercise videos premium ────────────────────────────────
  const [exercisePremiumEmails, setExercisePremiumEmails] = useState([]);
  const [newExerciseEmail, setNewExerciseEmail] = useState('');
  const [addingExerciseEmail, setAddingExerciseEmail] = useState(false);
  const [removingExerciseEmail, setRemovingExerciseEmail] = useState(null);
  const [showExercisePremiumList, setShowExercisePremiumList] = useState(false);

  // ── طلبات الاشتراك (من زر "اشترك" في الموقع) ───────────────
  const [requests, setRequests] = useState([]);
  const [actingRequest, setActingRequest] = useState(null);
  const [showRequests, setShowRequests] = useState(false);
  const [showUsers, setShowUsers] = useState(false);

  // ── منتجات الباركود المحلية ────────────────────────────────
  const [communityFoods, setCommunityFoods] = useState([]);
  const [foodSearch, setFoodSearch] = useState('');
  const [showFoodForm, setShowFoodForm] = useState(false);
  const [editingBarcode, setEditingBarcode] = useState(null);
  const [foodForm, setFoodForm] = useState({ barcode: '', name: '', cal: '', protein: '', carbs: '', fat: '', serving: '100 جرام' });
  const [savingFood, setSavingFood] = useState(false);
  const [deletingFoodBarcode, setDeletingFoodBarcode] = useState(null);

  // ── guard ────────────────────────────────────────────────
  useEffect(() => {
    if (!loading) {
      if (!user) { router.push('/login?from=/admin'); return; }
      if (user.role !== 'admin') { router.push('/dashboard'); return; }
    }
  }, [user, loading]);

  // ── fetch data ───────────────────────────────────────────
  async function fetchData() {
    setLoadingData(true);
    try {
      const [usersRes, programsRes, sessionsRes] = await Promise.all([
        supabase.from('users').select('id, email, name, role, created_at').order('created_at', { ascending: false }),
        supabase.from('user_programs').select('id', { count: 'exact', head: true }),
        supabase.from('workout_sessions').select('id', { count: 'exact', head: true }),
      ]);

      const allUsers = usersRes.data || [];
      const today = new Date().toISOString().split('T')[0];
      const newToday = allUsers.filter(u => u.created_at?.startsWith(today)).length;

      setUsers(allUsers);
      setStats({
        totalUsers: allUsers.length,
        totalPrograms: programsRes.count || 0,
        totalSessions: sessionsRes.count || 0,
        newToday,
      });

      fetchPremiumEmails();
      fetchExercisePremiumEmails();
      fetchPaymentRequests();
      fetchCommunityFoods();
    } catch (e) {
      toast.error('خطأ في جلب البيانات');
    }
    setLoadingData(false);
  }

  // ── nutrition premium emails ───────────────────────────────
  async function fetchPremiumEmails() {
    const { data } = await supabase
      .from('nutrition_premium')
      .select('id, email, added_at')
      .order('added_at', { ascending: false });
    setPremiumEmails(data || []);
  }

  // ── exercise videos premium emails ─────────────────────────
  async function fetchExercisePremiumEmails() {
    const { data } = await supabase
      .from('exercise_premium')
      .select('id, email, added_at')
      .order('added_at', { ascending: false });
    setExercisePremiumEmails(data || []);
  }

  // ── طلبات الاشتراك ────────────────────────────────────────
  // الاشتراك بيتمرّب بالـuser_id، فقبل أي تفعيل لازم نلاقي الحساب صاحب الإيميل.
  // من غير كده أي حد يسجّل بإيميل حد تاني (تأكيد الإيميل مقفول) ياخد اشتراكه.
  async function findAccountByEmail(email) {
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .ilike('email', email)
      .limit(1);
    if (error) return { id: null, error };
    return { id: data?.[0]?.id || null, error: null };
  }

  // يضيف صف الاشتراك مربوط بالحساب؛ ولو الصف موجود بالإيميل من زمان بيربطه بالـuser_id
  async function ensurePremiumRow(table, email, userId) {
    const { error } = await supabase.from(table).insert({ email, user_id: userId });
    if (!error) return { error: null };
    if (error.code === '23505') {
      const { error: linkError } = await supabase
        .from(table)
        .update({ user_id: userId })
        .ilike('email', email)
        .is('user_id', null);
      return { error: linkError };
    }
    return { error };
  }

  async function fetchPaymentRequests() {
    const { data, error } = await supabase
      .from('payment_requests')
      .select('id, email, phone, plan, amount, status, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    if (error) { setRequests([]); return; }
    setRequests(data || []);
  }

  async function activateRequest(req) {
    const email = (req.email || '').toLowerCase();
    if (!email) { toast.error('الطلب مالوش إيميل'); return; }
    setActingRequest(req.id);
    const account = await findAccountByEmail(email);
    if (account.error) {
      toast.error('مش قادرين نقرا الحسابات — جرّب تاني');
      setActingRequest(null);
      return;
    }
    if (!account.id) {
      toast.error('مفيش حساب بالإيميل ده — خلّي صاحبه يسجّل الأول وبعدين فعّله');
      setActingRequest(null);
      return;
    }
    const [videos, nutrition] = await Promise.all([
      ensurePremiumRow('exercise_premium', email, account.id),
      ensurePremiumRow('nutrition_premium', email, account.id),
    ]);
    const failed = [videos, nutrition].find((r) => r.error);
    if (failed) {
      toast.error('فشل التفعيل - راجع صلاحيات الجدولين');
      setActingRequest(null);
      return;
    }
    const { error } = await supabase
      .from('payment_requests')
      .update({ status: 'active', activated_at: new Date().toISOString() })
      .eq('id', req.id);
    if (error) toast.error('اتفعّل، بس الطلب ماتقفلش');
    else toast.success('اتفعّل في التغذية ومكتبة التمارين');
    setActingRequest(null);
    fetchPaymentRequests();
    fetchPremiumEmails();
    fetchExercisePremiumEmails();
  }

  async function rejectRequest(req) {
    setActingRequest(req.id);
    const { error } = await supabase
      .from('payment_requests')
      .update({ status: 'rejected' })
      .eq('id', req.id);
    if (error) toast.error('فشل قفل الطلب');
    else { toast.success('اتقفل الطلب'); fetchPaymentRequests(); }
    setActingRequest(null);
  }

  useEffect(() => {
    if (user?.role === 'admin') fetchData();
  }, [user]);

  // ── toggle role ──────────────────────────────────────────
  async function toggleRole(uid, currentRole) {    if (uid === user.id) { toast.error('مش تقدر تغير role نفسك'); return; }
    setTogglingId(uid);
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    const { error } = await supabase.from('users').update({ role: newRole }).eq('id', uid);
    if (error) { toast.error('فشل تغيير الـ role'); }
    else {
      toast.success(`تم التغيير لـ ${newRole}`);
      setUsers(prev => prev.map(u => u.id === uid ? { ...u, role: newRole } : u));
    }
    setTogglingId(null);
  }

  // ── delete user ──────────────────────────────────────────
  async function deleteUser(uid) {
    if (uid === user.id) { toast.error('مش تقدر تحذف نفسك'); return; }
    if (!(await askConfirm('متأكد إنك عايز تحذف اليوزر ده؟'))) return;
    setDeletingId(uid);
    const { error } = await supabase.rpc('delete_user_permanently', { user_id: uid });
    if (error) { toast.error('فشل الحذف — تحقق من الـ RLS policies'); }
    else {
      toast.success('تم حذف اليوزر');
      setUsers(prev => prev.filter(u => u.id !== uid));
      setStats(s => ({ ...s, totalUsers: s.totalUsers - 1 }));
    }
    setDeletingId(null);
  }

  // ── nutrition premium handlers ────────────────────────────
  async function addPremiumEmail() {
    const email = newEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      toast.error('اكتب إيميل صحيح');
      return;
    }
    setAddingEmail(true);
    const account = await findAccountByEmail(email);
    if (account.error || !account.id) {
      toast.error(account.error ? 'مش قادرين نقرا الحسابات — جرّب تاني' : 'مفيش حساب بالإيميل ده — خلّي صاحبه يسجّل الأول');
      setAddingEmail(false);
      return;
    }
    const { error } = await ensurePremiumRow('nutrition_premium', email, account.id);
    if (error) {
      toast.error('فشلت الإضافة');
    } else {
      toast.success('تم تفعيل الاشتراك');
      setNewEmail('');
      fetchPremiumEmails();
    }
    setAddingEmail(false);
  }

  async function removePremiumEmail(id) {
    setRemovingEmail(id);
    const { error } = await supabase.from('nutrition_premium').delete().eq('id', id);
    if (error) toast.error('فشل الحذف');
    else {
      toast.success('تم إلغاء الاشتراك');
      setPremiumEmails(prev => prev.filter(p => p.id !== id));
    }
    setRemovingEmail(null);
  }

  // ── exercise videos premium handlers ──────────────────────
  async function addExercisePremiumEmail() {
    const email = newExerciseEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      toast.error('اكتب إيميل صحيح');
      return;
    }
    setAddingExerciseEmail(true);
    const account = await findAccountByEmail(email);
    if (account.error || !account.id) {
      toast.error(account.error ? 'مش قادرين نقرا الحسابات — جرّب تاني' : 'مفيش حساب بالإيميل ده — خلّي صاحبه يسجّل الأول');
      setAddingExerciseEmail(false);
      return;
    }
    const { error } = await ensurePremiumRow('exercise_premium', email, account.id);
    if (error) {
      toast.error('فشلت الإضافة');
    } else {
      toast.success('تم تفعيل الاشتراك');
      setNewExerciseEmail('');
      fetchExercisePremiumEmails();
    }
    setAddingExerciseEmail(false);
  }

  async function removeExercisePremiumEmail(id) {
    setRemovingExerciseEmail(id);
    const { error } = await supabase.from('exercise_premium').delete().eq('id', id);
    if (error) toast.error('فشل الحذف');
    else {
      toast.success('تم إلغاء الاشتراك');
      setExercisePremiumEmails(prev => prev.filter(p => p.id !== id));
    }
    setRemovingExerciseEmail(null);
  }

  // ── منتجات الباركود المحلية ────────────────────────────────
  async function fetchCommunityFoods() {
    const { data } = await supabase
      .from('community_foods')
      .select('barcode, name, cal, protein, carbs, fat, serving, updated_at')
      .order('updated_at', { ascending: false });
    setCommunityFoods(data || []);
  }

  function resetFoodForm() {
    setFoodForm({ barcode: '', name: '', cal: '', protein: '', carbs: '', fat: '', serving: '100 جرام' });
    setEditingBarcode(null);
  }

  function startEditFood(f) {
    setFoodForm({
      barcode: f.barcode, name: f.name,
      cal: String(f.cal ?? ''), protein: String(f.protein ?? ''),
      carbs: String(f.carbs ?? ''), fat: String(f.fat ?? ''),
      serving: f.serving || '100 جرام',
    });
    setEditingBarcode(f.barcode);
    setShowFoodForm(true);
  }

  async function saveFoodEntry() {
    const barcode = foodForm.barcode.trim();
    const name = foodForm.name.trim();
    const cal = parseFloat(foodForm.cal);
    if (!barcode || !name || !cal) {
      toast.error('اكتب الباركود والاسم والسعرات على الأقل');
      return;
    }
    setSavingFood(true);
    const { error } = await supabase.from('community_foods').upsert({
      barcode,
      name,
      cal,
      protein: parseFloat(foodForm.protein) || 0,
      carbs: parseFloat(foodForm.carbs) || 0,
      fat: parseFloat(foodForm.fat) || 0,
      serving: foodForm.serving.trim() || '100 جرام',
      created_by: user.id,
      updated_at: new Date().toISOString(),
    });
    if (error) toast.error('فشل الحفظ');
    else {
      toast.success(editingBarcode ? 'تم التعديل' : 'تم إضافة المنتج');
      resetFoodForm();
      setShowFoodForm(false);
      fetchCommunityFoods();
    }
    setSavingFood(false);
  }

  async function deleteFoodEntry(barcode) {
    if (!(await askConfirm('متأكد إنك عايز تحذف المنتج ده؟'))) return;
    setDeletingFoodBarcode(barcode);
    const { error } = await supabase.from('community_foods').delete().eq('barcode', barcode);
    if (error) toast.error('فشل الحذف');
    else {
      toast.success('تم الحذف');
      setCommunityFoods(prev => prev.filter(f => f.barcode !== barcode));
    }
    setDeletingFoodBarcode(null);
  }

  // ── filter ───────────────────────────────────────────────
  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredFoods = communityFoods.filter(f =>
    !foodSearch.trim() ||
    f.barcode?.includes(foodSearch.trim()) ||
    f.name?.toLowerCase().includes(foodSearch.trim().toLowerCase())
  );

  // ── loading / guard states ────────────────────────────────
  if (loading || !user) return null;
  if (user.role !== 'admin') return null;

  return (
    <>
      {confirmDialog}
      <Head><title>Admin — GYMZ</title></Head>

      {/* ambient bg */}
      <div style={{ position: 'fixed', inset: 0, background: 'radial-gradient(ellipse 50% 60% at 20% 30%, rgba(255,77,46,0.07) 0%, transparent 60%), radial-gradient(ellipse 40% 40% at 80% 70%, rgba(255,77,46,0.08) 0%, transparent 60%)', pointerEvents: 'none', zIndex: 0 }} />

      <div style={{ minHeight: '100vh', padding: '80px 24px 60px', maxWidth: 1100, margin: '0 auto', position: 'relative', zIndex: 1 }}>

        {/* ── Header ── */}
        <Reveal>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 40 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,77,46,0.15)', border: '1px solid rgba(255,77,46,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShieldAlert size={18} color="var(--accent)" />
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'var(--accent)', letterSpacing: '0.02em' }}>ADMIN PANEL</span>
              </div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(2rem,5vw,3rem)', letterSpacing: '0.04em', color: 'var(--chalk)', lineHeight: 1 }}>
                لوحة التحكم
              </h1>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash-light)', marginTop: 6 }}>
                مرحباً {user.name} — كل البيانات من Supabase مباشرةً
              </p>
            </div>

            <motion.button
              onClick={fetchData}
              whileTap={{ scale: 0.95 }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--glass-bg)', border: '1px solid var(--glass-border)', borderRadius: 10, color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', cursor: 'pointer', }}
            >
              <RefreshCw size={13} />
              تحديث
            </motion.button>
          </div>
        </Reveal>

        {/* ── Stats ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 36 }}>
          <StatBox icon={Users}       label="إجمالي المستخدمين"   value={loadingData ? '—' : stats.totalUsers}    accent="#3D7FFF" delay={0} />
          <StatBox icon={Activity}    label="مشتركو البرامج"       value={loadingData ? '—' : stats.totalPrograms}  accent="var(--accent)" delay={0.05} />
          <StatBox icon={Dumbbell}    label="جلسات التدريب"        value={loadingData ? '—' : stats.totalSessions}  accent="#4ade80" delay={0.1} />
          <StatBox icon={TrendingUp}  label="مسجلين اليوم"         value={loadingData ? '—' : stats.newToday}       accent="#facc15" delay={0.15} />
        </div>

        {/* ── Nutrition Premium ── */}
        <Reveal delay={0.15}>
          <GlassCard accent="var(--accent)" style={{ padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <Send size={16} color="var(--accent)" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                بث إشعار لكل العملاء ({users.length})
              </span>
            </div>

            <input
              type="text"
              placeholder="عنوان الإشعار (مثال: عرض جديد)"
              value={broadcastTitle}
              onChange={e => setBroadcastTitle(e.target.value)}
              style={{ ...foodInputStyle, width: '100%', marginBottom: 10, direction: 'rtl' }}
            />
            <textarea
              placeholder="اكتب الرسالة اللي هتوصل لكل مستخدم..."
              value={broadcastBody}
              onChange={e => setBroadcastBody(e.target.value)}
              rows={3}
              style={{ ...foodInputStyle, width: '100%', marginBottom: 12, direction: 'rtl', resize: 'vertical', fontFamily: 'var(--font-body)' }}
            />
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={sendingBroadcast || !broadcastTitle.trim() || users.length === 0}
              onClick={async () => {
                if (!broadcastTitle.trim()) return;
                setSendingBroadcast(true);
                const rows = users.map(u => ({
                  user_id: u.id,
                  title: broadcastTitle.trim(),
                  body: broadcastBody.trim() || null,
                }));
                const { error } = await supabase.from('notifications').insert(rows);
                setSendingBroadcast(false);
                if (error) {
                  toast.error('فشل الإرسال — تأكد إن policy الأدمن مضافة في Supabase');
                } else {
                  toast.success(`اتبعت لـ ${rows.length} مستخدم`);
                  setBroadcastTitle('');
                  setBroadcastBody('');
                }
              }}
              className="btn btn-primary"
              style={{ padding: '10px 22px', fontSize: '0.82rem', opacity: sendingBroadcast || !broadcastTitle.trim() ? 0.5 : 1 }}
            >
              {sendingBroadcast ? 'جاري الإرسال...' : `إرسال للكل (${users.length})`}
            </motion.button>
          </GlassCard>
        </Reveal>

        {/* ── Nutrition Premium ── */}
        <Reveal delay={0.15}>
          <GlassCard accent="#FFFFFF" style={{ padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <Apple size={16} color="#FFFFFF" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                اشتراكات التغذية ({premiumEmails.length})
              </span>
            </div>

            {/* add email */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
              <input
                type="email"
                placeholder="example@gmail.com"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !addingEmail && addPremiumEmail()}
                style={{
                  flex: 1, minWidth: 220, padding: '10px 14px',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
                  borderRadius: 8, color: 'var(--chalk)', fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem', outline: 'none', direction: 'ltr', textAlign: 'right',
                }}
              />
              <motion.button
                onClick={addPremiumEmail}
                disabled={addingEmail}
                whileTap={{ scale: 0.96 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px',
                  background: 'rgba(255,159,10,0.12)', border: '1px solid rgba(255,159,10,0.35)',
                  borderRadius: 8, color: '#FFFFFF', fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
                  cursor: addingEmail ? 'not-allowed' : 'pointer', opacity: addingEmail ? 0.5 : 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {addingEmail ? <RefreshCw size={13} /> : <Plus size={13} />}
                تفعيل اشتراك
              </motion.button>
            </div>

            {/* list */}
            <button
              type="button"
              onClick={() => setShowPremiumList(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                padding: '10px 14px', marginBottom: showPremiumList ? 8 : 0, background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--glass-border)', borderRadius: 8, cursor: 'pointer',
                color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
              }}
            >
              <span>الحسابات المتفعلة ({premiumEmails.length})</span>
              <ChevronDown size={14} style={{ transform: showPremiumList ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            {showPremiumList && (
            premiumEmails.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash)' }}>
                مفيش مشتركين لسه
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {premiumEmails.map(p => (
                  <div key={p.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 14px', background: 'rgba(255,159,10,0.06)',
                    border: '1px solid rgba(255,159,10,0.15)', borderRadius: 8,
                  }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--chalk)', direction: 'ltr', textAlign: 'right' }}>{p.email}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash-light)', marginTop: 2 }}>
                        {new Date(p.added_at).toLocaleDateString('ar-EG')}
                      </div>
                    </div>
                    <motion.button
                      onClick={() => removePremiumEmail(p.id)}
                      whileTap={{ scale: 0.9 }}
                      disabled={removingEmail === p.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: 28, height: 28, background: 'rgba(248,113,113,0.08)',
                        border: '1px solid rgba(248,113,113,0.25)', borderRadius: 6,
                        cursor: 'pointer', color: '#f87171',
                      }}
                    >
                      {removingEmail === p.id ? <RefreshCw size={12} /> : <Trash2 size={12} />}
                    </motion.button>
                  </div>
                ))}
              </div>
            ))}
          </GlassCard>
        </Reveal>

        {/* ── Exercise Videos Premium ── */}
        <Reveal delay={0.18}>
          <GlassCard accent="#facc15" style={{ padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
              <Play size={16} color="#facc15" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                اشتراكات مكتبة التمارين المتحركة ({exercisePremiumEmails.length})
              </span>
            </div>

            {/* add email */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
              <input
                type="email"
                placeholder="example@gmail.com"
                value={newExerciseEmail}
                onChange={e => setNewExerciseEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !addingExerciseEmail && addExercisePremiumEmail()}
                style={{
                  flex: 1, minWidth: 220, padding: '10px 14px',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
                  borderRadius: 8, color: 'var(--chalk)', fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem', outline: 'none', direction: 'ltr', textAlign: 'right',
                }}
              />
              <motion.button
                onClick={addExercisePremiumEmail}
                disabled={addingExerciseEmail}
                whileTap={{ scale: 0.96 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px',
                  background: 'rgba(250,204,21,0.12)', border: '1px solid rgba(250,204,21,0.35)',
                  borderRadius: 8, color: '#facc15', fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
                  cursor: addingExerciseEmail ? 'not-allowed' : 'pointer', opacity: addingExerciseEmail ? 0.5 : 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {addingExerciseEmail ? <RefreshCw size={13} /> : <Plus size={13} />}
                تفعيل اشتراك
              </motion.button>
            </div>

            {/* list */}
            <button
              type="button"
              onClick={() => setShowExercisePremiumList(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                padding: '10px 14px', marginBottom: showExercisePremiumList ? 8 : 0, background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--glass-border)', borderRadius: 8, cursor: 'pointer',
                color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
              }}
            >
              <span>الحسابات المتفعلة ({exercisePremiumEmails.length})</span>
              <ChevronDown size={14} style={{ transform: showExercisePremiumList ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            {showExercisePremiumList && (
            exercisePremiumEmails.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash)' }}>
                مفيش مشتركين لسه
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {exercisePremiumEmails.map(p => (
                  <div key={p.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 14px', background: 'rgba(250,204,21,0.06)',
                    border: '1px solid rgba(250,204,21,0.15)', borderRadius: 8,
                  }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--chalk)', direction: 'ltr', textAlign: 'right' }}>{p.email}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash-light)', marginTop: 2 }}>
                        {new Date(p.added_at).toLocaleDateString('ar-EG')}
                      </div>
                    </div>
                    <motion.button
                      onClick={() => removeExercisePremiumEmail(p.id)}
                      whileTap={{ scale: 0.9 }}
                      disabled={removingExerciseEmail === p.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: 28, height: 28, background: 'rgba(248,113,113,0.08)',
                        border: '1px solid rgba(248,113,113,0.25)', borderRadius: 6,
                        cursor: 'pointer', color: '#f87171',
                      }}
                    >
                      {removingExerciseEmail === p.id ? <RefreshCw size={12} /> : <Trash2 size={12} />}
                    </motion.button>
                  </div>
                ))}
              </div>
            ))}
          </GlassCard>
        </Reveal>

        {/* ── طلبات الاشتراك ── */}
        <Reveal delay={0.2}>
          <GlassCard accent="var(--volt)" style={{ padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Send size={16} color="var(--volt)" />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                  طلبات الاشتراك ({requests.length})
                </span>
              </div>
              <motion.button
                onClick={fetchPaymentRequests}
                whileTap={{ scale: 0.94 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5, padding: '6px 10px',
                  background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
                  borderRadius: 6, color: 'var(--ash-light)', fontFamily: 'var(--font-mono)',
                  fontSize: '0.62rem', cursor: 'pointer',
                }}
              >
                <RefreshCw size={11} /> تحديث
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => setShowRequests(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                padding: '10px 14px', marginBottom: showRequests ? 8 : 0, background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--glass-border)', borderRadius: 8, cursor: 'pointer',
                color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
              }}
            >
              <span>طلبات الاشتراك ({requests.length})</span>
              <ChevronDown size={14} style={{ transform: showRequests ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            {showRequests && (
            requests.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '18px 0', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash)' }}>
                مفيش طلبات جديدة
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {requests.map(r => (
                  <div key={r.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                    flexWrap: 'wrap', padding: '10px 14px', background: 'rgba(255,90,31,0.06)',
                    border: '1px solid rgba(255,90,31,0.2)', borderRadius: 8,
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--chalk)', direction: 'ltr', textAlign: 'right', wordBreak: 'break-all' }}>{r.email}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash-light)', marginTop: 2 }}>
                        {new Date(r.created_at).toLocaleString('ar-EG')}
                        {r.phone ? ` · ${r.phone}` : ''}
                        {r.amount ? ` · ${r.amount} جنيه` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <motion.button
                        onClick={() => activateRequest(r)}
                        disabled={actingRequest === r.id}
                        whileTap={{ scale: 0.95 }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 5, padding: '7px 12px',
                          background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.35)',
                          borderRadius: 6, color: '#4ade80', fontFamily: 'var(--font-mono)',
                          fontSize: '0.68rem', cursor: actingRequest === r.id ? 'not-allowed' : 'pointer',
                          opacity: actingRequest === r.id ? 0.5 : 1,
                        }}
                      >
                        {actingRequest === r.id ? <RefreshCw size={11} /> : <Check size={11} />}
                        <span>تفعيل</span>
                      </motion.button>
                      <motion.button
                        onClick={() => rejectRequest(r)}
                        disabled={actingRequest === r.id}
                        whileTap={{ scale: 0.95 }}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          width: 28, height: 28, background: 'rgba(248,113,113,0.08)',
                          border: '1px solid rgba(248,113,113,0.25)', borderRadius: 6,
                          cursor: 'pointer', color: '#f87171',
                        }}
                      >
                        <X size={12} />
                      </motion.button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </GlassCard>
        </Reveal>

        {/* ── منتجات الباركود المحلية ── */}
        <Reveal delay={0.19}>
          <GlassCard accent="#22d3ee" style={{ padding: '24px', marginBottom: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Barcode size={16} color="#22d3ee" />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                  منتجات الباركود المحلية ({communityFoods.length})
                </span>
              </div>
              <motion.button
                onClick={() => { if (showFoodForm) resetFoodForm(); setShowFoodForm(v => !v); }}
                whileTap={{ scale: 0.96 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                  background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.35)',
                  borderRadius: 8, color: '#22d3ee', fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
                  cursor: 'pointer', whiteSpace: 'nowrap',
                }}
              >
                <Plus size={13} /> منتج جديد
              </motion.button>
            </div>

            {/* فورم إضافة/تعديل */}
            {showFoodForm && (
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', gap: 8,
                marginBottom: 18, padding: 14, background: 'rgba(34,211,238,0.05)',
                border: '1px solid rgba(34,211,238,0.15)', borderRadius: 10,
              }}>
                <input
                  placeholder="الباركود" value={foodForm.barcode} disabled={!!editingBarcode}
                  onChange={e => setFoodForm(f => ({ ...f, barcode: e.target.value }))}
                  style={{ ...foodInputStyle, direction: 'ltr', textAlign: 'right', opacity: editingBarcode ? 0.6 : 1 }}
                />
                <input
                  placeholder="اسم المنتج" value={foodForm.name}
                  onChange={e => setFoodForm(f => ({ ...f, name: e.target.value }))}
                  style={foodInputStyle}
                />
                <input
                  placeholder="السعرات" type="number" value={foodForm.cal}
                  onChange={e => setFoodForm(f => ({ ...f, cal: e.target.value }))}
                  style={foodInputStyle}
                />
                <input
                  placeholder="بروتين (جم)" type="number" value={foodForm.protein}
                  onChange={e => setFoodForm(f => ({ ...f, protein: e.target.value }))}
                  style={foodInputStyle}
                />
                <input
                  placeholder="كارب (جم)" type="number" value={foodForm.carbs}
                  onChange={e => setFoodForm(f => ({ ...f, carbs: e.target.value }))}
                  style={foodInputStyle}
                />
                <input
                  placeholder="دهون (جم)" type="number" value={foodForm.fat}
                  onChange={e => setFoodForm(f => ({ ...f, fat: e.target.value }))}
                  style={foodInputStyle}
                />
                <input
                  placeholder="الكمية (مثلاً 100 جرام)" value={foodForm.serving}
                  onChange={e => setFoodForm(f => ({ ...f, serving: e.target.value }))}
                  style={foodInputStyle}
                />
                <motion.button
                  onClick={saveFoodEntry} disabled={savingFood} whileTap={{ scale: 0.96 }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px',
                    background: 'rgba(34,211,238,0.15)', border: '1px solid rgba(34,211,238,0.4)',
                    borderRadius: 8, color: '#22d3ee', fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
                    cursor: savingFood ? 'not-allowed' : 'pointer', opacity: savingFood ? 0.5 : 1,
                  }}
                >
                  {savingFood ? <RefreshCw size={13} /> : <Plus size={13} />}
                  {editingBarcode ? 'حفظ التعديل' : 'إضافة'}
                </motion.button>
              </div>
            )}

            {/* بحث */}
            <input
              placeholder="دوّر بالباركود أو الاسم..."
              value={foodSearch}
              onChange={e => setFoodSearch(e.target.value)}
              style={{
                width: '100%', padding: '9px 14px', marginBottom: 14, boxSizing: 'border-box',
                background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
                borderRadius: 8, color: 'var(--chalk)', fontFamily: 'var(--font-mono)',
                fontSize: '0.75rem', outline: 'none',
              }}
            />

            {/* لستة المنتجات */}
            {filteredFoods.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash)' }}>
                {communityFoods.length === 0 ? 'مفيش منتجات لسه — ضيف أول منتج محلي' : 'مفيش نتايج للبحث ده'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                {filteredFoods.map(f => (
                  <div key={f.barcode} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap',
                    padding: '10px 14px', background: 'rgba(34,211,238,0.05)',
                    border: '1px solid rgba(34,211,238,0.12)', borderRadius: 8,
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: '0.82rem', color: 'var(--chalk)' }}>{f.name}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--ash-light)', marginTop: 2, direction: 'ltr', textAlign: 'right' }}>
                        {f.barcode} · {f.cal} سعرة · {f.serving}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <motion.button
                        onClick={() => startEditFood(f)} whileTap={{ scale: 0.9 }}
                        style={{
                          width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)',
                          borderRadius: 6, color: 'var(--ash-light)', cursor: 'pointer',
                        }}
                      >
                        <Pencil size={12} />
                      </motion.button>
                      <motion.button
                        onClick={() => deleteFoodEntry(f.barcode)} disabled={deletingFoodBarcode === f.barcode} whileTap={{ scale: 0.9 }}
                        style={{
                          width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.25)',
                          borderRadius: 6, color: '#f87171', cursor: 'pointer',
                        }}
                      >
                        {deletingFoodBarcode === f.barcode ? <RefreshCw size={12} /> : <Trash2 size={12} />}
                      </motion.button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </Reveal>

        {/* ── Users Table ── */}
        <Reveal delay={0.2}>
          <GlassCard style={{ padding: '24px' }}>
            {/* table header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={16} color="var(--accent)" />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--chalk)', letterSpacing: '0.02em' }}>
                  المستخدمون ({filtered.length})
                </span>
              </div>

              {/* search */}
              <div style={{ position: 'relative' }}>
                <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--ash)' }} />
                <input
                  type="text"
                  placeholder="ابحث بالاسم أو الإيميل..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{
                    paddingLeft: 30, paddingRight: 12, paddingTop: 8, paddingBottom: 8,
                    background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)',
                    borderRadius: 8, color: 'var(--chalk)', fontFamily: 'var(--font-mono)',
                    fontSize: '0.72rem', outline: 'none', width: 220,
                  }}
                />
              </div>
            </div>

            {/* table */}
            <button
              type="button"
              onClick={() => setShowUsers(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                padding: '10px 14px', marginBottom: showUsers ? 8 : 0, background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--glass-border)', borderRadius: 8, cursor: 'pointer',
                color: 'var(--chalk)', fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
              }}
            >
              <span>عرض المستخدمين ({filtered.length})</span>
              <ChevronDown size={14} style={{ transform: showUsers ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            {showUsers && (
            loadingData ? (
              <div style={{ textAlign: 'center', padding: '40px 0', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--ash)' }}>
                جاري التحميل...
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--ash)' }}>
                مفيش نتائج
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['الاسم', 'الإيميل', 'الدور', 'تاريخ التسجيل', 'إجراءات'].map(h => (
                        <th key={h} style={{ textAlign: 'right', padding: '8px 12px', fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash)', letterSpacing: '0.02em', borderBottom: '1px solid rgba(255,255,255,0.06)', whiteSpace: 'nowrap' }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((u, i) => (
                      <motion.tr
                        key={u.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.03 }}
                        style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}
                      >
                        <td style={{ padding: '12px 12px', fontFamily: 'var(--font-body)', fontSize: '0.82rem', color: 'var(--chalk)', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 28, height: 28, borderRadius: '50%', background: u.role === 'admin' ? 'rgba(255,77,46,0.2)' : 'rgba(255,77,46,0.15)', border: `1px solid ${u.role === 'admin' ? 'rgba(255,77,46,0.4)' : 'rgba(255,77,46,0.25)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', color: u.role === 'admin' ? 'var(--accent)' : 'var(--accent)', fontFamily: 'var(--font-display)' }}>
                              {(u.name || u.email)?.[0]?.toUpperCase()}
                            </div>
                            {u.name || '—'}
                            {u.id === user.id && <span style={{ fontSize: '0.55rem', fontFamily: 'var(--font-mono)', color: 'var(--ash)', padding: '1px 5px', border: '1px solid var(--glass-border)', borderRadius: 3 }}>أنت</span>}
                          </div>
                        </td>
                        <td style={{ padding: '12px 12px', fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ash-light)', whiteSpace: 'nowrap' }}>{u.email}</td>
                        <td style={{ padding: '12px 12px' }}><RoleBadge role={u.role} /></td>
                        <td style={{ padding: '12px 12px', fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--ash)', whiteSpace: 'nowrap' }}>
                          {u.created_at ? new Date(u.created_at).toLocaleDateString('ar-EG') : '—'}
                        </td>
                        <td style={{ padding: '12px 12px' }}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {/* toggle role */}
                            <motion.button
                              onClick={() => toggleRole(u.id, u.role)}
                              disabled={togglingId === u.id || u.id === user.id}
                              whileTap={{ scale: 0.93 }}
                              title={u.role === 'admin' ? 'خفّض لـ user' : 'ارفع لـ admin'}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 4,
                                padding: '5px 10px',
                                background: u.role === 'admin' ? 'rgba(255,77,46,0.1)' : 'rgba(255,77,46,0.1)',
                                border: `1px solid ${u.role === 'admin' ? 'rgba(255,77,46,0.3)' : 'rgba(255,77,46,0.3)'}`,
                                borderRadius: 6, cursor: u.id === user.id ? 'not-allowed' : 'pointer',
                                color: u.role === 'admin' ? 'var(--accent)' : 'var(--accent)',
                                fontFamily: 'var(--font-mono)', fontSize: '0.6rem',
                                opacity: u.id === user.id ? 0.4 : 1,
                              }}
                            >
                              {togglingId === u.id ? <RefreshCw size={10} /> : u.role === 'admin' ? <UserX size={10} /> : <UserCheck size={10} />}
                              {u.role === 'admin' ? 'user' : 'admin'}
                            </motion.button>

                            {/* delete */}
                            <motion.button
                              onClick={() => deleteUser(u.id)}
                              disabled={deletingId === u.id || u.id === user.id}
                              whileTap={{ scale: 0.93 }}
                              title="حذف المستخدم"
                              style={{
                                display: 'flex', alignItems: 'center',
                                padding: '5px 8px',
                                background: 'rgba(248,113,113,0.08)',
                                border: '1px solid rgba(248,113,113,0.25)',
                                borderRadius: 6, cursor: u.id === user.id ? 'not-allowed' : 'pointer',
                                color: '#f87171', opacity: u.id === user.id ? 0.3 : 1,
                              }}
                            >
                              {deletingId === u.id ? <RefreshCw size={10} /> : <Trash2 size={10} />}
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </GlassCard>
        </Reveal>

        {/* ── Footer note ── */}
        <Reveal delay={0.3}>
          <p style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '0.6rem', color: 'var(--ash)', marginTop: 28, letterSpacing: '0.07em' }}>
            صفحة Admin — الوصول محدود على المستخدمين اللي عندهم role = admin في Supabase
          </p>
        </Reveal>

      </div>
    </>
  );
                        }
