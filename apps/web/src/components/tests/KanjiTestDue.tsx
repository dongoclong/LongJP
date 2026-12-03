/**
 * Dashboard line "Test kanji đến hạn · 25 câu · 12 phút  Để mai [Làm test T]" (design.md §5.2):
 * a thin frame, not the primary button; only when the kanji test is due (specs.md S10.2).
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
    <div className="flex flex-wrap items-center gap-3 rounded-md border px-4 py-3">
      <span className="flex-1 text-sm">
        {failed ? vi.tests.startError : t.kanji(questions, KANJI_TEST.timeLimitMinutes)}
      </span>
      {!kanji.openTestId && (
        <Button variant="ghost" size="sm" onClick={() => void postpone()} disabled={busy}>
          {t.postpone}
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={() => void start()} disabled={busy}>
        {kanji.openTestId ? t.resume : t.start} <Kbd>T</Kbd>
      </Button>
    </div>
  );
}
