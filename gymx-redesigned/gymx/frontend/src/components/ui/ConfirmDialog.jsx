import { useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';

// بديل confirm() الأصلي: بعض متصفحات التطبيقات (تليجرام/واتساب) بتحجب النوافذ الأصلية.
// الاستخدام: const { confirm, dialog } = useConfirm(); ... if (!(await confirm('...'))) return; ... {dialog}
export function useConfirm() {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(
    (message, opts = {}) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setState({ message, ok: opts.ok || 'تمام', cancel: opts.cancel || 'إلغاء' });
      }),
    []
  );

  const close = (value) => {
    if (resolver.current) resolver.current(value);
    resolver.current = null;
    setState(null);
  };

  const dialog =
    state && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => close(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 10000, display: 'flex',
              alignItems: 'center', justifyContent: 'center', padding: 20,
              background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%', maxWidth: 380, direction: 'rtl', textAlign: 'right',
                background: '#111', border: '1px solid rgba(255, 90, 31, 0.35)',
                borderRadius: 16, padding: '22px 20px',
              }}
            >
              <div style={{ color: 'var(--chalk, #fff)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.98rem', lineHeight: 1.7, marginBottom: 18 }}>
                {state.message}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-primary" style={{ flex: 1, padding: '11px 14px' }} onClick={() => close(true)}>
                  {state.ok}
                </button>
                <button type="button" className="btn btn-ghost" style={{ flex: 1, padding: '11px 14px' }} onClick={() => close(false)}>
                  {state.cancel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return { confirm, dialog };
}
