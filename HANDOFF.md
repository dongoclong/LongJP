# HANDOFF – trạng thái làm việc hiện tại

> **Bộ nhớ chung duy nhất giữa các account/session.** Chat, memory và todo của từng account KHÔNG được chia sẻ – chỉ repo được chia sẻ.
> Quy trình bắt buộc: `CLAUDE.md` mục "Bàn giao giữa các phiên". Ghi **trước** khi bắt đầu một bước và **ngay sau** khi xong bước đó.
> Giữ file ngắn: chỉ trạng thái hiện tại. Việc đã xong chuyển sang `docs/roadmap.md`; quyết định chuyển vào docs.

## Đang làm

- **Milestone:** **M1 – Scaffold monorepo + CI** (đang làm, Long yêu cầu 2026-12-03)
- **Branch:** `m1-scaffold`
- **Bước đang làm:** B1 – gốc monorepo (`package.json`, `pnpm-workspace.yaml`, `.nvmrc`, `biome.json`, `tsconfig.base.json`, `.editorconfig`)
- **Bước tiếp theo (làm được ngay):** làm B1 theo Kế hoạch bên dưới.

## Kế hoạch của bước/task hiện tại

M1 theo `docs/roadmap.md`. Mỗi bước xong → commit + push `m1-scaffold`.

- [ ] B1 Gốc monorepo: `package.json` (scripts, `engines`, `packageManager`), `pnpm-workspace.yaml`, `.nvmrc`, `biome.json`, `tsconfig.base.json`, `.editorconfig`
- [ ] B2 `packages/shared`: `getStudyDay()` + test đọc `docs/test-cases/study-day.yaml` (6 case)
- [ ] B3 `apps/api`: Hono, `config.ts` (zod, chặn `HOST=0.0.0.0` thiếu `ACCESS_PIN`), `errors.ts`, `GET /api/health`, test qua `app.request()`
- [ ] B4 PIN: middleware + `POST /api/auth/pin` (cookie httpOnly), test
- [ ] B5 `apps/web`: Vite + React + Tailwind + shadcn/ui, trang health "API OK", màn PIN tối giản, `i18n/vi.ts`
- [ ] B6 `pnpm build && pnpm start` một port (API serve `apps/web/dist`)
- [ ] B7 `.github/workflows/ci.yml`, README "Chạy lần đầu", roadmap tick, mở PR

## Trạng thái code

- **Commit cuối:** xem `git log -1` (commit "docs: set GitHub remote to LongJP"), đã push.
- **Remote:** `origin` = `https://github.com/dongoclong/LongJP.git`. Mỗi bước xong → commit + `git push`.
- **Thay đổi chưa commit:** không có.
- **Kiểm tra lần cuối:** – (chưa có code; `pnpm` có từ M1)

## Đang chờ Long

_(không có)_

## Ghi chú bàn giao (chưa có trong docs)

- Thư mục gốc dự án là `nihongo-app-starter/nihongo-app/`. Mở Claude Code **tại thư mục này** để `CLAUDE.md`, skill và hook SessionStart được nạp.
- Máy hiện tại đang dùng là Windows (`D:\LongDN\...`); CLAUDE.md ghi máy chính là macOS – lệnh/script phải chạy được cả hai.
- Line ending: `.gitattributes` ép LF cho mọi file text (máy chính macOS; máy Windows này bật `core.autocrlf`).
- Máy Windows này: nvm mặc định đang chọn **Node v8.9.4** (có thể Long dùng cho việc khác – agent **không** `nvm use` đổi toàn máy). Node 24.16.0 đã cài sẵn ở `C:\Users\dongoclong\AppData\Local\nvm\v24.16.0`; agent dùng bằng cách thêm vào PATH trong từng lệnh Git Bash: `export PATH="/c/Users/dongoclong/AppData/Local/nvm/v24.16.0:$PATH"`. pnpm chạy qua `corepack pnpm`. `npm view` trên máy này rất chậm. Hook `.claude/hooks/session-start.cjs` cố ý viết CommonJS kiểu cũ để vẫn chạy được trên Node 8.

## Nhật ký phiên (mới nhất trên cùng, tối đa 10 dòng)

- 2026-12-03 · Repo GitHub là `dongoclong/LongJP` (không phải `nihongo-app`); đã push `main`. Máy Windows này chưa có `gh` CLI.
- 2026-12-03 · Long đồng ý `git init` + xóa bản sao cũ ở thư mục cha (đã xóa 7 file .md + `nihongo-app-starter.zip`; nội dung trùng hoặc cũ hơn `docs/`). 
- 2026-12-03 · Đọc soát toàn bộ docs; Long chốt 4 quyết định; đồng bộ specs/skill/architecture/business/roadmap; tạo HANDOFF.md + hook SessionStart.
