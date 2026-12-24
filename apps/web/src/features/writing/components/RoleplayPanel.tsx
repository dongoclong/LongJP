/**
 * Typed role-play (specs.md S16 phần 2): the AI plays the Japanese side, up to 8 turns of Long,
 * then an AI review → rating. Without AI each of Long's lines is followed by the model line of
 * the scenario and a hint for the next one; at the end Long grades himself.
 */
import type { SelfRating, WritingAttempt, WritingExercise } from '@nihongo/shared';
import { Fragment, useEffect, useRef, useState } from 'react';
import { AnswerInput } from '@/components/common/AnswerInput';
import { GradeMark } from '@/components/common/GradeMark';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { cn } from '@/lib/utils';
import { writingApi } from '../api';
import { errorText } from './ExercisePanel';
import {
  DoneLine,
  ExerciseHeader,
  IssueList,
  NoticeLine,
  ON_PRIMARY,
  SelfGrade,
} from './ResultParts';

const t = vi.writing;
const r = t.roleplay;

export function RoleplayPanel({
  exercise,
  onGraded,
  onNext,
}: {
  exercise: WritingExercise;
  onGraded: () => void;
  onNext: () => void;
}) {
  const [attempt, setAttempt] = useState<WritingAttempt | null>(null);
  const [notice, setNotice] = useState<WritingAttempt['aiNotice']>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const info = exercise.roleplay;

  const open = attempt?.status === 'open';
  const canType = open && !attempt.finished;
  useEffect(() => {
    if (canType && !busy) inputRef.current?.focus();
  }, [canType, busy]);

  async function run(call: () => Promise<WritingAttempt>) {
    setBusy(true);
    setError(null);
    try {
      const a = await call();
      setAttempt(a);
      if (a.aiNotice) setNotice(a.aiNotice);
      if (a.status === 'done') onGraded();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const start = () => !busy && void run(() => writingApi.startRoleplay(exercise.id));
  useHotkeys({ Enter: start }, { enabled: attempt === null });

  function send(value: string) {
    if (!attempt || busy || !value.trim()) return;
    setText('');
    void run(() => writingApi.turn(attempt.attemptId, value));
  }
  const finish = () => attempt && !busy && void run(() => writingApi.finish(attempt.attemptId));
  const selfGrade = (rating: SelfRating) =>
    attempt && void run(() => writingApi.selfGrade(attempt.attemptId, rating));

  const userTurns = attempt?.turns?.filter((x) => x.role === 'user').length ?? 0;
  // AI mode: closing the conversation asks the AI for its review; self mode at the end: grade
  const needsFinish = open && userTurns > 0 && !(attempt.mode === 'self' && attempt.finished);
  let userIndex = 0;

  return (
    <Panel className="flex flex-col gap-5 sm:p-8">
      <ExerciseHeader label={t.instruction.roleplay} title={exercise.title}>
        <RegisterTag register={exercise.register} />
        <JlptBadge level={exercise.jlptLevel} />
        {exercise.isNew && <span>{t.isNew}</span>}
      </ExerciseHeader>
      <p className="text-base">{exercise.promptVi}</p>
      {info && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{r.you}</dt>
          <dd>
            <JapaneseText>{info.userRole}</JapaneseText>
          </dd>
          <dt className="text-muted-foreground">{r.partner}</dt>
          <dd>
            <JapaneseText>{info.aiRole}</JapaneseText>
          </dd>
          <dt className="text-muted-foreground">{r.goal}</dt>
          <dd>{info.goalVi}</dd>
        </dl>
      )}

      {!attempt && (
        <div>
          <Button disabled={busy} onClick={start}>
            {r.start} <Kbd className={ON_PRIMARY}>↵</Kbd>
          </Button>
        </div>
      )}

      {attempt?.turns && (
        <ol className="flex flex-col gap-3" aria-live="polite">
          {attempt.turns.map((turn, i) => {
            const model = turn.role === 'user' ? attempt.modelTurns[userIndex++] : undefined;
            return (
              // turns only ever get appended – the index is stable
              // biome-ignore lint/suspicious/noArrayIndexKey: append-only list
              <Fragment key={i}>
                <li
                  className={cn(
                    'flex max-w-[85%] flex-col gap-0.5 rounded-lg px-4 py-3',
                    turn.role === 'user'
                      ? 'self-end bg-tab-bg text-tab-ink'
                      : 'self-start bg-muted',
                  )}
                >
                  <span className="text-xs opacity-75">
                    {turn.role === 'user' ? r.you : r.partner}
                  </span>
                  <JapaneseText className="text-base">{turn.text}</JapaneseText>
                </li>
                {model && (
                  <li className="flex max-w-[85%] flex-col gap-0.5 self-end border-l-2 border-primary pl-3 text-sm">
                    <span className="text-xs text-muted-foreground">{r.model}</span>
                    <JapaneseText>{model.modelJa}</JapaneseText>
                  </li>
                )}
              </Fragment>
            );
          })}
        </ol>
      )}

      {attempt && (
        <div className="flex flex-col gap-3">
          <NoticeLine notice={notice} />
          {canType && (
            <>
              {attempt.nextHintVi && (
                <p className="text-sm text-muted-foreground">
                  {r.hint}: {attempt.nextHintVi}
                </p>
              )}
              <AnswerInput
                mode="ime"
                value={text}
                onChange={setText}
                onSubmit={send}
                state={busy ? 'checking' : 'idle'}
                readOnly={busy}
                label={r.turnLabel}
                inputRef={inputRef}
                className="mx-0"
              />
              <p className="text-xs text-muted-foreground">
                {busy ? r.sending : r.turnsLeft(attempt.turnsLeft ?? 0)}
              </p>
            </>
          )}
          {open && attempt.finished && <p className="text-sm">{r.finished}</p>}
          {needsFinish && (
            <div>
              <Button
                variant={attempt.finished ? 'default' : 'outline'}
                disabled={busy}
                onClick={finish}
              >
                {busy && attempt.mode === 'ai'
                  ? r.reviewing
                  : attempt.finished
                    ? r.review
                    : r.finish}
              </Button>
            </div>
          )}
          {error && <p className="text-sm text-destructive">⚠ {error}</p>}
          {attempt.mode === 'self' && open && attempt.finished && (
            <SelfGrade onGrade={selfGrade} busy={busy} />
          )}
          {attempt.review && (
            <div className="flex flex-col gap-3 border-t pt-3">
              <div className="flex items-center gap-3">
                <h3 className="font-semibold">{r.reviewTitle}</h3>
                <GradeMark grade={attempt.review.verdict} className="size-9" />
              </div>
              <p className="text-sm">{attempt.review.summary_vi}</p>
              <IssueList issues={attempt.review.issues} />
              {attempt.review.better.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs text-muted-foreground">{r.better}</h3>
                  <ul className="flex flex-col gap-2 text-sm">
                    {attempt.review.better.map((b) => (
                      <li key={`${b.turn}-${b.original}`} className="flex flex-col">
                        <span className="text-xs text-muted-foreground">{r.turnN(b.turn)}</span>
                        <JapaneseText className="text-muted-foreground line-through">
                          {b.original}
                        </JapaneseText>
                        <JapaneseText>{b.suggestion_ja}</JapaneseText>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {attempt.status === 'done' && <DoneLine attempt={attempt} onNext={onNext} />}
        </div>
      )}
    </Panel>
  );
}
