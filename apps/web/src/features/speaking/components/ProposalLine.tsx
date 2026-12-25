/** One sentence proposed for the review queue (specs.md S13): Long edits it, then adds it himself. */
import { useState } from 'react';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';

const t = vi.speaking.proposal;

export function ProposalLine({
  original,
  suggestion,
  added = false,
  onAdd,
}: {
  /** What was said or heard; '' when nothing was. */
  original: string;
  suggestion: string;
  added?: boolean;
  onAdd: (correct: string) => Promise<unknown>;
}) {
  const [correct, setCorrect] = useState(suggestion);
  const [state, setState] = useState<'idle' | 'busy' | 'added' | 'error'>(added ? 'added' : 'idle');
  async function add() {
    setState('busy');
    try {
      await onAdd(correct);
      setState('added');
    } catch {
      setState('error');
    }
  }
  return (
    <div className="flex flex-col gap-1.5 border-t pt-3 first:border-t-0 first:pt-0">
      {original && (
        <JapaneseText className="text-muted-foreground line-through decoration-1">
          {original}
        </JapaneseText>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          lang="ja"
          aria-label={t.label}
          value={correct}
          disabled={state === 'added'}
          onChange={(e) => setCorrect(e.target.value)}
          className="h-10 font-ja"
        />
        <Button
          variant="outline"
          size="sm"
          className="h-10 shrink-0 self-start"
          disabled={state === 'busy' || state === 'added' || !correct.trim()}
          onClick={() => void add()}
        >
          {state === 'added' ? t.added : t.add}
        </Button>
      </div>
      {state === 'error' && <p className="text-sm text-destructive">⚠ {t.error}</p>}
    </div>
  );
}
