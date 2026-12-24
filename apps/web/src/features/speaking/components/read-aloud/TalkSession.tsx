/**
 * Levels 2–3 (specs.md S21): prepare against the clock – reading a document silently, or getting
 * ready for a situation – then speak, correct the recognized text (R13), and check the talk against
 * a list: the AI ticks it, or Long does after seeing the model answer.
 * Keys: Enter start / ready · Space record / end · Ctrl+Enter check · H furigana.
 */
import {
  PRESENT_SECONDS,
  READ_ALOUD_AUDIENCES,
  type ReadAloudAttempt,
  type ReadAloudAudience,
  type ReadAloudText,
  type RetellCheck,
  SPEAK_MAX_SECONDS,
} from '@nihongo/shared';
import { useEffect, useRef, useState } from 'react';
import { useFuriganaStore } from '@/components/common/furigana-store';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { Panel, Section } from '@/components/common/Panel';
import { Segmented } from '@/components/common/Segmented';
import { Skeleton } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { recorder } from '@/lib/recorder';
import { stt } from '@/lib/stt';
import { cn } from '@/lib/utils';
import { readAloudApi } from '../../api';
import { usePlayback } from '../../hooks/usePlayback';
import { useReadAloudTextQuery } from '../../hooks/useReadAloud';
import { type Speech, useSpeech } from '../../hooks/useSpeech';
import { ProposalLine } from '../ProposalLine';
import { AttemptHistory } from './AttemptHistory';
import { mmss, percent } from './format';
import { MicButton } from './MicButton';
import { SessionHead } from './SessionHead';
import { TokenText } from './TokenText';

const t = vi.speaking.readAloud;
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';
const ENTER = 'Enter';
type Phase = 'intro' | 'prepare' | 'speak' | 'check';

export function TalkSession({
  level,
  textId,
  onClose,
}: {
  level: 2 | 3;
  textId: string;
  onClose: () => void;
}) {
  const text = useReadAloudTextQuery(level, textId);
  const [round, setRound] = useState(0);
  if (text.isError) return <p className="text-sm text-destructive">⚠ {t.error}</p>;
  if (!text.data) return <Skeleton className="h-96 rounded-lg" />;
  return (
    <Talk key={round} text={text.data} onAgain={() => setRound(round + 1)} onClose={onClose} />
  );
}

/** Seconds since `running` became true; stops with it. */
function useSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const from = Date.now();
    setSeconds(0);
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - from) / 1000)), 250);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

/** Level 2 keeps the document on screen only while preparing. */
function Document({ text }: { text: ReadAloudText }) {
  return (
    <Panel className="flex flex-col gap-2 sm:p-8">
      {text.lines.map((line, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a text never reorder
        <p key={n} className="text-lg">
          {line.map((s, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: sentences never reorder
            <TokenText key={i} tokens={s.tokens} />
          ))}
        </p>
      ))}
    </Panel>
  );
}

