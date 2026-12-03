import { useState } from 'react';
import { vi } from '@/i18n/vi';
import { getTheme, setTheme, THEMES, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Sáng / Tối / Theo hệ thống (design.md §8) – native radios, so arrow keys work. */
export function ThemeSwitch() {
  const [theme, setThemeState] = useState<Theme>(getTheme);

  function choose(next: Theme) {
    setTheme(next);
    setThemeState(next);
  }

  return (
    <div className="border-t pt-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-muted-foreground">{vi.settings.theme.title}</legend>
        <div className="inline-flex w-fit rounded-md border">
          {THEMES.map((t) => (
            <label
              key={t}
              className={cn(
                'flex min-h-11 cursor-pointer items-center px-4 text-sm transition-colors duration-[var(--dur-fast)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                theme === t
                  ? 'bg-muted font-semibold text-primary'
                  : 'text-muted-foreground hover:bg-muted',
              )}
            >
              <input
                type="radio"
                name="theme"
                value={t}
                checked={theme === t}
                onChange={() => choose(t)}
                className="sr-only"
              />
              {vi.settings.theme[t]}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
