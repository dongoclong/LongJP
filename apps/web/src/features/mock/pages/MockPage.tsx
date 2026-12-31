/**
 * Thi thử JLPT (specs.md S9, S19 "Chi tiết (h)"): per level a mini mock (~35 min, due every 2
 * weeks) and a full mock (the real counts and times). The paper is answered on the test screen.
 * A part the reviewed bank cannot fill is listed, with a link to review the drafts.
 */
import type { MockKind, MockLevel, MockShortage, MocksResponse } from '@nihongo/shared';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { PageHead } from '@/components/common/PageHead';
import { Section } from '@/components/common/Panel';
import { Pill } from '@/components/common/Pill';
import { testsApi } from '@/components/tests/api';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useMocksQuery } from '../hooks/useMocks';

const t = vi.mock;
type Offer = MocksResponse['levels'][number]['mini'] | MocksResponse['levels'][number]['full'];

/** "2027-07-04" → "04/07/2027". */
const viDay = (day: string) => day.split('-').reverse().join('/');

const shortageLabel = (s: MockShortage) => s.listening ?? s.questionType;

function OfferRow({
  level,
  kind,
  offer,
  badge,
}: {
  level: MockLevel;
  kind: MockKind;
  offer: Offer;
  badge: string | null;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function start() {
    if (offer.openTestId) {
      navigate(ROUTES.test(offer.openTestId));
      return;
    }
    setBusy(true);
    setError(false);
    try {
      const res = await testsApi.create(kind, level);
      navigate(ROUTES.test(res.status === 'open' ? res.paper.id : res.result.id));
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t py-4 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-semibold">{kind === 'mini_mock' ? t.mini : t.full}</h3>
        <span className="text-sm text-muted-foreground">
          {t.meta(offer.questionCount, offer.minutes)}
        </span>
        {badge && <Pill tone="caution">{badge}</Pill>}
        <Button
          className="ml-auto"
          size="sm"
          variant={offer.openTestId ? 'default' : 'outline'}
          disabled={busy || (!offer.canStart && !offer.openTestId)}
          onClick={() => void start()}
        >
          {offer.openTestId ? t.resume : t.start}
        </Button>
      </div>
      {offer.last && (
        <p className="text-sm">
          <Link to={ROUTES.test(offer.last.id)} className="hover:underline">
            {t.last(offer.last.score, offer.last.max, offer.last.passed)}
          </Link>
        </p>
      )}
      {!offer.canStart && !offer.openTestId && offer.shortages.length > 0 && (
        <div className="text-sm text-muted-foreground">
          <p>{t.needs}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-0.5">
            {offer.shortages.map((s) => (
              <li key={`${s.questionType}-${s.listening ?? ''}`}>
                <JapaneseText>{shortageLabel(s)}</JapaneseText>
                {` ${t.shortage(s.needed, s.available)}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p className="text-sm text-destructive">⚠ {t.startError}</p>}
    </div>
  );
}

export function MockPage() {
  const query = useMocksQuery();
  const levels = query.data?.levels ?? [];
  const exam = query.data?.exam ?? null;
  const anyShortage = levels.some((l) => !l.mini.canStart || !l.full.canStart);

  return (
    <div className="flex flex-col gap-10">
      <PageHead title={t.title} intro={t.intro} />
      {query.isError && <p className="text-destructive">⚠ {t.loadError}</p>}
      {query.data && (
        <Link
          to={ROUTES.settings}
          className="tap w-fit font-semibold text-accent underline-offset-4 hover:underline"
        >
          {exam ? t.exam(exam.level, viDay(exam.date), exam.daysLeft) : t.setExam} →
        </Link>
      )}
      <div className="grid items-start gap-x-12 gap-y-10 md:grid-cols-2">
        {levels.map((l) => (
          <Section key={l.level} title={l.level}>
            <OfferRow
              level={l.level}
              kind="mini_mock"
              offer={l.mini}
              badge={l.mini.due ? t.due : null}
            />
            <OfferRow
              level={l.level}
              kind="full_mock"
              offer={l.full}
              badge={l.full.due ? t.due : l.full.ready ? t.ready : t.notReady}
            />
          </Section>
        ))}
      </div>
      {anyShortage && (
        <Link to={ROUTES.contentReview} className="tap w-fit text-sm hover:underline">
          {t.review} →
        </Link>
      )}
    </div>
  );
}
