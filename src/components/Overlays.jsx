import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button } from './ui';

/** Keeps Tab inside `ref`, closes on Esc and returns focus to the opener. */
function useFocusTrap(open, ref, onClose) {
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    const node = ref.current;
    const focusables = () =>
      node?.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])') || [];
    requestAnimationFrame(() => (node?.querySelector('[data-autofocus]') || focusables()[0])?.focus());
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const f = [...focusables()];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) (e.preventDefault(), f[f.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) (e.preventDefault(), f[0].focus());
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [open, ref, onClose]);
}

/** Slides in from the right; the page behind stays visible. */
export function SidePanel({ open, onClose, title, width = 440, children, footer }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useFocusTrap(open, ref, onClose);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-charcoal/20 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className="fixed inset-y-0 right-0 z-50 flex max-w-full flex-col bg-card shadow-panel"
            style={{ width }}
            initial={reduce ? { opacity: 0 } : { x: width }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: width }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="min-w-0 flex-1">{typeof title === 'string' ? <h2 className="text-lg font-semibold">{title}</h2> : title}</div>
              <button onClick={onClose} aria-label="Close panel" className="flex h-10 w-10 items-center justify-center rounded text-ink-muted hover:bg-sunk hover:text-ink">
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto">{children}</div>
            {footer && <footer className="border-t border-line bg-sunk/60 p-4">{footer}</footer>}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* ---------- Confirm dialog (one host, promise API) ---------- */
const ConfirmCtx = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const ref = useRef(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const close = useCallback(
    (v) => {
      state?.resolve(v);
      setState(null);
    },
    [state]
  );
  useFocusTrap(!!state, ref, () => close(false));

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {state && (
          <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-charcoal/35 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              ref={ref}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              className="w-full max-w-md rounded border border-line bg-card p-6 shadow-lift"
              initial={{ y: 16, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            >
              <h2 id="confirm-title" className="font-serif text-xl font-semibold">
                {state.title}
              </h2>
              {state.body && <p className="mt-2 text-ink-2">{state.body}</p>}
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => close(false)} data-autofocus>
                  {state.cancelText || 'Go back'}
                </Button>
                <Button variant={state.tone === 'critical' ? 'critical' : 'primary'} onClick={() => close(true)}>
                  {state.confirmText || 'Confirm'}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmCtx.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmCtx);
