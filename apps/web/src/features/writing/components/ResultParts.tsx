/** Pieces of a graded writing attempt: AI issues, model answers, self-grade, the "done" line. */

import type { AiGrade, AiNotice, SelfRating, WritingAttempt } from '@nihongo/shared';
import type { ReactNode } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';

const t = vi.writing;
/** A key cap inside a primary button. */
export const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';

export const SELF_KEYS: [string, SelfRating][] = [
  ['1', 'good'],
  ['2', 'ok'],
  ['3', 'not-yet'],
];

export function NoticeLine({ notice }: { notice: AiNotice | null }) {
  if (!notice) return null;
  return <p className="text-sm text-muted-foreground">{t.notice[notice]}</p>;
}

export function IssueList({ issues }: { issues: AiGrade['issues'] }) {
  if (issues.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs text-muted-foreground">{t.issues}</h3>
      <ul className="flex flex-col gap-1 text-sm">
        {issues.map((i) => (
          <li key={`${i.type}-${i.text_vi}`}>
            <span className="text-muted-foreground">{t.issueType[i.type] ?? i.type}:</span>{' '}
            {i.text_vi}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GradeDetails({ grade, retry }: { grade: AiGrade; retry: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <IssueList issues={grade.issues} />
      {!grade.register_ok && <p className="text-sm">{t.registerOff}</p>}
      {!retry && grade.suggestion_ja && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">{t.suggestion}</h3>
          <JapaneseText className="text-base whitespace-pre-wrap">
            {grade.suggestion_ja}
          </JapaneseText>
        </div>
      )}
    </div>
  );
}

export function ModelAnswers({ answers }: { answers: string[] }) {
  if (answers.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs text-muted-foreground">{t.modelAnswers}</h3>
      {answers.map((a) => (
        <JapaneseText
          key={a}
          className="rounded-md border-l-2 border-primary bg-muted px-3 py-2 text-base whitespace-pre-wrap"
        >
          {a}
        </JapaneseText>
      ))}
    </div>
  );
}

/** Tốt / Tạm / Chưa – keys 1 2 3 once the answer box is read-only. */
export function SelfGrade({
  onGrade,
  busy,
}: {
  onGrade: (rating: SelfRating) => void;
  busy: boolean;
}) {
  useHotkeys(Object.fromEntries(SELF_KEYS.map(([k, r]) => [k, () => !busy && onGrade(r)])));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{t.selfPrompt}</p>
      <div className="flex flex-wrap gap-2">
        {SELF_KEYS.map(([k, r], i) => (
          <Button
            key={r}
            variant={i === 0 ? 'default' : 'outline'}
            disabled={busy}
            onClick={() => onGrade(r)}
          >
            {t.self[r]} <Kbd className={i === 0 ? ON_PRIMARY : undefined}>{k}</Kbd>
          </Button>
        ))}
      </div>
    </div>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** Rating + next due + "Đề tiếp ↵". */
export function DoneLine({ attempt, onNext }: { attempt: WritingAttempt; onNext: () => void }) {
  useHotkeys({ Enter: onNext });
  return (
    <div className="flex flex-wrap items-center gap-3 border-t pt-3">
      <span className="text-sm">
        {attempt.rating && t.rating[attempt.rating]}
        {attempt.nextDue && ` · ${t.nextDue(when(attempt.nextDue))}`}
      </span>
      {/* Enter is a page hotkey; no autofocus here, or Enter would also click the button */}
      <Button onClick={onNext}>
        {t.next} <Kbd className={ON_PRIMARY}>↵</Kbd>
      </Button>
    </div>
  );
}

export function ExerciseHeader({
  label,
  title,
  children,
}: {
  label: string;
  title: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{label}</span>
        {children}
      </div>
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
    </div>
  );
}
