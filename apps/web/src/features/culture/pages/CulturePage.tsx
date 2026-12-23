/**
 * Văn hóa công sở (business.md 7.1, specs.md S19 "Chi tiết (f)"): reviewed stories by topic.
 * Reading is free – no grade, no streak.
 */
import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useCultureListQuery } from '../hooks/useCulture';

const t = vi.culture;

export function CulturePage() {
  const list = useCultureListQuery();
  const stories = list.data?.stories ?? [];
  const topics = [...new Set(stories.map((s) => s.topic))];

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHead title={t.title} intro={t.intro} />
      {list.isPending && (
        <SkeletonGroup className="flex flex-col gap-3">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </SkeletonGroup>
      )}
      {list.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {list.data && stories.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      )}
      {topics.map((topic) => (
        <section key={topic} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {t.topics[topic] ?? topic}
          </h2>
          <ul className="flex flex-col gap-2">
            {stories
              .filter((s) => s.topic === topic)
              .map((s) => (
                <li key={s.id}>
                  <Link
                    to={ROUTES.cultureStory(s.id)}
                    className="flex flex-col gap-0.5 rounded-lg bg-card p-4 shadow-small transition-colors duration-[var(--dur-fast)] hover:bg-sora-bg/40"
                  >
                    <span className="font-semibold">{s.title}</span>
                    {s.titleJa && (
                      <span lang="ja" className="font-ja text-sm text-muted-foreground">
                        {s.titleJa}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
