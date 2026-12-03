# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** M0 xong · tiếp theo **M1 – Scaffold monorepo + CI** (chưa bắt đầu)
- **Branch:** `main`
- **Bước đang làm:** – (không có bước dở dang)
- **Bước tiếp theo (làm được ngay):** push `main` lên GitHub (xem "Đang chờ Long"), rồi tạo branch `m1-scaffold`, làm mục đầu tiên của M1 trong roadmap.

## Kế hoạch của bước/task hiện tại

_(chưa có – khi bắt đầu một task, chia thành các bước nhỏ ở đây, mỗi bước ≤ ~20 phút / một nhóm file, đánh dấu `[x]` khi xong)_

## Trạng thái code

- **Commit cuối:** xem `git log -1` (commit "docs: update handoff after git init").
- **Remote:** `origin` = `https://github.com/dongoclong/nihongo-app.git` (repo **private**). Chưa push nếu repo chưa được tạo trên GitHub.
- **Thay đổi chưa commit:** không có.
- **Kiểm tra lần cuối:** – (chưa có code; `pnpm` có từ M1)

## Đang chờ Long

1. Tạo repo trống **private** `nihongo-app` trên GitHub account `dongoclong` (không thêm README/.gitignore/license), rồi `git push -u origin main`. Máy Windows này chưa có `gh` CLI nên agent không tự tạo repo được.

## Ghi chú bàn giao (chưa có trong docs)

- Thư mục gốc dự án là `nihongo-app-starter/nihongo-app/`. Mở Claude Code **tại thư mục này** để `CLAUDE.md`, skill và hook SessionStart được nạp.
- Máy hiện tại đang dùng là Windows (`D:\LongDN\...`); CLAUDE.md ghi máy chính là macOS – lệnh/script phải chạy được cả hai.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows này đang dùng **Node v8.9.4** (qua nvm4w) – quá cũ cho M1 (cần Node LTS hiện hành, `.nvmrc`). Trước M1 trên máy này: `nvm install lts` rồi `nvm use lts`. Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`). Remote: `dongoclong/nihongo-app`. Dừng ở: chờ tạo repo trên GitHub để push.
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
