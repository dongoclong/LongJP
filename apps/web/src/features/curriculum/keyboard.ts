/** Keyboard helpers of the curriculum pages (lists navigated with ↑ ↓ and Enter). */

/**
 * Enter is a page shortcut, but on a focused link or button it must keep its usual meaning.
 * `useHotkeys` prevents the default action, so press the element ourselves.
 */
export function pressFocused(event: KeyboardEvent): boolean {
  const el = event.target;
  if (el instanceof HTMLAnchorElement || el instanceof HTMLButtonElement) {
    el.click();
    return true;
  }
  return false;
}

/** Move focus to the previous/next element carrying `attr` (the first one when none is focused). */
export function focusSibling(attr: string, step: 1 | -1): void {
  const rows = [...document.querySelectorAll<HTMLElement>(`[${attr}]`)];
  if (rows.length === 0) return;
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const next = at === -1 ? (step === 1 ? 0 : rows.length - 1) : at + step;
  const row = rows[Math.max(0, Math.min(rows.length - 1, next))];
  row?.focus();
  row?.scrollIntoView({ block: 'nearest' });
}
