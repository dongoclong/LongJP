/**
 * Is there a Japanese voice for TTS? Explain how to add one when not (frontend-dev skill "TTS").
 * Speed 0.75 / 1.0 / 1.25 for listening (specs.md S12) – native radios, so arrow keys work.
 */
import { useEffect, useState } from 'react';
import { Section } from '@/components/common/Panel';
import { Segmented } from '@/components/common/Segmented';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { tts } from '@/lib/tts';
import { useTtsAuto } from '@/lib/tts-auto';
import { formatRate, TTS_RATES, type TtsRate, useTtsRate } from '@/lib/tts-rate';

const t = vi.settings.voice;

export function VoiceCheck() {
  const [ok, setOk] = useState(tts.isAvailable());
  const { rate, setRate } = useTtsRate();
  const { auto, setAuto } = useTtsAuto();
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
    <Section title={t.title} className="gap-3">
      {/* Chrome finds its voices a moment later: keep the room of the longer text */}
      <div className="flex min-h-16 flex-col justify-center">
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
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm">{t.speed}</p>
        <Segmented
          label={t.speed}
          name="tts-rate"
          onCard
          options={TTS_RATES.map((r) => ({ key: String(r), label: formatRate(r) }))}
          value={String(rate)}
          onChange={(key) => choose(Number(key) as TtsRate)}
        />
        <p className="text-xs text-muted-foreground">{t.speedHint}</p>
      </div>
      <div>
        <label htmlFor="tts-auto" className="flex min-h-11 items-center gap-3 text-sm">
          <input
            id="tts-auto"
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
            className="size-4 shrink-0 accent-[var(--primary)]"
          />
          {t.auto}
        </label>
        <p className="text-xs text-muted-foreground">{t.autoHint}</p>
      </div>
    </Section>
  );
}
