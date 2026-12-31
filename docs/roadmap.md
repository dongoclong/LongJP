# Roadmap triển khai

> Đây là chỗ ghi **đang làm tới đâu**. Session/account mới đọc file này để biết bước tiếp theo.
> Quy tắc làm milestone: `CLAUDE.md` mục "Ranh giới milestone". Mỗi milestone có **Xong khi** (điều kiện kiểm tra được) và **Không làm** (để không lấn sang milestone sau).
> Xong một mục: đánh dấu `[x]`, ghi ngày + ghi chú ngắn ở bảng trạng thái.

## Trạng thái hiện tại

| Milestone | Trạng thái | Phụ thuộc | Ghi chú |
|---|---|---|---|
| M0 – Tài liệu nền | ✅ Xong (2026-12-03) | – | |
| M1 – Scaffold monorepo + CI | ✅ Xong (2026-12-03) | M0 | PR #1, CI xanh |
| M2 – DB + content pipeline (N5) | ✅ Xong (2026-12-03) | M1 | Danh sách JLPT: tanos qua Bluskyo/JLPT_Vocabulary (mặc định business §14) |
| M3 – SRS core + chấm bài (API) | ✅ Merge (PR #3, 2026-12-03) | M2 | |
| M4 – UI cốt lõi | ✅ Merge (PR #4, 2026-12-03) | M3 | `dev.sh` merge (PR #5) |
| M5 – Nghe, thống kê, kiểm tra định kỳ (quiz + test kanji) | ✅ Merge (PR #6, 2026-12-05) | M4 | Câu ví dụ Tatoeba, test kanji theo specs S10.2 |
| M5b – Streak dễ thương | ✅ Merge (PR #7, 2026-12-05) | M4 | Mặc định ở specs S3.7 |
| M5c – Telegram bot cấp 1–2 | ✅ Merge (PR #8, 2026-12-05) | M5, M5b | Mặc định ở specs S15.1; chưa thử với bot thật |
| M6 – Mining + AI (+ bot cấp 3) | ✅ Merge (PR #9 phần 1, 2026-12-05; PR #11 phần 2, 2026-12-07) | M5 | 2 PR – specs S16 |
| M6.5 – Giáo trình theo bài + dữ liệu N5–N3 | ✅ Merge (PR #10, 2026-12-07) | M6 phần 1 | specs S17 – Long ưu tiên trước M6 phần 2 |
| M6b – Lấp khoảng trống BrSE | ✅ Phần 1 merge (PR #14, #15, 2026-12-20): G1, G2, G3, G8a, G8c; nhãn Việt + Nhật trên thanh điều hướng (`m6b-nav-labels`) | M6 | specs S18. Phần 2 (G8b, G8d, G4–G6) hoãn tới N3 – Long chốt 2026-12-20 |
| M6c – Chạy 24/7 trên máy ảo (Azure for Students) | 🔨 Đang làm (`m6c-deploy-azure`) | M6b | Long chốt 2026-12-20 – ADR 011, R18, `docs/deploy.md` |
| M7 – Nội dung N4, N3, BrSE + thi thử | ✅ Merge (PR #26, 2026-12-24); nội dung Claude duyệt thay Long | M5, M6 | specs S19; "Xong khi" đạt 2026-12-24 |
| M8 – Đánh bóng UI/UX | ✅ Merge (PR #27, 2026-12-24) | M7 | design.md; Long yêu cầu 2026-12-24 |
| M9 – Hoàn thiện | ✅ Merge (PR #28, 2026-12-25; PR #29 nội dung, 2026-12-28) | M8 | specs S19 h2, S21 |
| M10 – Giao diện "Lưới Thụy Sĩ" | 👀 Code xong, chờ Long xem (`m10-swiss-ui`) | M9 | Long chốt mockup B 2026-12-31; design.md |

Test case chuẩn phải pass theo milestone:

| File | Milestone |
|---|---|
| `docs/test-cases/study-day.yaml` | M1 |
| `content/_examples/*.yaml` validate được bằng zod | M2 |
| `docs/test-cases/answer-checker.yaml`, `unlock.yaml` | M3 |
| `docs/test-cases/streak.yaml` | M5b |

---

## M0 – Tài liệu nền ✅
- [x] `docs/business.md`, `docs/brse-competency.md`, `docs/architecture.md`, `docs/design.md` + mockup Claude Design
- [x] `docs/specs.md`, `docs/test-cases/*.yaml`, `content/_examples/*.yaml`
- [x] `docs/roadmap.md`, `CLAUDE.md`, `README.md`, `.gitignore`, `.env.example`
- [x] `.claude/skills/frontend-dev/SKILL.md`, `.claude/skills/backend-dev/SKILL.md`

## M1 – Scaffold monorepo + CI ✅
- [x] `pnpm-workspace.yaml`, `package.json` gốc (scripts: dev, build, start, lint, typecheck, test, content:*, db:*), `.nvmrc`, `engines`
- [x] `biome.json`, `tsconfig.base.json`, `.editorconfig`
- [x] `packages/shared`: `getStudyDay()` + test từ `docs/test-cases/study-day.yaml` (R3)
- [x] `apps/api`: Hono, `GET /api/health`, `config.ts` đọc env theo `.env.example`, từ chối khởi động khi `HOST=0.0.0.0` mà thiếu `ACCESS_PIN` (R2)
- [x] Middleware PIN + màn hình nhập PIN tối giản (R2)
- [x] `apps/web`: Vite + React + Tailwind + shadcn/ui, trang gọi `/api/health`
- [x] `pnpm build && pnpm start` phục vụ cả web + api ở một port
- [x] `.github/workflows/ci.yml` (lint, typecheck, test, build) trên ubuntu
- [x] README: mục "Chạy lần đầu" cập nhật theo lệnh thật

**Xong khi:** clone repo mới trên macOS → làm theo README → `pnpm dev` mở được trang hiện "API OK"; `pnpm test` xanh gồm 6 case study-day; CI xanh trên PR.

Ghi chú 2026-12-03: kiểm tra trên Windows – lint/typecheck/test xanh (33 test), `pnpm dev` và `pnpm build && pnpm start` chạy đúng, `HOST=0.0.0.0` thiếu PIN bị từ chối. CI xanh trên PR #1, Long đã merge. Chưa thử clone mới trên macOS. Node ghim 24, pnpm 12 (`packageManager`), esbuild được phép chạy build script (`allowBuilds` trong `pnpm-workspace.yaml`). `pnpm start` chạy API bằng `tsx` (không bước biên dịch riêng). Thêm `GET /api/auth/session` (architecture §6). PIN sai 5 lần → khóa 1 phút.
**Không làm:** DB, Drizzle, content, bất kỳ màn hình nào ngoài trang health + PIN.

## M2 – DB + content pipeline (N5) ✅
- [x] **Chốt nguồn danh sách JLPT** với Long (mặc định tanos – business.md mục 13) → `content/lists/n5-kanji.txt`, `n5-vocab.tsv`
- [x] `packages/db`: schema Drizzle cho `content.db` và `user.db` (đủ bảng ở architecture.md 4.4–4.5), migration đầu tiên cho `user.db`
- [x] zod schema cho mọi loại YAML (gồm trường tùy chọn `contrastWith` của câu hỏi ngữ pháp, `accepted` của phrase); `scripts/validate-content.ts`; mọi file trong `content/_examples/` validate được
- [x] `scripts/download-sources.ts` + `content/sources.lock.json`
- [x] `scripts/build-content.ts`: KANJIDIC2 + JMdict + KRADFILE + Unihan (Hán Việt qua bảng biến thể – R5); áp `content/overrides/`; tra `form`+`reading` → `ent_seq`; bỏ qua thư mục `_*`; cổng `reviewed` theo specs.md S8.2; lưu cấp JLPT N5–N1 cho từ điển (S8.3)
- [x] `content/syllabus/n5.yaml` (checklist độ phủ – specs.md S9) + bảng `syllabus`
- [x] Bảng `dict_forms` + FTS5 trigram; test tra 1 ký tự, 2 ký tự, romaji (R4)
- [x] Kiểm tra đồ thị `requires` (không vòng, không trỏ ra ngoài); `content/ids.snapshot.txt` + build lỗi khi ID biến mất (specs.md S6); `content/migrations/` được đọc
- [x] Báo cáo build: số kanji thiếu Hán Việt, số từ thiếu nghĩa tiếng Việt
- [x] `pnpm db:backup`

**Xong khi:** `pnpm content:build` sinh `content.db` có kanji + từ vựng N5 theo danh sách đã chốt; build 2 lần liên tiếp ID không đổi (có test); báo cáo thiếu dữ liệu in ra; `pnpm db:migrate` tạo `user.db` rỗng.
**Không làm:** soạn rule/nghĩa tiếng Việt thật (chỉ pipeline + mẫu), FSRS, API học, UI, AI (script dịch nháp để M6).

Ghi chú 2026-12-03: danh sách JLPT dùng mặc định tanos (bản CSV của Bluskyo/JLPT_Vocabulary, ghim commit) vì Long bảo "làm M2" mà chưa chọn nguồn khác. `content.db` N5: 741 item (79 kanji, 662 từ), ~145 MB vì chứa cả từ điển JMdict + FTS5; build ~1 phút. Hán Việt: 65 Unihan, 3 qua biến thể, 11 từ KANJIDIC2 `vietnam` (fallback cuối, có thể lẫn âm Nôm – nên duyệt), 0 thiếu. 662 từ chưa có nghĩa tiếng Việt (hiển thị tiếng Anh, S8.2). Dòng list không tra được: 5 không có trong JMdict, 11 là cặp form/reading chéo của nguồn (bỏ qua), 25 từ kana nhiều entry (chọn entry common `ent_seq` nhỏ nhất – xem `data/content-build-report.json`). `content/ids.snapshot.txt` (741 ID) và `content/syllabus/n5.yaml` (sinh từ list, ngữ pháp trống, `complete: false`) tạo lần đầu. Test build 2 lần ID không đổi chạy với nguồn thật nên chỉ chạy local (CI không tải nguồn, test tự bỏ qua). `pnpm db:backup` cần `BACKUP_DIR`.

## M3 – SRS core + chấm bài (API) ✅
- [x] `packages/shared/answer-checker` theo specs.md S4 (hợp đồng hàm S4.7, `ErrorType` S4.6); pass toàn bộ `docs/test-cases/answer-checker.yaml`
- [x] Sinh card theo specs.md S5 (core / không core, mở dần thẻ phụ); trạng thái item S1.4
- [x] `services/srs.ts` bọc ts-fsrs; ánh xạ correct/near-retry/wrong/other → rating (specs.md S4.2)
- [x] Mở khóa + quên theo specs.md S1–S2; pass `docs/test-cases/unlock.yaml`
- [x] Bộ xếp hàng phiên review: tách thẻ anh em; giới hạn thẻ mới theo **thẻ**/ngày học (S5.1); chia lô Lesson (S5.2)
- [x] API lessons, reviews (+ `/override`), item/rule detail, dashboard (số liệu), stats/coverage (S9)
- [x] Card trỏ tới item `deprecated`/mất → `suspended`

**Xong khi:** bằng `curl`/test tích hợp: học 1 lô lesson N5 → ôn → `review_logs` đủ trường; golden cases M3 xanh; `/api/dashboard` trả đúng số đến hạn.
**Không làm:** giao diện, test định kỳ, streak, AI, Telegram.

Ghi chú 2026-12-03: `checkAnswer` qua toàn bộ golden `answer-checker.yaml` (test đọc thẳng file), `unlock.yaml` xanh; test tích hợp HTTP: học lô kanji → ôn qua nhiều ngày → kanji vững mở từ vựng, `review_logs` đủ trường, `/api/dashboard` khớp số thẻ đến hạn. Thử bằng curl với `content.db` N5 thật (lô đầu: 10 kanji, 20 thẻ). ts-fsrs 6 (API `fsrs().next()`), chỉ dùng trong `services/srs.ts`. Thêm vào hợp đồng S4.7: `inputMode: 'choice'`, `acceptedReadings`. Giới hạn thẻ mới nhỏ hơn một lô → lô đầu ngày bị cắt cho vừa. Câu hỏi grammar xoay vòng theo `reps`. Card type chưa có nội dung (phrase, culture, radical) chưa hỏi được – bỏ qua khỏi hàng ôn. "Học vượt" (S1.3) có ở service (`unlockManually`), chưa có route (làm cùng UI).

## M4 – UI cốt lõi ✅
- [x] `styles/tokens.css` + theme Tailwind/shadcn theo `docs/design.md` mục 10; font Be Vietnam Pro, Noto Sans JP, Klee One (tự host)
- [x] Component: `StudyCard`, `AnswerInput` (3 mode, 2 pha phím tắt), `GradeMark` ○△×, `Kbd`, `Furigana`, `RegisterTag`
- [x] Màn: Dashboard (phần đã có dữ liệu từ M3), Lesson, Review, Item detail, Rule detail, Settings
- [x] Đạt checklist design.md mục 12 và ngân sách hiệu năng mục 7.2
- [x] Playwright: 1 luồng review đủ ○ / △ / × / "âm khác" / Z

**Xong khi:** Long học + ôn được trọn một buổi N5 chỉ bằng bàn phím trên trình duyệt; Lighthouse/Performance không có layout shift khi trả lời; e2e xanh.
**Không làm:** Stats chi tiết, nghe, test, streak UI, Telegram.

Ghi chú 2026-12-03: đo bằng Playwright trên bản build với `content.db` N5 thật: Enter → hiện dấu chấm 1–11 ms; mở `/review` tới câu đầu ≈ 1 s (gồm tải trang); layout shift khi trả lời ≈ 0 (CLS 0.00007, không tính lúc vừa gõ) – ô nhập, vùng kết quả (`min-h`) và dòng phím tắt (ô cố định, ẩn bằng `invisible`) giữ chỗ trước. JS 511 KB (gzip 160 KB); CSS 337 KB do khai báo `@font-face` theo `unicode-range` (trình duyệt chỉ tải phần font cần). Phiên ôn: FE chấm trước bằng `checkAnswer`, server chấm lại và thắng khi khác (dòng "đã chấm lại"); đúng lần đầu gửi khi rời câu để phím E nâng Easy; Z chờ `logId` nếu server chưa trả lời. Thêm API cho UI: `GET/PUT /api/settings`, `POST /lessons/complete` trả câu hỏi quiz, item detail kèm thẻ + lịch sử ôn + từ dễ nhầm, rule detail kèm item thuộc rule + tỉ lệ đúng; câu hỏi kèm `rules`. E2E (`pnpm --filter @nihongo/web test:e2e`) chạy với `content.db` sinh từ fixture `content/_examples`, có job CI riêng.

## M5 – Nghe, thống kê, kiểm tra định kỳ ✅
- [x] `TtsProvider` (giọng hệ điều hành), chỉnh tốc độ; thẻ `listening-dictation` (CER – specs.md S4.4)
- [x] Màn Stats: theo rule / kỹ năng / cấp, độ phủ, lỗi lặp lại; Dashboard đủ "Mẹo hôm nay" + 3 mẹo yếu (specs.md S14)
- [x] Import câu ví dụ Tatoeba (specs.md S10.2, ADR 010)
- [x] Bảng `tests`, `test_answers`; sinh câu 漢字読み và 表記 theo specs.md S10, S10.2; quiz cuối buổi; test kanji 3 ngày (nhắc trên Dashboard, "Để mai"); màn kết quả
- [x] Câu sai trong test → `due = now` cho thẻ tương ứng dạng câu (specs.md S10.1)

**Xong khi:** làm được một test kanji 25 câu sinh tự động, kết quả có điểm từng phần và câu sai đến hạn ôn ngay; Stats hiện đúng tỉ lệ theo rule từ dữ liệu thật.
**Không làm:** thi thử rút gọn/đầy đủ (M7), câu hỏi cần duyệt (文脈規定, ★…), AI.

Ghi chú 2026-12-04: Long chốt câu ví dụ lấy từ Tatoeba (`jpn_indices` – liên kết câu ↔ từ JMdict, nguồn rolling, ADR 010) và câu test kanji hỏi trên từ đã học chứa kanji (specs S10.2). N5: 2907 câu cho 630/662 từ. Nhiễu sinh theo luật từ dữ liệu import: 漢字読み 489/500 từ có kanji, 表記 395/500 (kanji giống hình theo KRADFILE + đồng âm, bảng `kanji_ref` ~2500 kanji), kanji lẻ 74/79. Đề không gửi đáp án tới trình duyệt; hết giờ tự nộp, câu bỏ trống tính sai. "Xong khi" kiểm bằng: test tích hợp `apps/api/src/tests.test.ts` (đến hạn, Để mai, hết giờ, S10.1), `stats.test.ts` (tỉ lệ theo rule từ dữ liệu ghi thật qua API), e2e `apps/web/e2e/tests.spec.ts`, và chạy thử trên content.db N5 thật (test 30 kanji: Dashboard → T → làm bài → kết quả → Stats, không lỗi console; 375px + dark). Tốc độ TTS lưu ở trình duyệt; thẻ nghe: Enter khi ô trống = nghe lại, S đổi tốc độ.

## M5b – Streak dễ thương (business.md 10.1, specs.md S3) ✅
- [x] Bảng `streak` + `settleStreak()` + `recordCompletion()` (specs.md S3.4, S3.6); pass `docs/test-cases/streak.yaml`
- [x] Kỳ nghỉ dài trong Settings
- [x] Sticker: sao chép `design/stickers/` → `apps/web/public/stickers/`; `RyuChan` chọn ảnh theo bảng mốc trong README của thư mục; thẻ tem hanko tháng
- [x] Component `LeaveTicket`, `RankBadge` (8 cấp), `SecretTitle` vẽ bằng code theo style sticker
- [x] Màn chúc mừng cuối phiên (≤ 2 giây, bỏ qua bằng phím bất kỳ)

**Xong khi:** golden streak xanh; tắt máy 3 ngày rồi mở lại → vé được dùng/đứt chuỗi đúng specs.
**Không làm:** thông báo Telegram (M5c).

Ghi chú 2026-12-05: golden `streak.yaml` (9 case) phát lại từng ngày qua `recordCompletion`/`settleStreak` – xanh; "tắt máy rồi mở lại" kiểm bằng test API (`apps/api/src/streak.test.ts`: nghỉ 2 ngày không vé → đứt, Ryū-chan ngủ, học lại → thức dậy ở giai đoạn "nở"; kỳ nghỉ 3 ngày → chuỗi giữ nguyên) và settle lúc khởi động + mỗi khi sang ngày học (`startStreakTimer`). Mặc định agent chọn ghi ở specs S3.7 (đóng dấu hanko mỗi ngày đầu tiên, chúc mừng khi chạm mốc; ghi nhận qua `POST /api/streak/complete` khi phiên kết thúc hoặc thoát bằng Esc sau ≥ 1 câu). Đã xem trên trình duyệt với content.db N5 thật: mốc 7 ngày (Ryū-chan mọc sừng + 主任 + vé), trang Streak, thẻ tem tháng, kỳ nghỉ – 1280px/375px, sáng/tối, không lỗi console. Sửa kèm bug M5: màn kết quả test báo "Đúng hết" khi thẻ của câu sai đã đến hạn sẵn.

## M5c – Telegram bot cấp 1–2 (business.md 8.1c) ✅
- [x] `NotificationChannel` Telegram bằng grammY, long polling, khởi động cùng `apps/api` khi `TELEGRAM_ENABLED=true`
- [x] Middleware chặn mọi chat khác `TELEGRAM_ALLOWED_CHAT_ID` (R16); test kiểm tra `bot/` không import `mining`
- [x] Lịch thông báo theo ngày học, thứ tự ưu tiên + ≤ 3 tin chủ động/ngày theo specs.md S15; `notifications` chống trùng
- [x] `/review`, `/quiz`, `/tip`, `/streak`, `/today`, `/stop`; bảng `bot_sessions`; chống chấm trùng với web (R17)

**Xong khi:** ôn được 20 thẻ qua Telegram và lịch ôn trên web cập nhật đúng; chat lạ nhắn bot không nhận được gì.
**Không làm:** trò chuyện AI (M6), tin nhắn thoại.

Ghi chú 2026-12-05: kiểm bằng API Telegram giả (`apps/api/src/test-support/telegram.ts`): người lạ nhắn không nhận được gì (kể cả `/start`); một phiên `/review` đủ × → `/z`, △ → gõ lại ○, hết phiên đóng dấu hanko; R17 (thẻ vừa ôn trên web → bot bỏ qua, chỉ 1 dòng `review_logs`); `/quiz` bằng nút; lịch S15 (`apps/api/src/scheduler.test.ts`: giữ chỗ 21:00, bỏ tin thấp khi đầy, không gửi bù, ghi trước khi gửi). Server chạy với token sai: chỉ ghi log, API vẫn chạy; mất mạng lúc khởi động → thử lại mỗi phút. **Chưa thử với bot Telegram thật** (cần Long tạo bot – README mục Telegram). "Xong khi" ôn 20 thẻ qua Telegram: test tự động dùng 3 thẻ fixture; lần đầu Long thử thật nên ghi lại kết quả ở đây. Mặc định agent chọn: specs S15.1.

## M6 – Mining + AI

Long chốt 2026-12-05: làm thành **2 PR**. **Phần 1:** Mining (tokenizer, `user_items`, màn Mining) + nền AI an toàn (`AiProvider`, `SafeText`, `redact()`, giới hạn, fallback). **Phần 2:** bài luyện viết/nhập vai, `draft-vi-meanings`, bot cấp 3. Nguồn đề và model: specs S16.

- [x] Tokenizer kuromoji, `/api/mining/*`, màn Mining (tách từ hoàn toàn trên máy); bảng `user_items`, thêm từ theo specs.md S8.3 *(phần 1)*
- [x] `AiProvider` + `SafeText` + `redact()` + xem trước khi gửi (specs.md S11); test kiểm tra `providers/ai` không import `mining` *(phần 1)*
- [x] Giới hạn lượt/ngày, timeout, fallback tự chấm (specs.md S7.1) *(phần 1: giới hạn + timeout + thử lại 1 lần + JSON kiểm bằng zod; phần 2: AI tắt / hết lượt / lỗi → đáp án mẫu + Tốt/Tạm/Chưa)*
- [x] Dịch Việt → Nhật, chuyển văn phong, viết email, nhập vai bằng gõ – màn **Luyện viết** (`g w`), lịch FSRS riêng `exercise_cards` *(phần 2)*
- [x] `scripts/draft-vi-meanings.ts` (AI dịch nháp, `reviewed: false`) + màn/luồng duyệt – `pnpm content:draft-vi`, màn **Duyệt nghĩa** *(phần 2)*
- [x] Telegram bot cấp 3: hỏi đáp tự do, nhập vai bằng chữ – `/ask`, `/roleplay`, `/end` *(phần 2)*

**Xong khi:** với `AI_ENABLED=false` mọi bài vẫn làm được ở chế độ tự chấm; với AI bật, prompt log chứng minh không có nội dung Mining nào bị gửi đi.

Ghi chú 2026-12-05 (phần 1): từ Mining thành item cá nhân (`user_items` + dữ liệu `dict_entries`), học/ôn như từ thường, giữ qua khởi động lại; từ đã có trong content.db chỉ lên đầu hàng đợi (mở thủ công nếu còn khóa). Thử với email mẫu `content/_examples/passages.yaml` trên content.db N5 thật: 27 từ, thêm 13 từ cá nhân, đứng đầu Lesson. "Không có nội dung Mining nào bị gửi đi" kiểm bằng `apps/api/src/ai.test.ts`: provider giả chỉ nhận đúng bản xem trước đã che (không còn email/URL/điện thoại/số/từ trong danh sách che), bản xem trước dùng 1 lần, `providers/ai` không import `mining`. Chưa thử với API Claude thật (cần key của Long). Phụ thuộc mới: `kuromoji`, `@anthropic-ai/sdk` (`@opentelemetry/api` đặt ở root để pnpm không tạo 2 bản drizzle/vitest).
Ghi chú 2026-12-07 (phần 2): **Luyện viết** – 978 đề dịch Việt → Nhật từ cặp Tatoeba jpn–vie (`x:tatoeba:<id>`, đã duyệt vì là dữ liệu import) + 23 đề agent soạn nháp (`content/exercises/`: 12 đổi văn phong, 6 email, 5 nhập vai – chờ Long duyệt, chưa hiện). Mỗi đề một thẻ FSRS trong `exercise_cards`, 5 đề mới/ngày, không vào phiên Review/quota Lesson; câu trả lời lưu trước khi gọi AI; AI `near` → nhập lại 1 lần (đúng → Hard). Nhập vai nhiều lượt (≤ 8), AI nhận xét cuối buổi; AI tắt → câu mẫu từng lượt + tự chấm. **Nghĩa tiếng Việt** – `pnpm content:draft-vi -- --level N5 --limit 100` (in ước tính, `--yes` mới gửi; N5 còn 662 từ chưa có nghĩa), màn Duyệt nghĩa ghi `reviewed: true` thẳng vào `content/overrides/meanings-vi/*.yaml` (giữ comment, không sửa mục đã duyệt). **Bot cấp 3** – `/ask` (tự che thông tin riêng trước khi gửi), `/roleplay` dùng chung service + thẻ với web. "Xong khi": AI tắt → mọi bài làm được (đề email chưa có đáp án mẫu ẩn và báo "cần AI", đúng S7.1) – e2e `apps/web/e2e/writing.spec.ts`; AI bật → provider giả ghi lại mọi thứ gửi đi: chỉ nội dung `content/` + câu Long gõ (`writing.test.ts`, `bot-chat.test.ts`), `services/writing.ts`, `bot/` không import `mining`. **Chưa thử với API Claude thật** (cần key). Mặc định agent chọn: specs S16 phần 2.
**Không làm:** Speaking giọng nói, Read-aloud (M6b).

## M6.5 – Giáo trình theo bài + dữ liệu N5–N3 (specs.md S17)

Long yêu cầu 2026-12-05 sau khi xem UI: nội dung mỗi cấp tách thành bài theo giáo trình (N5 Bài 1–25, N4 Bài 26–50, N3 30 bài), mỗi bài có mẹo, kanji, từ vựng, ngữ pháp; business không đổi (Lesson vẫn chia lô theo mẹo). Việc quan trọng nhất: **dữ liệu N5, N4, N3**.

- [x] Build kanji + từ vựng N4, N3 (dữ liệu import); syllabus N4, N3; `ids.snapshot.txt` thêm ID mới (Long đồng ý 2026-12-05) – 612 kanji, 2934 từ
- [x] `content/curriculum/<cấp>.yaml` + zod + `generate-curriculum` (chia kanji/từ vào bài); build bảng bài vào content.db; hàng đợi Lesson theo số bài – 80 bài, 3699 mục
- [x] Khung bài N5 (1–25), N4 (26–50), N3 (30 bài): tên bài + điểm ngữ pháp (nháp chờ duyệt) – 330 điểm ngữ pháp
- [x] Nội dung ngữ pháp N5 (giải thích, ví dụ, câu hỏi điền chỗ trống) – nháp chờ duyệt; N4/N3 làm tiếp theo đợt – 124 điểm, 132 câu hỏi trong `content/grammar/n5.yaml` (2026-12-07)
- [x] Mẹo N5 (Hán Việt → On…): thành viên lọc tự động từ dữ liệu import, lời giải thích nháp chờ duyệt – 18 mẹo trong `content/rules/n5.yaml` (`match` trong rule YAML), gắn vào bài N5 (2026-12-07)
- [x] API + màn **Giáo trình** (cấp → bài → nội dung bài → "Học bài này") + "Học vượt" (2026-12-07)
- [x] e2e (`apps/web/e2e/curriculum.spec.ts`), README; PR do Long mở (2026-12-07)

**Xong khi:** chọn N5/N4/N3 thấy đủ bài với kanji/từ thật; vào một bài, "Học bài này" học đúng mục của bài (chia lô theo mẹo); ngữ pháp N5 có đủ nháp để Long duyệt.
**Không làm:** bài luyện viết/AI (M6 phần 2), đề thi thử (M7), nội dung N2/N1.

## M6b – Lấp khoảng trống BrSE (brse-competency.md mục 6)

Long chốt 2026-12-07 (specs S18): G1 = nháp đủ 86 điểm ngữ pháp N4 (N3 để M7); G2 = Đọc hiểu với lịch FSRS riêng mỗi bài; G3 = dịch Nhật → Việt trong Luyện viết, nguồn Tatoeba đổi chiều + đoạn BrSE agent soạn.

- [x] G1: checklist ngữ pháp N4 đầy đủ theo khung giáo trình; độ phủ N4 – 2026-12-07: `content/grammar/n4.yaml` đủ 86/86 điểm (bài 26–50, có câu hỏi + nearMiss), tất cả `ai-draft`; vào Lesson sau khi Long duyệt
- [x] G2: module Reading (passage, đồng hồ, tốc độ đọc) – 2026-12-07: màn `/reading` (`g o`), API `/api/reading/*`, lịch FSRS riêng (`reading_cards`), tốc độ + xu hướng; 12 bài nháp N5/N4 trong `content/passages/` chờ Long duyệt
- [x] G3: bài dịch Nhật → Việt có AI chấm – 2026-12-20: loại đề `translate-ja` trong Luyện viết, 978 câu Tatoeba đổi chiều + 8 đoạn spec/email/ticket nháp (`content/exercises/translate-ja.yaml`, chờ Long duyệt); AI chấm ý chính + thuật ngữ, AI tắt → bản dịch mẫu + tự chấm
- [x] (Long chốt 2026-12-20: M6b làm G8a + G8c; G8b, G8d tách PR sau, Chrome trên Mac) – 2026-12-20: **G8a Shadowing ✓**, **G8c Real-talk log ✓** (màn Nói `/speaking`, `g n`; câu real-talk → thẻ `phrase-recall`, không ra bot) · G8b Nói với AI ✓ (M7, 2026-12-23) · G8d Read-aloud 3 cấp ✓ (M9, 2026-12-24)
- [ ] (Hoãn tới N3 – Long chốt 2026-12-20; G4 dùng giọng macOS) G4/G5: hội thoại họp nhiều giọng + nghe họp → viết 議事録 · G6: `template` + bài viết theo template (khi Long vào N3)
- [ ] (Tùy chọn) HTTPS cho LAN (R9)

**Xong khi:** từng mục G có thể dùng hằng ngày; Speaking/Read-aloud có fallback hoạt động khi không có micro.
**Không làm:** chấm phát âm Azure (tùy chọn, để sau), nội dung N3/N2 hàng loạt.

## M6c – Chạy 24/7 trên máy ảo (Azure for Students)

Long chốt 2026-12-20: muốn dùng khi Mac tắt; nền tảng **máy ảo Azure for Students** (credit sinh viên); dữ liệu nhạy cảm **được nằm trên máy ảo riêng** với HTTPS + PIN mạnh (ADR 011, specs S11, architecture R18).

- [x] Docs: ADR 011, R18, S11, roadmap, HANDOFF
- [x] Code: `PUBLIC_URL` → bắt buộc `ACCESS_PIN` ≥ 8 ký tự, cookie `Secure`; test
- [x] `deploy/`: script cài Ubuntu (Node, pnpm, swap, Caddy), service systemd, Caddyfile, backup hằng ngày; `docs/deploy.md` từng bước (tạo máy ảo, DNS `*.cloudapp.azure.com`, chép `content.db` + `.env`, cập nhật code, kéo backup về Mac)
- [ ] Long tạo máy ảo theo hướng dẫn và thử thật

**Xong khi:** mở `https://<tên>.<vùng>.cloudapp.azure.com` trên điện thoại khi Mac tắt, nhập PIN, học/ôn được; bot Telegram chạy trên máy ảo; có backup hằng ngày.
**Không làm:** Docker/Kubernetes, CI tự deploy, nhiều người dùng, đồng bộ hai chiều Mac ↔ máy ảo.

## M7 – Nội dung N4, N3, BrSE + thi thử

Long chốt 2026-12-20 (specs S19): làm **màn Duyệt nội dung** trước, rồi **track BrSE**; Culture do agent soạn nháp chung. Mỗi phần một PR – **Long đổi 2026-12-23: phần còn lại làm hết trên branch `m7-content`, một PR, mỗi mục một commit.**

- [x] Màn Duyệt nội dung (`/content-review`): duyệt mẹo, ngữ pháp, bài đọc, đề viết nháp ngay trong app (PR `m7-content-review`, 2026-12-20)
- [x] Track BrSE phần 1 (2026-12-20): mẫu câu học được (`phrase-recall` cho `content/phrases/`), nháp mẫu câu BrSE theo chủ đề, tab Mẫu câu ở màn duyệt (PR `m7-brse`) – 37 mẫu câu nháp chờ Long duyệt
- [x] Track BrSE phần 2 (2026-12-20): từ IT theo giai đoạn (`content/brse/terms.yaml` → JMdict, 34 từ mới + gắn tag từ JLPT có sẵn; 11 từ không có trong JMdict được báo) – PR `m7-it-vocab`. Email/template: theo G6 (hoãn tới N3)
- [x] Học để giao tiếp (business.md nguyên tắc 8, 2026-12-20): bài "dùng ngữ pháp trong tình huống" cho mỗi điểm ngữ pháp (2026-12-23, PR `m7-grammar-usage`): 210 mẫu câu nháp `p:use-<slug>` (`content/phrases/usage-n5|n4.yaml`, thẻ `phrase-recall`, `requires` ngữ pháp) – tự vào bài của ngữ pháp, nhóm "Mẫu câu" ở màn bài học; chờ Long duyệt ở tab Mẫu câu
- [x] Gắn mẫu câu vào bài giáo trình (`content/curriculum/*.yaml` thêm `phrases:`) – mẫu câu có `requires` ngữ pháp tự vào bài (S19 a); 37 mẫu câu BrSE gắn tay theo ngữ pháp khó nhất (2026-12-23, branch `m7-content`)
- [x] Nói với AI (G8b) – đưa lên trước thi thử (thay hoãn tới N3 ở S18) – 2026-12-23: tab "Nói với AI" ở màn Nói, dùng máy nhập vai của Luyện viết; micro = SpeechRecognition ja-JP của trình duyệt (Space), chữ sửa được trước khi gửi, AI đọc câu bằng TTS; câu AI gợi ý → item cá nhân từng câu (specs S19 "Chi tiết (c)")
- [x] Danh sách + rule + checklist N4, rồi N3 (`complete: true` khi đủ) – 2026-12-23 (specs S19 "Chi tiết (d)"): danh sách + checklist có từ M6.5; nháp 11 mẹo N4 + 12 mẹo N3 (bộ thủ, thành phần chỉ âm, ngữ pháp dễ nhầm – gắn vào bài), **ngữ pháp N3 đủ 120 điểm** (`content/grammar/n3.yaml`), 120 mẫu câu tình huống N3 (`usage-n3.yaml`). `complete: true` để Long đặt khi duyệt khung ngữ pháp
- [x] Track BrSE: từ IT theo giai đoạn, email mẫu, câu họp, 報連相, kính ngữ – 2026-12-23 (specs S19 "Chi tiết (e)"): +40 mẫu câu nháp (`brse-2.yaml`, gắn vào bài), +6 đề email nháp; template tài liệu G6 vẫn hoãn
- [x] Culture: màn Culture + 15–20 câu chuyện (vài câu chuyện thật đã ẩn danh) – 2026-12-23 (specs S19 "Chi tiết (f)"): màn `/culture` (mở từ Đọc), trang truyện + quiz tự kiểm tra, thẻ `culture-quiz`, tab Văn hóa ở Duyệt nội dung; 19 truyện nháp hư cấu. Chuyện thật: Long thêm sau
- [x] Ngân hàng câu hỏi cần duyệt (文脈規定, 言い換え, 用法, 文法, ★, 読解, 聴解) theo specs.md S10 – 2026-12-23 (specs S19 "Chi tiết (g)"): loại nội dung `content/questions/` (không phải item, bảng `jlpt_questions`), tab Câu hỏi JLPT ở Duyệt nội dung; 82 câu nháp N4 (24 文字・語彙, 26 文法 gồm 2 bài 文章の文法, 32 聴解 có kịch bản nhiều giọng). 読解 dùng bài đọc đã duyệt
- [x] Thi thử rút gọn 2 tuần + thi thử đầy đủ theo mốc (S9), màn kết quả so điểm sàn/điểm đỗ – 2026-12-23 (specs S19 "Chi tiết (h)"): màn `/mock` (từ Thống kê), đề N5/N4/N3 theo cấu trúc jlpt.jp ghép từ câu đã duyệt (漢字読み/表記 sinh tự động, 読解 từ bài đọc đã duyệt), nghe TTS nhiều giọng một lần/câu, điểm ước tính từng phần so điểm sàn + tổng so điểm đỗ. Kiểm tra trên bản sao db (mọi câu N4 coi như đã duyệt): đề N4 đầy đủ 86 câu làm và nộp được. **Còn chờ:** Long duyệt câu hỏi thì mới thi thật

**Xong khi:** làm được một đề thi thử N4 đầy đủ chỉ từ câu hỏi `reviewed: true`. ✅ 2026-12-24: Long giao Claude duyệt nội dung thay; đề N4 đầy đủ tạo được từ câu đã duyệt, không thiếu phần nào. Checklist N5, N4 đặt `complete: true`; N3 để `false` (khung ngữ pháp còn thiếu – mục Đề xuất).
**Không làm:** nội dung N2/N1 ngoài tag `spec`/`brse` (specs.md S8).

---

## M8 – Đánh bóng UI/UX

Long yêu cầu 2026-12-24: giao diện đẹp hơn, "xịn" hơn, trải nghiệm mượt hơn; agent tự lên ý tưởng và làm. Giữ bố cục A + màu 桜×抹茶 (Long duyệt 2026-12-23), chỉ thêm chất liệu, sự nhất quán và chuyển động. Một branch, một PR, mỗi mục một commit.

- [x] P1 Nền: họa tiết 和柄 theo vị của tab, thanh chọn/nav trượt, chuyển trang mờ chéo không nháy trắng, tải sẵn trang + font, phím tắt đọc được (ẩn trên máy cảm ứng)
- [x] P2 Hôm nay: vòng tiến độ trong ngày quanh Ryū-chan, dải 7 ngày trong tuần
- [x] P3 Phiên ôn/học: nhãn loại thẻ + cấp, đáp án to rõ khi sai, chuỗi câu đúng, màn kết thúc có thống kê và danh sách câu sai (2026-12-24; sửa luôn lỗi câu nghe chép/nhớ mẫu câu không được tính vào "đã trả lời")
- [x] P4 Các tab còn lại: một bề ngang cho mọi trang, nội dung vào khối trắng, 2 cột trên desktop (Giáo trình, Bài học, Thống kê, Chuỗi ngày, Đọc, Cài đặt, Thi thử, Văn hóa, Nói, Viết, Đào từ) (2026-12-24)
- [x] P5 Soát: 375 / 768 / 1360px, sáng/tối, giảm chuyển động, tương phản, tốc độ; lint/typecheck/test/e2e (2026-12-24: 19 trang × 5 kiểu màn hình không tràn ngang; đổi tab 24–98ms, Enter → dấu chấm 11–27ms; 437 test + 9 luồng e2e xanh. Sửa lỗi có sẵn: Enter thừa ở màn duyệt nháp duyệt luôn mục kế, Hôm nay nhảy bố cục khi băng test hiện trễ, ô chọn Telegram trùng `id`, viền focus mất ở bản tối)
- [x] P6 Dùng thử như người học (Long yêu cầu 2026-12-24; dữ liệu thật, bấm sai, bấm vội, mất mạng, F5): sửa bấm menu bị mất lúc chuyển trang (bỏ View Transitions), Enter đúp làm lỡ đáp án câu sai / mất lượt gõ lại, thẻ trắc nghiệm phải cuộn mới thấy kết quả, tên mẹo lộ đáp án (cả bot), xem câu sai rồi quay lại bị mất danh sách. 447 test + 9 luồng e2e xanh.
- [x] P7 Ba đề xuất từ lần dùng thử (Long: "làm hết luôn đi", 2026-12-24): từ chỉ có kana hỏi bằng tai thay vì thẻ "Cách đọc"; từ trùng cách viết không bị chấm sai; tự đọc to sau mỗi câu trả lời (specs S4.4, S5, S12). Kèm: nút để câu nghe lại sau, câu nghe luôn hiện mặt chữ sau khi trả lời, câu mẫu dài không còn bị nút che trên điện thoại nhỏ. 459 test + 9 luồng e2e xanh.

**Xong khi:** mọi trang trong khung app cùng một bề ngang; chuyển tab không nháy trắng; không tràn ngang ở 375px; checklist design.md mục 12 đạt; mọi test xanh; Long xem và đồng ý.
**Không làm:** đổi nghiệp vụ, đổi bảng màu gốc, thêm thư viện, nội dung mới, các mục của M9.

## M9 – Hoàn thiện

Long bảo làm 2026-12-24 (sau khi giao Claude duyệt nội dung nháp thay). Một PR `m9-finish`:

- [x] Từ kana ghép nhầm mục JMdict (2026-12-24): bảng tay `content/lists/aliases.tsv` (chỉ đúng mục bằng cách viết + nghĩa JMdict, không viết `ent_seq`), sửa luôn các dòng list bị cắt chữ; thẻ đã học chuyển sang từ đúng (`content/migrations/20261224-kana-words.yaml`); 66 nghĩa Việt cho từ kana sửa lại và từ IT
- [x] Đọc to 3 cấp (specs S21, 2026-12-24): tab "Đọc to" ở màn Nói – đọc từng câu (so theo âm, tốc độ, chỗ ngắt), kể lại (đồng hồ, tài liệu ẩn), trình bày (chuẩn bị 1 phút, nói 45–150 giây); AI nhận xét chữ đã nhận dạng hoặc tự chấm theo checklist; bản ghi giữ trên máy chủ của Long (mặc định 3 lần gần nhất mỗi bài), không gửi đi đâu; câu sai → đề xuất thẻ từng câu. 8 đề cấp 3 chờ duyệt
- [x] Thi thử (specs S19 h2, 2026-12-24): ngày thi trong Cài đặt, nhắc đề đến hạn trên Dashboard + bot, đồng hồ riêng từng phần, thêm đề N2 (số câu ước lượng)
- [x] Ngân hàng câu hỏi JLPT (2026-12-24): N5 62 câu, N3 82, N2 84 + 23 bài đọc (có 情報検索 ở cả 3 cấp) – đủ ghép đề đầy đủ và rút gọn N5–N2
- [x] Mục nhỏ (2026-12-24): xu hướng điểm test, ô chỉnh tham số test kanji, chuyện văn hóa chưa đọc, trang từ IT theo giai đoạn với "Học nhóm này", màn Duyệt xếp N5 trước
- [x] Dữ liệu N2 (Long yêu cầu 2026-12-24: "làm luôn dữ liệu N2 được ko? theo hệ thống này?"): checklist (367 kanji, 1810 từ), giáo trình 28 bài, 127 điểm ngữ pháp + 1738 nghĩa Việt
- [x] Duyệt nội dung nháp cũ thay Long (Long giao 2026-12-24): đọc soát hết, sửa ~150 chỗ; checklist N5, N4 `complete: true`
- [x] Duyệt nội dung soạn trong M9 thay Long (Long giao 2026-12-28): 228 câu hỏi, 23 bài đọc, 8 đề trình bày, 127 điểm ngữ pháp N2, 1804 nghĩa Việt; sửa 42 chỗ (2 câu ★ có hai thứ tự đúng, 1 bài đọc sai ý ở câu kết, bổ sung đáp án hoặc gợi ý cho 17 câu điền ngữ pháp, 14 nghĩa Việt…). Tạo được cả 8 đề N5–N2 (rút gọn + đầy đủ), không thiếu câu

**Xong khi:** mọi mục trên có trong app, test xanh; Long merge PR. ✅ 2026-12-28.
**Không làm:** nội dung N1, chấm phát âm trả phí, G4–G6 (hoãn tới khi Long vào N3)

---

## M10 – Giao diện "Lưới Thụy Sĩ"

Long 2026-12-31: thử skill `ui-ux-pro-max` rồi thiết kế lại; chọn mockup **B** ("làm theo hướng Lưới Thụy Sĩ đi"). Thay hướng 桜×抹茶. Một branch, một PR, mỗi bước một commit.

- [x] S0 `design.md` viết lại, specs S20 ý 4 + 6 theo mockup
- [x] S1 Nền: token một màu, mảng xanh, nút, phần, nhãn, thanh chọn, nav chữ trên cùng
- [x] S2 Hôm nay
- [x] S3 Phiên ôn chia đôi + màn kết thúc, Học mới
- [x] S4 Các tab còn lại + màn test
- [x] S5 Soát 375 / 768 / 1024 / 1440px, sáng/tối, bàn phím, tương phản; lint/typecheck/test/e2e

**Xong khi:** mọi màn theo `design.md` mới, không còn màu theo tab / bóng / hoa văn trong code; không tràn ngang ở 375px; checklist design.md mục 12 đạt; mọi test xanh; Long xem và đồng ý.
**Không làm:** đổi nghiệp vụ, API, luồng phím; thêm thư viện hay font; nội dung mới; sửa sticker.

Ghi chú 2026-12-31: soát bằng ảnh chụp trên bản sao dữ liệu – các màn chính ở 375 và 1280px, thêm 768/1024/1440px và nền tối cho một phần; làm hết một phiên ôn 28 thẻ ở 1280 và 375px. Không màn nào tràn ngang. Kiểm tra: lint, typecheck, 506 test, e2e 12 luồng xanh (e2e chỉ sửa một chữ hoa: "Sai trường âm" giờ đứng đầu câu). Chưa thử: điện thoại thật, macOS. Còn mở: **Long xem và đồng ý** (cả màu nền tối); ở điện thoại thấp (740px) câu sai có mẹo tự cuộn tối đa ~90px để thấy đáp án; đi thẳng vào Hôm nay ở 768px còn nhích nhẹ lúc tải (CLS 0,05).

---

## Đề xuất (agent ghi vào đây thay vì tự làm)

- (Duyệt nội dung, 2026-12-24) **Khung ngữ pháp N3 còn thiếu** (120 điểm, chưa đủ để đặt `complete: true`): ～おかげで／せいで, ～に比べて, ～につれて／に従って／とともに, ～はもちろん, ～ばよかった, ～ようがない, ～てほしい, ～だらけ／がち／気味, ～に決まっている, ～にすぎない, ～を通じて／を中心に, ～て以来, ～てからでないと, ～ごとに, ～向け／向き, ～たがる. Soạn thêm thì thêm cả vào `content/syllabus/n3.yaml` và `content/curriculum/n3.yaml`.

- (M7, 2026-12-23) Ngân hàng câu hỏi: sinh nhiễu tự động (文脈規定 cùng loại từ/cấp, 文法 từ nhóm dễ nhầm), ★ tách cụm bằng kuromoji + AI kiểm tra một thứ tự đúng (bảng S10) – hiện mọi câu soạn sẵn đủ lựa chọn. Mỗi cấp mới đủ ~1 đề đầy đủ không trùng câu: thi nhiều lần thì cần soạn thêm.

- (M9, 2026-12-24) **Cách viết kanji của từ kana cấp dễ:** ~70 từ N5–N4 học bằng kana (いす, かばん…) có dạng kanji hay gặp trong tài liệu công việc – có thể thêm vào bài N3/N2 như "cách viết khác" cần nhận mặt.
- (UI refresh, 2026-12-23) **Từ cơ bản thiếu thẻ riêng** (Long soát): 枚, 冊 không có trong danh sách tanos N5 (chỉ có trong mẫu ngữ pháp g:counters); 速い cùng entry JMdict với 早い nên chỉ hiện ở "Cách viết khác" của 早い; おじさん xem mục "16 dòng list N5". Long quyết: thêm tay vào syllabus hay để vậy.

- (M7, 2026-12-20) 11 từ IT ghép không có trong JMdict cần vocab override có cách đọc (Long duyệt).

- ~~(M7, 2026-12-20) Gắn mẫu câu BrSE vào từng bài giáo trình~~ → đã đưa vào kế hoạch M7 (business.md nguyên tắc 8).

- (M2) **16 dòng list N5 không vào checklist** (ghi ở đầu `content/syllabus/n5.yaml`, ví dụ 伯父【おじさん】, ゆっくりと): lỗi ghép cột của nguồn. Long quyết từng từ: thêm tay vào syllabus/overrides hay bỏ.
- (M2) **11 kanji lấy Hán Việt từ KANJIDIC2** (vd 雨, 何, 電 – Unihan 18 không có `kVietnamese`): nên duyệt qua `content/overrides/han-viet.yaml`.
- (M3) **Quota 30 thẻ/ngày + lô 10 kanji (20 thẻ)** → mỗi ngày chỉ học được 1 lô kanji, 10 thẻ còn lại bỏ phí (S5.1 yêu cầu đủ quota cho cả lô). Long chọn: giữ như vậy, đổi mặc định thẻ/ngày (40), hay cho phép lô nhỏ hơn khi quota còn ít.
- (M3) Hán Việt từ KANJIDIC2 thấy rõ trong lô đầu: 年 → "nên", 二 → "nhì" (âm Nôm). Nằm trong 11 kanji ở mục M2 bên dưới – nên duyệt trước khi học.
- (M4) Route "Học vượt" (S1.3) + màn hình; service `unlockManually` đã có. Chưa làm ở M4.
- (M4) Thanh điều hướng mobile chỉ có 4 mục (Hôm nay / Ôn / Học / Cài đặt); "Nói" và "Thêm" (design.md) đợi M6 khi có màn tương ứng.
- (M4) Thẻ kanji/từ vựng chưa có câu ví dụ (Tatoeba chưa import vào `content.db`) – chỉ grammar có ví dụ từ YAML.
- (M4) `GradeMark` vẽ nét đều; nét bút lông thon đầu/đuôi (design.md) cần path riêng – làm sau nếu Long thấy cần.
- (M4) Dashboard chưa có "Mẹo hôm nay", 3 mẹo yếu, văn hóa – thuộc S14/M5.
- (M4) Phím E chỉ có tác dụng khi đúng ngay lần đầu (đúng sau `near` luôn là Hard theo S4.2).
- (M4) Dòng phím tắt dưới phiên ôn giữ chỗ cho phím chưa dùng được (để không nhảy layout) nên có khoảng trống; nếu Long thấy rối thì đổi sang làm mờ thay vì ẩn.
- (M4) CSS font 337 KB (nhiều khối `unicode-range` của Noto Sans JP/Klee One). Không ảnh hưởng tải font thực tế; nếu cần gọn hơn thì tự sinh subset N5–N3.
- (M6/M7) `phrase-recall` và nghe chép câu cần cách đọc câu (kuromoji). Hiện `toReading` chỉ biết cách viết của chính từ đó (đủ cho nghe chép từ vựng); gắn Tokenizer kuromoji khi làm Mining/phrase.
- (Sau) `cards.suspended` hiện chỉ do nội dung (item deprecated/mất) và tự bỏ khi item quay lại; nếu thêm "tạm ẩn thẻ" thủ công thì cần cột riêng.
- (M6) Tra tiếng Anh trong từ điển (FTS trên gloss) xếp hạng còn kém – cải thiện khi làm Mining.
- (M5) Nút "Thêm vào hàng ôn" của Mẹo hôm nay (business 7.2) chưa làm: chưa rõ nghĩa (đặt `due = now` cho thẻ của các item thuộc rule? hay thẻ `rule-question`?). Dòng "câu chuyện văn hóa" trên Dashboard đợi màn Culture (M7).
- (M5) Test kanji khi Long mới học kanji (chưa học từ chứa nó) hỏi kanji lẻ – ít giống đề thật; sẽ tự tốt lên khi học từ vựng. Có thể ưu tiên kanji đã có từ đã học.
- (M5b) **Lời chúc theo văn phong của Ryū-chan** (business 10.1: câu tiếng Nhật có furigana + nghĩa + nhãn văn phong ở mỗi mốc, kính ngữ "quá đà" ở mốc cao) chưa làm: là nội dung tự soạn → cần loại YAML mới (vd `content/streak/messages.yaml`) + Long duyệt (`reviewed: true`) trước khi hiện.
- (M5b) **Cần Long xác nhận:** design.md §6 tả `HankoStamp` vẽ bằng code (vòng viền Shu 2.5px, chữ 龍); `design/stickers/README.md` nói dùng ảnh `hanko-ryu`. Đang dùng ảnh của Long (xoay -12°). Nếu chọn bản vẽ code thì sửa design.md hoặc README cho khớp.
- (M5b) Đoạn nghỉ có ngày kỳ nghỉ chen giữa đang tính là hai đoạn riêng; S3.4 nói "liên tiếp" nên hiểu theo nghĩa đen.
- (M5c) Web chưa dùng kiểm tra R17 phía mình: web chấm sau bot thì vẫn chấm (bot mới là bên bỏ câu). Nếu cần chặt hai chiều: câu hỏi web gửi kèm `last_review`, server từ chối khi đã đổi.
- (M5c) Bot chưa hỏi được thẻ nghe chép (`listening-dictation` – cần âm thanh; có thể gửi file giọng đọc khi có TTS phía server/VOICEVOX).
- (M6) kuromoji tách từ viết hoàn toàn bằng kana không có trong từ điển IPADIC theo cách khác JMdict (vd かいぎ → かい + ぎ); câu bình thường (kanji + kana) không sao. Nếu Long hay dán văn bản toàn kana thì xem xét tra thêm theo cụm.
- (M6) `toReading` của nghe chép / `phrase-recall` (đề xuất M4) giờ có thể dùng `providers/tokenizer` – làm cùng bài luyện phần 2.
- (M9, 2026-12-24) **5 dòng danh sách tanos còn không tra được JMdict** (N3 発生）, よると; N2 アイ, おげんきで, おまちください) và 45 dòng kana khớp nhiều mục được chọn tự động – `data/content-build-report.json` → `listNotFound`, `listAmbiguous`. Các dòng sai đã thấy thì sửa rồi; khi học gặp từ kana sai nghĩa → thêm một dòng vào `content/lists/aliases.tsv`.
- (M7) `content.db` ~145 MB chủ yếu do từ điển đầy đủ; nếu chậm/khó đóng gói release thì xem lại (chỉ giữ entry common, hoặc tách `dict.db`).

---

## Nhật ký thay đổi lớn
- 2026-12-07: M6.5 merge (PR #10). Bắt đầu M6 phần 2 trên `m6-2-writing-ai`; Long chốt màn Luyện viết + FSRS, nhập vai nhiều lượt, màn Duyệt nghĩa, dịch nghĩa theo đợt (specs S16).
- 2026-12-07: M6.5 code xong trên `m65-curriculum` (kanji/từ N4–N3, giáo trình 80 bài, ngữ pháp N5 nháp, 18 mẹo N5 nháp với thành viên lọc từ dữ liệu, màn Giáo trình + Học bài này + Học vượt, e2e). Chờ Long duyệt nội dung nháp + `--accept-ids`.
- 2026-12-05: M6 phần 1 merge (PR #9). Long xem UI, yêu cầu giáo trình theo bài + dữ liệu N5–N3 → milestone M6.5 (specs S17), làm trước M6 phần 2.
- 2026-12-05: M6 phần 1 code xong trên `m6-1-mining-ai-core` (kuromoji, Mining → item cá nhân, AI tuỳ chọn với che dữ liệu + xem trước + giới hạn).
- 2026-12-05: M5c merge (PR #8). Bắt đầu M6 phần 1. Long chốt: 2 PR; dịch Việt→Nhật dùng Tatoeba jpn–vie, kịch bản khác = nháp chờ duyệt; model mặc định `claude-haiku-5-5`.
- 2026-12-05: M5c code xong trên `m5c-telegram` (bot grammY: `/review`, `/quiz`, `/today`, `/tip`, `/streak`, `/stop`, `/z`; lịch thông báo S15; Cài đặt Telegram).
- 2026-12-05: M5b merge (PR #7). Bắt đầu M5c.
- 2026-12-05: M5b code xong trên `m5b-streak` (streak + vé 有給 + kỳ nghỉ, Ryū-chan, cấp bậc, danh hiệu ẩn, thẻ tem tháng, màn chúc mừng cuối phiên).
- 2026-12-05: M5 merge (PR #6). Bắt đầu M5b.
- 2026-12-04: M5 code xong trên `m5-listening-stats-tests` (Tatoeba, tốc độ TTS, Stats + Mẹo hôm nay, test kanji + quiz cuối buổi với nhiễu sinh theo luật, màn test/kết quả, e2e).
- 2026-12-03: M4 merge (PR #4), `dev.sh` merge (PR #5). Bắt đầu M5. Long chốt: câu ví dụ lấy từ Tatoeba; test kanji hỏi trên từ đã học chứa kanji (specs S10.2).
- 2026-12-03: M4 code xong trên branch `m4-core-ui` (design tokens + font tự host, component học, phiên Review/quiz Lesson bằng bàn phím, Dashboard, Lesson, Item/Rule detail, Settings, e2e Playwright). M3 merge (PR #3).
- 2026-12-03: M3 code xong trên branch `m3-srs-core` (answer-checker, FSRS, mở khóa, sinh thẻ, chia lô lesson, API học + dashboard + độ phủ). M2 merge (PR #2).
- 2026-12-03: M2 code xong trên branch `m2-content-pipeline` (schema DB, validate YAML, tải nguồn, build `content.db` N5, từ điển + FTS5, syllabus N5, ID snapshot, `db:backup`).
- 2026-12-03: M1 xong (PR #1 merge). Bắt đầu M2; Long bảo "làm M2" → dùng mặc định danh sách JLPT tanos (bản CSV/JSON của Bluskyo/JLPT_Vocabulary).
- 2026-12-03: M1 code xong trên branch `m1-scaffold` (monorepo pnpm, `@nihongo/shared` getStudyDay, API Hono + PIN, web Vite/React/Tailwind/shadcn, CI).
- 2026-12-03: Đồng bộ tài liệu sau khi đọc soát. Long chốt: giới hạn học mới theo **thẻ**/ngày; từ có nghĩa tiếng Việt chưa duyệt vẫn học được (dùng tiếng Anh); test sai → chỉ thẻ tương ứng dạng câu. specs thêm S1.4, S3.6, S4.7, S5.1–S5.3, S8.2–S8.3, S10.1, S13–S15; skill FE/BE, architecture, business, brse-competency sửa cho khớp. Thêm quy trình bàn giao giữa account (`HANDOFF.md`, CLAUDE.md, hook SessionStart).
- 2026-12-03: Dùng bộ sticker Ryū-chan do Long thiết kế (`design/stickers/`), huy hiệu vẽ bằng code.
- 2026-12-03: Theo review của Long: thêm `docs/specs.md` (S1–S12), `docs/test-cases/`, `content/_examples/`, luật agent trong CLAUDE.md (ranh giới milestone, chống bịa dữ liệu, file cấm); viết lại roadmap với "Xong khi"/"Không làm" cho mọi milestone, dời bảng `tests` sang M5 và checklist độ phủ sang M2.
- 2026-12-02: Đổi máy dev chính sang macOS.
- 2026-12-02: Thêm Telegram bot (business.md 8.1c), R15–R17, ADR 009.
- 2026-12-02: Tự review trước M1: schema user.db cho test/streak/speaking/read-aloud/shadowing/real-talk, API, ID `rad:`, FSRS cho test và "Tôi đúng", 2 pha phím tắt.
- 2026-12-02: Thêm `docs/design.md` + mockup; phần thưởng streak Ryū-chan.
- 2026-12-01: Chốt business, kiến trúc, khung năng lực BrSE, khung giáo trình (Minna/Shinkanzen), luyện nói với AI, culture, kiểm tra định kỳ.
