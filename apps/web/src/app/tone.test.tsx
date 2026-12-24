/** The open tab's flavor (design.md §2.3) and the progress bar that uses it. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress } from '@/components/common/Progress';
import { toneOf } from './AppLayout';

describe('toneOf', () => {
  it('gives every tab its flavor', () => {
    expect(toneOf('/')).toBe('matcha');
    expect(toneOf('/speaking')).toBe('sakura');
    expect(toneOf('/reading')).toBe('fuji');
    expect(toneOf('/stats')).toBe('kihada');
    expect(toneOf('/mining')).toBe('sora');
    expect(toneOf('/settings')).toBe('plain');
  });

  it('follows sub-pages and screens outside the nav, Matcha otherwise', () => {
    expect(toneOf('/curriculum/l%3An5-01')).toBe('matcha');
    expect(toneOf('/tests/3')).toBe('kihada');
    expect(toneOf('/meanings')).toBe('plain');
    expect(toneOf('/items/v%3A1')).toBe('matcha');
    // a prefix of another path is not that tab
    expect(toneOf('/statsx')).toBe('matcha');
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
