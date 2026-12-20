/**
 * Duyệt nội dung (specs.md S19): one draft at a time per kind (mẹo, ngữ pháp, bài đọc, đề viết).
 * Keys: Enter approve · E edit the YAML · → skip · Esc back to Settings. In the edit box:
 * Ctrl+Enter save and approve, Esc cancel. The API writes `reviewed: true` into content/*.yaml;
 * Long commits the files and runs `pnpm content:build` (new IDs: --accept-ids).
 */
import { type ContentDraft, REVIEW_KINDS, type ReviewKind } from '@nihongo/shared';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { JlptBadge } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useApproveDraft, useDraftsQuery } from '../api';
import { DraftPreview } from '../components/DraftPreview';

const t = vi.contentReview;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const [ENTER, ESC, RIGHT] = ['Enter', 'Escape', 'ArrowRight'];

export function ContentReviewPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState<ReviewKind>('rules');
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [approved, setApproved] = useState(0);
  const [newIds, setNewIds] = useState<string[]>([]);
  const drafts = useDraftsQuery(kind);
  const data = drafts.data;
  const left = (data?.drafts ?? []).filter((d) => !skipped.has(d.id));
  const current = left[0] ?? null;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>

      <div role="tablist" aria-label={t.title} className="flex flex-wrap gap-x-1 border-b">
        {REVIEW_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              '-mb-px flex min-h-11 flex-col items-start border-b-2 px-3 py-1 text-left text-sm transition-colors duration-[var(--dur-fast)]',
              kind === k
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{t.kinds[k]}</span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {data ? t.counts(data.counts[k]) : ' '}
            </span>
          </button>
        ))}
      </div>

      {drafts.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {data && !data.available && <p className="text-sm text-muted-foreground">{t.unavailable}</p>}
      {data?.available && !current && (
        <p className="text-sm text-muted-foreground">
          {data.drafts.length > 0 ? t.allSkipped : t.empty}
        </p>
      )}
      {current && (
        // keyed by the draft: the next one starts fresh (no edit box left open)
        <DraftCard
          key={current.id}
          draft={current}
          onApproved={(isNew) => {
            setApproved((n) => n + 1);
            if (isNew) setNewIds((ids) => [...ids, current.id]);
          }}
          onSkip={() => setSkipped((s) => new Set(s).add(current.id))}
          onLeave={() => navigate(ROUTES.settings)}
        />
      )}

      {approved > 0 && (
        <div className="flex flex-col gap-1 border-t pt-4 text-sm" aria-live="polite">
          <p>{t.done(approved)}</p>
          {newIds.length > 0 && (
            <p className="text-muted-foreground">{t.newIds(newIds.join(', '))}</p>
          )}
        </div>
      )}
    </div>
  );
}

function DraftCard({
  draft,
  onApproved,
  onSkip,
  onLeave,
}: {
  draft: ContentDraft;
  onApproved: (newId: boolean) => void;
  onSkip: () => void;
  onLeave: () => void;
}) {
  const approve = useApproveDraft();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(draft.yaml);
  const area = useRef<HTMLTextAreaElement>(null);
  const busy = approve.isPending;

  useEffect(() => {
    if (editing) area.current?.focus();
  }, [editing]);

  const run = (yaml?: string) => {
    if (busy) return;
    approve
      .mutateAsync({ id: draft.id, ...(yaml !== undefined && { yaml }) })
      .then((r) => onApproved(r.newId))
      .catch(() => undefined); // shown below
  };

  useHotkeys(
    {
      [ENTER]: () => run(),
      e: () => setEditing(true),
      [RIGHT]: onSkip,
      [ESC]: onLeave,
    },
    { enabled: !editing },
  );

  const error =
    approve.error instanceof ApiError ? approve.error.message : approve.isError ? t.error : null;

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{draft.id}</span>
          <JlptBadge level={draft.jlptLevel} />
          <span>{t.file(draft.file)}</span>
        </div>
        <h2 className="text-lg font-semibold">{draft.label}</h2>
      </header>

      {editing ? (
        <label htmlFor="draft-yaml" className="flex flex-col gap-1 text-sm">
          {t.yamlLabel}
          <textarea
            id="draft-yaml"
            ref={area}
            value={text}
            rows={18}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                run(text);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditing(false);
                setText(draft.yaml);
              }
            }}
            className="w-full rounded-md border bg-card px-3 py-2 font-mono text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      ) : (
        <DraftPreview draft={draft} />
      )}

      {error && <p className="text-sm text-destructive">⚠ {error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        {editing ? (
          <>
            <Button disabled={busy} onClick={() => run(text)}>
              {t.saveApprove} <Kbd className={ON_PRIMARY}>Ctrl ↵</Kbd>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setEditing(false);
                setText(draft.yaml);
              }}
            >
              {t.cancel} <Kbd>Esc</Kbd>
            </Button>
          </>
        ) : (
          <>
            <Button disabled={busy} onClick={() => run()}>
              {t.approve} <Kbd className={ON_PRIMARY}>↵</Kbd>
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)}>
              {t.edit} <Kbd>E</Kbd>
            </Button>
            <Button variant="ghost" onClick={onSkip}>
              {t.skip} <Kbd>→</Kbd>
            </Button>
          </>
        )}
      </div>
      {!editing && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <Shortcut keys="↵" label={t.keys.approve} />
          <Shortcut keys="E" label={t.keys.edit} />
          <Shortcut keys="→" label={t.keys.skip} />
        </p>
      )}
    </section>
  );
}
