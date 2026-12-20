/**
 * Buổi nói thật – real-talk log (specs.md S18 G8c, S13). A form for one session; after saving,
 * its phrases are proposals Long edits and adds one by one (nothing enters the queue by itself).
 * Items still missing their right sentence wait below; recent sessions keep their proposals.
 * Sensitive (S11): stays on this machine – the page only talks to /api/real-talk.
 */
import {
  REAL_TALK_KINDS,
  type RealTalkCreate,
  type RealTalkKind,
  type RealTalkLog,
  type RealTalkPhrase,
} from '@nihongo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';
import { realTalkApi } from '../api';

const t = vi.speaking.realTalk;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const KEY = ['speaking', 'real-talk'] as const;

interface DraftPhrase {
  key: number;
  kind: RealTalkKind;
  recorded: string;
  correct: string;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function RealTalkPanel() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: realTalkApi.list, retry: false });
  const [justSaved, setJustSaved] = useState<number | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: KEY });

  const logs = list.data?.logs ?? [];
  const saved = logs.find((l) => l.id === justSaved) ?? null;

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">{t.intro}</p>
      {list.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}

      {saved ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">{t.proposalsTitle}</h2>
          <p className="text-sm text-muted-foreground">{t.proposalsHint}</p>
          <Proposals log={saved} onChange={refresh} />
          <div>
            <Button variant="outline" onClick={() => setJustSaved(null)}>
              {t.newTitle}
            </Button>
          </div>
        </section>
      ) : (
        <NewSession
          onSaved={(log) => {
            setJustSaved(log.id);
            refresh();
          }}
        />
      )}

      <Pending items={list.data?.pending ?? []} onChange={refresh} />

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t.historyTitle}</h2>
        {logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.historyEmpty}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {logs
              .filter((l) => l.id !== justSaved)
              .map((l) => (
                <li key={l.id}>
                  <details className="rounded-md border bg-card px-3 py-2">
                    <summary className="cursor-pointer text-sm">
                      <span className="tabular-nums">{l.date}</span> · {l.context}{' '}
                      <span className="text-muted-foreground">
                        · {t.count(l.phrases.length, l.phrases.filter((p) => p.itemId).length)}
                      </span>
                    </summary>
                    <div className="pt-3">
                      <Proposals log={l} onChange={refresh} />
                    </div>
                  </details>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- new session ----------

function NewSession({ onSaved }: { onSaved: (log: RealTalkLog) => void }) {
  const id = useId();
  const [date, setDate] = useState(today);
  const [context, setContext] = useState('');
  const [notes, setNotes] = useState('');
  const [next, setNext] = useState(1);
  const [phrases, setPhrases] = useState<DraftPhrase[]>([
    { key: 0, kind: 'missed-hearing', recorded: '', correct: '' },
  ]);
  const save = useMutation({
    mutationFn: (body: RealTalkCreate) => realTalkApi.create(body),
    onSuccess: onSaved,
  });
  const filled = phrases.filter((p) => p.recorded.trim());
  const canSave = context.trim() !== '' && filled.length > 0 && !save.isPending;

  const update = (key: number, patch: Partial<DraftPhrase>) =>
    setPhrases((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const submit = () => {
    if (!canSave) return;
    save.mutate({
      date,
      context: context.trim(),
      notes: notes.trim() || null,
      phrases: filled.map((p) => ({
        kind: p.kind,
        recorded: p.recorded.trim(),
        correct: p.correct.trim() || null,
      })),
    });
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          submit();
        }
      }}
    >
      <h2 className="text-base font-semibold">{t.newTitle}</h2>
      <div className="flex flex-wrap gap-3">
        <label htmlFor={`${id}-date`} className="flex flex-col gap-1 text-sm">
          {t.date}
          <Input
            id={`${id}-date`}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-44"
          />
        </label>
        <label htmlFor={`${id}-context`} className="flex min-w-60 flex-1 flex-col gap-1 text-sm">
          {t.context}
          <Input
            id={`${id}-context`}
            value={context}
            maxLength={200}
            placeholder={t.contextPlaceholder}
            onChange={(e) => setContext(e.target.value)}
          />
        </label>
      </div>

      <ol className="flex flex-col gap-4">
        {phrases.map((p, n) => (
          <li key={p.key} className="flex flex-col gap-2 border-l-2 pl-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">{t.phrase(n + 1)}</span>
              <fieldset className="flex gap-1" aria-label={t.phrase(n + 1)}>
                {REAL_TALK_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={p.kind === k}
                    onClick={() => update(p.key, { kind: k })}
                    className={cn(
                      'min-h-9 rounded-md border px-3 text-sm transition-colors duration-[var(--dur-fast)]',
                      p.kind === k ? 'border-ring text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {t.kind[k]}
                  </button>
                ))}
              </fieldset>
              {phrases.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPhrases((ps) => ps.filter((x) => x.key !== p.key))}
                >
                  {t.removePhrase}
                </Button>
              )}
            </div>
            <label htmlFor={`${id}-r${p.key}`} className="flex flex-col gap-1 text-sm">
              {t.recorded}
              <Input
                id={`${id}-r${p.key}`}
                value={p.recorded}
                maxLength={500}
                placeholder={t.recordedHint}
                onChange={(e) => update(p.key, { recorded: e.target.value })}
              />
            </label>
            <label htmlFor={`${id}-c${p.key}`} className="flex flex-col gap-1 text-sm">
              {t.correct}
              <Input
                id={`${id}-c${p.key}`}
                lang="ja"
                className="font-ja"
                value={p.correct}
                maxLength={500}
                onChange={(e) => update(p.key, { correct: e.target.value })}
              />
            </label>
          </li>
        ))}
      </ol>
      <div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setPhrases((ps) => [
              ...ps,
              { key: next, kind: 'missed-hearing', recorded: '', correct: '' },
            ]);
            setNext((k) => k + 1);
          }}
        >
          + {t.addPhrase}
        </Button>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t.notes}
        <textarea
          value={notes}
          rows={3}
          maxLength={2000}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-md border bg-card px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {save.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      <div>
        <Button type="submit" disabled={!canSave}>
          {save.isPending ? t.saving : t.save} <Kbd className={ON_PRIMARY}>Ctrl ↵</Kbd>
        </Button>
      </div>
    </form>
  );
}

