/**
 * Keyboard shortcuts (frontend-dev skill "Bàn phím").
 *
 * While the user is typing in an editable field, letter keys are for typing: only the keys in
 * `inInputs` (default Escape) fire there. A read-only input (result phase of a review) does not
 * count as typing, so R/F/E/Z/H work then. Keys pressed during IME composition never fire.
 * A binding can be a sequence of two keys separated by a space ("g d"), like Gmail.
 */
import { useEffect, useRef } from 'react';

export type HotkeyHandler = (event: KeyboardEvent) => void;
export type HotkeyMap = Record<string, HotkeyHandler>;

export interface HotkeyOptions {
  enabled?: boolean;
  /** Keys that still fire while focus is in an editable field. */
  inInputs?: string[];
}

const SEQUENCE_TIMEOUT_MS = 1000;

/** True when the keystroke goes into an editable field (text input, textarea, contenteditable). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return !target.readOnly;
  if (target instanceof HTMLInputElement) {
    const nonText = ['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file'];
    return !target.readOnly && !nonText.includes(target.type);
  }
  return target instanceof HTMLSelectElement;
}

/** Normalised key name: letters lower-case ("Z" → "z"), others as KeyboardEvent.key. */
export function keyName(event: KeyboardEvent): string {
  return event.key.length === 1 ? event.key.toLowerCase() : event.key;
}

export function useHotkeys(map: HotkeyMap, options: HotkeyOptions = {}): void {
  const { enabled = true } = options;
  const mapRef = useRef(map);
  const inInputsRef = useRef(options.inInputs ?? ['Escape']);
  mapRef.current = map;
  inInputsRef.current = options.inInputs ?? ['Escape'];

  useEffect(() => {
    if (!enabled) return;
    let pending: { key: string; at: number } | null = null;

    function onKeyDown(event: KeyboardEvent) {
      // 229 = key handled by the IME (Safari reports composition this way)
      if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = keyName(event);
      const typing = isTypingTarget(event.target);
      if (typing && !inInputsRef.current.includes(key)) {
        pending = null;
        return;
      }
      const bindings = mapRef.current;
      if (pending && event.timeStamp - pending.at < SEQUENCE_TIMEOUT_MS) {
        const handler = bindings[`${pending.key} ${key}`];
        pending = null;
        if (handler) {
          event.preventDefault();
          handler(event);
          return;
        }
      }
      if (Object.keys(bindings).some((b) => b.startsWith(`${key} `))) {
        pending = { key, at: event.timeStamp };
        return;
      }
      const handler = bindings[key];
      if (handler) {
        event.preventDefault();
        handler(event);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
