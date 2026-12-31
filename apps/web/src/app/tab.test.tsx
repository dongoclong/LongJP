/** The tab lit in the nav for a path (design.md §5.1), and the progress bar. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress } from '@/components/common/Progress';
import { tabOf } from './AppLayout';

describe('tabOf', () => {
  it('lights the tab of a page and of the pages under it', () => {
    expect(tabOf('/')).toBe('today');
    expect(tabOf('/speaking')).toBe('speaking');
    expect(tabOf('/curriculum/l%3An5-01')).toBe('lesson');
  });

  it('keeps the parent tab lit for pages opened from it', () => {
    expect(tabOf('/culture')).toBe('reading');
    expect(tabOf('/mock')).toBe('stats');
    expect(tabOf('/streak')).toBe('stats');
    expect(tabOf('/meanings')).toBe('settings');
  });

  it('lights nothing elsewhere; a prefix of another path is not that tab', () => {
    expect(tabOf('/items/v%3A1')).toBeUndefined();
    expect(tabOf('/statsx')).toBeUndefined();
  });
});

describe('Progress', () => {
  it('draws the learned share under the solid one, clamped to 0–100%', () => {
    const { container } = render(<Progress value={3} secondary={12} total={10} />);
    const bars = container.querySelectorAll<HTMLElement>('[aria-hidden] > div');
    expect([...bars].map((b) => b.style.transform)).toEqual(['translateX(0%)', 'translateX(-70%)']);
  });

  it('is empty when there is nothing to learn', () => {
    const { container } = render(<Progress value={0} total={0} />);
    expect(container.querySelector<HTMLElement>('[aria-hidden] > div')?.style.transform).toBe(
      'translateX(-100%)',
    );
  });
});
