import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHealthQuery } from '../hooks/useHealthQuery';

export function HealthPage() {
  const health = useHealthQuery();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-sm font-medium text-muted-foreground">{vi.health.title}</h1>
      {/* Fixed-height status area so the layout does not jump between states. */}
      <div className="min-h-24" aria-live="polite">
        {health.isPending && <p className="text-muted-foreground">{vi.health.checking}</p>}
        {health.isSuccess && (
          <>
            <p className="text-3xl font-semibold">{vi.health.ok}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {vi.health.studyDay}: {health.data.studyDay}
            </p>
          </>
        )}
        {health.isError && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-destructive">{vi.health.error}</p>
            <Button variant="outline" onClick={() => health.refetch()}>
              {vi.health.retry}
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
