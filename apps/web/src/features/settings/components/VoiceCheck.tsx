/**
 * Is there a Japanese voice for TTS? Explain how to add one when not (frontend-dev skill "TTS").
 * Speed 0.75 / 1.0 / 1.25 for listening (specs.md S12) – native radios, so arrow keys work.
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { tts } from '@/lib/tts';
import { formatRate, TTS_RATES, type TtsRate, useTtsRate } from '@/lib/tts-rate';
import { cn } from '@/lib/utils';

const t = vi.settings.voice;

export function VoiceCheck() {
  const [ok, setOk] = useState(tts.isAvailable());
  const { rate, setRate } = useTtsRate();
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const update = () => setOk(tts.isAvailable());
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  function choose(next: TtsRate) {
    setRate(next);
    if (ok) tts.speak('こんにちは', { rate: next });
  }

  return (
    <section className="flex flex-col gap-2 border-t pt-6">
      <h2 className="text-sm text-muted-foreground">{t.title}</h2>
      {ok ? (
        <div className="flex items-center gap-3">
          <p className="text-sm">{t.ok}</p>
          <Button variant="outline" size="sm" onClick={() => tts.speak('こんにちは')}>
            {t.test}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t.missing}</p>
      )}
      <fieldset className="mt-2 flex flex-col gap-2">
        <legend className="mb-2 text-sm">{t.speed}</legend>
        <div className="inline-flex w-fit rounded-md border">
          {TTS_RATES.map((r) => (
            <label
              key={r}
              className={cn(
                'flex min-h-11 w-16 cursor-pointer items-center justify-center text-sm tabular-nums transition-colors duration-[var(--dur-fast)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                rate === r
                  ? 'bg-muted font-semibold text-primary'
                  : 'text-muted-foreground hover:bg-muted',
              )}
            >
              <input
                type="radio"
                name="tts-rate"
                value={r}
                checked={rate === r}
                onChange={() => choose(r)}
                className="sr-only"
              />
              {formatRate(r)}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t.speedHint}</p>
      </fieldset>
    </section>
  );
}
