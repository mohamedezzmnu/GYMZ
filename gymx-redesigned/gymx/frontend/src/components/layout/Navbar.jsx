import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutGrid, Dumbbell, Calculator, Apple,
  LayoutDashboard, User, LogOut,
  Menu, X, Home, Zap, ChevronDown, Bell, Trash2, CheckCheck,
} from 'lucide-react';
import { useLang } from '../../context/LangContext';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import toast from 'react-hot-toast';
import { getInitials } from '../../lib/initials';
import { Glass } from 'glisse';

const MotionLink = motion(Link);

const notifActionStyle = {
  background: 'none',
  border: '1px solid var(--glass-border)',
  borderRadius: 'var(--radius-sm)',
  color: 'var(--chalk)',
  cursor: 'pointer',
  fontFamily: 'var(--font-body)',
  fontSize: '0.75rem',
  minHeight: 32,
  padding: '4px 8px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};

export default function Navbar() {
  const { lang, toggleLang, isRTL } = useLang();
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const ar = lang === 'ar';

  const [mobileOpen, setMobileOpen]     = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen]         = useState(false);
  const notifRef = useRef(null);
  const bellRef = useRef(null);
  const wasNotifOpen = useRef(false);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      return;
    }

    let active = true;
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (active && data) setNotifications(data);
      });

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => setNotifications(prev => [payload.new, ...prev])
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Close on outside press (mouse or touch) and on Escape.
  useEffect(() => {
    if (!notifOpen) return;
    const onPress = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        if (bellRef.current) bellRef.current.focus();
      }
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  const markAllRead = async () => {
    if (!user?.id) return;
    setNotifications(prev => (prev.some(n => !n.is_read) ? prev.map(n => ({ ...n, is_read: true })) : prev));
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
  };

  // Notifications stay marked as unread while the panel is open, and become read when it closes.
  useEffect(() => {
    if (notifOpen) {
      wasNotifOpen.current = true;
      return;
    }
    if (!wasNotifOpen.current) return;
    wasNotifOpen.current = false;
    markAllRead();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifOpen]);

  const toggleNotifPanel = () => setNotifOpen(o => !o);

  // Delete notifications the user already read. Rolls back if the database refuses.
  const deleteNotifications = async (items) => {
    if (!user?.id || items.length === 0) return;
    const ids = items.map(n => n.id);
    setNotifications(prev => prev.filter(n => !ids.includes(n.id)));
    const { data, error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', user.id)
      .in('id', ids)
      .select('id');
    const deleted = new Set((data || []).map(r => r.id));
    const failed = error ? items : items.filter(n => !deleted.has(n.id));
    if (failed.length > 0) {
      setNotifications(prev =>
        [...prev, ...failed].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      );
      toast.error(ar ? 'ما قدرناش نمسح الإشعار، جرب تاني' : 'Could not delete the notification, try again');
    }
  };

  useEffect(() => {
    const fn = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
    setNotifOpen(false);
  }, [router.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const fn = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [mobileOpen]);

  const isActive = (href) => router.pathname === href || router.pathname.startsWith(href + '/');

  const publicLinks = [
    { href: '/programs',  label: ar ? 'البرامج'   : 'Programs',    icon: LayoutGrid },
    { href: '/exercises', label: ar ? 'التمارين'  : 'Exercises',   icon: Dumbbell   },
    { href: '/tools',     label: ar ? 'الحاسبات'  : 'Calculators', icon: Calculator },
    { href: '/nutrition', label: ar ? 'التغذية'   : 'Nutrition',   icon: Apple      },
  ];

  const privateLinks = [
    { href: '/dashboard', label: ar ? 'صفحتي' : 'Dashboard', icon: LayoutDashboard },
    { href: '/workout',   label: ar ? 'جلستي'   : 'Workout',   icon: Zap            },
  ];

  const desktopNavLinks = user
    ? [...publicLinks, { href: '/dashboard', label: ar ? 'صفحتي' : 'Dashboard' }]
    : publicLinks;

  const bottomLinks = user ? [
    { href: '/',          label: ar ? 'الرئيسية' : 'Home',      icon: Home            },
    { href: '/programs',  label: ar ? 'البرامج'  : 'Programs',  icon: LayoutGrid      },
    { href: '/dashboard', label: ar ? 'صفحتي'  : 'Dashboard', icon: LayoutDashboard },
    { href: '/workout',   label: ar ? 'جلستي'    : 'Workout',   icon: Zap             },
    { href: '/profile',   label: ar ? 'حسابي'    : 'Profile',   icon: User            },
  ] : [
    { href: '/',          label: ar ? 'الرئيسية' : 'Home',      icon: Home       },
    { href: '/programs',  label: ar ? 'البرامج'  : 'Programs',  icon: LayoutGrid },
    { href: '/exercises', label: ar ? 'التمارين' : 'Exercises', icon: Dumbbell   },
    { href: '/tools',     label: ar ? 'الحاسبات' : 'Calcs',     icon: Calculator },
    { href: '/nutrition', label: ar ? 'التغذية'  : 'Nutrition', icon: Apple      },
  ];

  const userName    = user?.name || user?.email?.split('@')[0] || '';
  // نفس شكل أفاتار البروفايل: أول حرفين في دايرة
  const userInitial = getInitials(userName, 'GZ');

  return (
    <>
      <header
        className="gymz-topbar"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          width: '100%',
          height: 56,
          background: 'transparent',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 20px',
          gap: 20,
          direction: isRTL ? 'rtl' : 'ltr',
        }}
      >
        <Glass variant="regular" style={{ position: 'absolute', inset: 0, zIndex: -1, borderRadius: 0, '--lg-glass': 'rgba(14, 14, 17, 0.55)', '--lg-rim-shine': '0.55', }} />
        {/* LOGO */}
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', flexShrink: 0 }}>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.3rem',
              fontWeight: 800,
              color: 'var(--chalk)',
              letterSpacing: '0.02em',
            }}
          >
            GYMZ
          </span>
        </Link>

        {/* PUBLIC LINKS — desktop */}
        <nav style={{ display: 'flex', gap: 2, flex: 1, justifyContent: 'center' }} className="desktop-nav">
          {desktopNavLinks.map(({ href, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.88rem',
                  fontWeight: active ? 700 : 600,
                  letterSpacing: isRTL ? 0 : '0.06em',
                  color: active ? 'var(--volt)' : 'var(--ash)',
                  padding: '6px 14px',
                  borderBottom: active ? '2px solid var(--volt)' : '2px solid transparent',
                  transition: 'color 0.15s, border-color 0.15s',
                  textDecoration: 'none',
                }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.color = 'var(--chalk)';
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.color = 'var(--ash)';
                }}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* RIGHT */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {/* language toggle hidden until English covers every page (tools/exercises/programs are Arabic-only) */}

          {/* لسه بنقرا الجلسة — من غير ما نورّي حالة مش مسجل دخول */}
          {loading && (
            <div aria-hidden="true" style={{ width: 148, height: 30, borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)' }} />
          )}

          {/* NOT LOGGED IN */}
          {!loading && !user && (
            <>
              <Link href="/login">
                <motion.button
                  whileTap={{ scale: 0.92 }}
                  transition={{ duration: 0.12 }}
                  style={{
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--glass-border)',
                    color: 'var(--chalk)',
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-sm)',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    letterSpacing: isRTL ? 0 : '0.05em',
                    cursor: 'pointer',
                  }}
                >
                  {ar ? 'دخول' : 'LOGIN'}
                </motion.button>
              </Link>
              <Link href="/register">
                <button className="btn btn-primary" style={{ padding: '6px 18px', fontSize: '0.84rem' }}>
                  {ar ? 'سجّل ببلاش' : 'START FREE'}
                </button>
              </Link>
            </>
          )}

          {/* NOTIFICATIONS */}
          {user && (
            <div ref={notifRef} style={{ position: 'relative' }}>
              <motion.button
                ref={bellRef}
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={{ duration: 0.12 }}
                onClick={toggleNotifPanel}
                aria-label={
                  ar
                    ? (unreadCount > 0 ? `الإشعارات، ${unreadCount} غير مقروء` : 'الإشعارات')
                    : (unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications')
                }
                aria-expanded={notifOpen}
                aria-controls="notif-panel"
                style={{
                  position: 'relative',
                  background: 'var(--glass-bg)',
                  border: notifOpen ? '1px solid var(--glass-border-hover)' : '1px solid var(--glass-border)',
                  color: 'var(--ash)',
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell size={17} color={notifOpen ? 'var(--volt)' : 'var(--ash)'} />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: -3,
                      right: isRTL ? 'auto' : -3,
                      left: isRTL ? -3 : 'auto',
                      minWidth: 15,
                      height: 15,
                      padding: '0 3px',
                      borderRadius: 8,
                      background: 'var(--volt)',
                      color: '#fff',
                      fontSize: '0.55rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '2px solid var(--bg)',
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </motion.button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="gymz-glass-popover"
                    id="notif-panel"
                    role="region"
                    aria-label={ar ? 'الإشعارات' : 'Notifications'}
                    style={{
                      position: 'fixed',
                      top: 64,
                      left: isRTL ? 20 : 'auto',
                      right: isRTL ? 'auto' : 20,
                      width: 'calc(100% - 40px)',
                      maxWidth: 320,
                      background: 'rgba(16, 16, 20, 0.90)',
                      backdropFilter: 'blur(18px)',
                      WebkitBackdropFilter: 'blur(18px)',
                      border: '1px solid var(--glass-border)',
                      borderTop: '2px solid var(--volt)',
                      borderRadius: 'var(--radius-md)',
                      maxHeight: 360,
                      overflowY: 'auto',
                      zIndex: 200,
                      direction: isRTL ? 'rtl' : 'ltr',
                    }}
                  >
                    <div
                      style={{
                        padding: '8px 14px',
                        borderBottom: '1px solid var(--glass-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.75rem',
                          letterSpacing: '0.08em',
                          color: 'var(--ash)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {ar ? 'الإشعارات' : 'Notifications'}
                      </span>
                      <span style={{ display: 'flex', gap: 4 }}>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            style={notifActionStyle}
                          >
                            <CheckCheck size={14} aria-hidden="true" />
                            {ar ? 'علّم الكل مقروء' : 'Mark all read'}
                          </button>
                        )}
                        {notifications.some(n => n.is_read) && (
                          <button
                            type="button"
                            onClick={() => deleteNotifications(notifications.filter(n => n.is_read))}
                            style={notifActionStyle}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            {ar ? 'امسح المقروء' : 'Clear read'}
                          </button>
                        )}
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <div
                        style={{
                          padding: '24px 14px',
                          textAlign: 'center',
                          fontSize: '0.85rem',
                          color: 'var(--ash)',
                          fontFamily: 'var(--font-body)',
                        }}
                      >
                        {ar ? 'مفيش إشعارات لسه' : 'No notifications yet'}
                      </div>
                    ) : (
                      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                        {notifications.map(n => (
                          <li
                            key={n.id}
                            style={{
                              padding: '10px 14px',
                              borderBottom: '1px solid rgba(255,255,255,0.05)',
                              background: n.is_read ? 'transparent' : 'var(--volt-dim)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 8,
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--chalk)', marginBottom: 2 }}>
                                {n.title}
                              </div>
                              {n.body && (
                                <div style={{ fontSize: '0.8rem', color: 'var(--ash-light)', lineHeight: 1.6 }}>
                                  {n.body}
                                </div>
                              )}
                              <div style={{ fontSize: '0.72rem', color: 'var(--ash)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                                {new Date(n.created_at).toLocaleDateString(ar ? 'ar-EG' : 'en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                            {n.is_read && (
                              <button
                                type="button"
                                onClick={() => deleteNotifications([n])}
                                aria-label={ar ? `امسح الإشعار: ${n.title}` : `Delete notification: ${n.title}`}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--ash)',
                                  cursor: 'pointer',
                                  width: 44,
                                  height: 44,
                                  marginTop: -8,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* LOGGED IN — user dropdown */}
          {user && (
            <div ref={userMenuRef} style={{ position: 'relative' }}>
              <motion.button
                whileTap={{ scale: 0.92 }}
                transition={{ duration: 0.12 }}
                onClick={() => setUserMenuOpen(o => !o)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'var(--glass-bg)',
                  border: userMenuOpen ? '1px solid var(--glass-border-hover)' : '1px solid var(--glass-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '4px 12px 4px 8px',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 26,
                    height: 26,
                    background: 'var(--volt)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: '0.72rem',
                    color: '#fff',
                    borderRadius: '50%',
                  }}
                >
                  {userInitial}
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    letterSpacing: isRTL ? 0 : '0.04em',
                    color: 'var(--chalk)',
                    maxWidth: 80,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {userName}
                </span>
                <ChevronDown
                  size={12}
                  color="var(--ash)"
                  style={{ transform: userMenuOpen ? 'rotate(180deg)' : 'rotate(0)', transition: '0.2s' }}
                />
              </motion.button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.15 }}
                    className="gymz-glass-popover"
                    style={{
                      position: 'absolute',
                      top: 42,
                      right: isRTL ? 'auto' : 0,
                      left: isRTL ? 0 : 'auto',
                      background: 'rgba(16, 16, 20, 0.92)',
                      backdropFilter: 'blur(18px)',
                      WebkitBackdropFilter: 'blur(18px)',
                      border: '1px solid var(--glass-border)',
                      borderTop: '2px solid var(--volt)',
                      borderRadius: 'var(--radius-md)',
                      padding: 6,
                      minWidth: 185,
                      zIndex: 200,
                    }}
                  >
                    <div style={{ padding: '8px 12px 10px', borderBottom: '1px solid var(--glass-border)', marginBottom: 4 }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--chalk)' }}>
                        {userName}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ash)', marginTop: 2 }}>{user?.email}</div>
                      {user?.role === 'admin' && (
                        <div
                          style={{
                            display: 'inline-block',
                            background: 'var(--volt-dim)',
                            border: '1px solid var(--volt)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '1px 8px',
                            fontSize: '0.65rem',
                            color: 'var(--volt)',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 700,
                            marginTop: 5,
                          }}
                        >
                          ADMIN
                        </div>
                      )}
                    </div>

                    {[
                      { href: '/profile',   icon: User,            label: ar ? 'حسابي'    : 'My Profile'   },
                      { href: '/dashboard', icon: LayoutDashboard, label: ar ? 'صفحتي'  : 'Dashboard'    },
                      { href: '/workout',   icon: Zap,             label: ar ? 'جلستي'    : 'My Workout'   },
                      ...(user?.role === 'admin' ? [{ href: '/admin', icon: LayoutGrid, label: ar ? 'الأدمن' : 'Admin Panel' }] : []),
                    ].map(({ href, icon: Icon, label }) => {
                      const active = isActive(href);
                      return (
                        <Link key={href} href={href}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '8px 12px',
                              borderRadius: 'var(--radius-sm)',
                              color: active ? 'var(--volt)' : 'var(--ash)',
                              background: active ? 'var(--volt-dim)' : 'transparent',
                              fontFamily: 'var(--font-display)',
                              fontWeight: 600,
                              fontSize: '0.85rem',
                              cursor: 'pointer',
                              transition: 'all 0.12s',
                            }}
                            onMouseEnter={(e) => {
                              if (!active) {
                                e.currentTarget.style.color = 'var(--chalk)';
                                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!active) {
                                e.currentTarget.style.color = 'var(--ash)';
                                e.currentTarget.style.background = 'transparent';
                              }
                            }}
                          >
                            <Icon size={15} /> {label}
                          </div>
                        </Link>
                      );
                    })}

                    <div style={{ borderTop: '1px solid var(--glass-border)', marginTop: 4, paddingTop: 4 }}>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        transition={{ duration: 0.12 }}
                        onClick={async () => {
                          await logout();
                          router.push('/');
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-sm)',
                          color: '#EF4444',
                          background: 'transparent',
                          border: 'none',
                          fontFamily: 'var(--font-display)',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                          transition: 'background 0.12s',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'rgba(239,68,68,0.10)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <LogOut size={15} /> {ar ? 'خروج' : 'LOGOUT'}
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* mobile menu btn */}
          <motion.button
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.12 }}
            onClick={() => setMobileOpen(o => !o)}
            className="mobile-menu-btn"
            aria-label={mobileOpen ? (ar ? 'إغلاق القايمة' : 'Close menu') : (ar ? 'فتح القايمة' : 'Open menu')}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            style={{
              background: 'var(--glass-bg)',
              border: '1px solid var(--glass-border)',
              color: 'var(--chalk)',
              width: 44,
              height: 44,
              borderRadius: 'var(--radius-sm)',
              display: 'none',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {mobileOpen ? <X size={17} /> : <Menu size={17} />}
          </motion.button>
        </div>
      </header>

      {/* MOBILE DROPDOWN */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="gymz-glass-popover"
            id="mobile-menu"
            style={{
              position: 'fixed',
              top: 56,
              left: 0,
              right: 0,
              zIndex: 101,
              width: '100%',
              maxHeight: 'calc(100vh - 56px - 76px - env(safe-area-inset-bottom))',
              overflowY: 'auto',
              background: 'rgba(16, 16, 20, 0.92)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              borderBottom: '1px solid var(--glass-border)',
              borderTop: '2px solid var(--volt)',
              padding: '12px 16px 16px',
              direction: isRTL ? 'rtl' : 'ltr',
            }}
          >
            {[...publicLinks, ...(user ? privateLinks : [])].map(({ href, label, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 12px',
                      marginBottom: 2,
                      borderRadius: 'var(--radius-sm)',
                      background: active ? 'var(--volt-dim)' : 'transparent',
                      color: active ? 'var(--volt-bright)' : '#E6E6EA',
                      fontFamily: 'var(--font-display)',
                      fontWeight: active ? 700 : 600,
                      fontSize: '0.98rem',
                    }}
                  >
                    <Icon size={18} /> {label}
                  </div>
                </Link>
              );
            })}
            {!user && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <Link href="/login" style={{ flex: 1 }}>
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    transition={{ duration: 0.12 }}
                    style={{
                      width: '100%',
                      padding: '10px',
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--glass-border)',
                      color: 'var(--chalk)',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {ar ? 'دخول' : 'LOGIN'}
                  </motion.button>
                </Link>
                <Link href="/register" style={{ flex: 1 }}>
                  <button className="btn btn-primary" style={{ width: '100%', padding: '10px', fontSize: '0.9rem' }}>
                    {ar ? 'سجّل ببلاش' : 'START FREE'}
                  </button>
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM NAV */}
      <nav
        style={{
          display: 'none',
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          background: 'rgba(6, 6, 8, 0.92)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderTop: '1px solid rgba(255, 255, 255, 0.14)',
          padding: '8px 8px calc(8px + env(safe-area-inset-bottom))',
          direction: isRTL ? 'rtl' : 'ltr',
        }}
        className={`bottom-nav${mobileOpen ? ' bottom-nav-hidden' : ''}`}
      >
        {bottomLinks.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <MotionLink
              key={href}
              href={href}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 600, damping: 30 }}
              aria-current={active ? 'page' : undefined}
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '6px 2px 4px',
                WebkitTapHighlightColor: 'transparent',
                textDecoration: 'none',
                position: 'relative',
              }}
            >
              {active && (
                <motion.span
                  layoutId="bottom-tab-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.9 }}
                  style={{
                    position: 'absolute',
                    inset: '0 4px',
                    borderRadius: 18,
                    background: 'linear-gradient(160deg, rgba(255,255,255,0.16) 0%, rgba(255,90,31,0.20) 55%, rgba(255,90,31,0.10) 100%)',
                    backdropFilter: 'blur(14px) saturate(180%)',
                    WebkitBackdropFilter: 'blur(14px) saturate(180%)',
                    border: '1px solid rgba(255,255,255,0.18)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -6px 12px rgba(255,90,31,0.12), 0 6px 18px rgba(255,90,31,0.18)',
                    zIndex: 0,
                    pointerEvents: 'none',
                  }}
                />
              )}
              <Icon size={20} color={active ? 'var(--volt)' : 'var(--ash-light)'} strokeWidth={active ? 2.4 : 1.8} style={{ position: 'relative', zIndex: 1 }} />
              <span
                className="truncate-1"
                style={{
                  position: 'relative', zIndex: 1, maxWidth: '100%',
                  fontSize: '0.75rem',
                  color: active ? 'var(--volt)' : 'var(--ash-light)',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: active ? 800 : 700,
                  letterSpacing: isRTL ? 0 : '0.04em',
                  textTransform: isRTL ? 'none' : 'uppercase',
                }}
              >
                {label}
              </span>
            </MotionLink>
          );
        })}
      </nav>

      <style>{`
        .desktop-nav { display: flex !important; }
        .mobile-menu-btn { display: none !important; }
        .bottom-nav { display: none !important; }
        @media (max-width: 768px) {
          .desktop-nav { display: none !important; }
          .mobile-menu-btn { display: flex !important; }
          .bottom-nav { display: flex !important; }
        }
        .bottom-nav.bottom-nav-hidden { display: none !important; }
        @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
          .gymz-topbar { background: var(--bg) !important; }
          .gymz-glass-popover { background: var(--carbon) !important; }
          .bottom-nav { background: var(--bg) !important; }
        }
      `}</style>
    </>
  );
}
