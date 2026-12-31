/**
 * A sentence from its pieces, with furigana (H) and – after a reading – the words that were heard
 * as something else: a pale Kihada ground and an underline (design.md §5.5, never Shu).
 * Plain line breaking: `ja-phrases` finds no break between many <ruby> and overflows a phone.
 */
import { useFuriganaStore } from '@/components/common/furigana-store';
import { JapaneseText } from '@/components/common/JapaneseText';
import { rubySegments } from '@/components/common/ruby';
import { cn } from '@/lib/utils';

export function TokenText({
  tokens,
  className,
}: {
  tokens: { text: string; reading: string | null; ok?: boolean | null }[];
  className?: string;
}) {
  const visible = useFuriganaStore((s) => s.visible);
  return (
    <JapaneseText className={cn('leading-[2.1]', className)}>
      {tokens.map((token, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never reorder
          key={i}
          className={cn(
            token.ok === false &&
              'rounded-sm bg-caution-soft text-caution-ink underline decoration-caution decoration-2 underline-offset-4',
          )}
        >
          {rubySegments(token.text, token.reading ?? '').map((seg, n) =>
            seg.reading ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
              <ruby key={n}>
                {seg.text}
                <rt className={cn(!visible && 'invisible')}>{seg.reading}</rt>
              </ruby>
            ) : (
              seg.text
            ),
          )}
        </span>
      ))}
    </JapaneseText>
  );
}
