# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M2 – DB + content pipeline (N5)** (Long yêu cầu 2026-12-03, sau khi merge M1)
- **Branch:** `m2-content-pipeline`
- **Bước đang làm:** không – M2 code xong, mọi kiểm tra local xanh.
- **Bước tiếp theo:** chờ Long mở PR `m2-content-pipeline` → `main`, xem CI, merge. **Không tự sang M3.**

## Kế hoạch của bước/task hiện tại

M2 theo `docs/roadmap.md`. Mỗi bước xong → test → commit + push.
Quyết định: danh sách JLPT = tanos qua `Bluskyo/JLPT_Vocabulary` (`data/{vocab,kanji}/parsedData/n<k>_*.csv`, ghim theo commit SHA). Nguồn từ điển = `scriptin/jmdict-simplified` bản `.json.zip` (jmdict-eng, kanjidic2-en, kradfile) + `Unihan.zip` (unicode.org). Giai đoạn M2 chỉ **build item** cho N5; `content/lists/` có đủ N5–N1 để gắn cấp cho từ điển (S8.3).

- [x] B1 `constants.ts` (JlptLevel, Track, Register, Skill, ItemType, RuleType, CardType, ErrorType) + zod schema cho mọi loại YAML trong `content/_examples/` + `scripts/validate-content.ts` + test
- [x] B2 `packages/db`: Drizzle schema `content.db` (4.4) + `user.db` (4.5), drizzle-kit, migration đầu user.db, `content-sql/schema.sql`, `client.ts`, `db:generate`/`db:migrate`
- [x] B3 ~~`scripts/download-sources.ts` + `content/sources.lock.json`~~ (đã xong sớm, sha256 đã ghi); `scripts/import-jlpt-lists.ts` → `content/lists/n{1..5}-kanji.txt`, `n{1..5}-vocab.tsv`
- [x] B4 `scripts/build-content.ts` phần từ điển: `dict_entries`, `dict_forms`, FTS5 trigram, cấp JLPT N5–N1; hàm tra từ + test (1 ký tự, 2 ký tự, romaji)
- [x] B5 build item: kanji (KANJIDIC2 + KRADFILE + Hán Việt Unihan qua biến thể), vocab (form+reading → ent_seq), `requires` vocab → kanji; overrides + cổng `reviewed` (S8.2); YAML tự soạn (bỏ `_*`)
- [x] B6 Kiểm tra: đồ thị `requires`, `ids.snapshot.txt` (S6), `content/migrations/`; báo cáo thiếu Hán Việt / nghĩa Việt / từ không tra được; test build 2 lần ID không đổi
- [x] B7 `content/syllabus/n5.yaml` (sinh từ list, grammar trống, `complete: false`) + bảng `syllabus`
- [x] B8 `pnpm db:backup`; CI thêm `content:validate`; README + roadmap; mở PR

## Trạng thái code

- **Commit cuối:** xem `git log -1`. `main` = merge PR #1 (M1).
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- `scripts/` giờ là package `@nihongo/scripts` trong workspace (có typecheck + vitest riêng); `@nihongo/shared/content` = zod schema YAML.
- `packages/db`: migration user.db ở `packages/db/migrations/0000_user_db.sql` (**đã commit → không sửa**, đổi schema thì `pnpm db:generate` sinh file mới); `content-sql/schema.sql` sinh lại được. `better-sqlite3` được phép build trong `pnpm-workspace.yaml`.
- `pnpm content:build` hiện ~1 phút (vacuum chiếm phần lớn), `content.db` ~145 MB. Tra tiếng Anh (FTS trên gloss) xếp hạng còn kém – để M6 (Mining).
- **Kiểm tra lần cuối:** M2 local – lint, typecheck, 77 test, build, `content:validate`, `content:build` đều xanh (2026-12-03).

## Đang chờ Long

- Mở PR: https://github.com/dongoclong/LongJP/compare/main...m2-content-pipeline (máy Windows này không có `gh`), chờ CI xanh rồi merge.
- Các mục M2 trong `docs/roadmap.md` → "Đề xuất": 25 từ kana nhiều entry, 16 dòng list không vào syllabus, 11 kanji Hán Việt từ KANJIDIC2. Không chặn M3.

## Ghi chú bàn giao (chưa có trong docs)

- `.gitignore` có `build/` → đã thêm `!scripts/build/` (code build nội dung nằm ở đó; trước đó Biome cũng bỏ qua thư mục này).
- `content/syllabus/n5.yaml` sinh lần đầu bằng `pnpm --filter @nihongo/scripts run generate-syllabus N5` (79 kanji, 662 từ = một dòng mỗi mục JMdict; 16 dòng list không tra được ghi trong comment đầu file). Từ nay sửa tay; generator không ghi đè nếu thiếu `--force`.
- `content/ids.snapshot.txt` tạo lần đầu ở M2 (741 ID N5) bằng `--accept-ids` – mốc gốc; từ nay chỉ cập nhật khi Long đồng ý.
- Thư mục gốc dự án là `nihongo-app-starter/nihongo-app/`. Mở Claude Code **tại thư mục này** để `CLAUDE.md`, skill và hook SessionStart được nạp.
- Máy hiện tại đang dùng là Windows (`D:\LongDN\...`); CLAUDE.md ghi máy chính là macOS – lệnh/script phải chạy được cả hai.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows này: nvm mặc định đang chọn **Node v8.9.4** (có thể Long dùng cho việc khác – agent **không** `nvm use` đổi toàn máy). Node 24.16.0 đã cài sẵn ở `C:\Users\dongoclong\AppData\Local\nvm\v24.16.0`; agent dùng bằng cách thêm vào PATH trong từng lệnh Git Bash: `export PATH="/c/Users/dongoclong/AppData/Local/nvm/v24.16.0:$PATH"`. pnpm: script gốc gọi `pnpm` nên cần lệnh `pnpm` trong PATH – agent tạo shim trong thư mục tạm bằng `corepack enable --install-directory <dir> pnpm` rồi thêm `<dir>` vào PATH (không `corepack enable` toàn máy). Mạng/npm trên máy này rất chậm (tải pnpm mất vài phút) – lệnh cài đặt nên chạy nền.
- Biome 2.6 **format cả Markdown** → `biome.json` loại `**/*.md` (nếu bỏ, `biome check --write` sẽ sửa CLAUDE.md và docs).
- Bundle web hiện ~370 KB (gzip 113 KB) vì React + TanStack Query + zod; xem lại khi làm ngân sách hiệu năng M4. Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · M2 code xong trên `m2-content-pipeline` (B1–B8). Dừng ở: chờ Long mở PR + merge.
- 2026-12-03 · Long yêu cầu dựng base: làm M1 trên `m1-scaffold`, mọi kiểm tra local xanh. Dừng ở: chờ Long mở PR để CI chạy.
- 2026-12-03 · Repo GitHub là `dongoclong/LongJP` (không phải `nihongo-app`); đã push `main`. Máy Windows này chưa có `gh` CLI.
- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`).
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
