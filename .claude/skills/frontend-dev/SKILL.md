---
name: frontend-dev
description: Quy ước code frontend cho nihongo-app (apps/web – React, Vite, TanStack Query, Tailwind, shadcn/ui, wanakana). Dùng khi tạo/sửa màn hình, component, hook gọi API, ô nhập câu trả lời, phím tắt, TTS.
---

# Frontend – apps/web

Đọc `docs/business.md` mục 8–11 (luồng học, dạng bài, màn hình, UX bắt buộc) và **`docs/design.md`** (màu, font, layout, chuyển động, ngân sách hiệu năng) trước khi làm màn hình mới. Hành vi (khi nào hiện △, "âm khác", fallback khi tắt AI/micro lỗi) theo `docs/specs.md` S4, S7. Khi skill này và design.md khác nhau về giao diện, design.md thắng.

## Stack

React + Vite + TypeScript (strict) · React Router · TanStack Query · Zustand (chỉ state phiên) · Tailwind CSS · shadcn/ui · wanakana · Vitest + Testing Library · Playwright (e2e).

## Cấu trúc

```
apps/web/src/
├─ main.tsx
├─ app/                 # router.tsx, providers.tsx (QueryClient, theme), layout
├─ features/
│  └─ <feature>/        # dashboard, lesson, review, items, rules, tests, listening, shadowing,
│                       # speaking, read-aloud, culture, mining, stats, streak, settings
│     ├─ pages/         # component gắn với route
│     ├─ components/    # component riêng của feature
│     ├─ hooks/         # useXxxQuery / useXxxMutation
│     └─ api.ts         # hàm gọi API của feature
├─ components/
│  ├─ ui/               # shadcn/ui (sinh bằng CLI, được phép sửa)
│  └─ common/           # AnswerInput, JapaneseText, Furigana, RuleBadge, RegisterTag, Kbd…
├─ lib/
│  ├─ api-client.ts     # fetch wrapper, parse lỗi { error: { code, message } }
│  ├─ tts.ts            # TtsProvider (Web Speech API)
│  └─ hotkeys.ts        # useHotkeys
├─ i18n/vi.ts           # mọi chuỗi giao diện tiếng Việt
└─ styles/
```

Một feature không import thẳng file bên trong feature khác; thứ dùng chung đưa lên `components/common` hoặc `lib`.

## Dữ liệu

- Dữ liệu từ server **chỉ** đi qua TanStack Query. Không `fetch` trong component.
- Query key dạng mảng, bắt đầu bằng tên feature: `['reviews', 'due']`, `['items', id]`, `['stats', 'rules', range]`.
- Sau khi trả lời review: cập nhật cache của câu hiện tại, invalidate `['dashboard']` khi kết thúc phiên (không invalidate sau mỗi câu).
- Type request/response lấy từ `@nihongo/shared` (zod schema + `z.infer`). Không tự khai báo lại type của API.
- Zustand chỉ cho trạng thái phiên đang chạy (hàng câu hỏi, câu hiện tại, số lần nhập lại). Không lưu dữ liệu server vào Zustand.

## Ô trả lời (quan trọng nhất)

Dùng một component `AnswerInput` cho mọi bài:

| `mode` | Hành vi |
|---|---|
| `kana` | Gắn `wanakana.bind` – gõ romaji tự thành hiragana (giữ katakana nếu gõ chữ hoa) |
| `ime` | Không can thiệp, để IME của hệ điều hành chuyển kanji. Xử lý `compositionstart/end`: **không nộp bài khi đang composition** (Enter lúc đó là để chốt IME) |
| `vi` | Ô tiếng Việt thường |

- Ô `kana` phải chấp nhận cả kana do bộ gõ tiếng Nhật của hệ điều hành sinh ra (macOS 日本語入力, Windows Microsoft IME). Nếu nhận được kanji → nhắc "tắt IME / gõ romaji", không chấm sai.
- Sau khi chấm có phím "Tôi đúng" (ghi đè kết quả, gửi lên server để lưu lại).
- Tự focus khi câu hỏi xuất hiện; Enter = nộp; sau khi có kết quả Enter = câu tiếp.
- 4 kết quả (specs.md S4.2): `correct` ○ · `near` △ (rung nhẹ, hiện gợi ý loại lỗi, giữ chữ để sửa, nhập lại 1 lần) · `other` (không dấu chấm, báo "đúng nhưng đang hỏi âm khác" / "hãy chuyển sang kanji", xóa ô cho nhập lại) · `wrong` × (hiện đáp án đúng). Có `otherWord` thì hiện thêm ("びよういん là từ khác (美容院)").
- Chấm sơ bộ bằng `checkAnswer` trong `@nihongo/shared` **chỉ cho các card type ở specs.md S4.7** (không cần `ctx`). `listening-dictation`, `phrase-recall` chỉ server chấm: hiện trạng thái "đang chấm" trong vùng kết quả đã chừa chỗ. Kết quả hiển thị cuối cùng luôn là của server; khác chấm sơ bộ thì sửa lại kèm thông báo nhỏ.
- Dạng không gõ (chọn đáp án, tự đánh giá Tốt/Tạm/Chưa) chỉ dùng cho các dạng liệt kê ở specs.md S5.3. Thẻ nghĩa chưa có nghĩa tiếng Việt đã duyệt → trắc nghiệm nghĩa tiếng Anh (S8.2).

