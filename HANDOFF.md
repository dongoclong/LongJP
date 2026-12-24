# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** duyệt nội dung nháp (chốt M7) → rồi **M9 – Hoàn thiện**. M8 đã merge (PR #27, 2026-12-24).
- **Long giao 2026-12-24:** "bạn đứng làm giáo viên tiếng nhật rồi xem sửa xong tự duyệt => sau đó làm M9 đi" → Claude **được phép** soát, sửa và đặt `reviewed: true` thay Long cho nội dung `ai-draft` hiện có (giữ `source: ai-draft`; đầu file ghi "Claude duyệt thay Long 2026-12-24"). Phải **đọc từng mục**, mục nào không chắc thì để `false` và liệt kê cho Long.
- **Branch:** `m9-finish` – một PR, mỗi file/mục một commit.
- **Bước đang làm:** E6 kiểm tra toàn bộ (lint, typecheck, test, e2e), xem màn Duyệt với nội dung N2, cập nhật roadmap, mô tả PR.
- **Bước tiếp theo:** Long mở PR `m9-finish` → `main`; duyệt nội dung nháp mới (mục "Đang chờ Long"). Long nhắc lại 2026-12-24: "ko cần tôi acpt, cứ auto chủ động làm" → không dừng xin xác nhận từng bước.

## Kế hoạch của bước/task hiện tại

Duyệt nội dung (D1–D7) **xong 2026-12-24**: mọi file `content/` ngoài `curriculum/` đã `reviewed: true`. Sửa ~150 chỗ. Đề N4 đầy đủ ghép được, 0 thiếu.

M9 (branch `m9-finish`, một PR, mỗi mục một commit):
- [x] E1 Từ kana ghép nhầm mục JMdict (~23) + dòng list bị lỗi chữ (お金持ち, 素晴らしい, やっぱり…)
- [x] E2 Thi thử: ngày thi, nhắc đề rút gọn trên Dashboard, đồng hồ từng phần
- [x] E3 Mục nhỏ: xu hướng điểm test, tham số test kanji, truyện văn hóa chưa đọc (migration mới), "Học nhóm này" cho từ BrSE
- [x] E4 Read-aloud 3 cấp (specs S21); 8 đề cấp 3 `content/exercises/present.yaml` chờ duyệt
- [x] E5 Ngân hàng câu hỏi: N5 62 câu, N3 82, N2 84 + 23 bài đọc mới (có 情報検索 ở cả 3 cấp) – `ai-draft`, `reviewed: false`. Thử trên bản sao đã đặt `reviewed`: đề đầy đủ và rút gọn N5–N2 đều ghép được. Validator chặn lời giải ghi "câu 2" (đề xáo lựa chọn); đã sửa 4 lời giải N4
- [ ] E6 lint/typecheck/test/e2e, docs, mô tả PR
- [x] E7a **Dữ liệu N2** (kanji 367, từ 1740, ngữ pháp 127, giáo trình 28 bài, nghĩa Việt nháp 1738 – mọi thứ Claude soạn đều `reviewed: false`; câu hỏi N2 làm cùng E5) ** (Long yêu cầu trong chat 2026-12-24: "làm luôn dữ liệu N2 được ko? theo hệ thống này?") – theo đúng hệ thống N5–N3: kanji/từ từ `content/lists/n2-*` + JMdict, syllabus, giáo trình, nghĩa Việt, ngữ pháp, câu hỏi. Làm sau E1 (dùng chung `aliases.tsv`).

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #26 (`m7-content`).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** 2026-12-24 trên Windows, nhánh `m8-ui-polish`: lint/typecheck xanh, 459 test (shared 72, db 12, web 76, api 217, scripts 82), e2e 9 luồng xanh. M8 không có migration mới; `/api/dashboard` thêm `reviews.doneToday`, câu hỏi thêm `level`, `speech`. Lần khởi động đầu sau P7: thẻ `vocab-reading` của từ chỉ có kana bị `suspended`, thẻ nghe được tạo thêm (tính vào quota thẻ mới). `golden.test.ts` chạy ca nghe chép với `inputMode: 'ime'` như app (file YAML không đổi). Chưa thử: macOS, điện thoại thật, IME thật.

