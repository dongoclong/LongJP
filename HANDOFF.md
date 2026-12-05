# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M5c – Telegram bot cấp 1–2** (Long bảo "làm tiếp đi" 2026-12-05, sau khi merge M5b – PR #7)
- **Branch:** `m5c-telegram`
- **Bước đang làm:** không có. **M5c code xong** (G0–G6), mọi kiểm tra xanh. Chưa thử với bot Telegram thật.
- **Bước tiếp theo:** chờ Long mở PR `m5c-telegram` → `main`, review + merge; Long tạo bot (README mục Telegram) để thử thật. M6 chỉ làm khi Long bảo.

## Kế hoạch của bước/task hiện tại

M5c theo `docs/roadmap.md`, business 8.1c, specs S15, architecture R15–R17, ADR 009. Không làm: trò chuyện AI (M6), tin nhắn thoại. Mặc định agent chọn (ghi specs S15.1): `/quiz` = quiz cuối buổi của ngày (nút 1–4); tin sáng 07:30, nhắc streak 21:00; R17 bằng ảnh chụp `last_review`. Chạy thật cần Long tạo bot (@BotFather) và đặt `TELEGRAM_*` trong `.env` – test không cần mạng (API Telegram giả).

- [x] G0 Docs: HANDOFF, roadmap (M5b merge), specs S15.1
- [x] G1 grammY; `apps/api/src/bot/` khởi động cùng server khi `TELEGRAM_ENABLED=true` (long polling); middleware chặn chat lạ (R16); `NotificationChannel`; test: chat lạ không nhận gì, `bot/` không import `mining`
- [x] G2 Lệnh (`/stop` làm ở G3) `/start` `/help` `/today` `/tip` `/streak` `/stop`
- [x] G3 `/review`: ≤ 20 thẻ (S12, chỉnh 5–50), `bot_sessions`, chấm qua `answerCard`, nghĩa chưa duyệt → nút chọn, R17, hết phiên → tính streak (S3.1)
- [x] G4 `/quiz`: quiz cuối buổi bằng nút 1–4
- [x] G5 Lịch thông báo S15 (≤ 3 tin/ngày, giữ chỗ streak_warning, ghi `notifications` trước khi gửi, không gửi bù) + Cài đặt (giờ sáng, bật/tắt từng loại)
- [x] G6 README (tạo bot, lấy chat id), roadmap, PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #7 (M5b).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** 2026-12-05 trên macOS, `main` = 13436a1 (merge PR #7): lint/typecheck xanh, 252 test, `content:validate`, e2e 2/2; CI `check` + `e2e` xanh.

## Đang chờ Long

- Mở PR + merge M5c: https://github.com/dongoclong/LongJP/pull/new/m5c-telegram
- Tạo bot Telegram + điền `TELEGRAM_*` trong `.env` để thử thật (README).
- Xác nhận `HankoStamp` dùng ảnh sticker hay vẽ code (roadmap "Đề xuất" M5b). Không chặn.
- Mục "Đề xuất" mới của M5 trong `docs/roadmap.md` (UI cho tham số test kanji, nút "Thêm vào hàng ôn" của Mẹo hôm nay, biểu đồ xu hướng). Không chặn.
- Mục "Đề xuất" trong `docs/roadmap.md` (quota 30 vs lô 20 thẻ, Hán Việt Nôm 年/二, các mục M2/M4). Không chặn.

## Ghi chú bàn giao (chưa có trong docs)

