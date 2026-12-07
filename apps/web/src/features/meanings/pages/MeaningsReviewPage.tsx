/**
 * Duyệt nghĩa (specs.md S16 phần 2): one AI draft at a time – the word, its JMdict glosses and
 * the draft in an editable box. Enter accepts (as edited) → the API writes it to
 * content/overrides/meanings-vi with reviewed: true; Long commits and rebuilds.
 */
import type { JlptLevel, MeaningDraft } from '@nihongo/shared';
import { useState } from 'react';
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
const keyOf = (d: { form: string; reading: string }) => `${d.form}|${d.reading}`;
const split = (text: string) =>
  text
    .split(/[;；]/)
    .map((m) => m.trim())
    .filter(Boolean);

export function MeaningsReviewPage() {
  const [level, setLevel] = useState<JlptLevel | undefined>(undefined);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(0);
  const drafts = useMeaningDraftsQuery(level);

  const list = drafts.data?.drafts ?? [];
  const current = list.find((d) => !skipped.has(keyOf(d))) ?? null;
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
        // keyed by the word: a new word starts with its own draft in the box
        <DraftCard
          key={keyOf(current)}
          draft={current}
          onSaved={() => setSaved((n) => n + 1)}
          onSkip={() => setSkipped((s) => new Set(s).add(keyOf(current)))}
        />
      )}

      {saved > 0 && (
        <p className="border-t pt-4 text-sm" aria-live="polite">
          {t.saved(saved)}
        </p>
      )}
    </div>
  );
}

function DraftCard({
  draft,
  onSaved,
  onSkip,
}: {
  draft: MeaningDraft;
  onSaved: () => void;
  onSkip: () => void;
}) {
  const [text, setText] = useState(() => draft.meaningsVi.join('; '));
  const { review, reject } = useMeaningMutations();
  const busy = review.isPending || reject.isPending;
  const word = { form: draft.form, reading: draft.reading };

  function accept() {
    if (busy || split(text).length === 0) return;
    // mutateAsync: the card unmounts when the refreshed list shows the next word
    review
      .mutateAsync({ ...word, meaningsVi: split(text) })
      .then(onSaved)
      .catch(() => undefined); // shown by review.isError
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline gap-3">
        <JapaneseText study className="text-4xl">
          {draft.form}
        </JapaneseText>
        {draft.reading !== draft.form && (
          <JapaneseText className="text-lg text-muted-foreground">{draft.reading}</JapaneseText>
        )}
        <JlptBadge level={draft.jlptLevel} />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-xs text-muted-foreground">{t.english}</h2>
        {draft.meaningsEn.length > 0 ? (
          <ol className="list-decimal pl-5 text-sm">
            {draft.meaningsEn.map((m) => (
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
          autoFocus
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
        <Button variant="outline" disabled={busy} onClick={onSkip}>
          {t.skip}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => reject.mutate(word)}>
          {t.reject}
        </Button>
      </div>
      {(review.isError || reject.isError) && (
        <p className="text-sm text-destructive">⚠ {t.error}</p>
      )}
    </section>
  );
}
