/** Earlier attempts at a text (specs.md S21): date, score, speed – and the recording while kept. */
import type { ReadAloudHistoryEntry } from '@nihongo/shared';
import { useState } from 'react';
import { Section } from '@/components/common/Panel';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { readAloudApi } from '../../api';
import { usePlayback } from '../../hooks/usePlayback';
import { dayMonth, percent, times } from './format';

const t = vi.speaking.readAloud;

export function AttemptHistory({ history }: { history: ReadAloudHistoryEntry[] }) {
  const playback = usePlayback();
  const [failed, setFailed] = useState<number | null>(null);
  if (history.length === 0) return null;

  async function listen(entry: ReadAloudHistoryEntry) {
    const key = String(entry.id);
    if (playback.playing === key) return playback.stop();
    setFailed(null);
    try {
      const clips = await Promise.all(entry.parts.map((p) => readAloudApi.recording(entry.id, p)));
      playback.toggle(
        key,
        clips.map((audio) => ({ audio })),
      );
    } catch {
      setFailed(entry.id);
    }
  }

  return (
    <Section title={t.historyTitle}>
      <ul className="flex flex-col divide-y">
        {history.map((h) => (
          <li key={h.id} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="w-14 tabular-nums text-muted-foreground">{dayMonth(h.at)}</span>
            <span className="w-14 font-semibold tabular-nums">
              {h.share === null ? '–' : percent(h.share)}
            </span>
            <span className="flex-1 text-sm tabular-nums text-muted-foreground">
              {h.speed !== null && times(h.speed)}
              {failed === h.id && <span className="text-destructive"> ⚠ {t.recordingGone}</span>}
            </span>
            {h.parts.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => void listen(h)}>
                {playback.playing === String(h.id) ? t.stop : t.playOld}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
