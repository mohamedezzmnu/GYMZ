import { useEffect, useRef, useState } from 'react';
import { animate, useInView } from 'motion/react';

// رقم بيعدّ من الصفر لقيمته أول ما يظهر على الشاشة
export default function CountUp({ value, decimals = 0, duration = 0.9 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const target = Number(value);
  const valid = Number.isFinite(target);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || !valid) return undefined;
    const controls = animate(0, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(v),
    });
    return () => controls.stop();
  }, [inView, valid, target, duration]);

  return <span ref={ref}>{valid ? display.toFixed(decimals) : value}</span>;
}
