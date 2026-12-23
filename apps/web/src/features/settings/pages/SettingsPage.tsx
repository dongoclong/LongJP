import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { AiSettings } from '../components/AiSettings';
import { LearningSettings } from '../components/LearningSettings';
import { TelegramSettingsForm } from '../components/TelegramSettingsForm';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { VacationSettings } from '../components/VacationSettings';
import { VoiceCheck } from '../components/VoiceCheck';
import { useHealthQuery } from '../hooks/useSettings';

export function SettingsPage() {
  const health = useHealthQuery();

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <PageHead title={vi.settings.title} />
      <LearningSettings />
      <VacationSettings />
      <TelegramSettingsForm />
      <AiSettings />
      <Link
        to={ROUTES.meanings}
        className="text-sm text-primary underline-offset-4 hover:underline"
      >
        {vi.meanings.settingsLink} →
      </Link>
      <Link
        to={ROUTES.contentReview}
        className="-mt-6 text-sm text-primary underline-offset-4 hover:underline"
      >
        {vi.contentReview.settingsLink} →
      </Link>
      <ThemeSwitch />
      <VoiceCheck />
      <section className="flex flex-col gap-2 border-t pt-6">
        <h2 className="text-sm text-muted-foreground">{vi.settings.system}</h2>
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
      </section>
    </div>
  );
}
