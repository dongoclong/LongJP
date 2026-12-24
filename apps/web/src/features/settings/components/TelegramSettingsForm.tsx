/**
 * Telegram (business.md §8.1c, specs.md S15, S15.1): morning time, messages per day, which kinds,
 * cards per /review. Whether the bot runs is decided by .env on the server (shown, not editable).
 */
import {
  BOT_SESSION_LIMITS,
  PROACTIVE_KINDS,
  type ProactiveKind,
  type TelegramSettings,
} from '@nihongo/shared';
import { useEffect, useState } from 'react';
import { Panel, Section } from '@/components/common/Panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { useSaveTelegramSettingsMutation, useTelegramSettingsQuery } from '../hooks/useSettings';

const t = vi.settings.telegram;
type Form = Omit<TelegramSettings, 'enabled'>;

export function TelegramSettingsForm() {
  const query = useTelegramSettingsQuery();
  const save = useSaveTelegramSettingsMutation();
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (query.data && !form) {
      const { enabled: _, ...rest } = query.data;
      setForm(rest);
    }
  }, [query.data, form]);

  if (!query.data || !form) return <Panel className="min-h-96" />;
  const setKind = (k: ProactiveKind, on: boolean) =>
    setForm({ ...form, kinds: { ...form.kinds, [k]: on } });

  return (
    <Section title={t.title} className="gap-3">
      <p className="text-sm text-muted-foreground">{query.data.enabled ? t.on : t.off}</p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
      >
        <div className="flex flex-wrap gap-4">
          <label htmlFor="tg-morning" className="flex flex-col gap-1 text-sm">
            {t.morningTime}
            <Input
              id="tg-morning"
              type="time"
              required
              value={form.morningTime}
              onChange={(e) => setForm({ ...form, morningTime: e.target.value })}
              className="w-32"
            />
          </label>
          <label htmlFor="tg-max" className="flex flex-col gap-1 text-sm">
            {t.maxPerDay}
            <Input
              id="tg-max"
              type="number"
              min={0}
              max={3}
              required
              value={form.maxPerDay}
              onChange={(e) => setForm({ ...form, maxPerDay: Number(e.target.value) })}
              className="w-24"
            />
          </label>
          <label htmlFor="tg-size" className="flex flex-col gap-1 text-sm">
            {t.sessionSize}
            <Input
              id="tg-size"
              type="number"
              min={BOT_SESSION_LIMITS.min}
              max={BOT_SESSION_LIMITS.max}
              required
              value={form.botSessionSize}
              onChange={(e) => setForm({ ...form, botSessionSize: Number(e.target.value) })}
              className="w-24"
            />
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm">{t.kindsTitle}</legend>
          {PROACTIVE_KINDS.map((k) => (
            <label
              key={k}
              htmlFor={`tg-kind-${k}`}
              className="flex min-h-11 items-center gap-3 text-sm"
            >
              <input
                id={`tg-kind-${k}`}
                type="checkbox"
                checked={form.kinds[k]}
                onChange={(e) => setKind(k, e.target.checked)}
                className="size-4 shrink-0 accent-[var(--primary)]"
              />
              {t.kinds[k]}
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-3">
          {/* one primary button per screen (design.md §12): the learning "Lưu" is it */}
          <Button type="submit" variant="outline" disabled={save.isPending}>
            {t.save}
          </Button>
          <span className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
            {save.isSuccess && t.saved}
            {save.isError && <span className="text-destructive">⚠ {t.error}</span>}
          </span>
        </div>
      </form>
    </Section>
  );
}
