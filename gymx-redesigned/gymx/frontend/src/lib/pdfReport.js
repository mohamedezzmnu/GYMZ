// تقرير التقدم PDF (GYMZ) — نسخة مصممة: صفحات A4 ثابتة، توزيع صفحات نضيف
// (مفيش بلوك بيتقص)، وترويسة/فوتر في كل صفحة.
// بيشتغل كله في المتصفح: بيانات المستخدم الحالي بس (نفس استعلامات التصدير)،
// مفيش إيميلات أو IDs أو أي معرّفات خاصة — الاسم الظاهر بس.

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
const ORANGE_DEEP = '#d93a05';
const INK = '#121215';
const INK_SOFT = '#3b3b42';
const GRAY = '#6e6e73';
const MUTED = '#9a9aa1';
const LINE = '#e9e6e2';
const SOFT = '#fff5f0';
const GREEN = '#1f9d68';

const AR = "'IBM Plex Sans Arabic', 'Cairo', Arial, sans-serif";
const NUM = "'Plus Jakarta Sans', 'IBM Plex Sans Arabic', Arial, sans-serif";

// A4 عند 96dpi
const PAGE_W = 794;
const PAGE_H = 1123;
const PAD = 40;
const FOOT_H = 52;
const BODY_H = PAGE_H - FOOT_H;

