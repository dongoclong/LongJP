# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M4 – UI cốt lõi** (Long yêu cầu 2026-12-03, sau khi merge M3 – PR #3)
- **Branch:** `m4-core-ui`
- **M4 đã merge (PR #4).** Branch `deploy` (Long yêu cầu 2026-12-03): thêm `dev.sh` – một lệnh cài Node/pnpm/thư viện/data rồi chạy (`./dev.sh`, `./dev.sh start`, `./dev.sh setup`).
- **Bước đang làm:** không có.
- **Bước tiếp theo:** chờ Long merge branch `deploy`. Mốc tiếp theo là **M4b – Lộ trình + nội dung N5** (thêm 2026-12-03, trước M5) – chỉ làm khi Long bảo.

## Kế hoạch của bước/task hiện tại

M4 theo `docs/roadmap.md` + `docs/design.md`. Mỗi bước xong → test → commit + push. Không làm: Stats chi tiết, nghe, test định kỳ, streak UI, Telegram.

- [x] D1 Thư viện + `styles/tokens.css` (design §10) + font tự host + router + khung app (nav trái desktop / dưới mobile) + dark mode
- [x] D2 API bổ sung cho UI: `GET/PUT /api/settings` (thẻ mới/ngày, ngưỡng mở khóa), `POST /lessons/complete` trả câu hỏi quiz, item detail kèm tiến độ + lịch sử ôn, rule detail kèm item thuộc rule
- [x] D3 Component chung: `Kbd`, `GradeMark` ○△×, `JapaneseText`/`Furigana`, `RegisterTag`, `JlptBadge`, `StudyCard`, `AnswerInput` (kana/ime/vi + choice, IME composition), `useHotkeys`, `lib/tts.ts`; test
- [x] D4 Phiên Review: store Zustand, chấm sơ bộ FE + server xác nhận, near/other/Z/E, 2 pha phím tắt, tải trước; test
- [x] D5 Màn Lesson (+ quiz), Dashboard, Item detail, Rule detail, Settings
- [x] D6 Playwright e2e (○ / △ / × / "âm khác" / Z) với content.db fixture + job CI
- [x] D7 Checklist design §12, ngân sách §7.2, README/roadmap; mở PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #1 (M1).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** M4 merge (PR #4). `./dev.sh setup` chạy được trên máy Windows này (Git Bash, Node mặc định v8 → script tự lấy v24 của nvm-windows).

## Đang chờ Long

- Merge branch `deploy` (`dev.sh` + cập nhật business/roadmap: học theo bài, M4b).
- Mục "Đề xuất" trong `docs/roadmap.md` (quota 30 vs lô 20 thẻ, Hán Việt Nôm 年/二, các mục M2/M4). Không chặn.

## Ghi chú bàn giao (chưa có trong docs)

- `.gitignore` có `build/` → đã thêm `!scripts/build/` (code build nội dung nằm ở đó; trước đó Biome cũng bỏ qua thư mục này).
- `content/syllabus/n5.yaml` sinh lần đầu bằng `pnpm --filter @nihongo/scripts run generate-syllabus N5` (79 kanji, 662 từ = một dòng mỗi mục JMdict; 16 dòng list không tra được ghi trong comment đầu file). Từ nay sửa tay; generator không ghi đè nếu thiếu `--force`.
- `content/ids.snapshot.txt` tạo lần đầu ở M2 (741 ID N5) bằng `--accept-ids` – mốc gốc; từ nay chỉ cập nhật khi Long đồng ý.
- `checkAnswer` thêm `inputMode: 'choice'` (trắc nghiệm S5.3) và `acceptedReadings` (vocab-recall) – đã ghi vào specs S4.7. Golden test đọc thẳng `docs/test-cases/answer-checker.yaml`.
- API M3: `apps/api/src/context.ts` (`ServiceContext`: content.db readonly + user.db + clock + studyDay), `services/content-index.ts` (cache item/requires/rule của content.db). Test dùng `src/test-support/fixture.ts` (content.db/user.db in-memory, dữ liệu từ `content/_examples`, nghĩa tiếng Anh là placeholder `en:…`). ts-fsrs 6: dùng API `fsrs().next()` (đã deprecated nhưng chạy tốt) – chỉ trong `services/srs.ts`.
- Quota thẻ mới: giới hạn/ngày nhỏ hơn một lô → lô **đầu tiên** của ngày học bị cắt cho vừa (giữ ≥ 1 item); giới hạn 0 = không học mới. Item không có cấp JLPT xếp cuối hàng đợi (sort_key `9-…`), chưa có khái niệm "cấp hiện tại của Long".
- Trả lời review không lưu trạng thái giữa 2 lần nhập: lần nhập lại sau `near` gửi kèm `firstAttempt`, server chấm lại để xác nhận. Một lần chấm = 1 dòng `review_logs` (near rồi đúng → `result: near`, rating Hard). "Tôi đúng" đặt `overridden = true` trên log (cột duy nhất được sửa) và xếp lịch lại từ `card_before` bằng Good. Câu hỏi grammar xoay vòng theo `reps`. Card type chưa có nội dung (phrase, culture, radical) bị bỏ qua khỏi hàng ôn.
- Không có `data/content.db` → API vẫn chạy (health/auth), các route học trả 503 `CONTENT_DB_MISSING`. Khởi động có content: suspend card mồ côi + sync `item_progress` + mở thẻ phụ (`services/startup.ts`).
- Thử bằng curl trên Windows: body có kanji phải gửi từ file (`--data-binary @file.json`), `-d '…'` làm hỏng UTF-8; card ID trong URL phải `encodeURIComponent`.
- Thư mục gốc dự án là `nihongo-app-starter/nihongo-app/`. Mở Claude Code **tại thư mục này** để `CLAUDE.md`, skill và hook SessionStart được nạp.
- Máy hiện tại đang dùng là Windows (`D:\LongDN\...`); CLAUDE.md ghi máy chính là macOS – lệnh/script phải chạy được cả hai.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows này: nvm mặc định đang chọn **Node v8.9.4** (có thể Long dùng cho việc khác – agent **không** `nvm use` đổi toàn máy). Node 24.16.0 đã cài sẵn ở `C:\Users\dongoclong\AppData\Local\nvm\v24.16.0`; agent dùng bằng cách thêm vào PATH trong từng lệnh Git Bash: `export PATH="/c/Users/dongoclong/AppData/Local/nvm/v24.16.0:$PATH"`. pnpm: script gốc gọi `pnpm` nên cần lệnh `pnpm` trong PATH – agent tạo shim trong thư mục tạm bằng `corepack enable --install-directory <dir> pnpm` rồi thêm `<dir>` vào PATH (không `corepack enable` toàn máy). Mạng/npm trên máy này rất chậm (tải pnpm mất vài phút) – lệnh cài đặt nên chạy nền.
- Biome 2.6 **format cả Markdown** → `biome.json` loại `**/*.md` (nếu bỏ, `biome check --write` sẽ sửa CLAUDE.md và docs).
- Phiên ôn dùng chung cho Review và quiz Lesson: `apps/web/src/components/session/` (`session-store.ts` = luồng chấm S4.2 phía web, có test). Câu đúng lần đầu gửi server khi rời câu (để phím E nâng Easy); câu khác gửi ngay (Z cần `logId`). Câu hỏi có thêm `rules` (API) để phím F/dòng kết quả có mẹo.
- `dev.sh` để pnpm shim trong `.cache/bin` (đã gitignore) khi máy chưa có đúng pnpm – không cần quyền admin, không đổi Node/pnpm toàn máy.
- Chạy thử UI không đụng dữ liệu thật: copy `data/content.db` vào thư mục tạm, chạy `DATA_DIR=<tạm> PORT=3123 node --import tsx src/index.ts --serve-web` trong `apps/api` (sau `pnpm --filter @nihongo/web build`); user.db mới được tạo trong thư mục tạm.
- E2E: `pnpm --filter @nihongo/web test:e2e` (build web rồi `playwright test`). Server e2e = `apps/api/src/test-support/e2e-server.ts`: content.db từ fixture vào `<tmp>/nihongo-app-e2e`, user.db mới mỗi lần chạy (không dùng `--repeat-each`). Lần đầu trên máy: `pnpm --filter @nihongo/web exec playwright install chromium`.
- Web M4: router ở `app/router.tsx` (trang lazy theo route), đường dẫn ở `lib/routes.ts`, phím tắt `lib/hotkeys.ts` (chuỗi `g d`…; khi đang gõ chỉ Esc chạy), theme `lib/theme.ts` (localStorage `theme`, `index.html` áp trước khi vẽ). `features/health` gộp vào `features/settings`. Python trên Windows ghi CRLF khi `open(...,'w')` → dùng `newline` = LF hoặc chạy `biome check --write`.
- Bundle web M4: JS 511 KB (gzip 160 KB), CSS 337 KB (khối `@font-face`). Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · Long: chưa thấy học N5 bài bản, không được cắt tính năng BrSE → business mục 12/14 (học theo bài, giữ nguyên phạm vi, mục tiêu N3 12/2027, 60 phút/ngày), roadmap thêm M4b.
- 2026-12-03 · M4 merge (PR #4). Long cần chạy app từ máy khác bằng một lệnh → `dev.sh` trên branch `deploy`.
- 2026-12-03 · M4 code xong trên `m4-core-ui` (D1–D7). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · M3 merge (PR #3). Bắt đầu M4 trên `m4-core-ui`.
- 2026-12-03 · M3 code xong trên `m3-srs-core` (C1–C6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · M2 merge (PR #2). Bắt đầu M3 trên `m3-srs-core`.
- 2026-12-03 · M2 code xong trên `m2-content-pipeline` (B1–B8). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · Long yêu cầu dựng base: làm M1 trên `m1-scaffold`, mọi kiểm tra local xanh. Dừng ở: chờ Long mở PR để CI chạy.
- 2026-12-03 · Repo GitHub là `dongoclong/LongJP` (không phải `nihongo-app`); đã push `main`. Máy Windows này chưa có `gh` CLI.
- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`).
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
