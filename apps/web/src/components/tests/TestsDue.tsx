/**
 * Dashboard lines "Test kanji đến hạn · 25 câu · 12 phút  Để mai [Làm test T]" and, below it, at
 * most one mock exam (design.md §5.2, specs.md S10.2, S19 "Chi tiết (h2)"): thin Kihada blocks,
 * never the primary button. T starts the first one shown.
 */
import type { TestKind, TestsDueResponse } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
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
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-kihada-bg px-5 py-4 text-kihada-ink">
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden="true">
        <circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M12 9v4l3 2M9 3h6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex min-w-48 flex-1 flex-col">
        {failed ? vi.tests.startError : text}
        {note && !failed && <span className="text-sm">{note}</span>}
      </span>
      <span className="ml-auto flex gap-2">
        {!openTestId && (
          <Button variant="ghost" size="sm" onClick={() => void postpone()} disabled={busy}>
            {t.postpone}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="text-kihada-ink shadow-none"
          onClick={() => void start()}
          disabled={busy}
        >
          {openTestId ? t.resume : t.start} {hotkey && <Kbd>T</Kbd>}
        </Button>
      </span>
    </div>
  );
}

export function TestsDue() {
  const due = useTestsDueQuery();
  const { kanji, mock } = due.data ?? {};
  if (!kanji?.due && !mock) return null;
  const mockKind = mock ? (vi.tests.kind[mock.kind satisfies TestKind] ?? '') : '';

  return (
    <div className="flex flex-col gap-3">
      {kanji?.due && (
        <DueLine
          text={t.kanji(Math.min(kanji.maxQuestions, kanji.kanjiCount), kanji.minutes)}
          openTestId={kanji.openTestId}
          hotkey
          create={() => testsApi.create('kanji')}
          postponeKind="kanji"
        />
      )}
      {mock && (
        <DueLine
          text={
            mock.openTestId
              ? t.mockOpen(mockKind, mock.level)
              : t.mock(mockKind, mock.level, mock.questionCount, mock.minutes)
          }
          {...(mock.daysToExam !== null && { note: t.exam(mock.daysToExam) })}
          openTestId={mock.openTestId}
          hotkey={!kanji?.due}
          create={() => testsApi.create(mock.kind, mock.level)}
          postponeKind="mock"
        />
      )}
    </div>
  );
}