## Bàn phím

Mọi thao tác chính có phím tắt, hiển thị bằng `<Kbd>`:
Enter nộp/tiếp · `R` nghe lại · `F` lật xem rule · `E` nâng thành Easy · `Z` "Tôi đúng" (ghi đè khi chấm sai) · `H` ẩn/hiện furigana · `T` làm test đến hạn (Dashboard) · `Esc` thoát phiên · `?` xem danh sách phím tắt.
**Phím tắt chữ cái và ô nhập (dễ bug):** khi đang gõ, mọi phím chữ là để gõ, không phải phím tắt. Phiên review có 2 pha:
1. **Pha trả lời:** ô nhập focus, chỉ Enter (nộp) và Esc (thoát) là phím tắt. Phím tắt còn lại dùng tổ hợp `Ctrl+…` nếu cần.
2. **Pha kết quả** (sau khi chấm, trừ "gần đúng"/"âm khác" vì phải nhập lại): ô nhập chuyển `readOnly`, lúc này R, F, E, Z, H mới là phím tắt; Enter sang câu tiếp và trả focus về ô nhập trống.

Bài test trắc nghiệm không có ô nhập nên 1–4 luôn là phím chọn.

## Chữ Nhật

- Mọi phần tử chứa tiếng Nhật đặt `lang="ja"` (để trình duyệt chọn đúng nét chữ Nhật, không lẫn nét chữ Trung). Dùng component `JapaneseText`.
- Font tự host (gói `@fontsource`), không gọi Google Fonts – app phải chạy offline: Be Vietnam Pro (UI), Noto Sans JP (tiếng Nhật trong UI), **Klee One cho chữ đang học** (`--font-study`). Chi tiết ở `docs/design.md` mục 3.
- Furigana bằng `<ruby><rt>`; có công tắc bật/tắt furigana.
- Chữ học chính (kanji trong review) cỡ lớn, căn giữa.

## Giao diện

- Theo `docs/design.md`: token màu/chữ/khoảng cách ở `styles/tokens.css`, không đặt màu rải rác.
- Màu Shu (đỏ son) **chỉ** dùng cho dấu chấm ○△× và hanko.
- Chuyển động chỉ dùng `transform`/`opacity`, theo token `--dur-*`; tôn trọng `prefers-reduced-motion`.
- Đạt ngân sách hiệu năng ở design.md mục 7.2 (Enter → dấu chấm < 50ms, câu tiếp < 100ms, không nhảy layout).
- Chạy checklist design.md mục 12 trước khi báo xong một màn.

## Nội dung cá nhân (Speaking, Read-aloud, Real-talk)

Cuối buổi hiện danh sách câu đề xuất; Long xem/sửa rồi bấm thêm **từng câu** vào hàng ôn. Không có gì tự vào hàng ôn. Câu do AI sửa hiện nhãn "AI gợi ý" trên thẻ (specs.md S13).

## TTS

`lib/tts.ts` export interface `TtsProvider { speak(text, { rate }) ; stop() ; isAvailable() }`. Bản đầu dùng `speechSynthesis` với giọng `ja-JP`. Không tìm thấy giọng ja-JP → hiện hướng dẫn trong Settings, không làm vỡ màn hình.

## STT (Nói với AI)

`lib/stt.ts` export interface `SttProvider { start({ lang: 'ja-JP' }) ; stop() ; onResult(cb) ; isAvailable() }`. Bản đầu dùng `SpeechRecognition` của trình duyệt (Chrome/Edge). Micro chỉ chạy trong secure context: `localhost` được, IP LAN qua `http` thì không → `isAvailable()` trả false và hiện hướng dẫn. Luôn hiện chữ đã nhận dạng cho sửa trước khi gửi.

## Test

- Logic trong hook/component phức tạp (AnswerInput, phiên review) → Vitest + Testing Library.
- Luồng chính (làm 1 phiên review) → Playwright, từ M4.

## Checklist trước khi báo xong

- [ ] Chuỗi giao diện nằm trong `i18n/vi.ts`
- [ ] Không có `any`, không fetch trực tiếp trong component
- [ ] Dùng được hoàn toàn bằng bàn phím; IME không bị nộp nhầm
- [ ] Hiển thị đúng ở 375px và dark mode
- [ ] `pnpm lint && pnpm typecheck && pnpm test` xanh
- [ ] Cập nhật `docs/roadmap.md`
