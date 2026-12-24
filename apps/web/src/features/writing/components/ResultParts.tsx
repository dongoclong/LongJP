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

/** Text of an answer: Japanese, or Vietnamese for translate-ja (S18 G3). */
function AnswerText({
  vi: isVi,
  className,
  children,
}: {
  vi: boolean;
  className: string;
  children: string;
}) {
  return isVi ? (
    <p lang="vi" className={className}>
      {children}
    </p>
  ) : (
    <JapaneseText className={className}>{children}</JapaneseText>
  );
}

export function GradeDetails({
  grade,
  retry,
  vi: isVi = false,
}: {
  grade: AiGrade;
  retry: boolean;
  /** The answer is Vietnamese (translate-ja): the suggestion is too. */
  vi?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <IssueList issues={grade.issues} />
      {!grade.register_ok && <p className="text-sm">{t.registerOff}</p>}
      {!retry && grade.suggestion_ja && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">{t.suggestion}</h3>
          <AnswerText vi={isVi} className="text-base whitespace-pre-wrap">
            {grade.suggestion_ja}
          </AnswerText>
        </div>
      )}
    </div>
  );
}

export function ModelAnswers({
  answers,
  terms = [],
  vi: isVi = false,
}: {
  answers: string[];
  terms?: WritingAttempt['terms'];
  vi?: boolean;
}) {
  if (answers.length === 0 && terms.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {answers.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">
            {isVi ? t.modelTranslations : t.modelAnswers}
          </h3>
          {answers.map((a) => (
            <AnswerText
              key={a}
              vi={isVi}
              className="rounded-md border-l-2 border-primary bg-muted px-3 py-2 text-base whitespace-pre-wrap"
            >
              {a}
            </AnswerText>
          ))}
        </div>
      )}
      {terms.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">{t.terms}</h3>
          <ul className="flex flex-col gap-0.5 text-sm">
            {terms.map((term) => (
              <li key={term.ja}>
                <JapaneseText>{term.ja}</JapaneseText> → {term.vi}
              </li>
            ))}
          </ul>
        </div>
      )}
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
        <span className="mr-1 text-base font-semibold text-tab-ink">{label}</span>
        {children}
      </div>
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
    </div>
  );
}
