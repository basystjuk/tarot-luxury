'use client';

/**
 * The one window for the site's dialogs (booking, quick contact).
 *
 * On phones it rises from the bottom edge, where the thumb is; from 640px it
 * stands in the middle. The heading is centred: an optional small line above,
 * the title, an optional line under it and a short gold rule. Escape, a tap on
 * the shade and the cross close it. The page behind does not scroll, Tab stays
 * inside, and focus goes back to the button that opened it.
 */

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/hooks/useLanguage';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Small spaced capitals above the title. */
  eyebrow?: ReactNode;
  /** One or two lines under the title. */
  subtitle?: ReactNode;
  /** "md" for a few links, "lg" for a form. */
  size?: 'md' | 'lg';
  children: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ open, onClose, title, eyebrow, subtitle, size = 'md', children }: ModalProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[#1C1512]/70 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={cn(
              'relative z-10 flex w-full flex-col overflow-hidden bg-[#FDFBF7] shadow-[0_-8px_40px_rgba(28,21,18,0.25)] outline-none sm:shadow-2xl',
              'max-h-[92dvh] rounded-t-[1.75rem] sm:max-h-[88dvh] sm:rounded-[1.75rem]',
              size === 'lg' ? 'sm:max-w-lg' : 'sm:max-w-md',
            )}
            initial={{ opacity: 0, y: reduce ? 0 : 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : 28 }}
            transition={{ duration: 0.4, ease: [0.19, 1, 0.22, 1] }}
          >
            <div aria-hidden className="h-[3px] shrink-0 bg-[linear-gradient(90deg,transparent,#D4A853,transparent)]" />
            <div aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#C4A97A]/40 sm:hidden" />
            <button
              type="button"
              onClick={onClose}
              aria-label={t('modal.close')}
              className="absolute right-2.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#7A6A58] transition-colors hover:bg-[rgba(196,169,122,0.12)] hover:text-[#1C1512] sm:right-4 sm:top-5"
            >
              <X size={20} aria-hidden />
            </button>

            <header className="shrink-0 px-14 pb-5 pt-5 text-center sm:pt-9">
              {eyebrow && <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#B8883A]">{eyebrow}</p>}
              <h2
                id={titleId}
                className={cn('text-[1.875rem] leading-tight text-[#1C1512] sm:text-[2.125rem]', eyebrow && 'mt-1.5')}
                style={{ fontFamily: 'var(--font-cormorant)', fontWeight: 500 }}
              >
                {title}
              </h2>
              {subtitle && <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#5C4530]">{subtitle}</p>}
              <div aria-hidden className="mx-auto mt-4 h-px w-14 bg-[#D4A853]/70" />
            </header>

            <div className="overflow-y-auto overscroll-contain px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:px-10 sm:pb-10">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
