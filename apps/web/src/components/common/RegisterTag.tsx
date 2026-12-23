/** Register as a short Japanese symbol + Vietnamese tooltip, no color (design.md §2.3). */
import type { Register } from '@nihongo/shared';
import { vi } from '@/i18n/vi';

const SYMBOL: Record<Register, string> = {
  'formal-written': '書',
  'business-spoken': '話',
  'business-chat': 'チャ',
  casual: 'カジュ',
  neutral: '標',
};

export function RegisterTag({ register }: { register: string }) {
  const known = register in SYMBOL ? (register as Register) : null;
  if (!known) return null;
  const label = vi.register[known];
  return (
    <span
      lang="ja"
      title={label}
      className="inline-flex items-center rounded-sm border px-1 font-ja text-xs text-muted-foreground"
    >
      {SYMBOL[known]}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** "N5" in a 1px border, no background (design.md §6). */
export function JlptBadge({ level }: { level: string | null }) {
  if (!level) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-input px-2.5 py-1 text-xs leading-none font-semibold text-muted-foreground tabular-nums">
      {level}
    </span>
  );
}
