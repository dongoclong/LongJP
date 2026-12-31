/**
 * Rows of "Sau đó" on Hôm nay: the kanji test when due and, below it, at most one mock exam
 * (design.md §5.2, specs.md S10.2, S19 "Chi tiết (h2)"). Never the primary button; T starts the
 * first one shown.
 */
import type { TestKind, TestsDueResponse } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { JobRow } from '@/components/common/JobRow';
import { Kbd } from '@/components/common/Kbd';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { testsApi, useTestsDueQuery } from './api';

const t = vi.tests.due;

function DueLine({
  text,
  note,
  openTestId,
  hotkey,
  create,
  postponeKind,
}: {
  text: string;
  note?: string;
  openTestId: number | null;
  /** The first line answers to T. */
  hotkey: boolean;
  create: () => ReturnType<typeof testsApi.create>;
  postponeKind: 'kanji' | 'mock';
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    if (busy) return;
    setBusy(true);
    try {
      let id = openTestId;
      if (!id) {
        const res = await create();
        id = res.status === 'open' ? res.paper.id : res.result.id;
      }
      navigate(ROUTES.test(id));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  async function postpone() {
    setBusy(true);
    const next = await testsApi.postpone(postponeKind).catch(() => null);
    if (next) queryClient.setQueryData<TestsDueResponse>(['tests', 'due'], next);
    setBusy(false);
  }

  useHotkeys({ t: () => void start() }, { enabled: hotkey });

  return (
    <JobRow title={text} note={failed ? `⚠ ${vi.tests.startError}` : note}>
      {!openTestId && (
        <Button variant="ghost" onClick={() => void postpone()} disabled={busy}>
          {t.postpone}
        </Button>
      )}
      <Button variant="outline" onClick={() => void start()} disabled={busy}>
        {openTestId ? t.resume : t.start} {hotkey && <Kbd>T</Kbd>}
      </Button>
    </JobRow>
  );
}

export function TestsDue() {
  const due = useTestsDueQuery();
  const { kanji, mock } = due.data ?? {};
  if (!kanji?.due && !mock) return null;
  const mockKind = mock ? (vi.tests.kind[mock.kind satisfies TestKind] ?? '') : '';

  return (
    <>
      {kanji?.due && (
        <DueLine
          text={t.kanji}
          note={t.size(Math.min(kanji.maxQuestions, kanji.kanjiCount), kanji.minutes)}
          openTestId={kanji.openTestId}
          hotkey
          create={() => testsApi.create('kanji')}
          postponeKind="kanji"
        />
      )}
      {mock && (
        <DueLine
          text={(mock.openTestId ? t.mockOpen : t.mock)(mockKind, mock.level)}
          note={[
            t.size(mock.questionCount, mock.minutes),
            mock.daysToExam !== null && t.exam(mock.daysToExam),
          ]
            .filter(Boolean)
            .join(' · ')}
          openTestId={mock.openTestId}
          hotkey={!kanji?.due}
          create={() => testsApi.create(mock.kind, mock.level)}
          postponeKind="mock"
        />
      )}
    </>
  );
}
