/**
 * Nói (specs.md S18 G8): one destination for speaking practice, a tab per kind – Shadowing, Đọc to
 * (read-aloud, S21), Nói với AI (S19 c) and Buổi nói thật (real-talk log).
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHead } from '@/components/common/PageHead';
import { TabList } from '@/components/common/Segmented';
import { vi } from '@/i18n/vi';
import { RealTalkPanel } from '../components/RealTalkPanel';
import { ReadAloudPanel } from '../components/read-aloud/ReadAloudPanel';
import { ShadowingPanel } from '../components/ShadowingPanel';
import { TalkPanel } from '../components/TalkPanel';
import { useShadowingSessionQuery } from '../hooks/useShadowing';

const t = vi.speaking;
const TABS = ['shadowing', 'readAloud', 'ai', 'realTalk'] as const;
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
    <div className="flex flex-col gap-10">
      <PageHead title={t.title} intro={t.intro}>
        <TabList
          label={t.title}
          tabs={TABS.map((key) => ({ key, label: t.tabs[key] }))}
          value={tab}
          onChange={open}
        />
      </PageHead>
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
      ) : tab === 'readAloud' ? (
        <ReadAloudPanel />
      ) : tab === 'realTalk' ? (
        <RealTalkPanel />
      ) : (
        <TalkPanel />
      )}
    </div>
  );
}
