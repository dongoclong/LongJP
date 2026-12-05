/**
 * "Giải thích câu này" (specs.md S11, S16): 1) the server redacts the sentence and returns exactly
 * what would be sent; 2) only when Long presses "Gửi cho AI" is that preview sent. The answer is
 * labelled as an AI suggestion and is not saved anywhere.
 */
import type { RedactResponse, SentenceExplanation } from '@nihongo/shared';
import { useEffect, useState } from 'react';
import { aiApi } from '@/components/ai/api';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';

const t = vi.mining.explain;

const errorText = (err: unknown) =>
  err instanceof ApiError ? (t.errors[err.code] ?? err.message) : String(err);

export function ExplainSentence({ sentence, onClose }: { sentence: string; onClose: () => void }) {
  const [preview, setPreview] = useState<RedactResponse | null>(null);
  const [result, setResult] = useState<SentenceExplanation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // step 1 on open: redact on the server – nothing is sent to the AI yet
  useEffect(() => {
    let live = true;
    setBusy(true);
    aiApi
      .redact(sentence)
      .then((p) => live && setPreview(p))
      .catch((err) => live && setError(errorText(err)))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [sentence]);

  async function send() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await aiApi.explain(preview.previewId));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label={t.title}
      className="mt-2 flex flex-col gap-3 rounded-md border bg-card p-4 text-sm"
    >
      {preview && !result && (
        <>
          <h3 className="font-semibold">{t.title}</h3>
          <p className="text-muted-foreground">{t.preview}</p>
          <JapaneseText className="rounded-md bg-muted px-3 py-2 text-base">
            {preview.text}
          </JapaneseText>
          <p className="text-muted-foreground">
            {preview.hidden.length === 0
              ? t.none
              : preview.hidden
                  .map((h) => t.hiddenCount(h.count, t.hidden[h.kind] ?? h.kind))
                  .join(' · ')}
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void send()} disabled={busy}>
              {busy ? t.sending : t.send}
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose}>
              {t.cancel}
            </Button>
          </div>
        </>
      )}
      {result && (
        <>
          <p className="text-xs text-muted-foreground">{t.aiNote}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">{t.translation}</dt>
            <dd>{result.translationVi}</dd>
            <dt className="text-muted-foreground">{t.words}</dt>
            <dd className="flex flex-col gap-1">
              {result.words.map((w) => (
                <span key={`${w.ja}-${w.reading}`}>
                  <JapaneseText>{w.ja}</JapaneseText>{' '}
                  <JapaneseText className="text-muted-foreground">{w.reading}</JapaneseText> –{' '}
                  {w.meaningVi}
                </span>
              ))}
            </dd>
            <dt className="text-muted-foreground">{t.grammar}</dt>
            <dd className="flex flex-col gap-1">
              {result.grammar.map((g) => (
                <span key={g.pattern}>
                  <JapaneseText>{g.pattern}</JapaneseText>: {g.explanationVi}
                </span>
              ))}
            </dd>
            <dt className="text-muted-foreground">{t.register}</dt>
            <dd>{result.registerNote}</dd>
          </dl>
          <Button size="sm" variant="ghost" className="w-fit" onClick={onClose}>
            {vi.session.help.close}
          </Button>
        </>
      )}
      {error && (
        <div className="flex items-center gap-3">
          <p className="text-destructive">⚠ {error}</p>
          <Button size="sm" variant="ghost" onClick={onClose}>
            {vi.session.help.close}
          </Button>
        </div>
      )}
    </section>
  );
}
