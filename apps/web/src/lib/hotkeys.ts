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

interface Entry {
  map: { current: HotkeyMap };
  inInputs: { current: string[] };
}

/** Every mounted useHotkeys, in mount order (a page before the layout around it). */
const entries = new Set<Entry>();
let pending: { key: string; at: number } | null = null;

/**
 * One listener for all of them: a sequence wins over a single key wherever the two are bound, so
 * "g l" of the layout is not taken by the "l" of the page.
 */
function onKeyDown(event: KeyboardEvent) {
  // 229 = key handled by the IME (Safari reports composition this way)
  if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = keyName(event);
  const typing = isTypingTarget(event.target);
  const listening = [...entries].filter((e) => !typing || e.inInputs.current.includes(key));

  const prefix = pending && event.timeStamp - pending.at < SEQUENCE_TIMEOUT_MS ? pending.key : null;
  pending = null;
  if (prefix !== null) {
    for (const entry of listening) {
      const handler = entry.map.current[`${prefix} ${key}`];
      if (!handler) continue;
      event.preventDefault();
      handler(event);
      return;
    }
  }
  for (const entry of listening) {
    const bindings = entry.map.current;
    if (Object.keys(bindings).some((b) => b.startsWith(`${key} `))) {
      pending = { key, at: event.timeStamp };
      continue;
    }
    const handler = bindings[key];
    // a handler may have unmounted the next one
    if (!handler || !entries.has(entry)) continue;
    event.preventDefault();
    handler(event);
    return;
  }
}

export function useHotkeys(map: HotkeyMap, options: HotkeyOptions = {}): void {
  const { enabled = true } = options;
  const mapRef = useRef(map);
  const inInputsRef = useRef(options.inInputs ?? ['Escape']);
  mapRef.current = map;
  inInputsRef.current = options.inInputs ?? ['Escape'];

  useEffect(() => {
    if (!enabled) return;
    const entry: Entry = { map: mapRef, inInputs: inInputsRef };
    if (entries.size === 0) window.addEventListener('keydown', onKeyDown);
    entries.add(entry);
    return () => {
      entries.delete(entry);
      if (entries.size > 0) return;
      window.removeEventListener('keydown', onKeyDown);
      pending = null;
    };
  }, [enabled]);
}
