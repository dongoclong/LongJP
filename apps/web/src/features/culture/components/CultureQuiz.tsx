/** Self-check quiz of a culture story (business.md 7.1): pick one, see right/wrong and why. Not graded. */
import type { CultureStory } from '@nihongo/shared';
import { useState } from 'react';
import { Kbd } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { cn } from '@/lib/utils';

const t = vi.culture;

export function CultureQuiz({ quiz }: { quiz: CultureStory['quiz'] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const keys = Object.fromEntries(
    quiz.choices.map((_, i) => [String(i + 1), () => picked === null && setPicked(i + 1)]),
  );
  useHotkeys(keys, { enabled: picked === null });
  const right = picked === quiz.answer;

  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="font-bold">{t.quiz}</h2>
      <p>{quiz.situationVi}</p>
      <ol className="flex flex-col gap-2">
        {quiz.choices.map((c, i) => {
          const n = i + 1;
          const state =
            picked === null ? null : n === quiz.answer ? 'right' : n === picked ? 'wrong' : null;
          return (
            <li key={c}>
              <button
                type="button"
                disabled={picked !== null}
                onClick={() => setPicked(n)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-md border px-4 py-3 text-left transition-colors duration-[var(--dur-fast)]',
                  picked === null && 'hover:bg-accent-soft',
                  state === 'right' && 'border-accent bg-accent-soft',
                  state === 'wrong' && 'border-destructive/60',
                )}
              >
                <Kbd>{n}</Kbd>
                <span lang={/[ぁ-んァ-ン一-龥]/.test(c) ? 'ja' : undefined}>{c}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {picked !== null && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="font-semibold">{right ? t.right : t.wrong}</p>
          <p className="text-sm">{quiz.explanationVi}</p>
          <Button variant="ghost" className="self-start" onClick={() => setPicked(null)}>
            {t.again}
          </Button>
        </div>
      )}
    </Panel>
  );
}
