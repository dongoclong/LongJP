---
name: backend-dev
description: Quy ước code backend cho nihongo-app (apps/api – Hono, Drizzle, SQLite, ts-fsrs; packages/db; scripts và content YAML). Dùng khi tạo/sửa API, schema DB, migration, logic SRS/chấm bài, pipeline build nội dung, viết rule YAML.
---

# Backend – apps/api, packages/db, packages/shared, scripts, content

Đọc `docs/architecture.md` mục 4–7 trước khi đụng tới DB hoặc API, và `docs/specs.md` cho mọi logic nghiệp vụ (mở khóa, chấm bài, streak, AI, dữ liệu nhạy cảm). Có test case trong `docs/test-cases/` → viết test từ đó trước, không tự đặt kết quả mong đợi khác.

## Đối chiếu nhanh với .NET (cho Long)

| Ở đây | Tương đương .NET |
|---|---|
| Hono route | Minimal API endpoint |
| zod schema + `zValidator` | DTO + FluentValidation |
| Drizzle ORM | Gần Dapper (query gần SQL) với schema typed như EF |
| drizzle-kit migration | EF Core migrations |
| `config.ts` parse `process.env` bằng zod | `IOptions<T>` + validate khi khởi động |
| Service là module hàm, nhận dependency qua tham số | Service đăng ký DI |

## Cấu trúc

```
apps/api/src/
├─ index.ts          # khởi động server, serve web build ở production
├─ app.ts            # tạo Hono app, middleware, mount routes – export để test
├─ config.ts         # đọc env bằng zod, fail sớm nếu sai
├─ errors.ts         # AppError + middleware trả lỗi chuẩn
├─ routes/<feature>.ts      # mỏng: validate → gọi service → trả JSON
├─ services/<feature>.ts    # nghiệp vụ: lessons, reviews, srs, unlock, stats, mining, ai
├─ providers/               # ai/, tokenizer/, notification/ – sau interface
└─ bot/                     # Telegram (grammY): commands, sessions, scheduler – chỉ gọi services, không tự chấm bài

packages/db/src/
├─ content-schema.ts  # bảng content.db
├─ user-schema.ts     # bảng user.db
├─ client.ts          # openContentDb() (readonly), openUserDb() (WAL)
└─ migrations/        # chỉ cho user.db – commit vào git

packages/shared/src/
├─ schemas/           # zod: API request/response, content YAML
├─ constants.ts       # ItemType, Track, Register, RuleType, CardType, JlptLevel
└─ answer-checker/    # hàm thuần, không phụ thuộc DB
```

## Quy ước API

- Route chỉ làm: validate (zod) → gọi service → trả JSON. Không viết query trong route.
- Lỗi luôn trả `{ "error": { "code": "REVIEW_CARD_NOT_FOUND", "message": "..." } }` với HTTP status đúng.
- Thời gian: lưu và trả về dạng ISO 8601 UTC. FE tự đổi sang giờ Việt Nam.
- Không để lộ stack trace ra response.
- Mọi request/response có schema trong `packages/shared/schemas` để FE dùng lại type.

## Database

- **content.db**: mở `readonly`. Không migration – build lại từ đầu bằng `pnpm content:build`.
- **user.db**: bật WAL. Sửa `user-schema.ts` → `pnpm db:generate` → review file SQL sinh ra → commit → `pnpm db:migrate`.
- Không join SQL giữa 2 DB. Lấy danh sách ID từ user.db rồi query content.db theo `IN (...)`.
- ID nội dung là chuỗi ổn định (bảng ở `docs/architecture.md` mục 4.3). Kiểm tra định dạng ID bằng zod khi build nội dung.
- `review_logs` chỉ thêm, không sửa/xóa.
- Thay đổi nhiều bảng trong một thao tác (trả lời review = cập nhật `cards` + thêm `review_logs` + có thể cập nhật `item_progress`) → bọc trong transaction.

