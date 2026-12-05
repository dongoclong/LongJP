/**
 * SafeText (specs.md S11): the only kind of text an AiProvider accepts. It can be made from
 * reviewed content/ data, from Long's own answer, or – for anything that came from a work
 * document – only by confirming a redaction preview: what Long saw is exactly what gets sent.
 * This module must never import the Mining module (a test checks the imports of providers/ai).
 */
declare const SAFE: unique symbol;
export type SafeText = string & { readonly [SAFE]: true };

/** Text from content/ (reviewed) or typed by Long as an answer. */
export const fromContent = (text: string) => text as SafeText;
export const fromLearnerAnswer = (text: string) => text as SafeText;

export interface Redaction {
  /** The text that will be sent. */
  text: string;
  /** What was hidden, by kind (values are never returned or logged). */
  hidden: { kind: 'email' | 'phone' | 'url' | 'number' | 'term'; count: number }[];
}

const PATTERNS: { kind: Redaction['hidden'][number]['kind']; re: RegExp; mask: string }[] = [
  { kind: 'email', re: /[\w.+-]+@[\w-]+(\.[\w-]+)+/gu, mask: '［メール］' },
  { kind: 'url', re: /\b(?:https?:\/\/|www\.)\S+/giu, mask: '［URL］' },
  // phone numbers: digits with - or spaces, 9+ digits in total (before plain numbers)
  { kind: 'phone', re: /\+?\d[\d\- ()]{8,}\d/gu, mask: '［電話番号］' },
  // any other run of 4+ digits (amounts, IDs, ticket numbers); full-width digits too
  { kind: 'number', re: /[0-9０-９][0-9０-９,，.]{3,}/gu, mask: '［数字］' },
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** S11: hides e-mails, URLs, phone numbers, long numbers and every term of settings.redactTerms. */
export function redact(text: string, terms: string[]): Redaction {
  let out = text;
  const hidden: Redaction['hidden'] = [];
  const sorted = [...new Set(terms.map((t) => t.trim()).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  let termCount = 0;
  for (const term of sorted) {
    const re = new RegExp(escapeRe(term), 'giu');
    out = out.replace(re, () => {
      termCount++;
      return '［伏字］';
    });
  }
  if (termCount) hidden.push({ kind: 'term', count: termCount });
  for (const p of PATTERNS) {
    let count = 0;
    out = out.replace(p.re, () => {
      count++;
      return p.mask;
    });
    if (count) hidden.push({ kind: p.kind, count });
  }
  return { text: out, hidden };
}

/** Previews waiting for Long's confirmation (in memory, short-lived). */
const PREVIEW_TTL_MS = 10 * 60 * 1000;
const previews = new Map<string, { text: string; expires: number }>();

export function createPreview(redaction: Redaction, now = Date.now()): string {
  for (const [id, p] of previews) if (p.expires < now) previews.delete(id);
  const id = crypto.randomUUID();
  previews.set(id, { text: redaction.text, expires: now + PREVIEW_TTL_MS });
  return id;
}

/** The previewed text, once – null when unknown or expired. */
export function confirmPreview(id: string, now = Date.now()): SafeText | null {
  const p = previews.get(id);
  previews.delete(id);
  if (!p || p.expires < now) return null;
  return p.text as SafeText;
}