## Đang chờ Long

- **Duyệt nháp M7 `m7-content` (agent soạn 2026-12-23):** mẹo `content/rules/n4.yaml` (11) + `n3.yaml` (12); **ngữ pháp N3** `content/grammar/n3.yaml` (120 điểm); mẫu câu tình huống N3 `content/phrases/usage-n3.yaml` (120); BrSE phần 2 `content/phrases/brse-2.yaml` (40) + 6 đề email mới trong `content/exercises/email.yaml`; 19 truyện văn hóa `content/culture/stories.yaml` (tab Văn hóa); 82 câu hỏi JLPT N4 `content/questions/n4-*.yaml` (tab Câu hỏi JLPT – không cần --accept-ids). Duyệt ở Cài đặt → Duyệt nội dung. Đặt `complete: true` trong `content/syllabus/n4|n3.yaml` khi thấy khung ngữ pháp đủ (S19 d). ID mới chưa `--accept-ids` (473 tính cả usage N5/N4).
- **Duyệt 210 mẫu câu "dùng ngữ pháp trong tình huống"** (`content/phrases/usage-n5.yaml` 124, `usage-n4.yaml` 86 – agent soạn 2026-12-23): Cài đặt → Duyệt nội dung → tab **Mẫu câu** (ID `p:use-…`). Xem câu có tự nhiên, đúng mẫu, đúng văn phong không. Bấm duyệt = đồng ý ghi ID → commit + `pnpm content:build --accept-ids`. Mẫu câu chỉ học được khi điểm ngữ pháp của nó cũng đã duyệt.
- **Duyệt nghĩa Việt nháp N5 (653) + N4 (620) + N3 (1638)** (`content/overrides/meanings-vi/n5|n4|n3.yaml`, Claude soạn trong phiên chat 2026-12-23, đã sửa theo góp ý Long cùng ngày: 以下/以上, 部長/課長, 障害, bỏ nghĩa hiếm…): Cài đặt → Duyệt nghĩa tiếng Việt → commit file + `pnpm content:build`. 23 từ kana ghép nhầm mục JMdict để trống (roadmap Đề xuất). Bảng xem nhanh để đánh dấu từ sai rồi dán lại cho Claude: https://claude.ai/artifact/HDHKS2PKtPxDtgcb9RrkhS (chỉ chủ tài khoản mở được).
- **Long chốt 2026-12-23 (ADR 012):** dịch nháp nghĩa Việt dùng **Gemini**, AI trong app vẫn Anthropic → đã code (`scripts/lib/gemini.ts`, `--provider`). Long: lấy key ở Google AI Studio → `.env` `GEMINI_API_KEY=...` → `pnpm content:draft-vi -- --level N5 --limit 100` (xem ước tính) → thêm `--yes` → duyệt ở Cài đặt → Duyệt nghĩa tiếng Việt → commit `content/overrides/meanings-vi/n5.yaml` + `pnpm content:build`. **Chưa thử với Gemini thật** (máy này không có key); model mặc định `gemini-flash-latest` – lỗi 404 model thì đặt `GEMINI_MODEL`.
- Duyệt nháp bằng **Cài đặt → Duyệt nội dung** (thay cho sửa YAML tay): xong thì commit `content/**` + `pnpm content:build` (bài đọc `rd:` mới → `--accept-ids`).
- Kích hoạt **Azure for Students** (Partner offers trong GitHub Education) rồi tạo máy ảo theo `docs/deploy.md` (khi D2 xong).
- Duyệt đề dịch Nhật → Việt nháp `content/exercises/translate-ja.yaml` (8 đoạn: tiếng Nhật, bản dịch mẫu, thuật ngữ) → `reviewed: true` mới hiện ở Luyện viết. 978 câu Tatoeba Nhật → Việt dùng được ngay.
- Duyệt bài đọc nháp `content/passages/{n5,n4}.yaml` (12 bài) → `reviewed: true` thì mới hiện ở màn Đọc hiểu.
- Duyệt 37 mẫu câu BrSE nháp (`content/phrases/brse.yaml`, tab **Mẫu câu** ở màn Duyệt nội dung) – duyệt xong mới thành thẻ học. 83 ID mới (37 `p:`, 12 `rd:`, 34 từ IT) đã `--accept-ids` 2026-12-23 (Long cho làm).
- Duyệt nháp: `content/grammar/n5.yaml` (124 điểm), `content/grammar/n4.yaml` (86 điểm), `content/rules/n5.yaml` (18 mẹo; bài của mẹo ở `rules:` trong `content/curriculum/n5.yaml`) → đổi `reviewed: true` (từng điểm + từng câu hỏi). Chưa duyệt thì không vào Lesson. ID đã ghi vào snapshot (Long đồng ý `--accept-ids` 228 ID ngày 2026-12-07) – sau này đổi/xóa ID phải qua migration (S6).
- Duyệt nháp đề luyện viết: `content/exercises/register.yaml` (12), `email.yaml` (6), `roleplay.yaml` (5) → `reviewed: true` → `pnpm content:build`. Chưa duyệt thì màn Luyện viết chỉ có 978 đề dịch Tatoeba.
- (Tuỳ chọn) đặt `ANTHROPIC_API_KEY` + `AI_ENABLED=true` để thử "Giải thích câu" thật.
- Tạo bot Telegram + điền `TELEGRAM_*` trong `.env` để thử thật (README).
- Xác nhận `HankoStamp` dùng ảnh sticker hay vẽ code (roadmap "Đề xuất" M5b). Không chặn.
- Mục "Đề xuất" mới của M5 trong `docs/roadmap.md` (UI cho tham số test kanji, nút "Thêm vào hàng ôn" của Mẹo hôm nay, biểu đồ xu hướng). Không chặn.
- Mục "Đề xuất" trong `docs/roadmap.md` (quota 30 vs lô 20 thẻ, Hán Việt Nôm 年/二, các mục M2/M4). Không chặn.

