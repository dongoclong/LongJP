/**
 * Mock test questions on the test screen (specs.md S19 "Chi tiết (h)"): the shared passage of
 * 読解 / 文章の文法, the question line (blank, underline, ★ slots, the word of 用法), and the
 * listening script – read aloud once (each speaker in its own voice), shown only in the result
 * or when there is no Japanese voice.
 */
import type { TestQuestion } from '@nihongo/shared';
import { JapaneseText } from '@/components/common/JapaneseText';
import { JlptSentence } from '@/components/common/JlptSentence';
import { Kbd } from '@/components/common/Kbd';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { speakScript, tts } from '@/lib/tts';
import { cn } from '@/lib/utils';

const t = vi.tests.jlpt;

export function PassageBlock({
  passage,
  className,
}: {
  passage: NonNullable<TestQuestion['passage']>;
  className?: string;
}) {
  return (
    <article
      className={cn(
        'w-full max-w-2xl overflow-auto rounded-lg bg-card px-5 py-4 shadow-small',
        className,
      )}
    >
      {passage.title && (
        <h2 lang="ja" className="mb-2 font-semibold">
          {passage.title}
        </h2>
      )}
      <JapaneseText className="block whitespace-pre-wrap text-lg leading-[2]">
        {passage.text}
      </JapaneseText>
    </article>
  );
}

/** The line Long answers: sentence, word or passage question. */
export function QuestionLine({
  question,
  small = false,
}: {
  question: TestQuestion;
  small?: boolean;
}) {
  const text = question.textJa;
  if (!text) return null;
  if (question.questionType === '文章の文法') {
    return <p className={small ? 'text-base' : 'text-lg'}>{t.blank(text)}</p>;
  }
  if (question.questionType === '用法') {
    return (
      <JapaneseText study className={small ? 'text-2xl' : 'text-study-word leading-tight'}>
        {text}
      </JapaneseText>
    );
  }
  return (
    <JlptSentence
      className={cn('block text-center leading-[2.1]', small ? 'text-lg' : 'text-2xl')}
      text={text}
    />
  );
}

/** Everything read aloud, in order: the script, then the question or the spoken choices. */
export function scriptParts(q: TestQuestion): { text: string; speaker: number }[] {
  const script = q.script;
  if (!script) return [];
  const index = new Map(script.speakers.map((s, i) => [s.id, i]));
  const narrator = 0;
  const parts = script.lines.map((l) => ({ text: l.ja, speaker: index.get(l.speaker) ?? 0 }));
  if (q.spokenChoices) {
    q.choices.forEach((c, i) => {
      parts.push({ text: `${i + 1}、${c}`, speaker: narrator });
    });
  } else {
    parts.push({ text: script.questionJa, speaker: narrator });
  }
  return parts;
}

export function playScript(q: TestQuestion, onEnd: () => void) {
  speakScript(scriptParts(q), { onEnd });
}

export function ListeningPanel({
  question,
  played,
  playing,
  onPlay,
}: {
  question: TestQuestion;
  played: boolean;
  playing: boolean;
  onPlay: () => void;
}) {
  if (!question.script) return null;
  if (!tts.isAvailable()) {
    return (
      <div className="flex w-full max-w-2xl flex-col gap-2 text-sm">
        <p className="text-muted-foreground">{t.noVoice}</p>
        <ScriptText question={question} />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <Button size="lg" onClick={onPlay} disabled={played || playing}>
        🔊 {playing ? t.listening : t.listen} {!played && !playing && <Kbd>R</Kbd>}
      </Button>
      {played && <p className="text-xs text-muted-foreground">{t.played}</p>}
      {!question.spokenChoices && (
        <JapaneseText className="text-lg">{question.script.questionJa}</JapaneseText>
      )}
    </div>
  );
}

/** The script as text (result, or no Japanese voice). */
export function ScriptText({ question }: { question: TestQuestion }) {
  const script = question.script;
  if (!script) return null;
  const names = new Map(script.speakers.map((s) => [s.id, s.name]));
  return (
    <ul className="flex flex-col gap-0.5 rounded-md bg-muted/40 px-3 py-2">
      {script.lines.map((l) => (
        <li key={`${l.speaker}:${l.ja}`}>
          <JapaneseText className="text-xs text-muted-foreground">
            {names.get(l.speaker) ?? l.speaker}
          </JapaneseText>{' '}
          <JapaneseText>{l.ja}</JapaneseText>
        </li>
      ))}
      <li>
        <JapaneseText className="font-medium">{script.questionJa}</JapaneseText>
      </li>
    </ul>
  );
}

/** Spoken choices (発話表現, 即時応答) are buttons without their text until the result. */
export const choiceLabels = (q: TestQuestion) =>
  q.spokenChoices ? q.choices.map((_, i) => t.spokenChoice(i + 1)) : q.choices;
