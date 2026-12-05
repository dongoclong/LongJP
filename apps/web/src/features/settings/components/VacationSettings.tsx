/**
 * Kỳ nghỉ dài (specs.md S3.5, S3.7): set before leaving, from today, at most 14 days; can be
 * ended any time. The server checks the rules; its error code picks the message.
 */
import { addStudyDays, MAX_VACATION_DAYS } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { streakApi, useStreakQuery } from '@/components/streak/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';

const t = vi.streak.vacation;

export function VacationSettings() {
  const queryClient = useQueryClient();
  const streak = useStreakQuery();
  const today = streak.data?.studyDay;
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const active = streak.data?.vacation ?? null;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ['streak'] });
    } catch (err) {
      setError(err instanceof ApiError ? (t.error[err.code] ?? err.message) : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 border-t pt-6">
      <h2 className="text-sm text-muted-foreground">{t.title}</h2>
      <p className="text-sm text-muted-foreground">{t.hint}</p>
      {active ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">{t.active(active.from, active.to)}</p>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => run(streakApi.cancelVacation)}
          >
            {t.cancel}
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => streakApi.setVacation({ from, to }));
          }}
        >
          <label htmlFor="vacation-from" className="flex flex-col gap-1 text-sm">
            {t.from}
            <Input
              id="vacation-from"
              type="date"
              required
              min={today}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-44"
            />
          </label>
          <label htmlFor="vacation-to" className="flex flex-col gap-1 text-sm">
            {t.to}
            <Input
              id="vacation-to"
              type="date"
              required
              min={from || today}
              max={from ? addStudyDays(from, MAX_VACATION_DAYS - 1) : undefined}
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-44"
            />
          </label>
          <Button type="submit" variant="outline" disabled={busy || !from || !to}>
            {t.save}
          </Button>
        </form>
      )}
      <p className="min-h-5 text-sm text-destructive" aria-live="polite">
        {error && `⚠ ${error}`}
      </p>
    </section>
  );
}
