# nihongo-app

App học tiếng Nhật cá nhân của LongDN: học theo mẹo, gõ phím, ôn bằng SRS (FSRS), kiểm tra định kỳ theo đề JLPT, hướng tới N2 và làm BrSE.

Chạy local trên macOS (Windows cũng chạy được), CI trên GitHub Actions. Không hosting, không dịch vụ trả phí bắt buộc.

## Trạng thái

Xong **M2 – DB + content pipeline (N5)**: sinh được `content.db` (kanji + từ vựng N5, từ điển JMdict) và `user.db` rỗng; chưa có tính năng học. Chi tiết: [`docs/roadmap.md`](docs/roadmap.md).

## Tài liệu

| File | Nội dung |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Điểm vào cho Claude / người code tiếp: thứ tự đọc, luật cứng, quy trình, bàn giao giữa account |
| [`HANDOFF.md`](HANDOFF.md) | Đang làm dở gì, bước tiếp theo, đang chờ Long gì – hook SessionStart tự in khi mở phiên |
| [`docs/business.md`](docs/business.md) | Nghiệp vụ – nguồn sự thật |
| [`docs/brse-competency.md`](docs/brse-competency.md) | Vì sao có từng tính năng: khung năng lực BrSE, khoảng trống G1–G10 |
| [`docs/specs.md`](docs/specs.md) | Hành vi chi tiết S1–S15: mở khóa, streak, chấm bài, lesson, AI tắt, dữ liệu nhạy cảm, Dashboard, Telegram |
| [`docs/test-cases/`](docs/test-cases) | Test case chuẩn (golden) |
| [`content/_examples/`](content/_examples) | Mẫu YAML cho mọi loại nội dung |
| [`design/stickers/`](design/stickers) | Sticker streak Ryū-chan (thiết kế của Long) |
| [`docs/architecture.md`](docs/architecture.md) | Stack, DB, API, CI, rủi ro R1–R14 |
| [`docs/design.md`](docs/design.md) | Giao diện: màu, font, layout, chuyển động, hiệu năng |
| [`docs/roadmap.md`](docs/roadmap.md) | Milestone và trạng thái |
| [`docs/research/`](docs/research) | Khảo sát app khác (learn4aim). Chỉ để tham khảo, chưa phải yêu cầu |
| `.claude/skills/frontend-dev`, `.claude/skills/backend-dev` | Quy ước code FE / BE |

## Chạy lần đầu (macOS)

Yêu cầu: Git, Node.js 24 (bản ghim trong `.nvmrc`), pnpm qua corepack. Thêm GitHub CLI (`gh`) và Claude Code nếu cần.

```bash
# 1. Công cụ (một lần)
brew install git gh fnm
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc && source ~/.zshrc
corepack enable

# 2. Lấy code
git clone https://github.com/dongoclong/LongJP.git nihongo-app
cd nihongo-app
fnm install            # cài đúng Node theo .nvmrc (fnm tự chuyển khi cd vào thư mục)

# 3. Cài và chạy
pnpm install
pnpm dev               # web http://localhost:5173 (gọi API qua proxy) + API :3000
```

Mở http://localhost:5173 → thấy **"API OK"** và ngày học hiện tại là chạy đúng.

Không cần file `.env` để chạy thử: mọi biến có mặc định như `.env.example`. Muốn đổi thì `cp .env.example .env` rồi sửa.

**Kiểm tra và chạy bản build:**

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm build && pnpm start   # một tiến trình ở http://localhost:3000 (web + API)
```

**Mở từ điện thoại cùng Wi-Fi:** đặt trong `.env` `HOST=0.0.0.0` và `ACCESS_PIN=<ít nhất 4 ký tự>` (thiếu PIN thì server từ chối khởi động), `pnpm build && pnpm start`, mở `http://<IP-máy>:3000` (macOS: `ipconfig getifaddr en0`), nhập PIN.

**Windows:** `winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli` (hoặc nvm-windows: `nvm install 24`), `corepack enable`; các lệnh `pnpm` giữ nguyên.

## Dữ liệu (từ M2)

```bash
pnpm content:download   # tải JMdict, KANJIDIC2, KRADFILE, Unihan về .cache/sources (~21 MB, kiểm sha256 theo content/sources.lock.json)
pnpm content:validate   # kiểm tra YAML trong content/
pnpm content:build      # sinh data/content.db (~1 phút, ~145 MB) + data/content-build-report.json
pnpm db:migrate         # tạo/cập nhật data/user.db
pnpm db:backup          # sao lưu user.db vào BACKUP_DIR (đặt trong .env, ví dụ thư mục iCloud Drive)
```

Build in báo cáo: kanji thiếu Hán Việt, từ chưa có nghĩa tiếng Việt, dòng danh sách không tra được trong JMdict. ID item mới so với `content/ids.snapshot.txt`: ID biến mất → build lỗi (specs.md S6).

Lệnh đầy đủ ở `CLAUDE.md`.

## Nguồn dữ liệu

JMdict, KANJIDIC2, KRADFILE/RADKFILE (EDRDG, CC BY-SA), danh sách JLPT của Jonathan Waller (tanos.co.uk, CC BY), Tatoeba (CC BY 2.0 FR), Unihan (Unicode License). Chi tiết và những nguồn **không** được import: `docs/business.md` mục 13.

Repo nên để **private**.
