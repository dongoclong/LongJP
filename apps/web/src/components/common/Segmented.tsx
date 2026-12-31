/**
 * Segmented controls (design.md §6): a row of words, the chosen one over a 3px rule that slides to
 * the choice. `TabList` switches panels of a page, `Segmented` picks a value.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Slider } from './Slider';

const TRACK = 'relative flex w-fit max-w-full flex-wrap gap-x-6';
const RULE = 'border-b-[3px] border-accent';
const segment = (active: boolean) =>
  cn(
    'relative flex min-h-11 cursor-pointer flex-col items-start justify-center py-1.5 font-semibold leading-tight transition-colors duration-[var(--dur-fast)]',
    active ? 'text-accent' : 'text-muted-foreground hover:text-foreground',
  );

export interface SegmentOption<K extends string> {
  key: K;
  label: ReactNode;
  /** A smaller second line (counts). */
  sub?: ReactNode;
}

interface Props<K extends string> {
  label: string;
  value: K;
  onChange: (key: K) => void;
}

export function TabList<K extends string>({
  label,
  tabs,
  value,
  onChange,
}: Props<K> & { tabs: readonly SegmentOption<K>[] }) {
  return (
    <div role="tablist" aria-label={label} className={TRACK}>
      <Slider active={value} className={RULE} />
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={value === tab.key}
          data-active={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={segment(value === tab.key)}
        >
          <span>{tab.label}</span>
          {tab.sub !== undefined && (
            <span className="text-xs font-normal tabular-nums">{tab.sub}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A radio group drawn as segments. */
export function Segmented<K extends string>({
  label,
  name,
  options,
  value,
  onChange,
}: Props<K> & { name: string; options: readonly SegmentOption<K>[] }) {
  return (
    <fieldset className={TRACK}>
      <legend className="sr-only">{label}</legend>
      <Slider active={value} className={RULE} />
      {options.map((o) => (
        <label
          key={o.key}
          data-active={value === o.key}
          className={cn(
            segment(value === o.key),
            'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
          )}
        >
          <input
            type="radio"
            name={name}
            checked={value === o.key}
            onChange={() => onChange(o.key)}
            className="sr-only"
          />
          <span className="flex items-center gap-2">{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