## Ghi chú bàn giao (chưa có trong docs)
- e2e chạy song song: mỗi nhóm cần `E2E_PORT` **và** `TEMP`/`TMP` riêng (server e2e dùng chung thư mục tạm `nihongo-app-e2e`); `tests.spec.ts` phải cùng nhóm và sau `review.spec.ts` (cần kanji đã học ở đó).
- Long 2026-12-23: "tự động làm tiếp, không cần confirm, làm liên tục" → agent làm hết U5 không dừng hỏi từng bước; đã chạy `pnpm content:build --accept-ids` (83 ID mới: 37 `p:`, 12 `rd:` nháp AI, 34 từ IT import; không ID nào mất). Vẫn giữ: chỉ Long đổi `reviewed: true` (duyệt nghĩa, màu tối), xong U5 dừng báo Long mở PR.

- 2026-12-23: nhánh `m7-vi-meanings` (phiên khác, 2026-12-20, dịch N5+N4 song song, chưa xong N3, chưa từ nào duyệt) bị thay bằng `m7-ui-refresh` – đã lấy sang phần mkdir + ghi chú specs; PR của nhánh đó nên **đóng, không merge** (sẽ conflict cả `meanings-vi/*.yaml`).
- 2026-12-23: build gắn override nghĩa Việt của từ trong danh sách JLPT vào đúng entry mà danh sách đã chọn (từ kana như はい khớp nhiều entry – trước đó `pnpm content:build` lỗi 126 dòng sau khi thêm nháp N5–N3), và thẻ hiện cách viết common của JMdict (明い → 明るい, 散歩【さんぽする】 → 散歩【さんぽ】; 29 từ, ID không đổi) – `displayForm` trong `scripts/build/vocab.ts`, ghi ở architecture.md.
- Long bổ sung business.md nguyên tắc 8 "Học để giao tiếp, giao tiếp phải chuẩn ngữ pháp" (2026-12-20) – mọi tính năng mới nên ưu tiên bài "nói/viết câu đúng trong tình huống" hơn trắc nghiệm.

