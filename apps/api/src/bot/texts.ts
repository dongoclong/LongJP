/** Every bot message, in Vietnamese (specs.md S15.1). Japanese stays as it is. */
import type { Rank } from '@nihongo/shared';

export const T = {
  help: [
    'Lệnh:',
    '/review – ôn thẻ đến hạn (gõ câu trả lời)',
    '/quiz – quiz cuối buổi hôm nay (nút 1–4)',
    '/today – hôm nay cần làm gì',
    '/tip – mẹo hôm nay',
    '/streak – chuỗi ngày học, vé, cấp bậc',
    '/stop – dừng phiên đang làm',
  ].join('\n'),
  start: 'Chào Long! Ryū-chan đây. Gõ /review để ôn, /help để xem lệnh.',
  noContent: 'Server chưa có content.db – chạy pnpm content:build trên máy rồi khởi động lại.',
  today: (p: {
    due: number;
    lessons: number;
    kanjiTest: boolean;
    quiz: boolean;
    streak: number;
    done: boolean;
  }) =>
    [
      `Hôm nay: ${p.due} thẻ cần ôn · ${p.lessons} mục mới.`,
      p.kanjiTest ? 'Test kanji đã đến hạn (làm trên web).' : '',
      p.quiz ? 'Có quiz cuối buổi: /quiz' : '',
      `Chuỗi: ${p.streak}日 · ${p.done ? 'hôm nay đã học ✓' : 'hôm nay chưa học'}`,
    ]
      .filter(Boolean)
      .join('\n'),
  noTip: 'Chưa có mẹo nào đã duyệt để làm mẹo hôm nay.',
  tipWrong: (wrong: number, answers: number) => `Bạn sai ${wrong}/${answers} tuần này.`,
  streak: (p: {
    current: number;
    best: number;
    tickets: number;
    rank: Rank | null;
    next: { title: string; left: number } | null;
    sleeping: boolean;
  }) =>
    [
      `Chuỗi: ${p.current}日 (dài nhất ${p.best} ngày)${p.sleeping ? ' · Ryū-chan đang ngủ' : ''}`,
      `Vé 有給休暇: ${p.tickets}/3`,
      p.rank ? `Cấp bậc: ${p.rank}` : 'Chưa có cấp bậc – học 3 ngày liên tục để thành 新入社員',
      p.next ? `Còn ${p.next.left} ngày nữa lên ${p.next.title}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  nothingToStop: 'Không có phiên nào đang chạy.',
  stopped: 'Đã dừng.',
};
