/** New cards per day and unlock threshold (specs.md S12), within their limits. */
import type { SettingsResponse } from '@nihongo/shared';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { useSaveSettingsMutation, useSettingsQuery } from '../hooks/useSettings';

const t = vi.settings.learning;

function Form({ data }: { data: SettingsResponse }) {
  const save = useSaveSettingsMutation();
  const [cards, setCards] = useState(String(data.newCardsPerDay));
  const [days, setDays] = useState(String(data.unlockStabilityDays));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ newCardsPerDay: Number(cards), unlockStabilityDays: Number(days) });
  }

  const field = (
    id: string,
    label: string,
    hint: string,
    value: string,
    set: (v: string) => void,
    range: { min: number; max: number },
  ) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={range.min}
        max={range.max}
        step={1}
        required
        value={value}
        onChange={(e) => set(e.target.value)}
        className="w-28 tabular-nums"
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {field(
        'new-cards',
        t.newCardsPerDay,
        t.newCardsHint(data.limits.newCardsPerDay.min, data.limits.newCardsPerDay.max),
        cards,
        setCards,
        data.limits.newCardsPerDay,
      )}
      {field(
        'unlock-days',
        t.unlockStabilityDays,
        t.unlockHint(data.limits.unlockStabilityDays.min, data.limits.unlockStabilityDays.max),
        days,
        setDays,
        data.limits.unlockStabilityDays,
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? t.saving : t.save}
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {save.isSuccess && t.saved}
          {save.isError && <span className="text-destructive">⚠ {t.error}</span>}
        </span>
      </div>
    </form>
  );
}

export function LearningSettings() {
  const settings = useSettingsQuery();
  return (
    <section className="flex flex-col gap-3 border-t pt-6">
      <h2 className="text-sm text-muted-foreground">{t.title}</h2>
      {/* reserved height: no jump when the values arrive */}
      <div className="min-h-56">{settings.data && <Form data={settings.data} />}</div>
    </section>
  );
}
