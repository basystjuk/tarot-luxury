'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Check } from 'lucide-react';

/**
 * What a form shows once it has been sent (R2; owner 2026-12-05, point 12:
 * one system for every form, DESIGN_SYSTEM §3 «Форми»). It takes the form's
 * place, and the window around it stays open: the booking window used to
 * close at once, so nobody saw the thank-you.
 *
 * A gold mark, a Cormorant title, what happens next, then the actions.
 * The title takes the focus: the button that sent the form is gone, and
 * a screen reader starts from the thank-you.
 */
export default function FormSuccess({
  title,
  children,
  actions,
  icon,
  as: Heading = 'h3',
}: {
  title: ReactNode;
  /** What happens next. */
  children?: ReactNode;
  /** Buttons and links under the text: the main one first. */
  actions?: ReactNode;
  /** In place of the check, e.g. an envelope for «check your email». */
  icon?: ReactNode;
  /** h2 where nothing above it on the page is an h2. */
  as?: 'h2' | 'h3';
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="flex flex-col items-center px-1 py-4 text-center sm:py-6">
      <span
        aria-hidden
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D4A853]/45 bg-[#D4A853]/12 text-[#9A6E28]"
      >
        {icon ?? <Check size={26} strokeWidth={1.75} />}
      </span>
      {/* Font and weight inline, as in the window titles: the global h1–h6
          rule is outside any layer and beats a utility on a heading. */}
      <Heading
        ref={heading}
        tabIndex={-1}
        className="text-[1.9rem] outline-none"
        style={{ fontFamily: 'var(--font-cormorant)', fontWeight: 500 }}
      >
        {title}
      </Heading>
      {children && <div className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-[#5C4530]">{children}</div>}
      {actions && <div className="mt-6 flex w-full flex-col items-center gap-2.5">{actions}</div>}
    </div>
  );
}
