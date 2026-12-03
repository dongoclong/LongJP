/**
 * Word with its reading on top in <ruby>. Hidden furigana keeps its space (visibility), so
 * toggling with H never moves the layout (design.md §7.2).
 */
import { cn } from '@/lib/utils';
import { rubySegments } from './furigana';
import { useFuriganaStore } from './furigana-store';
import { JapaneseText } from './JapaneseText';

export function Furigana({
  form,
  reading,
  study = false,
  className,
}: {
  form: string;
  reading: string;
  study?: boolean;
  className?: string;
}) {
  const visible = useFuriganaStore((s) => s.visible);
  return (
    <JapaneseText study={study} className={cn('leading-[2.1]', className)}>
      {rubySegments(form, reading).map((seg, i) =>
        seg.reading ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
          <ruby key={i}>
            {seg.text}
            <rt className={cn(!visible && 'invisible')}>{seg.reading}</rt>
          </ruby>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
          <span key={i}>{seg.text}</span>
        ),
      )}
    </JapaneseText>
  );
}
