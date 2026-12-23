/**
 * Dashboard line "Test kanji đến hạn · 25 câu · 12 phút  Để mai [Làm test T]" (design.md §5.2):
 * a thin Kihada block, not the primary button; only when the kanji test is due (specs.md S10.2).
 */
import { KANJI_TEST } from '@nihongo/shared';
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

export function KanjiTestDue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const due = useTestsDueQuery();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const kanji = due.data?.kanji;
  const show = !!kanji?.due;

  async function start() {
    if (!kanji || busy) return;
    setBusy(true);
    try {
      let id = kanji.openTestId;
      if (!id) {
        const res = await testsApi.create('kanji');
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
    queryClient.setQueryData(['tests', 'due'], await testsApi.postpone().catch(() => due.data));
    setBusy(false);
  }

  useHotkeys({ t: () => void start() }, { enabled: show });
  if (!show || !kanji) return null;

  const questions = Math.min(KANJI_TEST.maxQuestions, kanji.kanjiCount);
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
      <span className="min-w-48 flex-1">
        {failed ? vi.tests.startError : t.kanji(questions, KANJI_TEST.timeLimitMinutes)}
      </span>
      <span className="ml-auto flex gap-2">
        {!kanji.openTestId && (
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
          {kanji.openTestId ? t.resume : t.start} <Kbd>T</Kbd>
        </Button>
      </span>
    </div>
  );
}
