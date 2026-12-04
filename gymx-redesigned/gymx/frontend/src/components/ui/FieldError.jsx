import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle } from 'lucide-react';

// رسالة خطأ تحت الحقل: بتظهر بحركة خفيفة وبتختفي لما القيمة تتصحح
export function FieldError({ error }) {
  return (
    <AnimatePresence initial={false}>
      {error?.message ? (
        <motion.p
          key="err"
          role="alert"
          initial={{ opacity: 0, y: -4, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -4, height: 0 }}
          transition={{ duration: 0.18 }}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, margin: '6px 2px 0',
            fontSize: '0.72rem', lineHeight: 1.4, color: '#ff8a5c',
            fontFamily: 'var(--font-body)', overflow: 'hidden',
          }}
        >
          <AlertCircle size={13} style={{ flexShrink: 0 }} />
          {error.message}
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

// قاعدة رقم بين min و max. messages: { required, range }
export function numberRule({ min, max, required, range }) {
  return {
    validate: (v) => {
      if (v === '' || v == null) return required;
      const n = parseFloat(v);
      if (Number.isNaN(n)) return required;
      if (n < min || n > max) return range;
      return true;
    },
  };
}