const fmtDay = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
};
const fmtShort = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}/${d.getMonth() + 1}`;
};
const round1 = (n) => Math.round(Number(n) * 10) / 10;

function el(tag, style, text) {
  const n = document.createElement(tag);
  if (style) Object.assign(n.style, style);
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

// ── أجزاء الواجهة ────────────────────────────────────────────
function sectionHead(title, meta) {
  const row = el('div', {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    margin: '16px 0 8px', paddingInlineStart: '10px',
    borderInlineStart: `4px solid ${ORANGE}`,
  });
  row.__keepWithNext = true;
  row.appendChild(el('div', { fontFamily: AR, fontSize: '15px', fontWeight: '700', color: INK }, title));
  if (meta) row.appendChild(el('div', { fontFamily: AR, fontSize: '10.5px', color: MUTED }, meta));
  return row;
}

function card(extra) {
  return el('div', Object.assign({
    background: '#ffffff', border: `1px solid ${LINE}`, borderRadius: '14px', padding: '12px 14px',
  }, extra || {}));
}

function emptyLine(text) {
  return el('div', { fontFamily: AR, fontSize: '11.5px', color: MUTED, padding: '2px 0' }, text);
}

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

// ── ترويسة الصفحة الأولى ─────────────────────────────────────
function heroBlock(data, memberSince) {
  const wrap = el('div', {
    position: 'relative', margin: `0 -${PAD}px 16px`, padding: '24px 40px 20px',
    background: '#0e0e11', color: '#ffffff', overflow: 'hidden',
  });

  const bg = el('canvas', { position: 'absolute', top: '0', left: '0', width: '100%', height: '100%' });
  bg.width = PAGE_W * 2;
  bg.height = 400;
  const bx = bg.getContext('2d');
  bx.fillStyle = '#0e0e11';
  bx.fillRect(0, 0, bg.width, bg.height);
  const glow = bx.createRadialGradient(bg.width * 0.16, -60, 20, bg.width * 0.16, -60, 620);
  glow.addColorStop(0, 'rgba(255,90,31,0.55)');
  glow.addColorStop(0.45, 'rgba(255,90,31,0.16)');
  glow.addColorStop(1, 'rgba(255,90,31,0)');
  bx.fillStyle = glow;
  bx.fillRect(0, 0, bg.width, bg.height);
  bx.strokeStyle = 'rgba(255,255,255,0.055)';
  bx.lineWidth = 2;
  for (let x = 0; x < bg.width; x += 72) {
    bx.beginPath(); bx.moveTo(x, 0); bx.lineTo(x, bg.height); bx.stroke();
  }
  wrap.appendChild(bg);

  const content = el('div', { position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' });

  const right = el('div');
  right.appendChild(el('div', {
    display: 'inline-block', fontFamily: AR, fontSize: '10.5px', fontWeight: '600', color: '#ffb08a',
    border: '1px solid rgba(255,90,31,0.55)', borderRadius: '999px', padding: '2px 10px', marginBottom: '9px',
  }, 'تقرير التقدّم'));
  right.appendChild(el('div', {
    fontFamily: AR, fontSize: '26px', fontWeight: '700', color: '#ffffff', lineHeight: '1.3',
  }, data.profile.name || 'مستخدم GYMZ'));
  const subParts = [`تاريخ التقرير: ${fmtDay(new Date().toISOString())}`];
  if (memberSince) subParts.push(`عضو منذ ${fmtDay(memberSince)}`);
  right.appendChild(el('div', {
    fontFamily: AR, fontSize: '11px', color: 'rgba(255,255,255,0.68)', marginTop: '6px',
  }, subParts.join('  ·  ')));

  const left = el('div', { textAlign: 'left' });
  const mark = el('div', { fontFamily: NUM, fontSize: '24px', fontWeight: '800', letterSpacing: '1.5px', color: '#ffffff', direction: 'ltr' });
  mark.appendChild(el('span', {}, 'GYMZ'));
  mark.appendChild(el('span', { color: ORANGE }, '.'));
  left.appendChild(mark);
  left.appendChild(el('div', {
    fontFamily: NUM, fontSize: '9px', letterSpacing: '2.4px', color: 'rgba(255,255,255,0.5)', marginTop: '2px', direction: 'ltr',
  }, 'PROGRESS REPORT'));

  content.appendChild(right);
  content.appendChild(left);
  wrap.appendChild(content);
  return wrap;
}

// ── ترويسة الصفحات التالية ──────────────────────────────────
function runningHead(name) {
  const row = el('div', {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    paddingBottom: '10px', marginBottom: '2px', borderBottom: `1px solid ${LINE}`,
  });
  row.appendChild(el('div', { fontFamily: AR, fontSize: '11.5px', fontWeight: '600', color: INK_SOFT }, `تقرير التقدّم · ${name}`));
  const mark = el('div', { fontFamily: NUM, fontSize: '12px', fontWeight: '800', letterSpacing: '1px', color: INK, direction: 'ltr' });
  mark.appendChild(el('span', {}, 'GYMZ'));
  mark.appendChild(el('span', { color: ORANGE }, '.'));
  row.appendChild(mark);
  return row;
}

// ── منحنى الوزن ─────────────────────────────────────────────
function drawWeightChart(weights, goal) {
  const W = 680;
  const H = 250;
  const cv = el('canvas', { width: `${W}px`, height: `${H}px`, display: 'block' });
  cv.width = W * 2;
  cv.height = H * 2;
  const ctx = cv.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  if (!weights.length) {
    ctx.fillStyle = MUTED; ctx.font = `14px ${AR}`; ctx.textAlign = 'center';
    ctx.fillText('لسه مفيش أوزان مسجلة', W / 2, H / 2);
    return cv;
  }

  const pts = [...weights].sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const vals = pts.map((p) => Number(p.weight));
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (goal !== null && goal !== undefined) { min = Math.min(min, Number(goal)); max = Math.max(max, Number(goal)); }
  if (min === max) { min -= 2; max += 2; }
  const span = max - min;
  min -= span * 0.18;
  max += span * 0.14;

  const padL = 50, padR = 16, padT = 20, padB = 32;
  const x = (i) => padL + (pts.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (pts.length - 1));
  const y = (v) => padT + (H - padT - padB) * (1 - (Number(v) - min) / (max - min));

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.fillStyle = MUTED;
  ctx.font = `10px ${NUM}`;
  ctx.textAlign = 'right';
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const v = min + ((max - min) * i) / steps;
    const yy = y(v);
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.fillText(`${round1(v)}`, padL - 8, yy + 3.5);
  }

  const area = ctx.createLinearGradient(0, padT, 0, H - padB);
  area.addColorStop(0, 'rgba(255,90,31,0.26)');
  area.addColorStop(1, 'rgba(255,90,31,0.02)');
  ctx.beginPath();
  ctx.moveTo(x(0), H - padB);
  pts.forEach((p, i) => ctx.lineTo(x(i), y(p.weight)));
  ctx.lineTo(x(pts.length - 1), H - padB);
  ctx.closePath();
  ctx.fillStyle = area;
  ctx.fill();

  if (goal !== null && goal !== undefined) {
    const gy = y(goal);
    ctx.strokeStyle = GREEN;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = GREEN;
    ctx.font = `10px ${AR}`;
    ctx.textAlign = 'left';
    ctx.fillText(`الهدف ${goal} كجم`, padL + 4, gy - 5);
  }

  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(x(i), y(p.weight)); else ctx.lineTo(x(i), y(p.weight)); });
  ctx.stroke();

  pts.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(x(i), y(p.weight), 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = ORANGE;
    ctx.stroke();
  });

  ctx.fillStyle = MUTED;
  ctx.font = `10px ${NUM}`;
  ctx.textAlign = 'center';
  const labelIdx = [...new Set([0, Math.floor((pts.length - 1) / 2), pts.length - 1])];
  labelIdx.forEach((i) => ctx.fillText(fmtShort(pts[i].logged_at), x(i), H - 10));
  return cv;
}

// ── بلوكات محتوى التقرير ─────────────────────────────────────
function kpiRow(data) {
  const ws = [...(data.weight_log || [])].sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const latest = ws[ws.length - 1] || null;
  const first = ws[0] || null;
  const goal = data.profile.goal_weight ?? null;
  const toGoal = latest && goal !== null ? round1(Number(latest.weight) - Number(goal)) : null;
  const change = latest && first ? round1(Number(latest.weight) - Number(first.weight)) : null;
  const sessions = data.workout_sessions || [];
  const done = sessions.filter((s) => s.done).length;

  const grid = el('div', { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '9px' });

  const box = (label, value, sub, accent) => {
    const b = card({ padding: '10px 13px' });
    b.appendChild(el('div', { fontFamily: AR, fontSize: '10px', color: GRAY }, label));
    // مهم: ممنوع letter-spacing على أي نص عربي — html2canvas بيرسم الحروف
    // واحدة واحدة لما يكون فيه letter-spacing، وده بيفصل الحروف ("ك ج م").
    // الرقم والوحدة في سبان منفصلين عشان الوحدة تطلع مظبوطة وبمقاس أنسب.
    const valueRow = el('div', {
      display: 'flex', alignItems: 'baseline', gap: '4px', marginTop: '4px',
      direction: 'rtl', whiteSpace: 'nowrap',
    });
    const unitMatch = /^(.*?)\s*(كجم)$/.exec(String(value));
    if (unitMatch) {
      valueRow.appendChild(el('span', {
        fontFamily: NUM, fontSize: '21px', fontWeight: '800', color: accent || INK, direction: 'ltr',
      }, unitMatch[1]));
      valueRow.appendChild(el('span', { fontFamily: AR, fontSize: '12px', fontWeight: '600', color: GRAY }, 'كجم'));
    } else {
      valueRow.appendChild(el('span', {
        fontFamily: AR, fontSize: '18px', fontWeight: '800', color: accent || INK,
      }, value));
    }
    b.appendChild(valueRow);
    b.appendChild(el('div', { fontFamily: AR, fontSize: '9.5px', color: MUTED, marginTop: '2px', minHeight: '13px' }, sub || ''));
    return b;
  };

  grid.appendChild(box('آخر وزن', latest ? `${latest.weight} كجم` : '-', latest ? fmtShort(latest.logged_at) : ''));
  grid.appendChild(box('الهدف', goal !== null ? `${goal} كجم` : 'مش محدد', toGoal === null ? '' : toGoal <= 0 ? 'وصلت للهدف' : `فاضل ${toGoal} كجم`));
  grid.appendChild(box(
    'التغيير من البداية',
    change === null ? '-' : change === 0 ? 'ثابت' : change < 0 ? `${Math.abs(change)} كجم` : `${change} كجم`,
    change === null ? '' : change < 0 ? 'نازل' : change > 0 ? 'زائد' : '',
    change !== null && change < 0 ? GREEN : INK
  ));
  grid.appendChild(box('جلسات مكتملة', `${done}`, sessions.length ? `من ${sessions.length} جلسة` : 'لسه مفيش جلسات'));
  return grid;
}

function weightSection(data) {
  const ws = [...(data.weight_log || [])].sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  const goal = data.profile.goal_weight ?? null;
  const blocks = [];
  const vals = ws.map((p) => Number(p.weight));
  const meta = ws.length ? `${round1(Math.min(...vals))} – ${round1(Math.max(...vals))} كجم · ${ws.length} قراءة` : null;
  blocks.push(sectionHead('الوزن', meta));

  const c = card({ padding: '10px 14px 6px' });
  c.appendChild(drawWeightChart(ws, goal));
  blocks.push(c);

  if (ws.length) {
    const hist = card({ padding: '10px 14px' });
    hist.appendChild(el('div', { fontFamily: AR, fontSize: '11px', fontWeight: '700', color: INK, marginBottom: '4px' }, 'آخر القراءات'));
    const tbl = el('table', { width: '100%', borderCollapse: 'collapse', fontFamily: AR, fontSize: '10.5px' });
    [...ws].slice(-4).reverse().forEach((r, i) => {
      const tr = el('tr', { borderTop: i === 0 ? 'none' : `1px solid ${LINE}` });
      tr.appendChild(el('td', { padding: '4px 2px', color: INK_SOFT }, fmtDay(r.logged_at)));
      tr.appendChild(el('td', {
        padding: '4px 2px', color: INK, fontWeight: '700', textAlign: 'left',
        direction: 'ltr', fontFamily: NUM, fontSize: '10.5px',
      }, `${r.weight} kg`));
      tbl.appendChild(tr);
    });
    hist.appendChild(tbl);
    blocks.push(hist);
  }
  return blocks;
}

function measurementsSection(data) {
  const blocks = [];
  const latestByKind = {};
  [...(data.measurements || [])]
    .sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at))
    .forEach((m) => { latestByKind[m.kind] = m; });
  const rows = Object.entries(latestByKind);
  blocks.push(sectionHead('قياسات الجسم', rows.length ? `${rows.length} قياس` : null));
  const c = card({ padding: '8px 14px' });
  if (!rows.length) {
    c.appendChild(emptyLine('لسه مفيش قياسات مسجلة'));
    blocks.push(c);
    return blocks;
  }
  const maxVal = Math.max(...rows.map(([, m]) => Number(m.value_cm) || 0));
  rows.forEach(([kind, m], i) => {
    const row = el('div', {
      display: 'flex', alignItems: 'center', gap: '10px',
      padding: '5px 0', borderTop: i === 0 ? 'none' : `1px solid ${LINE}`,
    });
    row.appendChild(el('div', { fontFamily: AR, fontSize: '11px', color: INK_SOFT, width: '86px' }, MEAS_LABELS[kind] || kind));
    const track = el('div', { flex: '1', height: '6px', background: '#f2efec', borderRadius: '999px', position: 'relative', overflow: 'hidden' });
    const pct = maxVal > 0 ? Math.max(6, Math.round((Number(m.value_cm) / maxVal) * 100)) : 0;
    track.appendChild(el('div', {
      position: 'absolute', top: '0', right: '0', height: '100%', width: `${pct}%`,
      background: `linear-gradient(90deg, ${ORANGE}, ${ORANGE_DEEP})`, borderRadius: '999px',
    }));
    row.appendChild(track);
    row.appendChild(el('div', {
      fontFamily: NUM, fontSize: '11px', fontWeight: '700', color: ORANGE, width: '54px',
      textAlign: 'left', direction: 'ltr',
    }, `${m.value_cm} cm`));
    row.appendChild(el('div', { fontFamily: AR, fontSize: '9.5px', color: MUTED, width: '84px', textAlign: 'left' }, fmtShort(m.measured_at)));
    c.appendChild(row);
  });
  blocks.push(c);
  return blocks;
}

function programSection(data) {
  const blocks = [];
  const progs = data.user_programs || [];
  blocks.push(sectionHead(progs.length > 1 ? 'البرامج' : 'البرنامج'));
  if (!progs.length) {
    const c = card();
    c.appendChild(emptyLine('مش مشترك في برنامج دلوقتي'));
    blocks.push(c);
    return blocks;
  }
  progs.forEach((p) => {
    const content = findProgramContent(p);
    const c = card({ marginBottom: '8px' });
    const titleRow = el('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' });
    titleRow.appendChild(el('div', { fontFamily: AR, fontSize: '14px', fontWeight: '700', color: INK }, content?.title || p.program_title_ar || p.program_title));
    const metaBits = [];
    if (p.level) metaBits.push(LEVEL_AR[p.level] || p.level);
    if (p.days_per_week) metaBits.push(`${p.days_per_week} أيام`);
    if (p.progress) metaBits.push(`تقدم ${p.progress}%`);
    if (metaBits.length) {
      const metaLine = el('div', { fontFamily: AR, fontSize: '10.5px', color: GRAY, direction: 'rtl' });
      metaLine.appendChild(el('span', { color: ORANGE, fontWeight: '700' }, metaBits[0]));
      metaBits.slice(1).forEach((bit) => {
        metaLine.appendChild(el('span', { color: LINE, margin: '0 6px' }, '|'));
        metaLine.appendChild(el('span', {}, bit));
      });
      titleRow.appendChild(metaLine);
    }
    c.appendChild(titleRow);
    if (content?.subtitle) {
      c.appendChild(el('div', { fontFamily: NUM, fontSize: '10px', color: MUTED, marginTop: '2px', direction: 'ltr', textAlign: 'right' }, content.subtitle));
    }
    if (content?.schedule) c.appendChild(el('div', { fontFamily: AR, fontSize: '10.5px', color: GRAY, marginTop: '5px' }, `الجدول: ${content.schedule}`));
    blocks.push(c);

    (content?.days_detail || []).forEach((d) => {
      const dayCard = card({ padding: '9px 12px', marginBottom: '6px' });
      dayCard.appendChild(el('div', { fontFamily: AR, fontSize: '11px', fontWeight: '700', color: ORANGE, marginBottom: '3px' }, d.day));
      const exLine = (ex) => {
        const line = el('div', { display: 'flex', gap: '5px', padding: '1px 0' });
        line.appendChild(el('span', { color: ORANGE, fontSize: '8px', lineHeight: '1.9' }, '•'));
        line.appendChild(el('span', { fontFamily: AR, fontSize: '9.5px', color: INK_SOFT, lineHeight: '1.6' }, `${ex.name} — ${ex.detail}`));
        return line;
      };
      const half = Math.ceil(d.exercises.length / 2);
      const grid = el('div', { display: 'flex', gap: '14px' });
      const colR = el('div', { flex: '1' });
      const colL = el('div', { flex: '1' });
      d.exercises.slice(0, half).forEach((ex) => colR.appendChild(exLine(ex)));
      d.exercises.slice(half).forEach((ex) => colL.appendChild(exLine(ex)));
      grid.appendChild(colR);
      grid.appendChild(colL);
      dayCard.appendChild(grid);
      blocks.push(dayCard);
    });
  });
  return blocks;
}

function sessionsSection(data) {
  const blocks = [];
  const sess = [...(data.workout_sessions || [])].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const done = sess.filter((s) => s.done).length;
  blocks.push(sectionHead('جلسات التمرين', sess.length ? `${done} مكتملة من ${sess.length}` : null));
  const c = card({ padding: '8px 14px' });
  if (!sess.length) {
    c.appendChild(emptyLine('لسه مفيش جلسات مسجلة'));
    blocks.push(c);
    return blocks;
  }
  const hasDur = sess.some((s) => s.duration_min);
  const tbl = el('table', { width: '100%', borderCollapse: 'collapse', fontFamily: AR, fontSize: '10.5px' });
  [...sess].slice(-8).reverse().forEach((s, i) => {
    const tr = el('tr', { borderTop: i === 0 ? 'none' : `1px solid ${LINE}` });
    tr.appendChild(el('td', { padding: '5px 2px', color: INK_SOFT, width: '110px' }, fmtDay(s.created_at)));
    tr.appendChild(el('td', { padding: '5px 2px', color: GRAY }, s.day_label || '-'));
    if (hasDur) tr.appendChild(el('td', { padding: '5px 2px', color: GRAY, fontFamily: NUM, fontSize: '10px', direction: 'ltr', textAlign: 'right', width: '64px' }, s.duration_min ? `${s.duration_min} min` : '-'));
    const pillCell = el('td', { padding: '5px 2px', textAlign: 'left', width: '70px' });
    const statusBox = el('span', { display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' });
    statusBox.appendChild(el('span', {
      display: 'inline-block', width: '5px', height: '5px', borderRadius: '999px',
      background: s.done ? GREEN : MUTED,
    }));
    statusBox.appendChild(el('span', {
      fontFamily: AR, fontSize: '9.5px', fontWeight: '600', color: s.done ? GREEN : GRAY,
    }, s.done ? 'مكتملة' : 'اتسجلت'));
    pillCell.appendChild(statusBox);
    tr.appendChild(pillCell);
    tbl.appendChild(tr);
  });
  c.appendChild(tbl);
  blocks.push(c);
  return blocks;
}

function achievementsSection(data) {
  const blocks = [];
  const earned = (data.user_achievements || []).filter((a) => ACHIEVEMENT_LABELS[a.achievement_key]);
  blocks.push(sectionHead('الإنجازات', earned.length ? `${earned.length} إنجاز` : null));
  const c = card({ padding: '10px 14px' });
  if (!earned.length) {
    c.appendChild(emptyLine('لسه مفيش إنجازات — أول جلسة كاملة هتفتح أول واحد'));
  } else {
    const wrap = el('div', { display: 'flex', flexWrap: 'wrap', gap: '7px' });
    earned.forEach((a) => {
      const chip = el('span', {
        fontFamily: AR, fontSize: '10px', color: INK_SOFT, border: `1px solid ${LINE}`, borderRadius: '999px',
        padding: '4px 11px', background: SOFT, display: 'inline-block', whiteSpace: 'nowrap',
      });
      const dot = el('span', {
        display: 'inline-block', width: '6px', height: '6px', borderRadius: '999px',
        background: ORANGE, marginInlineEnd: '6px', verticalAlign: 'middle',
      });
      chip.appendChild(dot);
      chip.appendChild(el('span', { verticalAlign: 'middle' }, `${ACHIEVEMENT_LABELS[a.achievement_key]} · ${fmtShort(a.earned_at)}`));
      wrap.appendChild(chip);
    });
    c.appendChild(wrap);
  }
  blocks.push(c);
  return blocks;
}

// ── هيكل الصفحة والفوتر ─────────────────────────────────────
function pageShell(pageNo) {
  const root = el('div', {
    position: 'relative', width: `${PAGE_W}px`, height: `${PAGE_H}px`, background: '#ffffff',
    color: INK, direction: 'rtl', overflow: 'hidden', fontFamily: AR,
  });
  const body = el('div', {
    position: 'absolute', top: '0', left: '0', width: `${PAGE_W}px`, height: `${BODY_H}px`,
    padding: `0 ${PAD}px`, overflow: 'hidden', boxSizing: 'border-box',
  });
  const foot = el('div', {
    position: 'absolute', bottom: '0', left: '0', width: `${PAGE_W}px`, height: `${FOOT_H}px`,
    padding: `0 ${PAD}px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    borderTop: `1px solid ${LINE}`, boxSizing: 'border-box', background: '#ffffff',
  });
  foot.appendChild(el('div', { fontFamily: AR, fontSize: '9px', color: MUTED },
    'التقرير ده فيه بيانات شخصية — شاركه بس مع اللي تثق فيهم.'));
  const num = el('div', { fontFamily: NUM, fontSize: '9px', color: MUTED, direction: 'ltr' }, `${pageNo}`);
  foot.appendChild(num);
  root.appendChild(body);
  root.appendChild(foot);
  return { root, body, num };
}

