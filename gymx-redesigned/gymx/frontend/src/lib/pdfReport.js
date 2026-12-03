// تقرير التقدم PDF (GYMZ): تقرير نضيف وجاهز يتعرض على كابتن أو صاحب.
// بيشتغل كله في المتصفح: بيانات المستخدم الحالي بس (نفس استعلامات التصدير)،
// مفيش إيميلات أو IDs أو أي معرّفات خاصة — الاسم الظاهر بس.
// الرسم بيتعمل على canvas عشان يطلع مظبوط جوه الـ PDF.

import { buildExportData } from './dataTransfer';
import { PROGRAMS } from '../data/programs';

const ACHIEVEMENT_LABELS = {
  first_workout: 'أول تمرين',
  streak_7: '7 أيام متتالية',
  sessions_10: '10 جلسات',
  sessions_30: '30 جلسة',
  full_session: 'أكملت جلسة كاملة',
  sessions_50: 'محترف (50 جلسة)',
};

const MEAS_LABELS = {
  waist: 'محيط البطن',
  chest: 'الصدر',
  arm: 'الدراع',
  hips: 'الورك',
  thigh: 'الفخذ',
  shoulders: 'الأكتاف',
};

const LEVEL_AR = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' };

const ORANGE = '#ff5a1f';
const INK = '#1a1a1a';
const GRAY = '#6b6b6b';
const LINE = '#e8e8e8';

