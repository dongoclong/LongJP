/** Is there a Japanese voice for TTS? Explain how to add one when not (frontend-dev skill "TTS"). */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { tts } from '@/lib/tts';

const t = vi.settings.voice;

export function VoiceCheck() {
  const [ok, setOk] = useState(tts.isAvailable());
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const update = () => setOk(tts.isAvailable());
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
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
    </section>
  );
}
