/**
 * Thi thử JLPT (specs.md S9, S19 "Chi tiết (h)"): per level a mini mock (~35 min, due every 2
 * weeks) and a full mock (the real counts and times). The paper is answered on the test screen.
 * A part the reviewed bank cannot fill is listed, with a link to review the drafts.
 */
import type { MockKind, MockLevel, MockShortage, MocksResponse } from '@nihongo/shared';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { JapaneseText } from '@/components/common/JapaneseText';
import { testsApi } from '@/components/tests/api';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useMocksQuery } from '../hooks/useMocks';

const t = vi.mock;
type Offer = MocksResponse['levels'][number]['mini'] | MocksResponse['levels'][number]['full'];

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
        {badge && (
          <span className="rounded-sm bg-kihada-bg px-2 py-0.5 text-xs text-kihada-ink">
            {badge}
          </span>
        )}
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
  const anyShortage = levels.some((l) => !l.mini.canStart || !l.full.canStart);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </header>
      {query.isError && <p className="text-destructive">⚠ {t.loadError}</p>}
      {levels.map((l) => (
        <section key={l.level} className="flex flex-col rounded-lg bg-card px-5 py-1 shadow-soft">
          <h2 className="pt-4 text-lg font-bold" lang="ja">
            {l.level}
          </h2>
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
            badge={l.full.ready ? t.ready : t.notReady}
          />
        </section>
      ))}
      {anyShortage && (
        <Link to={ROUTES.contentReview} className="text-sm hover:underline">
          {t.review} →
        </Link>
      )}
    </div>
  );
}
