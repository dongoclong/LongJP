# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** chen ngang M7 – **làm mới giao diện toàn app** (Long yêu cầu 2026-12-23). PR #20 `m7-it-vocab` đã merge.
- **Branch:** `m7-ui-refresh-2` (PR #23 `m7-ui-refresh` đã merge 2026-12-23: S20 thẻ học dễ đọc, ADR 012 Gemini, nghĩa Việt nháp N5–N3, sửa build override/cách viết trên thẻ)
- **U1 (xong 2026-12-23):** canvas mockup https://claude.ai/artifact/AvAbGd2SoNrYBV8DRvRcVc (chỉ chủ tài khoản mở được). A = 藍 Ai tươi (giữ chàm + vở, thêm màu theo kỹ năng), B = 桜×抹茶 pastel ấm bo tròn, C = 夜 Yoru nền tối màu nổi. Mỗi hướng: Dashboard desktop + Ôn trên điện thoại (bấm Play để thử).
  - **Long chốt 2026-12-23: bố cục A + màu B** → vẽ hàng "D" trên canvas (Dashboard desktop + mobile, Ôn mobile) cho Long duyệt. Dark mode: Long chưa trả lời → tạm giữ như design.md (theo hệ điều hành, có bản tối).
  - **Long duyệt bản D ("ok") 2026-12-23**; dark mode không trả lời → giữ theo hệ điều hành. Long bảo vẽ lại các tab khác trong menu (Ôn, Học, Nói, Đọc, Viết, Thống kê, Đào từ, Cài đặt) theo bản D → hàng E/F trên canvas, giữ nguyên nội dung/chức năng hiện có. **Đã vẽ xong 8 tab, chờ Long xem.** Mỗi tab có màu riêng ở nav + điểm nhấn: Hôm nay/Học/Viết matcha, Nói hồng, Đọc tím oải hương, Thống kê vàng bơ, Đào từ xanh trời, Cài đặt trung tính. Trang trống dùng sticker `ryu-sleeping`.
  - Long hỏi 2026-12-23 phần "thao tác mượt" có áp dụng không → **có, áp dụng cho bản D**: (1) tải trước dữ liệu trang khi rê chuột/focus link nav (`queryClient.prefetchQuery`) – chưa có; (2) skeleton đúng kích thước thay "đang tải" – chưa có; (3) chuyển câu mờ + trượt 8px và dấu ○ tự vẽ – **đã có** (`question-in`, `draw-mark`), giữ nguyên; (4) nav trái cao hết trang (sticky) – sửa ở U3; (5) mobile: nút chính to, ô nhập dính trên bàn phím – làm ở U4.
  - **Long đồng ý 5 ý "dễ học hơn" 2026-12-23** ("5 ý oke, triển khai đi") → ghi `docs/specs.md` S20: (1) Hán Việt từng chữ trên thẻ từ vựng, (2) câu ví dụ Tatoeba (ưu tiên có tiếng Việt), (3) sắp lại thẻ + nghĩa EN gọn, (4) Dashboard số to = cỡ lô, (5) dòng "Chờ duyệt" trên Dashboard. Câu "đặt API key để AI dịch nháp nghĩa Việt" Long chưa trả lời.
- **Bước đang làm:** U5b – mobile: ô trả lời + nút chính dính trên bàn phím (`components/session/StudySession.tsx`, `AnswerInput.tsx`), thẻ tiến độ chỉ cấp hiện tại trên mobile; rồi e2e + checklist design §12. U5a xong 2026-12-23 (`app/prefetch.ts` tải trước khi rê/focus nav, `DetailSkeleton`/SkeletonGroup thay khoảng trống, `.page-in` mờ dần 180ms). U4c các tab (khối đầu trang PageHead + tab con dạng viên) xong 2026-12-23. U4b Ôn/Học xong 2026-12-23. U4a Dashboard xong 2026-12-23. U3 xong 2026-12-23 (token mới trong `tokens.css`/`index.css`, màu theo tab qua `data-tone` trong `AppLayout`, nav 96px, Button có gờ, Panel/Pill/Progress/Skeleton trong `components/common`; đã chụp màn hình light/dark/mobile). U2 xong 2026-12-23 (`docs/design.md` viết lại theo bản D: bảng màu Washi + 5 vị Matcha/Sakura/Fuji/Kihada/Sora, màu theo tab, bo 14/20/24, bóng mềm, nút có gờ, nav 96px dính cao hết trang; màu tối là agent đề xuất, chờ Long xem).
- **Bước tiếp theo:** U5 – (1) prefetch khi rê/focus link nav; (2) dùng Skeleton thay khoảng trống lúc tải; (3) chuyển trang mờ dần 180ms; (4) mobile: ô trả lời + nút chính dính trên bàn phím; (5) e2e + checklist design.md §12, chụp light/dark/375px → báo Long mở PR.

## Kế hoạch của bước/task hiện tại

Long 2026-12-23: "cải thiện design toàn bộ web – thao tác mượt, màn hình đẹp có màu sắc, giao diện đẹp hơn hiện tại". Mâu thuẫn với `docs/design.md` §1 (hướng "yên tĩnh, gần như không màu") → vẽ phương án để Long chọn trước, rồi mới sửa design.md.

Hiện trạng (chụp 2026-12-23): gần như chỉ trắng/xám; nav trái chỉ cao 100vh (trang dài bị hở); mobile tiêu đề Dashboard gãy dòng ("0 / 日"), khung test kanji chật; thẻ Lesson nghĩa tiếng Anh to ngang chữ học.

- [x] L1 API: `vocab.kanjiHanViet` + `vocab.examples` trong item detail (S20 ý 1–2) + test
- [x] L2 Web thẻ học: thứ tự mới, chip Hán Việt, câu ví dụ + nghe, nghĩa EN 3 nghĩa + "xem thêm", chip EN, "Cách viết khác" thu gọn (S20 ý 1–3)
- [x] L3 Web
- [x] L4 Hán Việt cho kanji ngoài bộ học: cột mới `kanji_ref.han_viet` (Unihan, build) → **cần `pnpm content:build`**; content.db cũ vẫn chạy (chỉ thiếu chip của chữ ngoài bộ học) Dashboard: số to = cỡ lô, dòng "Chờ duyệt" (S20 ý 4–5)
- [x] U1 Canvas: 3 hướng màu (Dashboard + Review/Lesson + Giáo trình, desktop + mobile) → Long chọn
- [x] U2 `docs/design.md`: token màu/thành phần mới theo hướng đã chọn (+ cập nhật mockup cũ)
- [x] U3 Code: `styles/tokens.css`, khung app (nav), component chung
- [x] U4 Code: từng nhóm màn (Dashboard, Giáo trình, Lesson/Review, Đọc/Viết/Nói, Thống kê/Streak/Cài đặt)
- [ ] U5 Độ mượt: chuyển trang, skeleton, prefetch; e2e + checklist design.md §12; Long mở PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #23 (`m7-ui-refresh`).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** 2026-12-20 trên macOS, nhánh `m6b-brse-gaps`: lint/typecheck xanh, 368 test (shared 68, db 12, web 42, api 186, scripts 60), e2e 8 luồng xanh, `content:validate` 26 file, `content:build` (12 ID `rd:` mới chờ duyệt). Sau khi pull nhánh này chạy `pnpm db:migrate` (migration 0004: `reading_cards`, `reading_attempts`) và `pnpm content:build`.

## Đang chờ Long

- Sau khi pull `m7-ui-refresh`: `pnpm content:build` (cột `kanji_ref.han_viet` cho chip Hán Việt của kanji ngoài bộ học; content.db cũ vẫn chạy, chỉ thiếu chip đó).
- **Duyệt nghĩa Việt nháp N5 (653) + N4 (620) + N3 (1638)** (`content/overrides/meanings-vi/n5|n4|n3.yaml`, Claude soạn trong phiên chat 2026-12-23, đã sửa theo góp ý Long cùng ngày: 以下/以上, 部長/課長, 障害, bỏ nghĩa hiếm…): Cài đặt → Duyệt nghĩa tiếng Việt → commit file + `pnpm content:build`. 23 từ kana ghép nhầm mục JMdict để trống (roadmap Đề xuất). Bảng xem nhanh để đánh dấu từ sai rồi dán lại cho Claude: https://claude.ai/artifact/HDHKS2PKtPxDtgcb9RrkhS (chỉ chủ tài khoản mở được).
- **Long chốt 2026-12-23 (ADR 012):** dịch nháp nghĩa Việt dùng **Gemini**, AI trong app vẫn Anthropic → đã code (`scripts/lib/gemini.ts`, `--provider`). Long: lấy key ở Google AI Studio → `.env` `GEMINI_API_KEY=...` → `pnpm content:draft-vi -- --level N5 --limit 100` (xem ước tính) → thêm `--yes` → duyệt ở Cài đặt → Duyệt nghĩa tiếng Việt → commit `content/overrides/meanings-vi/n5.yaml` + `pnpm content:build`. **Chưa thử với Gemini thật** (máy này không có key); model mặc định `gemini-flash-latest` – lỗi 404 model thì đặt `GEMINI_MODEL`.
- Duyệt nháp bằng **Cài đặt → Duyệt nội dung** (thay cho sửa YAML tay): xong thì commit `content/**` + `pnpm content:build` (bài đọc `rd:` mới → `--accept-ids`).
- Kích hoạt **Azure for Students** (Partner offers trong GitHub Education) rồi tạo máy ảo theo `docs/deploy.md` (khi D2 xong).
- Duyệt đề dịch Nhật → Việt nháp `content/exercises/translate-ja.yaml` (8 đoạn: tiếng Nhật, bản dịch mẫu, thuật ngữ) → `reviewed: true` mới hiện ở Luyện viết. 978 câu Tatoeba Nhật → Việt dùng được ngay.
- Duyệt bài đọc nháp `content/passages/{n5,n4}.yaml` (12 bài) → `reviewed: true` thì mới hiện ở màn Đọc hiểu; 12 ID `rd:` mới **chưa** `--accept-ids` (chờ Long duyệt).
- Duyệt 37 mẫu câu BrSE nháp (`content/phrases/brse.yaml`, tab **Mẫu câu** ở màn Duyệt nội dung) – duyệt xong mới thành thẻ học; 37 ID `p:` mới chờ `--accept-ids`. Thêm 34 từ IT (`v:`, dữ liệu JMdict) – tổng 83 ID mới; `--accept-ids` khi Long duyệt xong bài đọc/mẫu câu.
- Duyệt nháp: `content/grammar/n5.yaml` (124 điểm), `content/grammar/n4.yaml` (86 điểm), `content/rules/n5.yaml` (18 mẹo; bài của mẹo ở `rules:` trong `content/curriculum/n5.yaml`) → đổi `reviewed: true` (từng điểm + từng câu hỏi). Chưa duyệt thì không vào Lesson. ID đã ghi vào snapshot (Long đồng ý `--accept-ids` 228 ID ngày 2026-12-07) – sau này đổi/xóa ID phải qua migration (S6).
- Duyệt nháp đề luyện viết: `content/exercises/register.yaml` (12), `email.yaml` (6), `roleplay.yaml` (5) → `reviewed: true` → `pnpm content:build`. Chưa duyệt thì màn Luyện viết chỉ có 978 đề dịch Tatoeba.
- (Tuỳ chọn) đặt `ANTHROPIC_API_KEY` + `AI_ENABLED=true` để thử "Giải thích câu" thật.
- Tạo bot Telegram + điền `TELEGRAM_*` trong `.env` để thử thật (README).
- Xác nhận `HankoStamp` dùng ảnh sticker hay vẽ code (roadmap "Đề xuất" M5b). Không chặn.
- Mục "Đề xuất" mới của M5 trong `docs/roadmap.md` (UI cho tham số test kanji, nút "Thêm vào hàng ôn" của Mẹo hôm nay, biểu đồ xu hướng). Không chặn.
- Mục "Đề xuất" trong `docs/roadmap.md` (quota 30 vs lô 20 thẻ, Hán Việt Nôm 年/二, các mục M2/M4). Không chặn.

## Ghi chú bàn giao (chưa có trong docs)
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

- 2026-12-20 · M6b phần 1 code xong trên `m6b-brse-gaps` (G1 ngữ pháp N4, G2 Đọc hiểu, G3 dịch Nhật → Việt, G8a Shadowing, G8c Real-talk; macOS). Long chốt G8 + G4–G6 (specs S18). Dừng ở: chờ Long mở PR, duyệt nháp.
- 2026-12-07 · M6 phần 2 merge (PR #11). Long chốt G1–G3 (specs S18). Bắt đầu M6b trên `m6b-brse-gaps`.
- 2026-12-07 · M6 phần 2 code xong trên `m6-2-writing-ai` (W0–W8, Windows). Dừng ở: chờ Long mở PR; duyệt `content/exercises/*.yaml`; thử AI thật khi có key.
- 2026-12-07 · M6.5 code xong trên `m65-curriculum` (K0–K7, Windows). Dừng ở: chờ Long mở PR, duyệt ngữ pháp/mẹo N5 nháp, `--accept-ids`.
- 2026-12-05 · M6 phần 1 merge (PR #9). Long xem UI, chốt giáo trình theo bài + dữ liệu N5–N3 (specs S17) → M6.5 trên `m65-curriculum`.
- 2026-12-05 · M6 phần 1 code xong trên `m6-1-mining-ai-core` (H0–H6). Dừng ở: chờ Long mở PR + merge.
- 2026-12-05 · M5c merge (PR #8). Long chốt 3 câu M6 (nguồn đề, model, chia 2 PR). Bắt đầu M6 phần 1 trên `m6-1-mining-ai-core`.
- 2026-12-05 · M5c code xong trên `m5c-telegram` (G0–G6). Dừng ở: chờ Long mở PR + merge, tạo bot thật.
- 2026-12-05 · M5b merge (PR #7), kiểm tra trên main xanh. Bắt đầu M5c trên `m5c-telegram`.
- 2026-12-05 · M5b code xong trên `m5b-streak` (F0–F5). Dừng ở: chờ Long mở PR + merge.