- Câu cá nhân `u:` có câu đúng nằm **đầu hàng Học mới** (S13, cũ nhất trước) – e2e dùng chung server nên `speaking.spec.ts` (tạo câu) phải chạy sau `mining.spec.ts` (kiểm tra đầu hàng). Đừng seed `u:` trong `e2e-server.ts`.

- e2e: phím tắt gắn trong `useEffect` sau khi render → bấm phím ngay sau `goto`/đổi màn có thể bị mất. Chờ một phần tử của màn mới (heading, nút) trước khi bấm, hoặc `expect(...).toPass()` bấm tới khi thấy hiệu lực (xem `e2e/reading.spec.ts`).

- M6.2 W3: migration `0003_user_db.sql` = `exercise_cards` (FSRS riêng của đề) + `exercise_attempts` (bài làm, `mode` ai/self, `status` open/retry/done, `turns` của nhập vai). `AiProvider` thêm `gradeWriting`, `roleplayReply`, `reviewRoleplay` (JSON zod trong `packages/shared/src/schemas/ai.ts`). Test dùng `test-support/fake-ai.ts`.
- M6.2 W2: `content/exercises/{register,email,roleplay}.yaml` = 12 + 6 + 5 đề nháp (ai-draft, chờ Long duyệt; tên người/công ty giả định). Đề chưa duyệt vẫn vào content.db với `reviewed: false` – service phải lọc (S8.2).
- M6.2 W1: máy khác cần `pnpm content:download` để lấy 2 file Tatoeba mới (`vie_sentences`, `jpn-vie_links`); thiếu thì build chỉ cảnh báo, không có đề dịch. Bảng content.db `exercises` (không phải item, không vào ID snapshot) – `scripts/build/exercises.ts`.
- K5: `content/rules/n5.yaml` = 18 mẹo nháp (6 Hán Việt → On, 6 bộ thủ chỉ nghĩa, 熟字訓, ngày trong tháng, katakana, danh từ Hán + する, っ, On/Kun). `match` → `scripts/build/rule-match.ts` (thành viên + ngoại lệ tự tìm, vd 幸 町 頂 là ngoại lệ của -nh → イ). KRADFILE viết 亻 là `化`, 氵 là `汁`. Ghi chú ví dụ chép từ content.db. Bài của mẹo = bài N5 sớm nhất có thành viên (Bài 1 có 6 mẹo – Long có thể dời). Mẹo bộ thủ 氵 辶 扌 糸 宀 bắt đầu từ N4 → để K mẹo N4. Bỏ mẹo trợ từ đếm vì `ctr` của JMdict nhiễu (駅, 山…) – cần danh sách tay khi làm. Màn bài: mục đã build mà chưa duyệt hiện "nháp – chờ duyệt", chưa build hiện "chờ nội dung".
- K4 (`content/grammar/n5.yaml`): đã chạy mọi `accepted` qua `checkAnswer` → đúng, mọi `nearMiss` → gần đúng. Mỗi điểm ngữ pháp = giải thích + 1–2 ví dụ (có văn phong) + 1–2 câu điền chỗ trống (`accepted`, `nearMiss`, `contrastWith` cho cặp dễ nhầm); tất cả `ai-draft`, `reviewed: false`. Build vẫn đưa ngữ pháp chưa duyệt vào content.db (bị chặn khỏi Lesson theo S8.2); ID đã `--accept-ids` 2026-12-07.

- K6 (web): `features/curriculum/` – `/curriculum?level=` (danh sách bài, phím 1–3 đổi cấp, ↑↓ chọn, Enter mở / bài đang dở) và `/curriculum/:id` (mục theo nhóm, "Học bài này" = `/lesson?lesson=<id>`, "Học vượt" trên mục 🔒, ← → bài trước/sau, Esc về danh sách). Nav "Học" (`g l`) giờ mở Giáo trình; Dashboard vẫn "Học mới" theo hàng đợi. `keyboard.ts`: `pressFocused` – Enter là phím tắt trang nhưng trên link/nút đang focus vẫn bấm đúng link/nút đó (vì `useHotkeys` chặn default). API mới `POST /api/items/:id/unlock`.

