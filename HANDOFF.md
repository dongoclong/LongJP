# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M1 – Scaffold monorepo + CI** – code xong, chờ PR + CI xanh
- **Branch:** `m1-scaffold` (đã push)
- **Bước đang làm:** – (không có bước dở dang)
- **Bước tiếp theo:** Long mở PR `m1-scaffold` → `main` (xem "Đang chờ Long"). CI xanh → Long merge → đánh dấu M1 ✅ trong roadmap. CI đỏ → sửa trên branch. **Không** tự sang M2.

## Kế hoạch của bước/task hiện tại

M1 theo `docs/roadmap.md`.

- [x] B1 Gốc monorepo · [x] B2 `packages/shared` getStudyDay · [x] B3 `apps/api` · [x] B4 PIN · [x] B5 `apps/web` · [x] B6 build + start một port · [x] B7 CI + README + roadmap
- [ ] B8 PR vào `main`, CI xanh (chờ Long – máy này không có `gh`)

## Trạng thái code

- **Commit cuối:** xem `git log -1` ("docs: update roadmap and handoff after M1 code"), đã push `m1-scaffold`.
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- **Kiểm tra lần cuối (2026-12-03, Windows, Node 24.16):** `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ (shared 10, api 17, web 6) · `pnpm build` ✓ · `pnpm start` phục vụ web + API một port ✓ · `pnpm dev` (5173 → proxy 3000) ✓. Chưa thử trên macOS, chưa có kết quả CI.

## Đang chờ Long

1. Mở PR: https://github.com/dongoclong/LongJP/compare/main...m1-scaffold → xem tab Checks có xanh không.

## Ghi chú bàn giao (chưa có trong docs)

- Thư mục gốc dự án là `nihongo-app-starter/nihongo-app/`. Mở Claude Code **tại thư mục này** để `CLAUDE.md`, skill và hook SessionStart được nạp.
- Máy hiện tại đang dùng là Windows (`D:\LongDN\...`); CLAUDE.md ghi máy chính là macOS – lệnh/script phải chạy được cả hai.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows này: nvm mặc định đang chọn **Node v8.9.4** (có thể Long dùng cho việc khác – agent **không** `nvm use` đổi toàn máy). Node 24.16.0 đã cài sẵn ở `C:\Users\dongoclong\AppData\Local\nvm\v24.16.0`; agent dùng bằng cách thêm vào PATH trong từng lệnh Git Bash: `export PATH="/c/Users/dongoclong/AppData/Local/nvm/v24.16.0:$PATH"`. pnpm: script gốc gọi `pnpm` nên cần lệnh `pnpm` trong PATH – agent tạo shim trong thư mục tạm bằng `corepack enable --install-directory <dir> pnpm` rồi thêm `<dir>` vào PATH (không `corepack enable` toàn máy). Mạng/npm trên máy này rất chậm (tải pnpm mất vài phút) – lệnh cài đặt nên chạy nền.
- Biome 2.6 **format cả Markdown** → `biome.json` loại `**/*.md` (nếu bỏ, `biome check --write` sẽ sửa CLAUDE.md và docs).
- Bundle web hiện ~370 KB (gzip 113 KB) vì React + TanStack Query + zod; xem lại khi làm ngân sách hiệu năng M4. Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · Long yêu cầu dựng base: làm M1 trên `m1-scaffold`, mọi kiểm tra local xanh. Dừng ở: chờ Long mở PR để CI chạy.
- 2026-12-03 · Repo GitHub là `dongoclong/LongJP` (không phải `nihongo-app`); đã push `main`. Máy Windows này chưa có `gh` CLI.
- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`).
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
