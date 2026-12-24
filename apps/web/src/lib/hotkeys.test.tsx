import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useHotkeys } from './hotkeys';

function Harness({
  map,
  readOnly = false,
}: {
  map: Record<string, () => void>;
  readOnly?: boolean;
}) {
  useHotkeys(map);
  return <input aria-label="answer" readOnly={readOnly} />;
}

describe('useHotkeys', () => {
  it('fires letter keys outside inputs, case-insensitive', () => {
    const z = vi.fn();
    render(<Harness map={{ z }} />);
    fireEvent.keyDown(document.body, { key: 'Z' });
    expect(z).toHaveBeenCalledTimes(1);
  });

  it('letters are for typing while an input is editable; Escape still works', () => {
    const z = vi.fn();
    const esc = vi.fn();
    const { getByLabelText } = render(<Harness map={{ z, Escape: esc }} />);
    const input = getByLabelText('answer');
    fireEvent.keyDown(input, { key: 'z' });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(z).not.toHaveBeenCalled();
    expect(esc).toHaveBeenCalledTimes(1);
  });

  it('a read-only input (result phase) does not block shortcuts', () => {
    const z = vi.fn();
    const { getByLabelText } = render(<Harness map={{ z }} readOnly />);
    fireEvent.keyDown(getByLabelText('answer'), { key: 'z' });
    expect(z).toHaveBeenCalledTimes(1);
  });

  it('ignores keys during IME composition and with modifiers', () => {
    const z = vi.fn();
    render(<Harness map={{ z }} />);
    fireEvent.keyDown(document.body, { key: 'z', isComposing: true });
    fireEvent.keyDown(document.body, { key: 'z', keyCode: 229 });
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    expect(z).not.toHaveBeenCalled();
  });

  it('two-key sequences', () => {
    const go = vi.fn();
    render(<Harness map={{ 'g d': go }} />);
    fireEvent.keyDown(document.body, { key: 'g' });
    fireEvent.keyDown(document.body, { key: 'd' });
    expect(go).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: 'd' });
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('a sequence of the layout wins over a single key of the page inside it', () => {
    const lesson = vi.fn();
    const curriculum = vi.fn();
    render(
      <>
        <Harness map={{ l: lesson }} />
        <Harness map={{ 'g l': curriculum }} />
      </>,
    );
    fireEvent.keyDown(document.body, { key: 'g' });
    fireEvent.keyDown(document.body, { key: 'l' });
    expect(curriculum).toHaveBeenCalledTimes(1);
    expect(lesson).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'l' });
    expect(lesson).toHaveBeenCalledTimes(1);
  });
});