function Situation({ text, facts }: { text: ReadAloudText; facts: boolean }) {
  return (
    <Panel className="flex flex-col gap-4">
      <p className="text-lg">{text.promptVi}</p>
      {facts && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{t.facts}</h3>
            <ul className="list-disc pl-5">
              {text.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{t.checklist}</h3>
            <ul className="list-disc pl-5">
              {text.checklist.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Talk({
  text,
  onAgain,
  onClose,
}: {
  text: ReadAloudText;
  onAgain: () => void;
  onClose: () => void;
}) {
  const retell = text.level === 2;
  const speech = useSpeech();
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const canRecord = recorder.isAvailable();
  const [phase, setPhase] = useState<Phase>('intro');
  const [audience, setAudience] = useState<ReadAloudAudience>('client');
  const [said, setSaid] = useState<Speech | null>(null);
  const [draft, setDraft] = useState('');
  const [attempt, setAttempt] = useState<ReadAloudAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const on = speech.state === 'on';
  const team = retell && audience === 'team';

  const prepared = useSeconds(phase === 'prepare');
  const left = Math.max(0, (text.prepSeconds ?? 0) - prepared);
  const spoken = useSeconds(on);
  useEffect(() => {
    if (phase === 'prepare' && left === 0) setPhase('speak');
  }, [phase, left]);

  async function end() {
    const result = await speech.finish();
    if (!result) return;
    setSaid(result);
    setDraft(result.text);
    setPhase('check');
  }
  const endRef = useRef(end);
  endRef.current = end;
  useEffect(() => {
    if (on && spoken >= SPEAK_MAX_SECONDS) void endRef.current();
  }, [on, spoken]);

  const mic = () => {
    if (!canRecord) return;
    if (on) void end();
    else if (speech.state === 'idle') void speech.start(team ? 'vi-VN' : 'ja-JP');
  };
  const typeInstead = () => {
    speech.cancel();
    setPhase('check');
  };

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const result = await readAloudApi.submit({
        textId: text.id,
        level: text.level,
        ...(retell && { audience }),
        transcript: draft,
        durationMs: said?.speechMs ?? null,
        longPauses: said?.longPauses ?? null,
      });
      setAttempt(result);
      // the recording is a bonus: the talk and its score are saved without it
      if (said) readAloudApi.saveRecording(result.id, said.parts).catch(() => {});
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const leave = () => {
    speech.cancel();
    onClose();
  };

  const next = () => {
    if (phase === 'intro') setPhase('prepare');
    else if (phase === 'prepare') setPhase('speak');
  };
  useHotkeys(
    {
      Enter: next,
      ' ': () => phase === 'speak' && mic(),
      h: toggleFurigana,
      // the corrected text is not thrown away by one key
      ...(phase !== 'check' && { Escape: leave }),
    },
    { enabled: attempt === null },
  );

  if (attempt) {
    return (
      <TalkResult
        text={text}
        attempt={attempt}
        said={said}
        onGraded={setAttempt}
        onAgain={onAgain}
        onClose={onClose}
      />
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <SessionHead {...text} onClose={leave} />

      {phase === 'intro' && (
        <>
          {!retell && <Situation text={text} facts={false} />}
          <Panel tone="tab" className="flex flex-col items-start gap-4">
            <p>{retell ? t.retellIntro(mmss(text.prepSeconds ?? 0)) : t.presentIntro}</p>
            {retell && (
              <Segmented
                label={t.audienceLabel}
                name="audience"
                options={READ_ALOUD_AUDIENCES.map((key) => ({ key, label: t.audience[key] }))}
                value={audience}
                onChange={setAudience}
              />
            )}
            <Button onClick={next}>
              {retell ? t.startReading : t.startPreparing} <Kbd className={ON_PRIMARY}>↵</Kbd>
            </Button>
          </Panel>
          <AttemptHistory history={text.history} />
        </>
      )}

      {phase === 'prepare' && (
        <>
          <div className="flex items-center justify-between gap-4">
            <p className="font-medium">{retell ? t.reading : t.preparing}</p>
            <span
              role="timer"
              className={cn(
                'rounded-full px-3 py-1 text-lg font-bold tabular-nums',
                left <= 10 ? 'bg-kihada-bg text-kihada-ink' : 'bg-card shadow-small',
              )}
            >
              {mmss(left)}
            </span>
          </div>
          {retell ? <Document text={text} /> : <Situation text={text} facts />}
          <Button className="self-center" onClick={next}>
            {retell ? t.doneReading : t.donePreparing} <Kbd className={ON_PRIMARY}>↵</Kbd>
          </Button>
        </>
      )}

      {phase === 'speak' && (
        <>
          {retell ? (
            <Panel className="text-center">
              <p className="text-lg font-medium">{t.tell[audience]}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.hidden}</p>
            </Panel>
          ) : (
            <Situation text={text} facts />
          )}
          <div className="flex flex-col items-center gap-3" aria-live="polite">
            <MicButton
              on={on}
              level={speech.level}
              disabled={!canRecord || speech.state === 'starting' || speech.state === 'stopping'}
              label={on ? t.finish : t.record}
              onClick={mic}
            />
            <p className="min-h-6 text-sm font-medium tabular-nums" aria-live="off">
              {on ? `${mmss(spoken)} · ${t.talkEndHint}` : t.talkHint}
            </p>
            {on && speech.text && (
              <p lang={team ? undefined : 'ja'} className="max-w-prose text-muted-foreground">
                {speech.text}
              </p>
            )}
            {!canRecord && <p className="text-center text-sm">{t.noMicTalk}</p>}
            {canRecord && !stt.isAvailable() && (
              <p className="text-center text-sm text-muted-foreground">{t.noRecognitionTalk}</p>
            )}
            {speech.problem && (
              <p className="text-center text-sm text-destructive">⚠ {t.problem[speech.problem]}</p>
            )}
            {!on && (
              <Button variant="ghost" size="sm" onClick={typeInstead}>
                {t.typeInstead}
              </Button>
            )}
          </div>
        </>
      )}

      {phase === 'check' && (
        <Panel className="flex flex-col gap-3">
          <label htmlFor="talk-text" className="font-medium">
            {said && !said.text ? t.nothingRecognized : t.correctIt}
          </label>
          <textarea
            id="talk-text"
            // biome-ignore lint/a11y/noAutofocus: the only thing to do on this step
            autoFocus
            lang={team ? undefined : 'ja'}
            rows={7}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing)
                return;
              e.preventDefault();
              void submit();
            }}
            className={cn(
              'rounded-md border bg-card px-3 py-2 text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring',
              !team && 'font-ja',
            )}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={busy} onClick={() => void submit()}>
              {busy ? t.grading : t.check} <Kbd className={ON_PRIMARY}>Ctrl ↵</Kbd>
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPhase('speak')}>
              {t.speakAgain}
            </Button>
          </div>
          {error && <p className="text-sm text-destructive">⚠ {t.error}</p>}
        </Panel>
      )}

      {(phase === 'prepare' || phase === 'speak') && (
        <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {phase === 'speak' && <Shortcut keys="Space" label={t.keys.talk} />}
          {phase === 'prepare' && retell && <Shortcut keys="H" label={t.keys.furigana} />}
          <Shortcut keys="Esc" label={t.keys.leave} />
        </p>
      )}
    </section>
  );
}

function TalkResult({
  text,
  attempt,
  said,
  onGraded,
  onAgain,
  onClose,
}: {
  text: ReadAloudText;
  attempt: ReadAloudAttempt;
  said: Speech | null;
  onGraded: (a: ReadAloudAttempt) => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const playback = usePlayback();
  const [ticks, setTicks] = useState(() => attempt.checklist.map(() => false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const self = attempt.status === 'self';
  const seconds = attempt.durationMs === null ? null : Math.round(attempt.durationMs / 1000);
  const covered = attempt.checklist.filter((c) => c.ok).length;
  const label = (c: string) => (text.level === 2 ? t.retellChecks[c as RetellCheck] : c);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      onGraded(await readAloudApi.selfGrade(attempt.id, ticks));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  useHotkeys({ [ENTER]: () => (self ? void save() : onAgain()), Escape: onClose });

  return (
    <section className="flex flex-col gap-5">
      <SessionHead {...text} onClose={onClose} />
      <Panel tone="tab" className="flex flex-col gap-4" aria-live="polite">
        {self ? (
          <p>{attempt.aiNotice ? t.selfNotice[attempt.aiNotice] : t.selfPlain}</p>
        ) : (
          <p className="text-3xl font-bold tabular-nums">
            {percent(attempt.share ?? 0)}{' '}
            <span className="text-base font-medium">
              {t.covered(covered, attempt.checklist.length)}
            </span>
          </p>
        )}
        {attempt.review && <p>{attempt.review.summary_vi}</p>}
        {text.level === 3 && seconds !== null && (
          <p className="text-sm">
            {t.length(mmss(seconds))}
            {seconds < PRESENT_SECONDS.min && ` – ${t.tooShort}`}
            {seconds > PRESENT_SECONDS.max && ` – ${t.tooLong}`}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!self && (
            <Button onClick={onAgain}>
              {t.again} <Kbd className={ON_PRIMARY}>↵</Kbd>
            </Button>
          )}
          {said && (
            <Button
              variant="outline"
              onClick={() =>
                playback.toggle(
                  'mine',
                  said.parts.map((audio) => ({ audio })),
                )
              }
            >
              {playback.playing === 'mine' ? t.stop : t.playMine}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.other}
          </Button>
        </div>
      </Panel>

      <Section title={self ? t.tickTitle : t.checklist} className="gap-1">
        <ul className="flex flex-col divide-y">
          {attempt.checklist.map((c, i) => (
            <li key={c.text}>
              {self ? (
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    checked={ticks[i]}
                    onChange={(e) =>
                      setTicks(ticks.map((x, n) => (n === i ? e.target.checked : x)))
                    }
                    className="size-5 shrink-0 accent-primary"
                  />
                  {label(c.text)}
                </label>
              ) : (
                <div className="flex gap-3 py-2">
                  <span
                    aria-hidden="true"
                    className={cn('font-bold', c.ok ? 'text-matcha-ink' : 'text-muted-foreground')}
                  >
                    {c.ok ? '✓' : '–'}
                  </span>
                  <div>
                    <p className={cn(!c.ok && 'text-muted-foreground')}>
                      <span className="sr-only">{c.ok ? t.pointOk : t.pointMissing}: </span>
                      {label(c.text)}
                    </p>
                    {attempt.review?.points[i]?.note_vi && (
                      <p className="text-sm text-muted-foreground">
                        {attempt.review.points[i]?.note_vi}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        {self && (
          <div className="flex items-center gap-3 pt-2">
            <Button disabled={busy} onClick={() => void save()}>
              {t.saveTicks} <Kbd className={ON_PRIMARY}>↵</Kbd>
            </Button>
            {error && <p className="text-sm text-destructive">⚠ {t.error}</p>}
          </div>
        )}
      </Section>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Section title={t.yours}>
          <p
            lang={attempt.audience === 'team' ? undefined : 'ja'}
            className="whitespace-pre-wrap leading-relaxed"
          >
            {attempt.transcript || <span lang="vi">{t.noText}</span>}
          </p>
          {(attempt.review?.issues.length ?? 0) > 0 && (
            <ul className="mt-3 flex list-disc flex-col gap-1 border-t pt-3 pl-5 text-sm">
              {attempt.review?.issues.map((issue, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                <li key={i}>{issue.text_vi}</li>
              ))}
            </ul>
          )}
        </Section>
        <Section title={text.level === 2 && attempt.audience === 'client' ? t.source : t.model}>
          {attempt.models.map((m) =>
            attempt.audience === 'team' ? (
              <p key={m} className="whitespace-pre-wrap leading-relaxed">
                {m}
              </p>
            ) : (
              <JapaneseText key={m} className="block whitespace-pre-wrap leading-relaxed">
                {m}
              </JapaneseText>
            ),
          )}
        </Section>
      </div>

      {attempt.proposals.length > 0 && (
        <Section title={vi.speaking.ai.better} className="gap-3">
          <p className="text-sm text-muted-foreground">{t.proposalsHint}</p>
          {attempt.proposals.map((p) => (
            <ProposalLine
              key={p.index}
              original={p.recorded}
              suggestion={p.correct}
              added={p.added}
              onAdd={(correct) => readAloudApi.addPhrase(attempt.id, { index: p.index, correct })}
            />
          ))}
        </Section>
      )}
    </section>
  );
}
