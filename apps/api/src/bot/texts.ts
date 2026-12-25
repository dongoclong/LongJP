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
    '/ask <câu hỏi> – hỏi AI về tiếng Nhật',
    '/roleplay – nhập vai bằng tin nhắn (/end để kết thúc)',
    '/stop – dừng phiên đang làm',
  ].join('\n'),
  start: 'Chào Long! Ryū-chan đây. Gõ /review để ôn, /help để xem lệnh.',
  noContent: 'Server chưa có content.db – chạy pnpm content:build trên máy rồi khởi động lại.',
  today: (p: {
    due: number;
    lessons: number;
    kanjiTest: boolean;
    mock: string | null;
    quiz: boolean;
    streak: number;
    done: boolean;
  }) =>
    [
      `Hôm nay: ${p.due} thẻ cần ôn · ${p.lessons} mục mới.`,
      p.kanjiTest ? 'Test kanji đã đến hạn (làm trên web).' : '',
      p.mock ? `${p.mock} đã đến hạn (làm trên web).` : '',
      p.quiz ? 'Có quiz cuối buổi: /quiz' : '',
      `Chuỗi: ${p.streak}日 · ${p.done ? 'hôm nay đã học ✓' : 'hôm nay chưa học'}`,
    ]
      .filter(Boolean)
      .join('\n'),
  mockName: (kind: 'mini_mock' | 'full_mock', level: string) =>
    `Thi thử ${kind === 'full_mock' ? 'đầy đủ' : 'rút gọn'} ${level}`,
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
  cardType: {
    'kanji-reading-on': 'Đọc âm On',
    'kanji-reading-kun': 'Đọc âm Kun',
    'kanji-meaning': 'Nghĩa của chữ',
    'vocab-reading': 'Cách đọc',
    'vocab-meaning': 'Nghĩa của từ',
    'vocab-writing': 'Viết bằng kanji',
    'vocab-recall': 'Gõ từ tiếng Nhật',
    'grammar-cloze': 'Điền vào chỗ trống',
    'grammar-contrast': 'Gõ đúng mẫu',
    'rule-question': 'Câu hỏi mẹo',
    'culture-quiz': 'Chọn cách xử lý',
    choice: 'Chọn nghĩa (tiếng Anh)',
  } as Record<string, string>,
  review: {
    none: 'Không có thẻ nào đến hạn. 🎉',
    start: (n: number, total: number) =>
      `Ôn ${n} thẻ${total > n ? ` (còn ${total - n} thẻ đến hạn khác)` : ''}. Gõ câu trả lời; /stop để dừng.`,
    progress: (i: number, n: number) => `${i}/${n}`,
    correct: '○ Đúng',
    secondTry: '○ Đúng ở lần gõ lại',
    wrong: '× Sai',
    answer: 'Đáp án',
    near: (hint: string) => `△ Gần đúng – ${hint}. Gõ lại một lần.`,
    other: 'Đúng, nhưng đang hỏi âm/cách viết khác – gõ lại.',
    otherWord: (given: string, word: string) => `${given} là từ khác (${word}).`,
    rule: 'Mẹo',
    zHint: '/z nếu bạn đúng (chấm nhầm)',
    overridden: 'Đã chấm lại là đúng.',
    cannotOverride: 'Không có câu vừa chấm sai để sửa.',
    webDone: 'Thẻ này vừa được ôn trên web – bỏ qua.',
    done: (right: number, answered: number) => `Xong phiên: ${right}/${answered} câu đúng.`,
    noSession: 'Gõ /review để bắt đầu ôn, /help để xem lệnh.',
    stale: 'Phiên trước đã quá 2 giờ – coi như kết thúc.',
  },
  errorType: {
    'missing-dakuten': 'thiếu dấu ゛ (âm đục)',
    'extra-dakuten': 'thừa dấu ゛',
    'missing-handakuten': 'nhầm ぱ/は',
    'missing-sokuon': 'thiếu っ',
    'extra-sokuon': 'thừa っ',
    'long-vowel': 'sai trường âm',
    'small-kana': 'nhầm kana nhỏ',
    'typo-kana': 'gõ nhầm một chữ',
    'confusable-kanji': 'nhầm kanji dễ nhầm',
    'wrong-okurigana': 'sai okurigana',
    'grammar-near': 'đúng mẫu nhưng chia sai',
  } as Record<string, string>,
  celebrate: {
    stamp: '龍 Đã đóng dấu hanko hôm nay!',
    stage: (s: string) => `Ryū-chan: ${s}!`,
    rank: (r: string) => `Thăng chức: ${r}!`,
    ticket: 'Nhận 1 vé 有給休暇.',
    secret: 'Danh hiệu ẩn: イケメンBrSE!',
    woke: 'Ryū-chan đã thức dậy!',
    streak: (n: number) => `Chuỗi: ${n}日`,
  },
  quiz: {
    none: 'Hôm nay chưa có quiz cuối buổi (cần ≥ 3 từ mới học trong 3 ngày, mỗi ngày 1 quiz).',
    start: (n: number) => `Quiz cuối buổi · ${n} câu dạng đề JLPT. Chọn bằng nút 1–4.`,
    progress: (i: number, n: number) => `Câu ${i}/${n}`,
    type: { 漢字読み: 'Chọn cách đọc', 表記: 'Chọn cách viết' } as Record<string, string>,
    source: (id: string) => `Tatoeba #${id.replace('s:tatoeba:', '')}`,
    result: (c: number, n: number) => `Kết quả: ${c}/${n} câu đúng.`,
    wrongLine: (target: string, right: string, chosen: string | null) =>
      `• ${target}: ${right}${chosen ? ` (bạn chọn ${chosen})` : ''}`,
    madeDue: (n: number) => `${n} thẻ được đưa vào hàng ôn ngay – /review`,
    allRight: 'Đúng hết! 🎉',
  },
  notify: {
    streakWarning: (n: number) =>
      n > 0
        ? `21:00 rồi – hôm nay chưa học. Ôn vài thẻ để giữ chuỗi ${n}日 nhé: /review`
        : '21:00 rồi – hôm nay chưa học. Ôn vài thẻ để bắt đầu chuỗi mới: /review',
    morning: (p: {
      due: number;
      lessons: number;
      kanjiTest: boolean;
      mock: string | null;
      streak: number;
      settled: string;
    }) =>
      [
        `おはよう！ Hôm nay ${p.due} thẻ cần ôn · ${p.lessons} mục mới.`,
        p.kanjiTest ? 'Test kanji đã đến hạn (làm trên web).' : '',
        p.mock ? `${p.mock} đã đến hạn (làm trên web).` : '',
        p.settled,
        `Chuỗi: ${p.streak}日 · /review để ôn ngay`,
      ]
        .filter(Boolean)
        .join('\n'),
    tickets: (days: string) => `Đã dùng vé 有給 cho ${days} – chuỗi vẫn giữ.`,
    broken: (best: number) => `Ryū-chan đã ngủ – chuỗi dài nhất vẫn là ${best} ngày.`,
    milestone: (p: { stage: string; rank: string | null; streak: number; secret: boolean }) =>
      [
        `🎉 Chuỗi ${p.streak}日 · Ryū-chan: ${p.stage}`,
        p.rank ? `Cấp bậc: ${p.rank}` : '',
        p.secret ? 'Danh hiệu ẩn: イケメンBrSE' : '',
      ]
        .filter(Boolean)
        .join('\n'),
    testResult: (kind: string, correct: number, total: number, due: number) =>
      `${kind === 'kanji' ? 'Test kanji' : 'Quiz cuối buổi'}: ${correct}/${total} câu đúng.${due > 0 ? ` ${due} thẻ vào hàng ôn – /review` : ''}`,
    tip: (title: string, text: string) => `Mẹo hôm nay: ${title}\n${text}`,
    story: (title: string) => `Chuyện công sở nên đọc: ${title} (mục Văn hóa trên web).`,
  },
  chat: {
    aiOff: 'AI đang tắt (AI_ENABLED=false) – /ask cần AI.',
    limit: 'Hết lượt AI hôm nay – mở lại lúc 04:00.',
    failed: 'AI không trả lời – thử lại sau.',
    askUsage: 'Gõ câu hỏi ngay sau lệnh, ví dụ: /ask giải thích ～ている và ～てある',
    hidden: (n: number) => `(Đã che ${n} chỗ có thể là thông tin riêng trước khi gửi.)`,
    aiNote: 'AI trả lời – có thể sai, đối chiếu khi cần.',
    noRoleplay: {
      'new-limit': 'Hết bài nhập vai mới hôm nay và chưa có bài đến hạn.',
      done: 'Đã làm hết bài nhập vai – bài sẽ quay lại khi đến hạn ôn.',
      empty: 'Chưa có kịch bản nhập vai nào đã duyệt.',
    } as Record<string, string>,
    start: (title: string, you: string, partner: string, goal: string) =>
      [`Nhập vai: ${title}`, `Bạn: ${you}`, `Đối phương: ${partner}`, `Mục tiêu: ${goal}`].join(
        '\n',
      ),
    selfMode: 'AI không dùng được – sau mỗi câu bot gửi câu mẫu để bạn tự so.',
    howTo: 'Gõ câu trả lời bằng tiếng Nhật. /end để kết thúc, /stop để bỏ.',
    hint: (h: string) => `Gợi ý: ${h}`,
    model: (m: string) => `Câu mẫu: ${m}`,
    turnsLeft: (n: number) => `Còn ${n} lượt.`,
    finished: 'Hội thoại kết thúc.',
    selfGrade: 'So với câu mẫu, bạn tự chấm:',
    self: { good: 'Tốt', ok: 'Tạm', 'not-yet': 'Chưa' } as Record<string, string>,
    review: 'Nhận xét của AI',
    better: 'Câu tự nhiên hơn:',
    verdict: { correct: '○ Tốt', near: '△ Tạm', wrong: '× Chưa đạt' } as Record<string, string>,
    rating: { Again: 'Sẽ hỏi lại sớm', Hard: 'Tạm', Good: 'Tốt', Easy: 'Dễ' } as Record<
      string,
      string
    >,
    nextDue: (day: string) => `Lần tới: ${day}`,
    noTurn: 'Chưa nói câu nào – gõ một câu trước khi /end.',
    nothing: 'Không có hội thoại nào đang chạy. /roleplay để bắt đầu.',
  },
  stages: {
    egg: 'Trứng',
    hatched: 'Nở',
    horns: 'Mọc sừng',
    wings: 'Mọc cánh',
    flying: 'Biết bay',
    adult: 'Trưởng thành',
    sleeping: 'Đang ngủ',
  } as Record<string, string>,
};
