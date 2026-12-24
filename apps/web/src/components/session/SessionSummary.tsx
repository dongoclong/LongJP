/**
 * End of a session (design.md §5.3): score ring, time, longest run of right answers, then the
 * questions answered wrong with their answer – each opens its item or tip.
 */
import type { QuestionDto } from '@nihongo/shared';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Section } from '@/components/common/Panel';
import { Ring } from '@/components/common/Ring';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { isJapanese } from './question-text';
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
  const { answered, right } = state;
  if (answered === 0) {
    return (
      <div className="flex flex-col items-center gap-5 pt-16 text-center" aria-live="polite">
        <h1 className="text-xl font-semibold">{vi.session.empty}</h1>
        <LeaveButton onLeave={onLeave} />
      </div>
    );
  }
  const missed = missedOf(state);
  return (
    <div className="flex w-full flex-col items-center gap-6 pt-6 pb-10 sm:pt-10" aria-live="polite">
      <div className="flex w-full flex-col items-center gap-6 rounded-xl bg-card p-6 shadow-soft sm:flex-row sm:gap-10 sm:p-8">
        <Ring value={right / answered} size={148} className="[--ring-track:var(--muted)]">
          <span className="text-[34px] font-bold tabular-nums text-matcha-ink">
            {Math.round((right / answered) * 100)}%
          </span>
        </Ring>
        <div className="flex flex-col items-center gap-4 sm:items-start">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <p className="text-lg tabular-nums">{t.summary(right, answered)}</p>
          </div>
          <dl className="flex gap-8 text-center sm:text-left">
            <Fact value={t.minutes(minutes)} label={t.time} />
            <Fact value={String(longestRun(state.results))} label={t.run} />
          </dl>
        </div>
      </div>

      {missed.length > 0 && (
        <Section title={t.missed(missed.length)} className="w-full">
          <ul className="flex flex-col divide-y">
            {missed.map((q) => (
              <li key={q.cardId}>
                <Link
                  to={itemRoute(q.itemId)}
                  className="-mx-2 flex min-h-12 flex-wrap items-center justify-between gap-x-6 rounded-md px-2 py-2 hover:bg-muted"
                >
                  <span className="text-lg">
                    {text(q.prompt.text || (q.prompt.audioText ?? ''))}
                  </span>
                  <span className="text-muted-foreground">{text(q.check.accepted[0] ?? '')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <LeaveButton onLeave={onLeave} />
      {children}
    </div>
  );
}

function LeaveButton({ onLeave }: { onLeave: () => void }) {
  return (
    <Button onClick={onLeave} size="lg">
      {t.back} <Kbd>↵</Kbd>
    </Button>
  );
}
