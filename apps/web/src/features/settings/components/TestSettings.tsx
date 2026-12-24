/**
 * Exam date and test parameters (specs.md S12, S19 "Chi tiết (h2)"). The exam is saved on its own
 * (level + day, "Bỏ ngày thi" clears it); the numbers have one Save button like "Học".
 */
import {
  type ExamSetting,
  MOCK_LEVELS,
  type MockLevel,
  TEST_SETTING_LIMITS,
  type TestSettingKey,
  type TestSettings as TestSettingsData,
} from '@nihongo/shared';
import { type FormEvent, useState } from 'react';
import { Section } from '@/components/common/Panel';
import { Segmented } from '@/components/common/Segmented';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { useSaveTestSettingsMutation, useTestSettingsQuery } from '../hooks/useSettings';

const t = vi.settings.tests;
const NUMBERS = Object.keys(TEST_SETTING_LIMITS) as TestSettingKey[];

function SaveState({ save }: { save: ReturnType<typeof useSaveTestSettingsMutation> }) {
  return (
    <span className="text-sm text-muted-foreground" aria-live="polite">
      {save.isSuccess && t.saved}
      {save.isError && <span className="text-destructive">⚠ {t.error}</span>}
    </span>
  );
}

function ExamForm({ data }: { data: TestSettingsData }) {
  const save = useSaveTestSettingsMutation();
  const [level, setLevel] = useState<MockLevel>(data.exam?.level ?? 'N4');
  const [date, setDate] = useState(data.exam?.date ?? '');

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ exam: { level, date } satisfies ExamSetting });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t.examHint}</p>
      <Segmented
        label={t.examLevel}
        name="exam-level"
        onCard
        options={MOCK_LEVELS.map((l) => ({ key: l, label: l }))}
        value={level}
        onChange={setLevel}
      />
      <label htmlFor="exam-date" className="flex flex-col gap-1 text-sm font-medium">
        {t.examDate}
        <Input
          id="exam-date"
          type="date"
          required
          min={data.studyDay}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-44 font-normal"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={save.isPending || !date}>
          {t.examSave}
        </Button>
        {data.exam && (
          <Button
            variant="ghost"
            disabled={save.isPending}
            onClick={() => {
              setDate('');
              save.mutate({ exam: null });
            }}
          >
            {t.examClear}
          </Button>
        )}
        <SaveState save={save} />
      </div>
    </form>
  );
}

function NumbersForm({ data }: { data: TestSettingsData }) {
  const save = useSaveTestSettingsMutation();
  const [values, setValues] = useState(
    () => Object.fromEntries(NUMBERS.map((k) => [k, String(data[k])])) as Record<string, string>,
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(Object.fromEntries(NUMBERS.map((k) => [k, Number(values[k])])));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 border-t pt-4">
      <ul className="flex flex-col gap-2">
        {NUMBERS.map((key) => {
          const { min, max } = TEST_SETTING_LIMITS[key];
          return (
            <li key={key} className="flex items-center justify-between gap-4">
              <label htmlFor={`test-${key}`} className="text-sm">
                {t.numbers[key]}{' '}
                <span className="text-xs text-muted-foreground">
                  ({min}–{max})
                </span>
              </label>
              <Input
                id={`test-${key}`}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                step={1}
                required
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                className="w-20 shrink-0 tabular-nums"
              />
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" disabled={save.isPending}>
          {t.save}
        </Button>
        <SaveState save={save} />
      </div>
    </form>
  );
}

export function TestSettings() {
  const settings = useTestSettingsQuery();
  return (
    <Section title={t.title} className="gap-4">
      {/* reserved height: no jump when the values arrive */}
      <div className="flex min-h-[28rem] flex-col gap-4">
        {settings.data && (
          <>
            <ExamForm data={settings.data} />
            <NumbersForm data={settings.data} />
          </>
        )}
      </div>
    </Section>
  );
}
