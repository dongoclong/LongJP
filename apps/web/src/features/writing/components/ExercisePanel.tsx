/**
 * One translate / register / email exercise (specs.md S16 phần 2, S7.1, S4.2).
 * Answer → AI grade (near → one retry, nothing given away) or model answer + Tốt/Tạm/Chưa.
 * Email is a multi-line box (Ctrl+Enter submits); the others use the IME answer box (Enter).
 * Nhật → Việt (S18 G3): a Vietnamese box – one line for a short sentence, multi-line when the
 * Japanese has line breaks or more than 40 characters.
 */
import type { SelfRating, WritingAttempt, WritingExercise } from '@nihongo/shared';
import { useEffect, useRef, useState } from 'react';
import { AnswerInput, type AnswerState } from '@/components/common/AnswerInput';
import { GradeMark } from '@/components/common/GradeMark';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { writingApi } from '../api';
import {
  DoneLine,
  ExerciseHeader,
  GradeDetails,
  ModelAnswers,
  NoticeLine,
  ON_PRIMARY,
  SelfGrade,
} from './ResultParts';

const t = vi.writing;
/** S18 G3: a Japanese text with line breaks or over 40 characters gets a multi-line answer box. */
export const isLongText = (ja: string) => ja.includes('\n') || [...ja].length > 40;
export const errorText = (err: unknown) => (err instanceof ApiError ? err.message : t.error);

export function ExercisePanel({
  exercise,
  onGraded,
  onNext,
}: {
  exercise: WritingExercise;
  onGraded: () => void;
  onNext: () => void;
}) {
  const [text, setText] = useState('');
  const [attempt, setAttempt] = useState<WritingAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const toVi = exercise.kind === 'translate-ja';
  const multiline = exercise.kind === 'email' || (toVi && isLongText(exercise.sourceJa ?? ''));
  const label = toVi ? t.answerLabelVi : t.answerLabel;
  const retry = attempt?.status === 'retry';
  const locked = attempt !== null && !retry;

  useEffect(() => {
    (multiline ? areaRef.current : inputRef.current)?.focus();
  }, [multiline]);

  async function run(call: () => Promise<WritingAttempt>) {
    setBusy(true);
    setError(null);
    try {
      const a = await call();
      setAttempt(a);
      if (a.status === 'retry') {
        setNudge((n) => n + 1);
        (multiline ? areaRef.current : inputRef.current)?.focus();
      }
      if (a.status === 'done') onGraded();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(value: string) {
    if (busy || locked || !value.trim()) return;
    void run(() =>
      retry && attempt
        ? writingApi.retry(attempt.attemptId, value)
        : writingApi.answer(exercise.id, value),
    );
  }

  const selfGrade = (r: SelfRating) =>
    attempt && void run(() => writingApi.selfGrade(attempt.attemptId, r));

  const verdict = attempt?.grade?.verdict ?? null;
  const state: AnswerState = busy ? 'checking' : retry ? 'near' : (verdict ?? 'idle');

  return (
    <Panel className="flex flex-col gap-5 sm:p-8">
      <ExerciseHeader label={t.instruction[exercise.kind]} title={exercise.title}>
        <RegisterTag register={exercise.register} />
        <JlptBadge level={exercise.jlptLevel} />
        {exercise.isNew && <span>{t.isNew}</span>}
      </ExerciseHeader>

      {exercise.promptVi && <p className="text-lg whitespace-pre-wrap">{exercise.promptVi}</p>}
      {exercise.sourceJa && (
        <JapaneseText
          className={cn('whitespace-pre-wrap', multiline ? 'text-lg leading-loose' : 'text-2xl')}
        >
          {exercise.sourceJa}
        </JapaneseText>
      )}
      {exercise.checklist.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs text-muted-foreground">{t.checklist}</h3>
          <ul className="list-disc pl-5 text-sm">
            {exercise.checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {multiline ? (
        <div className="relative">
          <textarea
            ref={areaRef}
            lang={toVi ? 'vi' : 'ja'}
            aria-label={label}
            value={text}
            readOnly={locked || busy}
            rows={8}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit(text);
              }
            }}
            className={cn(
              'w-full rounded-md border bg-card px-3 py-2 text-base leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring read-only:cursor-default',
              !toVi && 'font-ja',
            )}
          />
          <span className="pointer-events-none absolute top-2 right-2 size-11">
            {(retry || verdict) && (
              <GradeMark
                key={retry ? 'near' : verdict}
                grade={retry ? 'near' : (verdict ?? 'near')}
                className="size-11"
              />
            )}
          </span>
        </div>
      ) : (
        <AnswerInput
          mode={toVi ? 'vi' : 'ime'}
          value={text}
          onChange={setText}
          onSubmit={submit}
          state={state}
          readOnly={locked || busy}
          nudgeKey={nudge}
          label={label}
          inputRef={inputRef}
          className="mx-0"
        />
      )}
      {!attempt && (
        <div className="flex items-center gap-3">
          <Button disabled={busy || !text.trim()} onClick={() => submit(text)}>
            {busy ? t.grading : t.submit}{' '}
            <Kbd className={ON_PRIMARY}>{multiline ? 'Ctrl ↵' : '↵'}</Kbd>
          </Button>
        </div>
      )}

      {/* result area */}
      <div className="flex min-h-24 flex-col gap-4" aria-live="polite">
        {error && <p className="text-sm text-destructive">⚠ {error}</p>}
        {attempt && <NoticeLine notice={attempt.aiNotice} />}
        {retry && <p className="text-sm">{t.retryHint}</p>}
        {retry && (
          <div>
            <Button disabled={busy || !text.trim()} onClick={() => submit(text)}>
              {busy ? t.grading : t.submit}{' '}
              <Kbd className={ON_PRIMARY}>{multiline ? 'Ctrl ↵' : '↵'}</Kbd>
            </Button>
          </div>
        )}
        {attempt?.grade && <GradeDetails grade={attempt.grade} retry={retry} vi={toVi} />}
        {attempt && <ModelAnswers answers={attempt.modelAnswers} terms={attempt.terms} vi={toVi} />}
        {attempt?.mode === 'self' && attempt.status === 'open' && (
          <SelfGrade onGrade={selfGrade} busy={busy} />
        )}
        {attempt?.status === 'done' && <DoneLine attempt={attempt} onNext={onNext} />}
      </div>
    </Panel>
  );
}
