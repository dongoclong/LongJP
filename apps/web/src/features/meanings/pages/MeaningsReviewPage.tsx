/**
 * Duyệt nghĩa (specs.md S16 phần 2): one AI draft at a time – the word, its JMdict glosses and
 * the draft in an editable box. Enter accepts (as edited) → the API writes it to
 * content/overrides/meanings-vi with reviewed: true; Long commits and rebuilds.
 */
import type { JlptLevel } from '@nihongo/shared';
import { useEffect, useRef, useState } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { JlptBadge } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';
import { useMeaningDraftsQuery, useMeaningMutations } from '../api';

const t = vi.meanings;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const split = (text: string) =>
  text
    .split(/[;；]/)
    .map((m) => m.trim())
    .filter(Boolean);

export function MeaningsReviewPage() {
  const [level, setLevel] = useState<JlptLevel | undefined>(undefined);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(0);
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const drafts = useMeaningDraftsQuery(level);
  const { review, reject } = useMeaningMutations();
  const busy = review.isPending || reject.isPending;

  const list = drafts.data?.drafts ?? [];
  const current = list.find((d) => !skipped.has(`${d.form}|${d.reading}`)) ?? null;
  const currentKey = current ? `${current.form}|${current.reading}` : null;

  // a new word on screen: its draft in the box, focus there (only when the word changes)
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed by the word only
  useEffect(() => {
    if (!current) return;
    setText(current.meaningsVi.join('; '));
    inputRef.current?.focus();
  }, [currentKey]);

  function accept() {
    if (!current || busy || split(text).length === 0) return;
    review.mutate(
      { form: current.form, reading: current.reading, meaningsVi: split(text) },
      { onSuccess: () => setSaved((n) => n + 1) },
    );
  }

  const total = drafts.data?.counts.reduce((n, c) => n + c.count, 0) ?? 0;
  const levels = (drafts.data?.counts ?? [])
    .map((c) => c.level)
    .filter((l): l is JlptLevel => l !== null)
    .sort();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
        {drafts.data && (
          <p className="text-sm text-muted-foreground">{t.left(total, drafts.data.reviewed)}</p>
        )}
      </div>

      {levels.length > 0 && (
        <div role="tablist" aria-label={t.title} className="flex gap-1 border-b">
          {[undefined, ...levels].map((l) => (
            <button
              key={l ?? 'all'}
              type="button"
              role="tab"
              aria-selected={level === l}
              onClick={() => {
                setLevel(l);
                setSkipped(new Set());
              }}
              className={cn(
                '-mb-px min-h-11 border-b-2 px-3 text-sm transition-colors duration-[var(--dur-fast)]',
                level === l
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {l ?? t.all}
            </button>
          ))}
        </div>
      )}

      {drafts.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {drafts.data && !current && <p className="text-sm text-muted-foreground">{t.empty}</p>}

      {current && (
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline gap-3">
            <JapaneseText study className="text-4xl">
              {current.form}
            </JapaneseText>
            {current.reading !== current.form && (
              <JapaneseText className="text-lg text-muted-foreground">
                {current.reading}
              </JapaneseText>
            )}
            <JlptBadge level={current.jlptLevel} />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-xs text-muted-foreground">{t.english}</h2>
            {current.meaningsEn.length > 0 ? (
              <ol className="list-decimal pl-5 text-sm">
                {current.meaningsEn.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">{t.notInDb}</p>
            )}
          </div>
          <label htmlFor="meaning-vi" className="flex flex-col gap-1 text-sm">
            <span>
              {t.inputLabel} <span className="text-xs text-muted-foreground">· {t.aiDraft}</span>
            </span>
            <Input
              id="meaning-vi"
              ref={inputRef}
              value={text}
              maxLength={300}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  accept();
                }
              }}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={busy || split(text).length === 0} onClick={accept}>
              {t.accept} <Kbd className={ON_PRIMARY}>↵</Kbd>
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => currentKey && setSkipped((s) => new Set(s).add(currentKey))}
            >
              {t.skip}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => reject.mutate({ form: current.form, reading: current.reading })}
            >
              {t.reject}
            </Button>
          </div>
          {(review.isError || reject.isError) && (
            <p className="text-sm text-destructive">⚠ {t.error}</p>
          )}
        </section>
      )}

      {saved > 0 && (
        <p className="border-t pt-4 text-sm" aria-live="polite">
          {t.saved(saved)}
        </p>
      )}
    </div>
  );
}