// ---------- proposals ----------

function Proposals({ log, onChange }: { log: RealTalkLog; onChange: () => void }) {
  return (
    <ul className="flex flex-col gap-3">
      {log.phrases.map((p) => (
        <Proposal key={p.index} logId={log.id} phrase={p} onChange={onChange} />
      ))}
    </ul>
  );
}

function Proposal({
  logId,
  phrase,
  onChange,
}: {
  logId: number;
  phrase: RealTalkPhrase;
  onChange: () => void;
}) {
  const [recorded, setRecorded] = useState(phrase.recorded);
  const [correct, setCorrect] = useState(phrase.correct ?? '');
  const add = useMutation({
    mutationFn: () =>
      realTalkApi.add(logId, phrase.index, {
        recorded: recorded.trim(),
        correct: correct.trim() || null,
      }),
    onSuccess: onChange,
  });
  const added = phrase.itemId !== null;

  return (
    <li className="flex flex-col gap-2 rounded-md border bg-card p-3">
      <span className="text-xs text-muted-foreground">{t.kind[phrase.kind]}</span>
      {added ? (
        <>
          <p className="text-sm">{phrase.recorded}</p>
          {phrase.correct && <JapaneseText className="text-base">{phrase.correct}</JapaneseText>}
          <span className="text-sm text-muted-foreground">✓ {t.added}</span>
        </>
      ) : (
        <>
          <Input
            aria-label={t.recorded}
            value={recorded}
            maxLength={500}
            onChange={(e) => setRecorded(e.target.value)}
          />
          <Input
            aria-label={t.correct}
            placeholder={t.correct}
            lang="ja"
            className="font-ja"
            value={correct}
            maxLength={500}
            onChange={(e) => setCorrect(e.target.value)}
          />
          {add.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
          <div>
            <Button
              variant="outline"
              size="sm"
              disabled={!recorded.trim() || add.isPending}
              onClick={() => add.mutate()}
            >
              {t.add}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

// ---------- waiting for the right sentence ----------

function Pending({
  items,
  onChange,
}: {
  items: { itemId: string; situation: string; kind: RealTalkKind; recorded: string }[];
  onChange: () => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{t.pendingTitle}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.pendingEmpty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((i) => (
            <PendingItem key={i.itemId} item={i} onChange={onChange} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PendingItem({
  item,
  onChange,
}: {
  item: { itemId: string; situation: string; kind: RealTalkKind; recorded: string };
  onChange: () => void;
}) {
  const [correct, setCorrect] = useState('');
  const save = useMutation({
    mutationFn: () => realTalkApi.setCorrect(item.itemId, correct.trim()),
    onSuccess: onChange,
  });
  return (
    <li className="flex flex-col gap-2 rounded-md border bg-card p-3">
      <span className="text-xs text-muted-foreground">
        {item.situation} · {t.kind[item.kind]}
      </span>
      <p className="text-sm">{item.recorded}</p>
      <Input
        aria-label={t.correct}
        placeholder={t.correct}
        lang="ja"
        className="font-ja"
        value={correct}
        maxLength={500}
        onChange={(e) => setCorrect(e.target.value)}
      />
      {save.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={!correct.trim() || save.isPending}
          onClick={() => save.mutate()}
        >
          {t.saveCorrect}
        </Button>
      </div>
    </li>
  );
}
