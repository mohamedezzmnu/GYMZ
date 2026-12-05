// رسم الوزن — Recharts، بيتحمّل بشكل منفصل (dynamic) على الداشبورد بس،
// عشان باقي الموقع ميدفعش تمنه في أول تحميل.
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts';

const VOLT = '#FF5A1F';
const ASH = '#A9A9B1';

function ChartTip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div
      style={{
        background: 'rgba(16, 16, 20, 0.96)',
        border: '1px solid var(--glass-border)',
        borderRadius: 10,
        padding: '8px 12px',
        fontFamily: 'var(--font-body)',
        direction: 'rtl',
        textAlign: 'right',
      }}
    >
      <div style={{ fontSize: '0.65rem', color: 'var(--ash)', marginBottom: 2 }}>{p.label}</div>
      <div style={{ fontSize: '0.95rem', color: 'var(--chalk)', fontWeight: 700 }}>
        {p.w} <span style={{ fontSize: '0.7rem', color: 'var(--ash-light)' }}>كجم</span>
      </div>
    </div>
  );
}

export default function WeightChart({ data, goal }) {
  const entries = (data || [])
    .map((d) => ({ w: Number(d.weight), at: d.logged_at }))
    .filter((d) => !Number.isNaN(d.w))
    .reverse();
  if (entries.length < 2) return null;

  const goalNum = goal != null && !Number.isNaN(Number(goal)) ? Number(goal) : null;
  const rows = entries.map((e) => ({
    w: e.w,
    label: new Date(e.at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }),
  }));

  const nums = rows.map((r) => r.w).concat(goalNum != null ? [goalNum] : []);
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  // هامش ثابت حوالين القيم عشان الرسم يبان رسم حتى لو الوزن ثابت
  const pad = Math.max(0.8, (hi - lo) * 0.35);
  const domain = [Number((lo - pad).toFixed(1)), Number((hi + pad).toFixed(1))];

  return (
    <div style={{ marginTop: 10, marginBottom: 8, width: '100%' }}>
      <div dir="ltr" style={{ width: '100%', height: 170 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 14, right: 10, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={VOLT} stopOpacity={0.30} />
              <stop offset="100%" stopColor={VOLT} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" stroke="rgba(255,255,255,0.07)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: ASH, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={44}
          />
          <YAxis
            domain={domain}
            tick={{ fill: ASH, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip content={<ChartTip />} cursor={{ stroke: 'rgba(255,90,31,0.35)' }} />
          {goalNum != null && (
            <ReferenceLine y={goalNum} stroke="#4ade80" strokeDasharray="6 5" strokeWidth={1.5} />
          )}
          <Area
            type="monotone"
            dataKey="w"
            stroke={VOLT}
            strokeWidth={2.5}
            fill="url(#wgrad)"
            dot={{ r: 3, fill: VOLT, strokeWidth: 0 }}
            activeDot={{ r: 5, fill: VOLT, stroke: '#0a0a0a', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      </div>

      {/* المفتاح تحت الرسم بدل ما الليبل يزحم المحور */}
      {goalNum != null && (
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6,
            marginTop: 2, fontSize: '0.62rem', color: '#4ade80', fontFamily: 'var(--font-body)',
          }}
        >
          <span style={{ width: 18, borderTop: '1.5px dashed #4ade80', display: 'inline-block' }} />
          هدفك {goalNum} كجم
        </div>
      )}
    </div>
  );
}
