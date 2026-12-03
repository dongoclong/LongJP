import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AnswerInput, type AnswerInputProps } from './AnswerInput';

function Controlled(props: Partial<AnswerInputProps> & Pick<AnswerInputProps, 'mode'>) {
  const [value, setValue] = useState('');
  return (
    <AnswerInput
      value={value}
      onChange={setValue}
      onSubmit={() => {}}
      state="idle"
      label="answer"
      {...props}
    />
  );
}

describe('AnswerInput', () => {
  it('kana: romaji becomes hiragana while typing; Enter submits', async () => {
    const onSubmit = vi.fn();
    render(<Controlled mode="kana" onSubmit={onSubmit} />);
    const input = screen.getByLabelText('answer');
    await userEvent.type(input, 'sei');
    expect(input).toHaveValue('せい');
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('せい');
  });

  it('kana: capitals give katakana, a trailing n becomes ん on submit', async () => {
    const onSubmit = vi.fn();
    render(<Controlled mode="kana" onSubmit={onSubmit} />);
    const input = screen.getByLabelText('answer');
    await userEvent.type(input, 'SEn');
    expect(input).toHaveValue('セn');
    await userEvent.keyboard('{Enter}');
    // lower-case n → hiragana ん; the checker treats katakana and hiragana alike (S4.1)
    expect(onSubmit).toHaveBeenCalledWith('セん');
  });

  it('Enter on an empty box calls onEmptySubmit (listening: play again), never onSubmit', async () => {
    const onSubmit = vi.fn();
    const onEmptySubmit = vi.fn();
    render(<Controlled mode="ime" onSubmit={onSubmit} onEmptySubmit={onEmptySubmit} />);
    await userEvent.type(screen.getByLabelText('answer'), '  {Enter}');
    expect(onEmptySubmit).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('kana: kanji from an IME is not graded – asks to switch the IME off', () => {
    const onSubmit = vi.fn();
    const onInvalid = vi.fn();
    render(<Controlled mode="kana" onSubmit={onSubmit} onInvalid={onInvalid} />);
    const input = screen.getByLabelText('answer');
    fireEvent.change(input, { target: { value: '晴' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalledWith('kanji-in-kana');
  });

  it('ime: Enter during composition only confirms the IME', () => {
    const onSubmit = vi.fn();
    render(<Controlled mode="ime" onSubmit={onSubmit} />);
    const input = screen.getByLabelText('answer');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '晴れ' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('晴れ');
  });

  it('read-only (graded): Enter is left to the page and the mark is shown', () => {
    const onSubmit = vi.fn();
    render(
      <AnswerInput
        mode="vi"
        value="trời nắng"
        onChange={() => {}}
        onSubmit={onSubmit}
        state="correct"
        readOnly
        label="answer"
      />,
    );
    fireEvent.keyDown(screen.getByLabelText('answer'), { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('img', { name: 'Đúng' })).toBeInTheDocument();
  });

  it('empty answers are not submitted', async () => {
    const onSubmit = vi.fn();
    render(<Controlled mode="vi" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('answer'), '   {Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