- Lịch thông báo (G5): `bot/scheduler.ts` (`tick()` thuần, `startScheduler` mỗi phút, gọi trong `startBot`), cài đặt `settings.telegram` + `settings.botSessionSize`, route `GET/PUT /api/settings/telegram` (`enabled` lấy từ .env), form trong Cài đặt. `finishTest` ghi `notifications` kind `test_result`.
- `/review` (G3): `bot/review.ts`, phiên ở `bot_sessions` (migration `0002` thêm cột `data`), R17 so `last_review` lúc hỏi; thẻ nghe chép bị bỏ trong chat (cần âm thanh); `settings.botSessionSize` (5–50, mặc định 20; UI ở G5). Hết phiên/`/stop` → `streakLines()` ghi ngày học + chúc mừng bằng chữ.
- Bot (G1–G2): `apps/api/src/bot/` (`index.ts` createBot/startBot, `guard.ts` R16, `commands.ts`, `texts.ts` mọi câu tiếng Việt). Test không cần mạng: `test-support/telegram.ts` (`fakeBot`: API giả ghi lại lời gọi, `say()`/`press()` đẩy update). `index.ts` server chỉ chạy bot khi `TELEGRAM_ENABLED=true` (config đã bắt buộc token + chat id).
- Cuối phiên (F4): `StudySession` gọi `recordSessionEnd` một lần (hết thẻ hoặc Esc, khi đã trả lời ≥ 1 câu, sau khi các câu trả lời tới server); `CelebrationHost` ở màn kết thúc phiên và trong `AppLayout` (thoát bằng Esc → hiện trên Dashboard). Phím bỏ qua bị nuốt cả keydown lẫn keyup. Sửa kèm bug M5: màn kết quả test báo "Đúng hết" khi thẻ câu sai đã đến hạn sẵn.
- Streak web (F2–F3): `components/streak/` (api, `Stickers.tsx` = RyuChan/HankoStamp/LeaveTicket/RankBadge/SecretTitle, góc Dashboard, dòng thông báo), trang `/streak` (thẻ tem tháng), kỳ nghỉ trong Cài đặt. Sticker chép sang `apps/web/public/stickers/` (bỏ `_sheet-original.png`). **Lệch tài liệu:** design.md §6 tả `HankoStamp` vẽ bằng code, README sticker nói dùng ảnh `hanko-ryu` → đang dùng ảnh (xoay -12°) – cần Long xác nhận.
- Streak (F1): `services/streak.ts` (trạng thái ở `settings.streakState`, kỳ nghỉ `settings.vacation`, thông báo `settings.streakNotice`), route `/api/streak` (GET, POST `/complete`, PUT/DELETE `/vacation`), golden đọc thẳng `docs/test-cases/streak.yaml` (`apps/api/src/streak.test.ts`). `startStreakTimer` trong `index.ts` settle mỗi khi sang ngày học. Đoạn nghỉ có ngày kỳ nghỉ chen giữa = hai đoạn riêng ("liên tiếp" hiểu theo nghĩa đen).
- E2E chạy lần đầu trên máy Mac cần `pnpm --filter @nihongo/web exec playwright install chromium` (Playwright cần chromium_headless_shell bản mới; tải ~100 MB, mạng chậm). Server e2e đặt `settings.kanjiTest.minKanji = 1`.
- Web test (E5): API dùng chung ở `components/tests/` (Dashboard + cuối phiên + trang test); trang `/tests/:id` ngoài khung app; phím 1–4, ←/→/Enter, M đánh dấu, N nộp, Esc thoát (bài vẫn mở). Đã xem trên trình duyệt với content.db thật (bản sao tạm): Dashboard, test, kết quả, Stats – không lỗi console.
- Test (E4): `services/test-distractors.ts` (luật nhiễu, hàm thuần), `test-questions.ts` (dựng câu, `kanji_ref`), `tests.ts` (vòng đời). Trên content.db N5 thật: 漢字読み sinh được 489/500 từ có kanji, 表記 395/500, kanji lẻ 74/79 (thêm nhiễu = cách đọc của kanji giống hình). Fixture test chỉ có 2 kanji → test đặt `settings.kanjiTest = { minKanji: 2 }`. `ServiceContext.random` (test dùng `seededRandom`).
- Stats (E3): `services/answer-facts.ts` = nguồn chung cho Stats + mẹo hôm nay (review_logs lesson/review + test_answers của bài đã nộp). Nav thêm "Thống kê" (`g t`). `ProgressRule` chuyển sang `components/common`.
- Tốc độ TTS (E2): lưu localStorage `ttsRate` (như theme), `lib/tts-rate.ts`; thẻ nghe: Enter khi ô trống = nghe lại, S đổi tốc độ ở pha kết quả.
- Tatoeba (E1): 2907 câu cho 630/662 từ N5; 32 từ không có câu chủ yếu vì list tanos dùng cách viết hiếm (御飯, 明い…) – test hiện từ đứng một mình. `jpn_indices` có nhiều dòng cho cùng một câu (mỗi bản dịch một dòng) → đã gộp. `seek-bzip` dùng `new Buffer` (cảnh báo deprecated, vô hại).
- `.gitignore` có `build/` → đã thêm `!scripts/build/` (code build nội dung nằm ở đó; trước đó Biome cũng bỏ qua thư mục này).
- `content/syllabus/n5.yaml` sinh lần đầu bằng `pnpm --filter @nihongo/scripts run generate-syllabus N5` (79 kanji, 662 từ = một dòng mỗi mục JMdict; 16 dòng list không tra được ghi trong comment đầu file). Từ nay sửa tay; generator không ghi đè nếu thiếu `--force`.
- `content/ids.snapshot.txt` tạo lần đầu ở M2 (741 ID N5) bằng `--accept-ids` – mốc gốc; từ nay chỉ cập nhật khi Long đồng ý.
- `checkAnswer` thêm `inputMode: 'choice'` (trắc nghiệm S5.3) và `acceptedReadings` (vocab-recall) – đã ghi vào specs S4.7. Golden test đọc thẳng `docs/test-cases/answer-checker.yaml`.
- API M3: `apps/api/src/context.ts` (`ServiceContext`: content.db readonly + user.db + clock + studyDay), `services/content-index.ts` (cache item/requires/rule của content.db). Test dùng `src/test-support/fixture.ts` (content.db/user.db in-memory, dữ liệu từ `content/_examples`, nghĩa tiếng Anh là placeholder `en:…`). ts-fsrs 6: dùng API `fsrs().next()` (đã deprecated nhưng chạy tốt) – chỉ trong `services/srs.ts`.
- Quota thẻ mới: giới hạn/ngày nhỏ hơn một lô → lô **đầu tiên** của ngày học bị cắt cho vừa (giữ ≥ 1 item); giới hạn 0 = không học mới. Item không có cấp JLPT xếp cuối hàng đợi (sort_key `9-…`), chưa có khái niệm "cấp hiện tại của Long".
- Trả lời review không lưu trạng thái giữa 2 lần nhập: lần nhập lại sau `near` gửi kèm `firstAttempt`, server chấm lại để xác nhận. Một lần chấm = 1 dòng `review_logs` (near rồi đúng → `result: near`, rating Hard). "Tôi đúng" đặt `overridden = true` trên log (cột duy nhất được sửa) và xếp lịch lại từ `card_before` bằng Good. Câu hỏi grammar xoay vòng theo `reps`. Card type chưa có nội dung (phrase, culture, radical) bị bỏ qua khỏi hàng ôn.
- Không có `data/content.db` → API vẫn chạy (health/auth), các route học trả 503 `CONTENT_DB_MISSING`. Khởi động có content: suspend card mồ côi + sync `item_progress` + mở thẻ phụ (`services/startup.ts`).
- Thử bằng curl trên Windows: body có kanji phải gửi từ file (`--data-binary @file.json`), `-d '…'` làm hỏng UTF-8; card ID trong URL phải `encodeURIComponent`.
- Mở Claude Code **tại thư mục gốc repo** (có `CLAUDE.md`) để skill và hook SessionStart được nạp. Máy Mac: `~/Documents/LongDNJLPT/LongJP`; máy Windows: `D:\LongDN\...\nihongo-app-starter\nihongo-app`.
- **Máy Mac (máy chính):** Node mặc định của nvm là v20 – agent không đổi; dùng `export PATH="$PWD/.cache/bin:$HOME/.nvm/versions/node/v24.23.0/bin:$PATH"` trong từng lệnh (`.cache/bin` = shim pnpm do `dev.sh` tạo). Mạng chậm (~15 KB/s lúc tải Tatoeba) → tải/cài nên chạy nền.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows: nvm mặc định đang chọn **Node v8.9.4** (có thể Long dùng cho việc khác – agent **không** `nvm use` đổi toàn máy). Node 24.16.0 đã cài sẵn ở `C:\Users\dongoclong\AppData\Local\nvm\v24.16.0`; agent dùng bằng cách thêm vào PATH trong từng lệnh Git Bash: `export PATH="/c/Users/dongoclong/AppData/Local/nvm/v24.16.0:$PATH"`. pnpm: script gốc gọi `pnpm` nên cần lệnh `pnpm` trong PATH – agent tạo shim trong thư mục tạm bằng `corepack enable --install-directory <dir> pnpm` rồi thêm `<dir>` vào PATH (không `corepack enable` toàn máy). Mạng/npm trên máy này rất chậm (tải pnpm mất vài phút) – lệnh cài đặt nên chạy nền.
- Biome 2.6 **format cả Markdown** → `biome.json` loại `**/*.md` (nếu bỏ, `biome check --write` sẽ sửa CLAUDE.md và docs).
- Phiên ôn dùng chung cho Review và quiz Lesson: `apps/web/src/components/session/` (`session-store.ts` = luồng chấm S4.2 phía web, có test). Câu đúng lần đầu gửi server khi rời câu (để phím E nâng Easy); câu khác gửi ngay (Z cần `logId`). Câu hỏi có thêm `rules` (API) để phím F/dòng kết quả có mẹo.
- `dev.sh` để pnpm shim trong `.cache/bin` (đã gitignore) khi máy chưa có đúng pnpm – không cần quyền admin, không đổi Node/pnpm toàn máy.
- Chạy thử UI không đụng dữ liệu thật: copy `data/content.db` vào thư mục tạm, chạy `DATA_DIR=<tạm> PORT=3123 node --import tsx src/index.ts --serve-web` trong `apps/api` (sau `pnpm --filter @nihongo/web build`); user.db mới được tạo trong thư mục tạm.
- E2E: `pnpm --filter @nihongo/web test:e2e` (build web rồi `playwright test`). Server e2e = `apps/api/src/test-support/e2e-server.ts`: content.db từ fixture vào `<tmp>/nihongo-app-e2e`, user.db mới mỗi lần chạy (không dùng `--repeat-each`). Lần đầu trên máy: `pnpm --filter @nihongo/web exec playwright install chromium`.
- Web M4: router ở `app/router.tsx` (trang lazy theo route), đường dẫn ở `lib/routes.ts`, phím tắt `lib/hotkeys.ts` (chuỗi `g d`…; khi đang gõ chỉ Esc chạy), theme `lib/theme.ts` (localStorage `theme`, `index.html` áp trước khi vẽ). `features/health` gộp vào `features/settings`. Python trên Windows ghi CRLF khi `open(...,'w')` → dùng `newline` = LF hoặc chạy `biome check --write`.
- Bundle web M4: JS 511 KB (gzip 160 KB), CSS 337 KB (khối `@font-face`). Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-05 · M5c code xong trên `m5c-telegram` (G0–G6). Dừng ở: chờ Long mở PR + merge, tạo bot thật.
- 2026-12-05 · M5b merge (PR #7), kiểm tra trên main xanh. Bắt đầu M5c trên `m5c-telegram`.
- 2026-12-05 · M5b code xong trên `m5b-streak` (F0–F5). Dừng ở: chờ Long mở PR + merge.
- 2026-12-05 · M5 merge (PR #6), kiểm tra trên main xanh. Bắt đầu M5b trên `m5b-streak`.
- 2026-12-04 · M5 code xong trên `m5-listening-stats-tests` (E0–E6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · Máy Mac: `./dev.sh setup` + kiểm tra xanh. `deploy` đã merge (PR #5). Bắt đầu M5 trên `m5-listening-stats-tests`.
- 2026-12-03 · M4 merge (PR #4). Long cần chạy app từ máy khác bằng một lệnh → `dev.sh` trên branch `deploy`.
- 2026-12-03 · M4 code xong trên `m4-core-ui` (D1–D7). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · M3 merge (PR #3). Bắt đầu M4 trên `m4-core-ui`.
- 2026-12-03 · M3 code xong trên `m3-srs-core` (C1–C6). Dừng ở: chờ Long mở PR + merge.
