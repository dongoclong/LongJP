/**
 * Văn hóa công sở (business.md 7.1, specs.md S19 "Chi tiết (f)"): reviewed stories by topic.
 * Reading is free – no grade, no streak.
 */
import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { EmptyPanel } from '@/components/common/Panel';
import { Pill } from '@/components/common/Pill';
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
    <div className="flex flex-col gap-6">
      <PageHead title={t.title} intro={t.intro} />
      {list.isPending && (
        <SkeletonGroup className="flex flex-col gap-3">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </SkeletonGroup>
      )}
      {list.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {list.data && stories.length === 0 && <EmptyPanel>{t.empty}</EmptyPanel>}
      {topics.map((topic) => (
        <section key={topic} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t.topics[topic] ?? topic}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {stories
              .filter((s) => s.topic === topic)
              .map((s) => (
                <li key={s.id}>
                  <Link
                    to={ROUTES.cultureStory(s.id)}
                    className="card-link flex h-full flex-col gap-1 rounded-lg bg-card p-5 shadow-small"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-semibold">{s.title}</span>
                      {!s.readAt && (
                        <Pill tone="sora" className="shrink-0">
                          {t.unread}
                        </Pill>
                      )}
                    </span>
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
