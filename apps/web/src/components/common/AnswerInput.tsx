/**
 * The one answer box of every typed exercise (frontend-dev skill "Ô trả lời").
 *
 * - kana: romaji turns into hiragana while typing (capitals → katakana); kana from the OS IME is
 *   kept. Kanji in this box is not graded: `onInvalid('kanji-in-kana')` asks to turn the IME off.
 * - ime: the OS IME converts to kanji; Enter during composition only confirms the IME.
 * - vi: plain Vietnamese.
 *
 * Enter submits while answering. Once graded the box is read-only and Enter belongs to the page
 * (next question). The mark sits inside the box in a reserved slot – no layout shift (§5.3).
 */
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { toKana } from 'wanakana';
import { cn } from '@/lib/utils';
import { type Grade, GradeMark } from './GradeMark';

export type TypedInputMode = 'kana' | 'ime' | 'vi';
export type AnswerState = 'idle' | 'checking' | 'other' | Grade;

const HAN = /\p{Script=Han}/u;

/** Romaji → kana as typed; trailing "n" waits for the next key (IME mode of wanakana). */
export const kanaWhileTyping = (text: string) => toKana(text, { IMEMode: true });
/** Final value of a kana box: a trailing "n" becomes ん (specs.md S4.1). */
export const kanaFinal = (text: string) => toKana(text);

export interface AnswerInputProps {
  mode: TypedInputMode;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onInvalid?: (reason: 'kanji-in-kana') => void;
  /** Enter on an empty box (listening cards: play again). Without it, empty Enter does nothing. */
  onEmptySubmit?: () => void;
  state: AnswerState;
  readOnly?: boolean;
  /** Changes → the box shakes (near). */
  nudgeKey?: number;
  label: string;
  /** Shows a round send button in the mark's slot while there is something to send. */
  submitLabel?: string;
  className?: string;
  /** The page focuses the box with this (new question, after a near/other). */
  inputRef?: RefObject<HTMLInputElement | null>;
}

export function AnswerInput({
  mode,
  value,
  onChange,
  onSubmit,
  onInvalid,
  onEmptySubmit,
  state,
  readOnly = false,
  nudgeKey = 0,
  label,
  submitLabel,
  className,
  inputRef: outerRef,
}: AnswerInputProps) {
  const ownRef = useRef<HTMLInputElement>(null);
  const inputRef = outerRef ?? ownRef;
  const boxRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const caret = useRef<number | null>(null);

  // keep the caret where it was after romaji → kana shortened the text
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && caret.current !== null && document.activeElement === el) {
      el.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  });

  useEffect(() => {
    if (nudgeKey === 0 || !boxRef.current?.animate) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    boxRef.current.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 320, easing: 'ease-in-out' },
    );
  }, [nudgeKey]);

  function convert(raw: string, el: HTMLInputElement) {
    if (mode !== 'kana' || composing.current) return raw;
    const next = kanaWhileTyping(raw);
    if (next !== raw) {
      const at = el.selectionStart ?? raw.length;
      caret.current = kanaWhileTyping(raw.slice(0, at)).length;
    }
    return next;
  }

  function submit() {
    const text = mode === 'kana' ? kanaFinal(value) : value;
    if (!text.trim()) {
      onEmptySubmit?.();
      return;
    }
    if (mode === 'kana' && HAN.test(text)) {
      onInvalid?.('kanji-in-kana');
      return;
    }
    if (text !== value) onChange(text);
    onSubmit(text);
  }

  const japanese = mode !== 'vi';
  const mark = state === 'correct' || state === 'near' || state === 'wrong' ? state : null;

  return (
    <div ref={boxRef} className={cn('relative mx-auto w-full max-w-[480px]', className)}>
      <input
        ref={inputRef}
        type="text"
        aria-label={label}
        lang={japanese ? 'ja' : 'vi'}
        value={value}
        readOnly={readOnly}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        data-state={state}
        className={cn(
          'h-16 w-full rounded-[16px] border-2 border-input bg-card px-14 text-center text-[26px] font-semibold outline-none transition-colors duration-[var(--dur-fast)] focus-visible:border-ring',
          japanese ? 'font-ja' : 'font-sans',
          state === 'correct' && 'border-matcha bg-matcha-soft',
          state === 'near' && 'border-kihada bg-kihada-bg',
          readOnly && 'cursor-default',
        )}
        onChange={(e) => onChange(convert(e.target.value, e.target))}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={(e) => {
          composing.current = false;
          if (mode === 'kana') onChange(kanaWhileTyping(e.currentTarget.value));
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || readOnly) return;
          // Enter while the IME is open only confirms the conversion (keyCode 229 on Safari)
          if (e.nativeEvent.isComposing || composing.current || e.keyCode === 229) return;
          e.preventDefault();
          e.stopPropagation();
          // still held from the question before
          if (!e.repeat) submit();
        }}
      />
      <span className="pointer-events-none absolute top-1/2 right-2 size-11 -translate-y-1/2">
        {mark && <GradeMark key={mark} grade={mark} className="size-11" />}
      </span>
      {submitLabel && !mark && !readOnly && value.trim() !== '' && (
        <button
          type="button"
          aria-label={submitLabel}
          tabIndex={-1}
          // the box keeps the focus, so a phone keeps its keyboard open
          onPointerDown={(e) => e.preventDefault()}
          onClick={submit}
          className="pop-in absolute top-1/2 right-2.5 -mt-[22px] grid size-11 place-items-center rounded-full bg-primary text-primary-foreground active:brightness-95"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
            <path
              d="M3 8h9.5M8.5 4l4 4-4 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
