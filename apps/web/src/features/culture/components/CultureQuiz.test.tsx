/** CultureQuiz: pick by key or click, see right/wrong and why, try again. Quiz of content/_examples/culture.yaml. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CultureQuiz } from './CultureQuiz';

const QUIZ = {
  situationVi: 'Thứ Ba bạn thấy có rủi ro trễ deadline thứ Năm. Bạn làm gì?',
  choices: [
    'Cố làm thêm giờ, thứ Năm không kịp thì báo',
    'Báo ngay hôm nay: nguyên nhân, ảnh hưởng, phương án',
    'Chỉ báo team Việt Nam',
    'Đợi họp tuần',
  ],
  answer: 2,
  explanationVi:
    'Báo sớm cho khách hàng thời gian điều chỉnh. Các cách còn lại đều làm khách biết muộn.',
};

describe('CultureQuiz', () => {
  it('a wrong pick shows the explanation; again → pick by key → right', () => {
    render(<CultureQuiz quiz={QUIZ} />);
    fireEvent.click(screen.getByText('Chỉ báo team Việt Nam'));
    expect(screen.getByText('× Chưa đúng')).toBeTruthy();
    expect(screen.getByText(QUIZ.explanationVi)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chọn lại' }));
    fireEvent.keyDown(window, { key: '2' });
    expect(screen.getByText('○ Đúng')).toBeTruthy();
  });
});
