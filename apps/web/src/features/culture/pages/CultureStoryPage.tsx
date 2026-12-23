/**
 * One culture story (business.md 7.1, design.md "Culture"): story → what happened → lesson (light
 * Sora block) → phrases with a listen button → dos and don'ts → quiz.
 */
import { Link, useParams } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Panel } from '@/components/common/Panel';
import { RegisterTag } from '@/components/common/RegisterTag';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { CultureQuiz } from '../components/CultureQuiz';
import { useCultureStoryQuery } from '../hooks/useCulture';

const t = vi.culture;

export function CultureStoryPage() {
  const { id = '' } = useParams();
  const query = useCultureStoryQuery(id);
  const s = query.data;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link
        to={ROUTES.culture}
        className="w-fit text-sm text-muted-foreground hover:text-foreground"
      >
        ← {t.title}
      </Link>
      {query.isPending && (
        <SkeletonGroup className="flex flex-col gap-3">
          <Skeleton className="h-10 w-2/3 rounded-md" />
          <Skeleton className="h-40 rounded-lg" />
        </SkeletonGroup>
      )}
      {query.isError && <p className="text-sm text-destructive">⚠ {t.notFound}</p>}
      {s && (
        <article className="flex flex-col gap-5">
          <header className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">{t.topics[s.topic] ?? s.topic}</p>
            <h1 className="text-2xl font-bold">{s.title}</h1>
            {s.titleJa && <JapaneseText className="text-lg">{s.titleJa}</JapaneseText>}
          </header>

          <Panel className="flex flex-col gap-4">
            <p className="whitespace-pre-wrap leading-relaxed">{s.storyVi}</p>
            {s.outcomeVi && (
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-semibold text-muted-foreground">{t.outcome}</h2>
                <p className="whitespace-pre-wrap leading-relaxed">{s.outcomeVi}</p>
              </div>
            )}
          </Panel>

          <section className="flex flex-col gap-1 rounded-lg bg-sora-bg/60 p-5 text-sora-ink">
            <h2 className="font-bold">{t.lesson}</h2>
            <p className="whitespace-pre-wrap leading-relaxed">{s.lessonVi}</p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-bold">{t.phrases}</h2>
            <ul className="flex flex-col gap-3">
              {s.phrases.map((p) => (
                <li key={p.ja} className="flex items-start gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    aria-label={`${t.listen}: ${p.ja}`}
                    onClick={() => tts.speak(p.ja)}
                  >
                    {t.listen}
                  </Button>
                  <div className="flex flex-col gap-0.5">
                    <JapaneseText className="text-lg">{p.ja}</JapaneseText>
                    <span className="text-sm text-muted-foreground">
                      {p.vi} <RegisterTag register={p.register} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {(s.dos.length > 0 || s.donts.length > 0) && (
            <section className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <h2 className="font-bold">{t.dos}</h2>
                <ul className="flex flex-col gap-1 text-sm">
                  {s.dos.map((x) => (
                    <li key={x}>○ {x}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="font-bold">{t.donts}</h2>
                <ul className="flex flex-col gap-1 text-sm">
                  {s.donts.map((x) => (
                    <li key={x}>× {x}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <CultureQuiz key={s.id} quiz={s.quiz} />
        </article>
      )}
    </div>
  );
}
