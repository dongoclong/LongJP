/** AI (specs.md S7, S11): status from the server and the words to hide before anything is sent. */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { aiApi, useAiStatusQuery } from '@/components/ai/api';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';

const t = vi.settings.ai;

export function AiSettings() {
  const status = useAiStatusQuery();
  const terms = useQuery({ queryKey: ['ai', 'terms'], queryFn: aiApi.getTerms, retry: false });
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (terms.data && text === null) setText(terms.data.terms.join('\n'));
  }, [terms.data, text]);

  const s = status.data;
  return (
    <section className="flex flex-col gap-3 border-t pt-6">
      <h2 className="text-sm text-muted-foreground">{t.title}</h2>
      <p className="min-h-5 text-sm text-muted-foreground">
        {s ? (s.enabled ? t.on(s.model ?? '', s.usedToday, s.dailyLimit) : t.off) : ''}
      </p>
      <form
        className="flex flex-col gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const list = (text ?? '')
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean);
          const res = await aiApi.putTerms(list);
          setText(res.terms.join('\n'));
          setSaved(true);
        }}
      >
        <label htmlFor="ai-terms" className="text-sm">
          {t.terms}
        </label>
        <textarea
          id="ai-terms"
          rows={4}
          value={text ?? ''}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(false);
          }}
          className="rounded-md border bg-card px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" variant="outline" size="sm">
            {t.save}
          </Button>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {saved && t.saved}
          </span>
        </div>
      </form>
    </section>
  );
}
