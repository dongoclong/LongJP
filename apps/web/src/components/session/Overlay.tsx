import type { ReactNode } from 'react';
import { Kbd } from '@/components/common/Kbd';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

/** Panel over the bottom of the screen – opening it never moves the question. */
export function Overlay({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        'fixed inset-x-0 bottom-0 z-20 mx-auto max-h-[60dvh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-card p-6 shadow-[0_-6px_24px_rgb(120_80_60/0.12)]',
      )}
      style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
    >
      {children}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-3 flex min-h-11 items-center gap-2 px-2 text-sm text-muted-foreground"
      >
        {vi.session.help.close} <Kbd>Esc</Kbd>
      </button>
    </section>
  );
}
