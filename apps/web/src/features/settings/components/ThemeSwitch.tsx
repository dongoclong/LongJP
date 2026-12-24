import { useState } from 'react';
import { Section } from '@/components/common/Panel';
import { Segmented } from '@/components/common/Segmented';
import { vi } from '@/i18n/vi';
import { getTheme, setTheme, THEMES, type Theme } from '@/lib/theme';

/** Sáng / Tối / Theo hệ thống (design.md §8) – native radios, so arrow keys work. */
export function ThemeSwitch() {
  const [theme, setThemeState] = useState<Theme>(getTheme);

  function choose(next: Theme) {
    setTheme(next);
    setThemeState(next);
  }

  return (
    <Section title={vi.settings.theme.title}>
      <Segmented
        label={vi.settings.theme.title}
        name="theme"
        onCard
        options={THEMES.map((t) => ({ key: t, label: vi.settings.theme[t] }))}
        value={theme}
        onChange={choose}
      />
    </Section>
  );
}
