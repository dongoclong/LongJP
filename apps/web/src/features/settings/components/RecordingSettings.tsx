/** Bản ghi âm of Đọc to (specs.md S21, S11): how many are kept, the space they take, delete all. */
import { RECORDINGS_KEPT } from '@nihongo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Section } from '@/components/common/Panel';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { deleteRecordings, getRecordings, putRecordingsKept } from '../api';

const t = vi.settings.recordings;
const KEY = ['settings', 'recordings'];
const CHOICES = Array.from(
  { length: RECORDINGS_KEPT.max - RECORDINGS_KEPT.min + 1 },
  (_, i) => RECORDINGS_KEPT.min + i,
);

export function RecordingSettings() {
  const queryClient = useQueryClient();
  const info = useQuery({ queryKey: KEY, queryFn: getRecordings, retry: false });
  const [asking, setAsking] = useState(false);
  const onSuccess = (data: Awaited<ReturnType<typeof getRecordings>>) => {
    queryClient.setQueryData(KEY, data);
    void queryClient.invalidateQueries({ queryKey: ['speaking', 'read-aloud'] });
  };
  const keep = useMutation({ mutationFn: putRecordingsKept, onSuccess });
  const remove = useMutation({
    mutationFn: deleteRecordings,
    onSuccess: (data) => {
      onSuccess(data);
      setAsking(false);
    },
  });

  return (
    <Section title={t.title} className="gap-3">
      <p className="text-sm text-muted-foreground">{t.hint}</p>
      <div className="flex min-h-24 flex-col gap-3">
        {info.data && (
          <>
            <label className="flex items-center justify-between gap-4 text-sm">
              {t.kept}
              <select
                value={info.data.kept}
                disabled={keep.isPending}
                onChange={(e) => keep.mutate(Number(e.target.value))}
                className="h-10 rounded-md border bg-card px-3 tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {CHOICES.map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? t.none : n}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-3 text-sm" aria-live="polite">
              <span>{t.size(info.data.attempts, info.data.bytes)}</span>
              {info.data.attempts > 0 &&
                (asking ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate()}
                    >
                      {t.confirm}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
                      {t.cancel}
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
                    {t.deleteAll}
                  </Button>
                ))}
            </div>
          </>
        )}
        {(info.isError || keep.isError || remove.isError) && (
          <p className="text-sm text-destructive">⚠ {t.error}</p>
        )}
      </div>
    </Section>
  );
}