// ── توزيع البلوكات على صفحات A4 ─────────────────────────────
// بنحط كل البلوكات في عمود واحد، نقيس كل بلوك مرة واحدة، وبعدين نوزّعهم
// على صفحات بارتفاع ثابت. البلوك اللي مش هيلاقي مكان بينزل الصفحة اللي بعدها
// كامل، وعنوان القسم بينزل مع الكارت بتاعه.
function layoutPages(blocks, makeRunningHead) {
  const flow = el('div', {
    position: 'absolute', left: '-10000px', top: '0', width: `${PAGE_W}px`,
    padding: `0 ${PAD}px`, boxSizing: 'border-box', direction: 'rtl', fontFamily: AR, background: '#ffffff',
  });
  document.body.appendChild(flow);

  const measured = [];
  blocks.forEach((b) => {
    if (b && b.__pageBreak) { measured.push({ pageBreak: true }); return; }
    flow.appendChild(b);
    measured.push({ block: b, top: b.offsetTop, height: b.offsetHeight });
  });

  let headH = 0;
  if (makeRunningHead) {
    const probe = makeRunningHead();
    flow.appendChild(probe);
    headH = probe.offsetHeight;
    flow.removeChild(probe);
  }

  const pages = [];
  let current = [];
  let pageStart = 0;
  let pageNo = 0;

  const flush = () => { pages.push(current); current = []; pageNo += 1; };

  measured.forEach((m) => {
    if (m.pageBreak) { if (current.length) flush(); return; }
    const capacity = BODY_H - (pageNo > 0 ? headH : 0) - 4;
    if (current.length && m.top + m.height - pageStart > capacity) {
      const carry = [];
      while (current.length && current[current.length - 1].block.__keepWithNext) carry.unshift(current.pop());
      flush();
      current = carry;
      pageStart = carry.length ? carry[0].top : m.top;
    } else if (!current.length) {
      pageStart = m.top;
    }
    current.push(m);
  });
  if (current.length) flush();
  if (!pages.length) pages.push([]);

  flow.remove();

  return pages.map((entries, i) => {
    const p = pageShell(i + 1);
    if (i > 0 && makeRunningHead) p.body.appendChild(makeRunningHead());
    entries.forEach((e) => p.body.appendChild(e.block));
    p.num.textContent = `${i + 1} / ${pages.length}`;
    return p.root;
  });
}

