/**
 * End of a session (design.md §5.3): the score on the teal field (`SummaryField`), beside it the
 * questions answered wrong with their answer. A row opens its item over this screen (keys 1–9), so
 * the list is still there afterwards. Enter / Esc: back to Today.
 */
import type { QuestionDto } from '@nihongo/shared';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Section } from '@/components/common/Panel';
import { ItemSheet, itemSpeech } from '@/components/item/ItemView';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { useJustShown } from '@/lib/just-shown';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { getItemDetail } from './api';
import { Overlay } from './Overlay';
import { isJapanese, missedLine } from './question-text';
import { longestRun, type SessionState } from './session-store';

const t = vi.session.done;

const itemRoute = (id: string) => (id.startsWith('r:') ? ROUTES.rule(id) : ROUTES.item(id));

const text = (value: string) => (isJapanese(value) ? <JapaneseText>{value}</JapaneseText> : value);

/** Wrong questions, one row per item. */
export function missedOf(state: Pick<SessionState, 'queue' | 'results'>): QuestionDto[] {
  const seen = new Set<string>();
  return state.queue.filter((q, i) => {
    if (state.results[i] !== false || seen.has(q.itemId)) return false;
    seen.add(q.itemId);
    return true;
  });
}

const ENTER = 'Enter';
const ESC = 'Escape';
/** Rows with a number key. */
const KEYED_ROWS = 9;

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <dt className="order-2 text-sm text-muted-foreground">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** The score, as big as the study text was. */
export function SummaryField({ state }: { state: SessionState }) {
  // measured once, when the summary appears
  const [minutes] = useState(() => (performance.now() - state.startedAt) / 60_000);
  const { answered, right } = state;
  return (
    <div className="field flex min-h-[38dvh] flex-col justify-between gap-6 px-(--gutter) py-7 split:sticky split:top-0 split:h-dvh">
      <h1 className="text-lg font-bold">
        {answered > 0
          ? t.title
          : state.skipped.length > 0
            ? t.skipped(state.skipped.length)
            : vi.session.empty}
      </h1>
      {answered > 0 && (
        <>
          <div aria-live="polite">
            <p className="-ml-[0.04em] text-[clamp(110px,17vw,230px)] leading-[0.82] font-bold tracking-[-0.05em] tabular-nums">
              {Math.round((right / answered) * 100)}
              <span className="text-[0.4em] tracking-normal">%</span>
            </p>
            <p className="mt-6 text-2xl leading-tight font-semibold tabular-nums">
              {t.summary(right, answered)}
            </p>
          </div>
          <dl className="flex gap-10">
            <Fact value={t.minutes(minutes)} label={t.time} />
            <Fact value={String(longestRun(state.results))} label={t.run} />
          </dl>
        </>
      )}
    </div>
  );
}

export function SessionSummary({
  state,
  onLeave,
  children,
}: {
  state: SessionState;
  onLeave: () => void;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState<QuestionDto | null>(null);
  const justShown = useJustShown();
  const missed = missedOf(state);

  useHotkeys({
    [ESC]: () => (open ? setOpen(null) : onLeave()),
    [ENTER]: (e) => {
      if (e.repeat || justShown()) return;
      if (open) setOpen(null);
      else onLeave();
    },
    ...Object.fromEntries(
      missed.slice(0, KEYED_ROWS).map((q, i) => [String(i + 1), () => setOpen(q)]),
    ),
  });

  return (
    <div className="flex w-full flex-1 flex-col items-start gap-8">
      {missed.length > 0 && (
        <Section title={t.missed(missed.length)} className="w-full">
          <ul className="flex flex-col divide-y">
            {missed.map((q, i) => {
              const line = missedLine(q);
              return (
                <li key={q.cardId}>
                  <button
                    type="button"
                    onClick={() => setOpen(q)}
                    // Enter on a focused row opens it instead of leaving
                    onKeyDown={(e) => e.key === 'Enter' && e.stopPropagation()}
                    className="flex min-h-14 w-full items-center gap-4 py-2 text-left hover:bg-muted"
                  >
                    {i < KEYED_ROWS && <Kbd>{i + 1}</Kbd>}
                    <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-6">
                      <span className="text-lg">{text(line.main)}</span>
                      <span className="text-muted-foreground">{text(line.note)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {state.answered > 0 && state.skipped.length > 0 && (
        <p className="text-muted-foreground">{t.skipped(state.skipped.length)}</p>
      )}
      {state.unsaved > 0 && <p className="text-destructive">⚠ {t.unsaved(state.unsaved)}</p>}
      {children}
      <Button size="wide" className="mt-auto" onClick={onLeave}>
        {t.back} <Kbd>↵</Kbd>
      </Button>
      {open && <ItemPeek id={open.itemId} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** The item of a wrong question, over the end screen. */
function ItemPeek({ id, onClose }: { id: string; onClose: () => void }) {
  const item = useQuery({
    queryKey: ['items', id],
    queryFn: () => getItemDetail(id),
    retry: false,
  });
  const speech = item.data && itemSpeech(item.data);
  useHotkeys({ r: () => speech && tts.speak(speech) });
  return (
    <Overlay label={vi.item.type[item.data?.type ?? 'vocab'] ?? ''} onClose={onClose}>
      <div className="flex min-h-40 flex-col gap-4 pt-8">
        {item.isError && <p>⚠ {vi.session.peek.error}</p>}
        {item.data && <ItemSheet item={item.data} shortcut={<Kbd>R</Kbd>} />}
        <Link
          to={itemRoute(id)}
          className="tap w-fit text-sm text-accent underline-offset-4 hover:underline"
        >
          {vi.session.peek.open}
        </Link>
      </div>
    </Overlay>
  );
}
