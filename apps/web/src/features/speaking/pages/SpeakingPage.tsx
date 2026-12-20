/**
 * Nói (specs.md S18 G8): one destination for speaking practice, a tab per kind – Shadowing and
 * Buổi nói thật (real-talk log); Nói với AI and Read-aloud come in a later PR.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';
import { RealTalkPanel } from '../components/RealTalkPanel';
import { ShadowingPanel } from '../components/ShadowingPanel';
import { useShadowingSessionQuery } from '../hooks/useShadowing';

const t = vi.speaking;
const TABS = ['shadowing', 'realTalk'] as const;
type Tab = (typeof TABS)[number];

export function SpeakingPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('shadowing');
  const session = useShadowingSessionQuery();
  const restart = () => void queryClient.invalidateQueries({ queryKey: ['speaking', 'shadowing'] });
  const open = (key: Tab) => {
    setTab(key);
    // a phrase just given its right sentence may be shadowed now
    if (key === 'shadowing') restart();
  };

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>
      <div role="tablist" aria-label={t.title} className="flex gap-1 border-b">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => open(key)}
            className={cn(
              '-mb-px min-h-11 border-b-2 px-3 text-sm transition-colors duration-[var(--dur-fast)]',
              tab === key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>
      {tab === 'shadowing' ? (
        <>
          <p className="text-sm text-muted-foreground">{t.shadowing.intro}</p>
          {session.isError && <p className="text-sm text-destructive">⚠ {t.shadowing.error}</p>}
          {session.data && (
            <ShadowingPanel
              key={session.dataUpdatedAt}
              session={session.data}
              onRestart={restart}
            />
          )}
        </>
      ) : (
        <RealTalkPanel />
      )}
    </div>
  );
}
