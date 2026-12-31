import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { Section } from '@/components/common/Panel';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { AiSettings } from '../components/AiSettings';
import { LearningSettings } from '../components/LearningSettings';
import { RecordingSettings } from '../components/RecordingSettings';
import { TelegramSettingsForm } from '../components/TelegramSettingsForm';
import { TestSettings } from '../components/TestSettings';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { VacationSettings } from '../components/VacationSettings';
import { VoiceCheck } from '../components/VoiceCheck';
import { useHealthQuery } from '../hooks/useSettings';

const CONTENT_LINKS = [
  [ROUTES.meanings, vi.meanings.settingsLink],
  [ROUTES.contentReview, vi.contentReview.settingsLink],
] as const;

export function SettingsPage() {
  const health = useHealthQuery();

  return (
    <div className="flex flex-col gap-10">
      <PageHead title={vi.settings.title} />
      <div className="grid items-start gap-x-12 gap-y-10 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-10">
          <LearningSettings />
          <TestSettings />
          <VacationSettings />
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <ThemeSwitch />
          <VoiceCheck />
          <RecordingSettings />
          <AiSettings />
          <TelegramSettingsForm />
          <Section title={vi.settings.content}>
            <ul className="flex flex-col divide-y">
              {CONTENT_LINKS.map(([to, label]) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="flex min-h-12 items-center justify-between gap-4 py-2 hover:text-accent"
                  >
                    {label} <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
          <Section title={vi.settings.system}>
            {/* fixed height: the status line never moves the page (design.md §7.2) */}
            <div className="min-h-10 text-sm" aria-live="polite">
              {health.isPending && <p className="text-muted-foreground">{vi.health.checking}</p>}
              {health.isSuccess && (
                <p>
                  {vi.health.ok} · {vi.health.studyDay}: {health.data.studyDay}
                </p>
              )}
              {health.isError && (
                <div className="flex items-center gap-3">
                  <p className="text-destructive">{vi.health.error}</p>
                  <Button variant="outline" size="sm" onClick={() => health.refetch()}>
                    {vi.health.retry}
                  </Button>
                </div>
              )}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
