# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M6 – Mining + AI, phần 1/2** (Long bảo "làm tiếp đi" 2026-12-05, sau khi merge M5c – PR #8)
- **Branch:** `m6-1-mining-ai-core`
- **Bước đang làm:** không có. **M6 phần 1 code xong** (H0–H6), mọi kiểm tra xanh. Chưa thử API Claude thật.
- **Bước tiếp theo:** chờ Long mở PR `m6-1-mining-ai-core` → `main` + merge. Sau đó M6 phần 2 (bài luyện viết/nhập vai, `draft-vi-meanings`, bot cấp 3) – chỉ khi Long bảo.

## Kế hoạch của bước/task hiện tại

Long chốt 2026-12-05 (ghi specs S16): M6 chia **2 PR** – phần 1 = Mining + nền AI an toàn; phần 2 = bài luyện viết/nhập vai, dịch nghĩa nháp, bot cấp 3. Đề bài: dịch Việt→Nhật lấy cặp câu Tatoeba jpn–vie (import); kịch bản nhập vai / email / chuyển văn phong do agent soạn nháp (`ai-draft`, `reviewed: false`) – chỉ hiện khi Long duyệt. Model mặc định `claude-haiku-5-5`. Không làm (M6): Speaking giọng nói, Read-aloud (M6b).

Phần 1:
- [x] H0 Docs: HANDOFF, roadmap (M5c merge, chia M6), specs S16, architecture (AI_MODEL mặc định)
- [x] H1 `Tokenizer` kuromoji (server, khởi tạo một lần, sau interface); test tách từ
- [x] H2 Item cá nhân từ Mining (S8.3): `user_items` origin `mining` → học/ôn như từ vựng thường (lesson đầu hàng đợi, thẻ, câu hỏi, item detail); từ đã có trong content.db → chỉ đưa lên đầu hàng đợi
- [x] H3 `/api/mining/parse` (tách từ, biết/chưa biết, cấp JLPT) + `/api/mining/add`; `mining_entries` (chỉ trong user.db)
- [x] H4 Màn Mining (dán văn bản → danh sách từ → chọn từ chưa biết → thêm)
- [x] H5 `AiProvider` (Anthropic) + `SafeText` + `redact()` (che email/điện thoại/URL/số dài/`settings.redactTerms`) + xem trước + xác nhận; giới hạn lượt/ngày (`ai_usage`), timeout, thử lại 1 lần, JSON kiểm bằng zod, log chỉ số lượt/token; test `providers/ai` không import `mining`; nút "Giải thích câu này" trong Mining
- [x] H6 README/roadmap, e2e Mining, PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #8 (M5c).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** 2026-12-05 trên macOS, `main` = 82da2ee (merge PR #8): lint/typecheck xanh, 272 test, e2e 2/2; CI `check` + `e2e` xanh.

## Đang chờ Long

- Mở PR + merge M6 phần 1: https://github.com/dongoclong/LongJP/pull/new/m6-1-mining-ai-core
- (Tuỳ chọn) đặt `ANTHROPIC_API_KEY` + `AI_ENABLED=true` để thử "Giải thích câu" thật.
- Tạo bot Telegram + điền `TELEGRAM_*` trong `.env` để thử thật (README).
- Xác nhận `HankoStamp` dùng ảnh sticker hay vẽ code (roadmap "Đề xuất" M5b). Không chặn.
- Mục "Đề xuất" mới của M5 trong `docs/roadmap.md` (UI cho tham số test kanji, nút "Thêm vào hàng ôn" của Mẹo hôm nay, biểu đồ xu hướng). Không chặn.
- Mục "Đề xuất" trong `docs/roadmap.md` (quota 30 vs lô 20 thẻ, Hán Việt Nôm 年/二, các mục M2/M4). Không chặn.

## Ghi chú bàn giao (chưa có trong docs)

- Test `scripts/build/build.test.ts` nhóm "real sources" (chỉ chạy khi có `.cache/sources`) từng vượt timeout 5 s khi mọi package chạy test song song (cùng lúc test kuromoji nạp từ điển) → đặt timeout 60 s.
- AI (H5): `providers/ai/` (`safe-text.ts` = `SafeText` + `redact()` + bản xem trước dùng 1 lần, `anthropic.ts` = `messages.parse` + `zodOutputFormat`, `usage.ts` = `ai_usage`), route `/api/ai` (status, redact, explain, redact-terms); `createApp(config, { services, ai })` – test truyền provider giả. **Bẫy dependency:** `@anthropic-ai/sdk` kéo `@opentelemetry/api` (peer tùy chọn của drizzle-orm, vitest) → nếu chỉ vài package có nó thì pnpm tạo 2 bản drizzle/vitest, typecheck vỡ. Đã đặt `@opentelemetry/api` ở devDependencies **root** – đừng gỡ.
- Mining API (H3): code Mining ở thư mục riêng `apps/api/src/mining/` (service + routes) để test chặn import nhắm đúng; `mining_entries` giữ câu/văn bản, `user_items` không mang câu.
- Mining (H1–H2): `providers/tokenizer` (kuromoji, `getTokenizer()` dùng chung), `services/personal.ts` (từ Mining → `user_items` + `ContentIndex.putItem`/`personalVocab`; nạp lại ở `onServerStart` **trước** `syncSuspendedCards`). `lessonQueue` không hoãn item mở thủ công (specs S16).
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

- 2026-12-05 · M6 phần 1 code xong trên `m6-1-mining-ai-core` (H0–H6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-05 · M5c merge (PR #8). Long chốt 3 câu M6 (nguồn đề, model, chia 2 PR). Bắt đầu M6 phần 1 trên `m6-1-mining-ai-core`.
- 2026-12-05 · M5c code xong trên `m5c-telegram` (G0–G6). Dừng ở: chờ Long mở PR + merge, tạo bot thật.
- 2026-12-05 · M5b merge (PR #7), kiểm tra trên main xanh. Bắt đầu M5c trên `m5c-telegram`.
- 2026-12-05 · M5b code xong trên `m5b-streak` (F0–F5). Dừng ở: chờ Long mở PR + merge.
- 2026-12-05 · M5 merge (PR #6), kiểm tra trên main xanh. Bắt đầu M5b trên `m5b-streak`.
- 2026-12-04 · M5 code xong trên `m5-listening-stats-tests` (E0–E6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · Máy Mac: `./dev.sh setup` + kiểm tra xanh. `deploy` đã merge (PR #5). Bắt đầu M5 trên `m5-listening-stats-tests`.
- 2026-12-03 · M4 merge (PR #4). Long cần chạy app từ máy khác bằng một lệnh → `dev.sh` trên branch `deploy`.
- 2026-12-03 · M4 code xong trên `m4-core-ui` (D1–D7). Dừng ở: chờ Long mở PR + merge.
