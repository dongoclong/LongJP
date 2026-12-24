/**
 * Segmented controls (design.md §6): rounded segments on a translucent track with one white thumb
 * that slides to the choice. `TabList` switches panels of a page, `Segmented` picks a value.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Slider } from './Slider';

const TRACK =
  'relative flex w-fit max-w-full flex-wrap gap-1 rounded-[22px] bg-[var(--segment-track)] p-1';
const ON_CARD = '[--segment-track:var(--muted)]';
const THUMB = 'segment-thumb rounded-[18px] shadow-small';
const segment = (active: boolean) =>
  cn(
    'relative flex min-h-10 cursor-pointer flex-col items-center justify-center rounded-[18px] px-4 py-1 text-sm font-semibold leading-tight transition-opacity duration-[var(--dur-fast)]',
    active ? 'text-tab-ink' : 'opacity-80 hover:opacity-100',
  );

export interface SegmentOption<K extends string> {
  key: K;
  label: ReactNode;
  /** A smaller second line (counts). */
  sub?: ReactNode;
}

interface Props<K extends string> {
  label: string;
  /** On a white block: a grey track instead of the translucent one. */
  onCard?: boolean;
  value: K;
  onChange: (key: K) => void;
}

export function TabList<K extends string>({
  label,
  tabs,
  value,
  onChange,
  onCard,
}: Props<K> & { tabs: readonly SegmentOption<K>[] }) {
  return (
    <div role="tablist" aria-label={label} className={cn(TRACK, onCard && ON_CARD)}>
      <Slider active={value} className={THUMB} />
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
            <span className="text-xs font-normal tabular-nums opacity-80">{tab.sub}</span>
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
  onCard,
}: Props<K> & { name: string; options: readonly SegmentOption<K>[] }) {
  return (
    <fieldset className={cn(TRACK, onCard && ON_CARD)}>
      <legend className="sr-only">{label}</legend>
      <Slider active={value} className={THUMB} />
      {options.map((o) => (
        <label
          key={o.key}
          data-active={value === o.key}
          className={cn(
            segment(value === o.key),
            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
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
