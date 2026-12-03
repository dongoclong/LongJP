import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceList } from './ChoiceList';

describe('ChoiceList', () => {
  const choices = ['en:a', 'en:b', 'en:c', 'en:d'];

  it('keys 1–4 choose a row', () => {
    const onChoose = vi.fn();
    render(
      <ChoiceList choices={choices} chosen={null} correct={null} onChoose={onChoose} label="x" />,
    );
    fireEvent.keyDown(document.body, { key: '3' });
    expect(onChoose).toHaveBeenCalledWith(2);
  });

  it('after grading: ○ on the right row, × on a wrong pick, keys off', () => {
    const onChoose = vi.fn();
    render(
      <ChoiceList
        choices={choices}
        chosen={1}
        correct={0}
        onChoose={onChoose}
        disabled
        label="x"
      />,
    );
    expect(screen.getByRole('img', { name: 'Đúng' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Sai' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '1' });
    expect(onChoose).not.toHaveBeenCalled();
  });
});
