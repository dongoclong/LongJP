/**
 * Word card (specs.md S20). 晴れ, 晴 = tình, 今日は晴れています。 come from content/_examples and
 * business.md; English glosses, the other form and the Vietnamese sentence are placeholders.
 */
import type { ItemDetailDto } from '@nihongo/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { tts } from '@/lib/tts';
import { ItemBody } from './ItemView';

vi.mock('@/lib/tts', () => ({
  tts: { speak: vi.fn(), stop: vi.fn(), isAvailable: vi.fn(() => true) },
}));

const VOCAB: NonNullable<ItemDetailDto['vocab']> = {
  entSeq: 9000001,
  form: '晴れ',
  reading: 'はれ',
  forms: ['晴れ', 'form:2'],
  readings: ['はれ'],
  meaningsVi: null,
  synonymsVi: null,
  meaningsEn: ['en:1', 'en:2', 'en:3', 'en:4', 'en:5'],
  pos: ['n'],
  speech: '晴れ',
  kanjiHanViet: [{ char: '晴', hanViet: ['tình'] }],
  examples: [
    { id: 's:tatoeba:1', ja: '今日は晴れています。', vi: 'vi:placeholder', start: 3, length: 2 },
  ],
};

const WORD: ItemDetailDto = {
  id: 'v:9000001',
  type: 'vocab',
  jlptLevel: 'N5',
  register: 'neutral',
  tracks: ['general'],
  rules: [],
  requires: ['k:晴'],
  confusable: [],
  labels: {},
  status: 'available',
  vocab: VOCAB,
};

const show = (item: ItemDetailDto) =>
  render(
    <MemoryRouter>
      <ItemBody item={item} />
    </MemoryRouter>,
  );

describe('word card (S20)', () => {
  it('shows Hán Việt per kanji, 3 English glosses with an EN chip, then the rest on demand', () => {
    show(WORD);
    expect(screen.getByRole('list', { name: 'Hán Việt' })).toHaveTextContent('晴TÌNH');
    expect(screen.getByText('en:1, en:2, en:3')).toBeInTheDocument();
    expect(screen.getByText('tiếng Anh – chưa có nghĩa tiếng Việt đã duyệt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'xem thêm 2' }));
    expect(screen.getByText('en:1, en:2, en:3, en:4, en:5')).toBeInTheDocument();
  });

  it('example sentence with the word underlined, its Vietnamese, and a listen button', () => {
    show(WORD);
    expect(screen.getByText('晴れ', { selector: 'span.underline' })).toBeInTheDocument();
    expect(screen.getByText('vi:placeholder')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'nghe: 今日は晴れています。' }));
    expect(tts.speak).toHaveBeenCalledWith('今日は晴れています。');
  });

  it('other forms are folded; no Hán Việt line and no examples when there are none', () => {
    const vocab = { ...VOCAB, kanjiHanViet: [], examples: [], meaningsVi: ['nắng'] };
    show({ ...WORD, vocab });
    expect(screen.getByText('Cách viết khác (1)')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Hán Việt' })).toBeNull();
    expect(screen.queryByText('Ví dụ')).toBeNull();
    expect(screen.getByText('nắng')).toBeInTheDocument();
  });
});