- K3: 330 điểm ngữ pháp (N5 124, N4 86, N3 120) – tên + thứ tự trong `content/curriculum/*.yaml`, cũng ghi vào `content/syllabus/*.yaml` (`grammar:`) để tính độ phủ; chưa có nội dung → "chờ" trong bài.
- K2: `content/curriculum/<cấp>.yaml` (zod `curriculumSchema`), `pnpm --filter @nihongo/scripts run generate-curriculum <N5|N4|N3>` chỉ thay kanji/vocab (giữ title/grammar/rules). Build: bảng `lessons`, `lesson_items` (không phải item, không vào snapshot); sort_key item trong bài = `<cấp>-L<bài>-<loại>-…`, item cùng cấp ngoài bài = `<cấp>-Z-…`. API `GET /api/curriculum?level=`, `/api/curriculum/lessons/:id`, `GET /api/lessons/next?lesson=l:n5-03`; lô Lesson không vượt qua ranh giới bài.
- K1: content.db N5+N4+N3 = 612 kanji, 2934 từ, 12 290 câu Tatoeba (~150 MB). `generate-syllabus` lấy cách đọc từ JMdict khi dòng danh sách thiếu (vd 賛成). 22 dòng list không tra được (nguồn cắt chữ: お目に掛, 素晴らし…) – roadmap Đề xuất.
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

- 2026-12-24 · M8 đánh bóng UI/UX code xong trên `m8-ui-polish` (P1–P6, Windows; P6 = dùng thử như người học rồi sửa); M9 hoãn. Dừng ở: chờ Long xem và mở PR.
- 2026-12-23 · M7 phần còn lại xong trên `m7-content` (B1–B8, Windows): mẫu câu trong bài, Nói với AI, mẹo N4/N3, ngữ pháp N3, BrSE, Culture, 82 câu hỏi JLPT N4, thi thử `/mock`. Dừng ở: chờ Long mở PR, duyệt nháp (câu hỏi JLPT trước).
- 2026-12-23 · UI refresh 桜×抹茶 merge (PR #23, #24; Windows). M7 (a) "dùng ngữ pháp trong tình huống" xong trên `m7-grammar-usage`: build xếp mẫu câu vào bài, 210 mẫu câu nháp. Dừng ở: chờ Long mở PR, duyệt mẫu câu.
- 2026-12-20 · M6b phần 1 code xong trên `m6b-brse-gaps` (G1 ngữ pháp N4, G2 Đọc hiểu, G3 dịch Nhật → Việt, G8a Shadowing, G8c Real-talk; macOS). Long chốt G8 + G4–G6 (specs S18). Dừng ở: chờ Long mở PR, duyệt nháp.
- 2026-12-07 · M6 phần 2 merge (PR #11). Long chốt G1–G3 (specs S18). Bắt đầu M6b trên `m6b-brse-gaps`.
- 2026-12-07 · M6 phần 2 code xong trên `m6-2-writing-ai` (W0–W8, Windows). Dừng ở: chờ Long mở PR; duyệt `content/exercises/*.yaml`; thử AI thật khi có key.
- 2026-12-07 · M6.5 code xong trên `m65-curriculum` (K0–K7, Windows). Dừng ở: chờ Long mở PR, duyệt ngữ pháp/mẹo N5 nháp, `--accept-ids`.
- 2026-12-05 · M6 phần 1 merge (PR #9). Long xem UI, chốt giáo trình theo bài + dữ liệu N5–N3 (specs S17) → M6.5 trên `m65-curriculum`.
- 2026-12-05 · M6 phần 1 code xong trên `m6-1-mining-ai-core` (H0–H6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-05 · M5c merge (PR #8). Long chốt 3 câu M6 (nguồn đề, model, chia 2 PR). Bắt đầu M6 phần 1 trên `m6-1-mining-ai-core`.
