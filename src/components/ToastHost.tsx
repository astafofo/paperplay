import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Palette, X } from 'lucide-react';
import { NOTICE_EVENT } from '../lib/store';
import type { UnlockNotice } from '../lib/types';
import { audioEngine } from '../lib/audio';

interface QueuedNotice extends UnlockNotice {
  key: number;
}

export function ToastHost() {
  const [toasts, setToasts] = useState<QueuedNotice[]>([]);

  useEffect(() => {
    let counter = 0;
    const timers = new Set<number>();
    const onNotice = (event: Event) => {
      const detail = (event as CustomEvent<UnlockNotice>).detail;
      if (!detail || !detail.title) return;
      counter += 1;
      const item: QueuedNotice = { ...detail, key: Date.now() + counter };
      setToasts((prev) => [...prev.slice(-2), item]);
      audioEngine.playSfx('toast');
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.key !== item.key));
        timers.delete(timer);
      }, 5200);
      timers.add(timer);
    };
    window.addEventListener(NOTICE_EVENT, onNotice);
    return () => {
      window.removeEventListener(NOTICE_EVENT, onNotice);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.key}
            className="toast"
            style={{ ['--toast-accent' as string]: toast.type === 'theme' ? 'var(--c-honey)' : 'var(--c-coral)' }}
            initial={{ opacity: 0, x: 24, rotate: 1.5 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            role="status"
          >
            <span className="toast__icon" aria-hidden="true">
              {toast.type === 'theme' ? <Palette size={17} /> : <Award size={17} />}
            </span>
            <div>
              <div className="eyebrow eyebrow--plain" style={{ fontSize: '0.62rem', marginBottom: 2 }}>
                {toast.type === 'theme' ? 'New paper stock' : 'Achievement pressed'}
              </div>
              <div className="toast__title">{toast.title}</div>
              <div className="toast__body">{toast.description}</div>
            </div>
            <button
              type="button"
              className="toast__close"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((t) => t.key !== toast.key))}
            >
              <X size={15} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
