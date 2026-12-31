/**
 * Mining (business.md §8.1, specs.md S8.3, S11, S16): paste a work document → words split on this
 * machine → tick the unknown ones → they go to the head of the lesson queue (design.md §5.5);
 * one primary button.
 */
import { katakanaToHiragana, type MiningParseResponse, type MiningWord } from '@nihongo/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useAiStatusQuery } from '@/components/ai/api';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { PageHead } from '@/components/common/PageHead';
import { Panel, Section } from '@/components/common/Panel';
import { JlptBadge } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';
import { miningApi } from '../api';
import { ExplainSentence } from '../components/ExplainSentence';

const t = vi.mining;
const key = (w: MiningWord) => `${w.lemma}|${w.reading}`;
const pickable = (w: MiningWord) => w.entSeq !== null && w.status !== 'known';

export function MiningPage() {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [onlyNew, setOnlyNew] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<string | null>(null);
  const [explaining, setExplaining] = useState<string | null>(null);
  const ai = useAiStatusQuery();

  const parse = useMutation({
    mutationFn: miningApi.parse,
    onSuccess: (data: MiningParseResponse) => {
      setPicked(new Set(data.words.filter((w) => w.status === 'new').map(key)));
    },
  });
  const words = parse.data?.words ?? [];
  const shown = useMemo(
    () => (onlyNew ? words.filter((w) => w.status === 'new' || w.status === 'queued') : words),
    [words, onlyNew],
  );
  const chosen = words.filter((w) => picked.has(key(w)) && pickable(w));

  const add = useMutation({
    mutationFn: () =>
      miningApi.add({
        ...(source && { sourceLabel: source }),
        sourceText: text,
        words: chosen.map((w) => ({
          entSeq: w.entSeq as number,
          form: w.form ?? w.lemma,
          reading: w.reading || w.lemma,
          surface: w.surface,
          lemma: w.lemma,
          sentence: w.sentence,
        })),
      }),
    onSuccess: (res) => {
      const added = res.results.filter((r) => r.result === 'added').length;
      const moved = res.results.filter((r) => r.result === 'moved-up').length;
      setResult(t.added(added, moved));
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['lessons'] });
      parse.mutate(text); // refresh statuses; the result line stays
    },
  });

  const toggle = (w: MiningWord) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(key(w))) next.delete(key(w));
      else next.add(key(w));
      return next;
    });

  return (
    <div className="flex flex-col gap-10">
      <PageHead title={t.title} intro={t.privacy} />

      <Panel>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setResult(null);
            parse.mutate(text);
          }}
        >
          <label htmlFor="mining-source" className="flex flex-col gap-1 text-sm">
            {t.sourceLabel}
            <Input
              id="mining-source"
              value={source}
              maxLength={200}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <label htmlFor="mining-text" className="flex flex-col gap-1 text-sm">
            {t.textLabel}
            <textarea
              id="mining-text"
              lang="ja"
              value={text}
              maxLength={20_000}
              rows={8}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) {
                  e.preventDefault();
                  setResult(null);
                  parse.mutate(text);
                }
              }}
              className="rounded-md border bg-card px-3 py-2 font-ja text-base leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="flex items-center gap-3">
            <Button type="submit" variant="outline" disabled={!text.trim() || parse.isPending}>
              {parse.isPending ? t.parsing : t.parse} <Kbd>Ctrl ↵</Kbd>
            </Button>
            {parse.isError && <span className="text-sm text-destructive">⚠ {t.error}</span>}
          </div>
        </form>
      </Panel>

      {parse.data && (
        <Section
          title={t.summary(words.length, words.filter((w) => w.status === 'new').length)}
          aside={
            <label htmlFor="mining-only-new" className="flex items-center gap-2 text-sm">
              <input
                id="mining-only-new"
                type="checkbox"
                checked={onlyNew}
                onChange={(e) => setOnlyNew(e.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
              {t.onlyNew}
            </label>
          }
        >
          {shown.length === 0 && <p className="py-3 text-sm text-muted-foreground">{t.empty}</p>}
          <ul>
            {shown.map((w) => (
              <li key={key(w)} className="border-b last:border-b-0">
                <label
                  htmlFor={`w-${key(w)}`}
                  className={cn(
                    'flex min-h-12 items-center gap-3 py-2',
                    !pickable(w) && 'text-muted-foreground',
                  )}
                >
                  <input
                    id={`w-${key(w)}`}
                    type="checkbox"
                    disabled={!pickable(w)}
                    checked={picked.has(key(w)) && pickable(w)}
                    onChange={() => toggle(w)}
                    className="size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline gap-2">
                      <JapaneseText className="text-lg">{w.form ?? w.lemma}</JapaneseText>
                      {w.reading && katakanaToHiragana(w.form ?? w.lemma) !== w.reading && (
                        <JapaneseText className="text-sm text-muted-foreground">
                          {w.reading}
                        </JapaneseText>
                      )}
                      <JlptBadge level={w.jlptLevel} />
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {w.meaningsEn.join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    {t.status[w.status]}
                    <br />
                    {t.count(w.count)}
                  </span>
                </label>
                {ai.data?.enabled && w.sentence && (
                  <div className="pb-2 pl-7">
                    {explaining === key(w) ? (
                      <ExplainSentence sentence={w.sentence} onClose={() => setExplaining(null)} />
                    ) : (
                      <Button variant="ghost" size="sm" onClick={() => setExplaining(key(w))}>
                        {t.explain.button}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {/* a long list: the button stays in reach */}
          <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center gap-3 rounded-b-lg border-t bg-card px-5 py-4 max-sm:bottom-16 sm:-mx-6 sm:-mb-6 sm:px-6">
            <Button disabled={chosen.length === 0 || add.isPending} onClick={() => add.mutate()}>
              {t.add(chosen.length)}
            </Button>
            <span className="text-sm text-muted-foreground" aria-live="polite">
              {result}
            </span>
          </div>
        </Section>
      )}
    </div>
  );
}
