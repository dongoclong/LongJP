/**
 * Duyệt nghĩa (specs.md S16 phần 2): one AI draft at a time – the word, its JMdict glosses and
 * the draft in an editable box. Enter accepts (as edited) → the API writes it to
 * content/overrides/meanings-vi with reviewed: true; Long commits and rebuilds.
 */
import type { JlptLevel, MeaningDraft } from '@nihongo/shared';
import { useState } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
import { EmptyPanel, Panel } from '@/components/common/Panel';
import { JlptBadge } from '@/components/common/RegisterTag';
import { TabList } from '@/components/common/Segmented';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { useJustShown } from '@/lib/just-shown';
import { useMeaningDraftsQuery, useMeaningMutations } from '../api';

const t = vi.meanings;
const ALL = 'all' as const;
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
    <div className="flex flex-col gap-6">
      <PageHead title={t.title} intro={t.intro}>
        {drafts.data && (
          <p className="text-sm font-semibold">{t.left(total, drafts.data.reviewed)}</p>
        )}
        {levels.length > 0 && (
          <TabList
            label={t.title}
            tabs={[ALL, ...levels].map((l) => ({ key: l, label: l === ALL ? t.all : l }))}
            value={level ?? ALL}
            onChange={(key) => {
              setLevel(levels.find((l) => l === key));
              setSkipped(new Set());
            }}
          />
        )}
      </PageHead>

      {drafts.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {drafts.data && !current && <EmptyPanel>{t.empty}</EmptyPanel>}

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
        <p className="text-sm" aria-live="polite">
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
  const [initial] = useState(() => draft.meaningsVi.join('; '));
  const [text, setText] = useState(initial);
  const { review, reject } = useMeaningMutations();
  const busy = review.isPending || reject.isPending;
  const justShown = useJustShown();
  const word = { form: draft.form, reading: draft.reading };

  function accept() {
    if (busy || split(text).length === 0) return;
    // an edited draft was read; an untouched one must have been on screen for a moment
    if (text === initial && justShown()) return;
    // mutateAsync: the card unmounts when the refreshed list shows the next word
    review
      .mutateAsync({ ...word, meaningsVi: split(text) })
      .then(onSaved)
      .catch(() => undefined); // shown by review.isError
  }

  return (
    <Panel className="flex flex-col gap-4 sm:p-8">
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
              if (!e.repeat) accept();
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
    </Panel>
  );
}
