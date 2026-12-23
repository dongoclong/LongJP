/**
 * A JLPT-style question sentence (specs.md S19 "Chi tiết (g)"): `[[…]]` is underlined (言い換え類義),
 * `[_]` / `[★]` are the 文の組み立て slots; `（　）` blanks stay as written.
 */
import { JapaneseText } from './JapaneseText';

const PARTS = /(\[\[[^[\]]+\]\]|\[_\]|\[★\])/;

export function JlptSentence({ text, className }: { text: string; className?: string }) {
  return (
    <JapaneseText className={className}>
      {text.split(PARTS).map((part, i) => {
        const key = `${i}-${part}`;
        if (part === '[_]')
          return (
            <span key={key} className="mx-0.5 inline-block w-12 border-b-2 border-foreground/60" />
          );
        if (part === '[★]')
          return (
            <span
              key={key}
              className="mx-0.5 inline-block w-12 border-b-2 border-foreground/60 text-center"
            >
              ★
            </span>
          );
        if (part.startsWith('[[') && part.endsWith(']]'))
          return (
            <u key={key} className="decoration-2 underline-offset-4">
              {part.slice(2, -2)}
            </u>
          );
        return part;
      })}
    </JapaneseText>
  );
}