## SRS

- Mọi lời gọi ts-fsrs nằm trong `services/srs.ts`. Chỗ khác không import ts-fsrs.
- Ánh xạ kết quả → rating (specs.md S4.2): `correct` → `Good` (FE có thể yêu cầu `Easy`); `wrong` → `Again`; `near` → chưa chấm, trả `retry: true` + `errorType`, nhập lại đúng → **`Hard`**, nhập lại sai → `Again`; `other` → chưa chấm, không ghi lỗi, nhập lại chấm như lần đầu.
- `practice` ghi `review_logs` nhưng không gọi FSRS.
- Bài kiểm tra (`tests`): câu đúng không đổi lịch; câu sai → `due = now` cho **thẻ tương ứng dạng câu** theo bảng specs.md S10.1, không gọi FSRS rating.
- "Tôi đúng" (`/override`): khôi phục trạng thái card từ ảnh chụp trong `review_logs`, chấm lại bằng `Good`, đánh `overridden = true`. Chỉ cho phép với log gần nhất của card.
- Lưu ảnh chụp trạng thái card trước khi ôn vào `review_logs` để sau này tối ưu tham số FSRS.
- Mở khóa (`services/unlock.ts`): làm đúng specs.md S1–S2. Thẻ vững = `state = Review` **và** `stability ≥ UNLOCK_STABILITY_DAYS`; item vững = mọi thẻ **core** vững; con mở khi mọi `requires` vững; mở một chiều, không khóa lại. Trạng thái item theo S1.4.
- Giới hạn thẻ mới/ngày tính theo **thẻ** (S5.1); chia lô Lesson theo S5.2.
- Streak (`services/streak.ts`): `recordCompletion()` + `settleStreak()` theo specs.md S3.4, S3.6; kết quả phải khớp phát lại tuần tự `docs/test-cases/streak.yaml`.

## Chấm bài (`packages/shared/answer-checker`)

- Hợp đồng hàm: **specs.md S4.7** – `checkAnswer(input, ctx?) → { result: 'correct' | 'other' | 'near' | 'wrong', errorType?, hint?, otherWord?, diff? }`. Hàm thuần: không import DB/kuromoji; tra cứu (`toReading`, `lookupWord`) được truyền qua `ctx` từ server.
- Chuẩn hóa: specs.md S4.1. Quy tắc gần đúng: S4.3 (thứ tự ưu tiên theo bảng). Theo từng card type: S4.4; nghĩa tiếng Việt: S4.5.
- `ErrorType`: **chỉ** dùng danh sách ở specs.md S4.6 (khai báo một lần trong `constants.ts`). Không thêm tên mới mà không sửa specs trước. Lỗi gõ nghĩa tiếng Việt không có `errorType`.
- Rule theo `errorType` suy ra lúc tính thống kê (S4.6), `review_logs.rule_ids` chỉ lưu rule của item.
- Test dạng bảng từ `docs/test-cases/answer-checker.yaml`, phủ kỹ (đây là chỗ dễ bug nhất).

## Content YAML

Nội dung tự soạn nằm trong `content/`, validate bằng zod trong `packages/shared/schemas/content`.

Ví dụ rule:

```yaml
# content/rules/kanji-han-viet.yaml
- id: r:han-viet-nh-to-ei
  ruleType: han-viet-on
  jlptLevel: N5
  register: neutral
  tracks: [jlpt]
  title: "Hán Việt tận cùng -nh → âm On tận cùng イ"
  explanationVi: >
    Kanji có âm Hán Việt tận cùng bằng -nh thường có âm On tận cùng bằng イ
    (エイ, セイ, メイ…).
  examples:
    - { item: "k:生", note: "sinh → セイ" }
    - { item: "k:名", note: "danh → メイ" }
  exceptions:
    - { item: "k:平", note: "bình → ヘイ, nhưng còn âm ビョウ (呉音)" }
```

