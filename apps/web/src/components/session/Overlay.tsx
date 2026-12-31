import type { ReactNode } from 'react';
import { Kbd } from '@/components/common/Kbd';
import { vi } from '@/i18n/vi';

/** Panel over the bottom of the screen (its right half beside a question) – opening it moves nothing. */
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
      className={
        'fixed inset-x-0 bottom-0 z-20 max-h-[70dvh] overflow-y-auto border-t-2 border-foreground bg-background px-(--gutter) pt-6 pb-8 split:left-1/2'
      }
      style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
    >
      {children}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-(--gutter) flex min-h-11 items-center gap-2 px-2 text-sm text-muted-foreground"
      >
        {vi.session.help.close} <Kbd>Esc</Kbd>
      </button>
    </section>
  );
}
