/**
 * End of a session (design.md §5.3): score ring, time, longest run of right answers, then the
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
import { Ring } from '@/components/common/Ring';
import { ItemSheet, itemSpeech } from '@/components/item/ItemView';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { useJustShown } from '@/lib/just-shown';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { cn } from '@/lib/utils';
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

export function SessionSummary({
  state,
  onLeave,
  children,
}: {
  state: SessionState;
  onLeave: () => void;
  children?: ReactNode;
}) {
  // measured once, when the summary appears
  const [minutes] = useState(() => (performance.now() - state.startedAt) / 60_000);
  const [open, setOpen] = useState<QuestionDto | null>(null);
  const justShown = useJustShown();
  const { answered, right } = state;
  const missed = missedOf(state);
  /** Two columns on a wide screen – a perfect session has nothing to put in the second one. */
  const beside = missed.length > 0;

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

  if (answered === 0) {
    return (
      <div className="flex flex-col items-center gap-5 pt-16 text-center" aria-live="polite">
        <h1 className="text-xl font-semibold">
          {state.skipped.length > 0 ? t.skipped(state.skipped.length) : vi.session.empty}
        </h1>
        <LeaveButton onLeave={onLeave} />
      </div>
    );
  }
  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-6 pt-6 pb-10 sm:pt-10',
        // wide: the score on the left stays in view, what to look at again on the right (§5.3)
        beside ? 'split:grid split:grid-cols-2 split:items-start split:gap-x-10' : 'max-w-3xl',
      )}
      aria-live="polite"
    >
      <div
        className={cn(
          'flex w-full flex-col items-center gap-6 rounded-xl bg-card p-6 shadow-soft sm:flex-row sm:gap-10 sm:p-8',
          beside &&
            'split:sticky split:top-6 split:min-h-[min(calc(100dvh-170px),480px)] split:flex-col split:justify-center split:gap-8',
        )}
      >
        <Ring value={right / answered} size={148} className="[--ring-track:var(--muted)]">
          <span className="text-[34px] font-bold tabular-nums text-matcha-ink">
            {Math.round((right / answered) * 100)}%
          </span>
        </Ring>
        <div
          className={cn(
            'flex flex-col items-center gap-4 sm:items-start',
            beside && 'split:items-center split:gap-6',
          )}
        >
          <div
            className={cn(
              'flex flex-col items-center gap-1 sm:items-start',
              beside && 'split:items-center',
            )}
          >
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <p className="text-lg tabular-nums">{t.summary(right, answered)}</p>
          </div>
          <dl className={cn('flex gap-8 text-center sm:text-left', beside && 'split:text-center')}>
            <Fact value={t.minutes(minutes)} label={t.time} />
            <Fact value={String(longestRun(state.results))} label={t.run} />
          </dl>
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-6">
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
                      className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-muted"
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

        {state.skipped.length > 0 && (
          <p className="text-muted-foreground">{t.skipped(state.skipped.length)}</p>
        )}
        {state.unsaved > 0 && <p className="text-primary">⚠ {t.unsaved(state.unsaved)}</p>}
        <LeaveButton onLeave={onLeave} />
        {children}
      </div>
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
          className="tap w-fit text-sm text-primary underline-offset-4 hover:underline"
        >
          {vi.session.peek.open}
        </Link>
      </div>
    </Overlay>
  );
}

function LeaveButton({ onLeave }: { onLeave: () => void }) {
  return (
    <Button onClick={onLeave} size="lg">
      {t.back} <Kbd>↵</Kbd>
    </Button>
  );
}