// ── بناء التقرير كامل ───────────────────────────────────────
function buildReportPages(data, memberSince) {
  const name = data.profile.name || 'مستخدم GYMZ';
  const blocks = [];
  blocks.push(heroBlock(data, memberSince));
  blocks.push(kpiRow(data));
  weightSection(data).forEach((b) => blocks.push(b));
  measurementsSection(data).forEach((b) => blocks.push(b));
  programSection(data).forEach((b) => blocks.push(b));
  sessionsSection(data).forEach((b) => blocks.push(b));
  achievementsSection(data).forEach((b) => blocks.push(b));
  return layoutPages(blocks, () => runningHead(name));
}

// ── التوليد والتنزيل ───────────────────────────────────────
export async function generatePdfReport(supabase, user) {
  if (!user?.id) throw new Error('not_logged_in');
  const env = await buildExportData(supabase, user);
  const data = env.data;
  const { data: userRow } = await supabase.from('users').select('created_at').eq('id', user.id).maybeSingle();

  if (document.fonts?.ready) {
    try { await document.fonts.ready; } catch (e) { /* الخطوط مش حرجة */ }
  }

  const holder = el('div', { position: 'absolute', left: '-10000px', top: '0' });
  const pages = buildReportPages(data, userRow?.created_at || null);
  pages.forEach((p) => holder.appendChild(p));
  document.body.appendChild(holder);

  try {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
    const pdf = new jsPDF('p', 'mm', 'a4');
    pdf.setProperties({ title: 'GYMZ - تقرير التقدّم', subject: 'تقرير تقدّم', author: 'GYMZ' });

    for (let i = 0; i < pages.length; i++) {
      const canvas = await html2canvas(pages[i], {
        scale: 3, backgroundColor: '#ffffff', logging: false, useCORS: true,
        windowWidth: PAGE_W, windowHeight: PAGE_H,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      if (i > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
    }

    const day = new Date().toISOString().slice(0, 10);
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
    holder.remove();
  }
}