const fmtDay = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
};
const fmtShort = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}/${d.getMonth() + 1}`;
};

function el(tag, style, text) {
  const n = document.createElement(tag);
  if (style) Object.assign(n.style, style);
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

const sectionTitle = (txt) =>
  el('h2', {
    fontSize: '17px', fontWeight: '800', color: INK, margin: '26px 0 10px',
    paddingInlineStart: '10px', borderInlineStart: `4px solid ${ORANGE}`,
  }, txt);

const card = () =>
  el('div', {
    background: '#ffffff', border: `1px solid ${LINE}`, borderRadius: '12px', padding: '14px 16px',
  });

function findProgramContent(row) {
  return (
    PROGRAMS.find(
      (p) =>
        p.subtitle === row.program_title ||
        p.title === row.program_title ||
        p.title === row.program_title_ar ||
        p.subtitle === row.program_title_ar
    ) || null
  );
}

// ── رسم منحنى الوزن + خط الهدف على canvas ──────────────────
function drawWeightChart(weights, goal) {
  const W = 706;
  const H = 250;
  const cv = el('canvas', { width: `${W}px`, height: `${H}px`, display: 'block', margin: '6px auto 0' });
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  if (!weights.length) {
    ctx.fillStyle = GRAY; ctx.font = '16px Cairo, Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('لسه مفيش أوزان مسجلة', W / 2, H / 2);
    return cv;
  }

  const pts = [...weights].sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const vals = pts.map((p) => Number(p.weight));
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (goal !== null && goal !== undefined) { min = Math.min(min, goal); max = Math.max(max, goal); }
  if (min === max) { min -= 2; max += 2; }
  const padL = 46, padR = 16, padT = 18, padB = 30;
  const x = (i) => padL + (pts.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (pts.length - 1));
  const y = (v) => padT + (H - padT - padB) * (1 - (v - min) / (max - min));

  // شبكة + أرقام المحور
  ctx.strokeStyle = LINE; ctx.fillStyle = GRAY; ctx.font = '11px Cairo, Arial, sans-serif'; ctx.textAlign = 'left';
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const v = min + ((max - min) * i) / steps;
    const yy = y(v);
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.fillText(`${Math.round(v * 10) / 10}`, 6, yy + 4);
  }

  // خط الهدف
  if (goal !== null && goal !== undefined) {
    ctx.strokeStyle = '#22a06b'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(padL, y(goal)); ctx.lineTo(W - padR, y(goal)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#22a06b'; ctx.textAlign = 'right';
    ctx.fillText(`الهدف ${goal}`, W - padR, y(goal) - 6);
  }

  // المنحنى
  ctx.strokeStyle = ORANGE; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(x(i), y(p.weight)); else ctx.lineTo(x(i), y(p.weight)); });
  ctx.stroke();
  ctx.fillStyle = ORANGE;
  pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(x(i), y(p.weight), 3.4, 0, Math.PI * 2); ctx.fill(); });

  // تواريخ أول ونص وآخر نقطة
  ctx.fillStyle = GRAY; ctx.textAlign = 'center'; ctx.font = '11px Cairo, Arial, sans-serif';
  const labelIdx = [...new Set([0, Math.floor((pts.length - 1) / 2), pts.length - 1])];
  labelIdx.forEach((i) => ctx.fillText(fmtShort(pts[i].logged_at), x(i), H - 8));
  return cv;
}

// ── بناء صفحة التقرير ──────────────────────────────────────
function buildReportNode(data, memberSince) {
  const root = el('div', {
    position: 'absolute', left: '-10000px', top: '0', width: '794px',
    background: '#ffffff', color: INK, direction: 'rtl', padding: '0 0 24px',
  });

  // الترويسة
  const header = el('div', {
    background: `linear-gradient(135deg, ${ORANGE}, #e0440e)`, color: '#ffffff',
    padding: '22px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  });
  const hRight = el('div');
  hRight.appendChild(el('div', { fontSize: '22px', fontWeight: '800' }, 'تقرير التقدّم'));
  hRight.appendChild(el('div', { fontSize: '13px', opacity: '0.95', marginTop: '4px' }, data.profile.name || 'مستخدم GYMZ'));
  hRight.appendChild(el('div', { fontSize: '11px', opacity: '0.85', marginTop: '2px' }, `تاريخ التقرير: ${fmtDay(new Date().toISOString())}`));
  header.appendChild(hRight);
  header.appendChild(el('div', { fontSize: '26px', fontWeight: '900', letterSpacing: '1px', direction: 'ltr' }, 'GYMZ.'));
  root.appendChild(header);

  const body = el('div', { padding: '4px 32px 0' });
  root.appendChild(body);

  // ── الوزن: الحالي مقابل الهدف ──
  const ws = [...(data.weight_log || [])].sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const latest = ws[ws.length - 1] || null;
  const first = ws[0] || null;
  const goal = data.profile.goal_weight ?? null;
  const toGoal = latest && goal !== null ? Math.round((Number(latest.weight) - goal) * 10) / 10 : null;
  const change = latest && first ? Math.round((Number(latest.weight) - Number(first.weight)) * 10) / 10 : null;

  body.appendChild(sectionTitle('الوزن'));
  const statsGrid = el('div', { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' });
  const statBox = (label, value, sub) => {
    const b = card();
    b.style.padding = '10px 12px';
    b.appendChild(el('div', { fontSize: '10.5px', color: GRAY }, label));
    b.appendChild(el('div', { fontSize: '19px', fontWeight: '800', color: INK, marginTop: '3px' }, value));
    if (sub) b.appendChild(el('div', { fontSize: '10.5px', color: GRAY, marginTop: '2px' }, sub));
    return b;
  };
  statsGrid.appendChild(statBox('آخر وزن', latest ? `${latest.weight} كجم` : '-', latest ? fmtDay(latest.logged_at) : ''));
  statsGrid.appendChild(statBox('الهدف', goal !== null ? `${goal} كجم` : 'مش محدد', ''));
  statsGrid.appendChild(statBox(
    'المتبقي للهدف',
    toGoal === null ? '-' : toGoal <= 0 ? 'وصل للهدف 🎉' : `${toGoal} كجم`,
    ''
  ));
  statsGrid.appendChild(statBox(
    'التغيير منذ البداية',
    change === null ? '-' : change === 0 ? 'ثابت' : change < 0 ? `نزل ${Math.abs(change)} كجم` : `زاد ${change} كجم`,
    first ? `منذ ${fmtDay(first.logged_at)}` : ''
  ));
  body.appendChild(statsGrid);

  const chartCard = card();
  chartCard.style.marginTop = '10px';
  chartCard.appendChild(drawWeightChart(ws, goal));
  body.appendChild(chartCard);

  if (ws.length) {
    const hist = card();
    hist.style.marginTop = '10px';
    hist.appendChild(el('div', { fontSize: '12.5px', fontWeight: '700', color: INK, marginBottom: '6px' }, 'سجل الأوزان'));
    const tbl = el('table', { width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' });
    [...ws].slice(-12).reverse().forEach((r, i) => {
      const tr = el('tr', { borderTop: i === 0 ? 'none' : `1px solid ${LINE}` });
      const td1 = el('td', { padding: '5px 2px', color: INK }, fmtDay(r.logged_at));
      const td2 = el('td', { padding: '5px 2px', color: INK, fontWeight: '700', textAlign: 'left', direction: 'ltr' }, `${r.weight} kg`);
      tr.appendChild(td1); tr.appendChild(td2); tbl.appendChild(tr);
    });
    hist.appendChild(tbl);
    body.appendChild(hist);
  }

  // ── القياسات ──
  body.appendChild(sectionTitle('قياسات الجسم'));
  const measCard = card();
  const latestByKind = {};
  [...(data.measurements || [])]
    .sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at))
    .forEach((m) => { latestByKind[m.kind] = m; });
  const measRows = Object.entries(latestByKind);
  if (!measRows.length) {
    measCard.appendChild(el('div', { fontSize: '12px', color: GRAY }, 'لسه مفيش قياسات مسجلة'));
  } else {
    const tbl = el('table', { width: '100%', borderCollapse: 'collapse', fontSize: '12px' });
    measRows.forEach(([kind, m], i) => {
      const tr = el('tr', { borderTop: i === 0 ? 'none' : `1px solid ${LINE}` });
      tr.appendChild(el('td', { padding: '6px 2px', color: INK }, MEAS_LABELS[kind] || kind));
      const v = el('td', { padding: '6px 2px', fontWeight: '700', color: ORANGE, textAlign: 'left', direction: 'ltr' }, `${m.value_cm} cm`);
      tr.appendChild(v);
      tr.appendChild(el('td', { padding: '6px 2px', color: GRAY, fontSize: '11px', width: '150px' }, fmtDay(m.measured_at)));
      tbl.appendChild(tr);
    });
    measCard.appendChild(tbl);
  }
  body.appendChild(measCard);

  // ── البرامج ──
  body.appendChild(sectionTitle(data.user_programs?.length > 1 ? 'البرامج' : 'البرنامج الحالي'));
  if (!data.user_programs?.length) {
    const c = card();
    c.appendChild(el('div', { fontSize: '12px', color: GRAY }, 'مش مشترك في برنامج دلوقتي'));
    body.appendChild(c);
  }
  (data.user_programs || []).forEach((p) => {
    const content = findProgramContent(p);
    const c = card();
    c.style.marginBottom = '10px';
    const titleRow = el('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' });
    titleRow.appendChild(el('div', { fontSize: '15px', fontWeight: '800', color: INK }, content?.title || p.program_title_ar || p.program_title));
    const badges = el('div', { display: 'flex', gap: '6px' });
    const badge = (txt) => el('span', {
      fontSize: '10.5px', color: ORANGE, border: `1px solid ${ORANGE}`, borderRadius: '20px', padding: '2px 9px',
    }, txt);
    badges.appendChild(badge(LEVEL_AR[p.level] || p.level || '-'));
    badges.appendChild(badge(`${p.days_per_week} أيام/أسبوع`));
    if (p.progress) badges.appendChild(badge(`تقدم ${p.progress}%`));
    titleRow.appendChild(badges);
    c.appendChild(titleRow);
    if (content?.subtitle) c.appendChild(el('div', { fontSize: '11px', color: GRAY, marginTop: '2px', direction: 'ltr', textAlign: 'right' }, content.subtitle));
    if (content?.schedule) c.appendChild(el('div', { fontSize: '11.5px', color: GRAY, marginTop: '6px' }, `الجدول: ${content.schedule}`));
    if (content?.description) c.appendChild(el('div', { fontSize: '11.5px', color: INK, marginTop: '6px', lineHeight: '1.7' }, content.description));
    (content?.days_detail || []).forEach((d) => {
      c.appendChild(el('div', { fontSize: '12px', fontWeight: '700', color: ORANGE, margin: '12px 0 4px' }, d.day));
      d.exercises.forEach((ex) => {
        const line = el('div', { fontSize: '11px', color: INK, padding: '2.5px 0', display: 'flex', gap: '6px' });
        line.appendChild(el('span', { color: ORANGE }, '•'));
        line.appendChild(el('span', {}, `${ex.name} — ${ex.detail}`));
        c.appendChild(line);
      });
    });
    body.appendChild(c);
  });

  // ── الجلسات ──
  body.appendChild(sectionTitle('جلسات التمرين'));
  const sess = [...(data.workout_sessions || [])].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const doneCount = sess.filter((s) => s.done).length;
  const sessCard = card();
  const countsRow = el('div', { display: 'flex', gap: '18px', fontSize: '12.5px', marginBottom: sess.length ? '8px' : '0' });
  countsRow.appendChild(el('span', {}, `إجمالي الجلسات: ${sess.length}`));
  countsRow.appendChild(el('span', { color: '#22a06b', fontWeight: '700' }, `مكتملة: ${doneCount}`));
  sessCard.appendChild(countsRow);
  if (sess.length) {
    const tbl = el('table', { width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' });
    [...sess].slice(-10).reverse().forEach((s, i) => {
      const tr = el('tr', { borderTop: i === 0 ? 'none' : `1px solid ${LINE}` });
      tr.appendChild(el('td', { padding: '5px 2px', color: INK }, fmtDay(s.created_at)));
      tr.appendChild(el('td', { padding: '5px 2px', color: GRAY }, s.day_label || '-'));
      tr.appendChild(el('td', { padding: '5px 2px', color: GRAY }, s.program_title || '-'));
      tr.appendChild(el('td', { padding: '5px 2px', fontWeight: '700', color: s.done ? '#22a06b' : GRAY }, s.done ? 'مكتملة' : 'اتسجلت'));
      tbl.appendChild(tr);
    });
    sessCard.appendChild(tbl);
  } else {
    sessCard.appendChild(el('div', { fontSize: '12px', color: GRAY }, 'لسه مفيش جلسات مسجلة'));
  }
  body.appendChild(sessCard);

  // ── الإنجازات ──
  body.appendChild(sectionTitle('الإنجازات'));
  const achCard = card();
  const earned = (data.user_achievements || []).filter((a) => ACHIEVEMENT_LABELS[a.achievement_key]);
  if (!earned.length) {
    achCard.appendChild(el('div', { fontSize: '12px', color: GRAY }, 'لسه مفيش إنجازات — أول جلسة كاملة هتفتح أول واحد'));
  } else {
    const wrap = el('div', { display: 'flex', flexWrap: 'wrap', gap: '8px' });
    earned.forEach((a) => {
      const chip = el('span', {
        fontSize: '11.5px', color: INK, border: `1px solid ${LINE}`, borderRadius: '20px',
        padding: '5px 12px', background: '#fafafa',
      }, `🏆 ${ACHIEVEMENT_LABELS[a.achievement_key]} • ${fmtDay(a.earned_at)}`);
      wrap.appendChild(chip);
    });
    achCard.appendChild(wrap);
  }
  body.appendChild(achCard);

  // ── معلومات الحساب + فوتر ──
  const meta = el('div', { marginTop: '26px', paddingTop: '12px', borderTop: `1px solid ${LINE}`, fontSize: '10.5px', color: GRAY, display: 'flex', justifyContent: 'space-between' });
  meta.appendChild(el('span', {}, memberSince ? `عضو في GYMZ منذ ${fmtDay(memberSince)}` : 'عضو في GYMZ'));
  meta.appendChild(el('span', { direction: 'ltr' }, 'gymez.vercel.app'));
  body.appendChild(meta);
  body.appendChild(el('div', { fontSize: '10px', color: GRAY, marginTop: '6px' }, 'التقرير ده فيه بيانات شخصية — شاركه بس مع اللي تثق فيهم.'));

  return root;
}

// ── التوليد والتنزيل ───────────────────────────────────────
export async function generatePdfReport(supabase, user) {
  if (!user?.id) throw new Error('not_logged_in');
  const env = await buildExportData(supabase, user);
  const data = env.data;
  const { data: userRow } = await supabase.from('users').select('created_at').eq('id', user.id).single();

  const node = buildReportNode(data, userRow?.created_at || null);
  document.body.appendChild(node);
  try {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff', logging: false });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = 210;
    const pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    let left = imgH;
    let pos = 0;
    pdf.addImage(imgData, 'PNG', 0, pos, pageW, imgH);
    left -= pageH;
    while (left > 0) {
      pos = left - imgH;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, pos, pageW, imgH);
      left -= pageH;
    }
    const day = new Date().toISOString().slice(0, 10);
    // نفس طريقة تنزيل ملف JSON المجرّبة: رابط blob على عنصر جوه الصفحة
    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymez-report-${day}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } finally {
    node.remove();
  }
}
