// Skeleton loading placeholders — بلوكات رمادية بتاخد شكل الكروت لحد ما الداتا توصل
// نفس هوية GYMZ (أسود/برتقالي) ومحترمة إعداد تقليل الحركة في النظام.

export function Sk({ w = '100%', h = 14, r = 8, style = {} }) {
  return <div className="sk" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function SkCard({ h = 120, r = 16, style = {} }) {
  return <div className="sk sk-card" style={{ width: '100%', height: h, borderRadius: r, ...style }} />;
}

function Shell({ children }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 5,
        background: 'var(--bg)',
        overflow: 'hidden',
        padding: '96px 20px 90px',
      }}
      aria-busy="true"
      aria-live="polite"
    >
      <div style={{ maxWidth: 960, margin: '0 auto' }}>{children}</div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <Shell>
      <Sk w={110} h={12} />
      <Sk w="58%" h={28} r={10} style={{ marginTop: 16 }} />
      <Sk w="38%" h={12} style={{ marginTop: 12 }} />

      <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
        <SkCard h={64} r={14} style={{ flex: 1 }} />
        <SkCard h={64} r={14} style={{ flex: 1 }} />
        <SkCard h={64} r={14} style={{ flex: 1 }} />
      </div>

      <SkCard h={132} r={18} style={{ marginTop: 18 }} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, marginTop: 18 }}>
        <SkCard h={230} r={18} />
        <SkCard h={230} r={18} />
      </div>

      <div style={{ marginTop: 18 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <Sk w={40} h={40} r={10} />
            <div style={{ flex: 1 }}>
              <Sk w="45%" h={12} />
              <Sk w="70%" h={10} style={{ marginTop: 8 }} />
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function WorkoutSkeleton() {
  return (
    <Shell>
      <Sk w={120} h={12} />
      <Sk w="52%" h={26} r={10} style={{ marginTop: 16 }} />
      <SkCard h={96} r={18} style={{ marginTop: 20 }} />
      <SkCard h={150} r={18} style={{ marginTop: 14 }} />
      <SkCard h={150} r={18} style={{ marginTop: 14 }} />
      <SkCard h={150} r={18} style={{ marginTop: 14 }} />
    </Shell>
  );
}
