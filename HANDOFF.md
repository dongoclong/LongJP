# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M3 – SRS core + chấm bài (API)** (Long yêu cầu 2026-12-03, sau khi merge M2 – PR #2)
- **Branch:** `m3-srs-core`
- **Bước đang làm:** không – M3 code xong, mọi kiểm tra local xanh.
- **Bước tiếp theo:** chờ Long mở PR `m3-srs-core` → `main`, xem CI, merge. **Không tự sang M4.**

## Kế hoạch của bước/task hiện tại

M3 theo `docs/roadmap.md`. Mỗi bước xong → test → commit + push. Không làm UI, test định kỳ, streak, AI, Telegram.

- [x] C1 `packages/shared/answer-checker`: chuẩn hóa S4.1, thứ tự S4.2, gần đúng S4.3, theo card type S4.4, nghĩa Việt S4.5, `finalRating` (retry sau near); golden test
- [x] C2 `apps/api/src/services/srs.ts` (ts-fsrs, chỗ duy nhất import) + `services/unlock.ts` (S1–S2); golden `unlock.yaml`
- [x] C3 Sinh card S5 (core, mở dần thẻ phụ) + hàng đợi/chia lô Lesson S5.2 + quota thẻ mới/ngày học S5.1 + `services/lessons.ts`
- [x] C4 `services/reviews.ts`: thẻ đến hạn (tách thẻ anh em), dựng câu hỏi (accepted/otherValid; trắc nghiệm tiếng Anh khi thiếu nghĩa Việt – S5.3), trả lời (near → nhập lại, other), `review_logs` đủ trường + ảnh chụp card, override "Tôi đúng", chạy mở khóa; card trỏ item `deprecated`/mất → `suspended` (lúc khởi động)
- [x] C5 Route + zod schema trong `packages/shared/schemas`: lessons, reviews (+override), items/rules detail, dashboard, stats/coverage (S9); test tích hợp lesson → review → `review_logs`
- [x] C6 README, roadmap, architecture nếu đổi; mở PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #1 (M1).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** M3 local – lint, typecheck, 176 test, build xanh; smoke test curl với content.db N5 thật (2026-12-03).

## Đang chờ Long

- Mở PR: https://github.com/dongoclong/LongJP/compare/main...m3-srs-core, chờ CI xanh rồi merge.
- Mục "Đề xuất" trong `docs/roadmap.md`: quota 30 vs lô 20 thẻ (M3), Hán Việt Nôm (年 nên, 二 nhì), các mục M2. Không chặn M4.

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
- Bundle web hiện ~370 KB (gzip 113 KB) vì React + TanStack Query + zod; xem lại khi làm ngân sách hiệu năng M4. Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · M3 code xong trên `m3-srs-core` (C1–C6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · M2 merge (PR #2). Bắt đầu M3 trên `m3-srs-core`.
- 2026-12-03 · M2 code xong trên `m2-content-pipeline` (B1–B8). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · Long yêu cầu dựng base: làm M1 trên `m1-scaffold`, mọi kiểm tra local xanh. Dừng ở: chờ Long mở PR để CI chạy.
- 2026-12-03 · Repo GitHub là `dongoclong/LongJP` (không phải `nihongo-app`); đã push `main`. Máy Windows này chưa có `gh` CLI.
- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`).
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
