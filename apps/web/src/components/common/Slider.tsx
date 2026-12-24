/**
 * The highlight behind the chosen item of a nav or a segmented control: one element that slides
 * from the old choice to the new one (design.md §7.1). Put it first inside the positioned
 * container; it is measured from the item there marked `data-active="true"`, so wrapped rows and
 * unequal labels work.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function Slider({
  active,
  className,
}: {
  /** Changes when the choice changes. */
  active: string;
  className?: string;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const ref = useRef<HTMLSpanElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the choice changes
  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const measure = () => {
      const item = [...el.querySelectorAll<HTMLElement>('[data-active="true"]')].find(
        (i) => i.offsetWidth > 0,
      );
      setBox((old) => {
        if (!item) return null;
        const next = {
          x: item.offsetLeft,
          y: item.offsetTop,
          width: item.offsetWidth,
          height: item.offsetHeight,
        };
        const same = old && (Object.keys(next) as (keyof Box)[]).every((k) => old[k] === next[k]);
        return same ? old : next;
      });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const item of el.querySelectorAll('[data-active]')) observer.observe(item);
    return () => observer.disconnect();
  }, [active]);

  return (
    <span
      // the first position is set without a slide: a new key drops the unmeasured element
      key={box ? 'on' : 'off'}
      ref={ref}
      aria-hidden="true"
      className={cn('slider absolute top-0 left-0', className)}
      style={
        box
          ? {
              width: box.width,
              height: box.height,
              transform: `translate(${box.x}px, ${box.y}px)`,
            }
          : { display: 'none' }
      }
    />
  );
}