Quy tắc: một file một nhóm rule; `id` không đổi sau khi đã dùng. Cổng `reviewed` theo specs.md S8.2: nội dung tự soạn `reviewed: false` không vào Lesson/Review/Test; item import vẫn học được, override `reviewed: false` bị bỏ qua (dùng dữ liệu import, nghĩa tiếng Anh).

Nội dung cá nhân (từ Mining, câu từ Speaking/Read-aloud/Real-talk) nằm trong `user.db` bảng `user_items`, **không** trong `content/` – xem specs.md S8.3, S13.

## Scripts

- `download-sources.ts`: tải nguồn vào `.cache/sources`, ghi version vào `content/sources.lock.json`.
- `build-content.ts`: xóa và tạo lại `data/content.db`; chạy hai lần liên tiếp phải ra cùng tập ID (có test).
- Script viết bằng TypeScript, chạy bằng `tsx`.

## Provider

- `AiProvider`: `grade()`, `roleplay()` (stream, dùng cho cả nhập vai gõ và Nói với AI), `reviewConversation()` (nhận xét cuối buổi từ bản ghi), `draftContent()`. Khi `AI_ENABLED=false` trả lỗi `AI_DISABLED` rõ ràng. Mỗi lần gọi ghi `ai_usage`; vượt `AI_DAILY_LIMIT` thì từ chối.
- `Tokenizer`: khởi tạo kuromoji một lần khi server lên (tải từ điển mất vài giây), dùng lại.

## Test

- Vitest. Service test với SQLite in-memory (`:memory:`) chạy migration thật.
- Route test qua `app.request()` của Hono, không cần mở port.
- Bắt buộc có test: answer-checker, srs, unlock, build-content (ID ổn định).

## Các bẫy đã biết (xem `docs/architecture.md` mục 10)

- "Hôm nay" luôn lấy từ `getStudyDay()` (giờ VN, mốc 04:00). Không dùng `new Date().toDateString()` hay so ngày UTC.
- Mọi route trừ `/api/health` và `/api/auth/pin` đi qua middleware PIN khi `ACCESS_PIN` được đặt.
- Tra từ tiếng Nhật: không dựa vào FTS5 mặc định; truy vấn < 3 ký tự dùng `dict_forms`.
- Card trỏ tới item không tồn tại → `suspended`, không throw.
- Restore `user.db`: đóng kết nối, backup bản hiện tại, thay file, mở lại.

## Telegram bot (`apps/api/src/bot`)

- Khởi động cùng server khi `TELEGRAM_ENABLED=true`, long polling (không webhook).
- Middleware đầu tiên: chat id khác `TELEGRAM_ALLOWED_CHAT_ID` → bỏ qua im lặng, không trả lời.
- Bot là một "giao diện" giống web: chấm bài qua `checkAnswer` + `services/srs.ts`, không có logic chấm riêng.
- Lịch thông báo dùng `getStudyDay()`; ghi `notifications` trước khi gửi để không gửi trùng khi server khởi động lại. Thứ tự ưu tiên và giới hạn 3 tin/ngày: specs.md S15.
- Không gửi item `user_items.origin = 'real-talk'` và không gửi câu ngữ cảnh Mining (specs.md S11).
- Không import `mining` service trong thư mục `bot/` (có test kiểm tra import).
- Lỗi mạng tới Telegram: log và thử lại sau, không làm sập server.

## Checklist trước khi báo xong

- [ ] Request/response có zod schema trong `packages/shared`
- [ ] Đổi schema user.db → có migration đã commit
- [ ] Không hardcode cấp JLPT, track, register ngoài `constants.ts`
- [ ] Ghi DB nhiều bảng → có transaction
- [ ] `pnpm lint && pnpm typecheck && pnpm test` xanh
- [ ] Cập nhật `docs/roadmap.md` (và ADR nếu có quyết định mới)
