# nihongo-app

App học tiếng Nhật cá nhân của LongDN: học theo mẹo, gõ phím, ôn bằng SRS (FSRS), kiểm tra định kỳ theo đề JLPT, hướng tới N2 và làm BrSE.

Chạy local trên macOS (Windows cũng chạy được), CI trên GitHub Actions. Không hosting, không dịch vụ trả phí bắt buộc.

## Trạng thái

Đang ở **M0 – tài liệu nền (xong)**. Bước tiếp theo: **M1 – scaffold monorepo + CI**. Chi tiết: [`docs/roadmap.md`](docs/roadmap.md).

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

## Bắt đầu (macOS)

Yêu cầu: Git, Node.js LTS, GitHub CLI (`gh`), Claude Code.

```bash
brew install git gh fnm
fnm install --lts && fnm default lts-latest
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc && source ~/.zshrc
corepack enable
```

Từ M1 trở đi:

```bash
pnpm install
pnpm dev
```

Windows: cài bằng `winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli`, `corepack enable`, các lệnh `pnpm` giữ nguyên.

Lệnh đầy đủ ở `CLAUDE.md`.

## Nguồn dữ liệu

JMdict, KANJIDIC2, KRADFILE/RADKFILE (EDRDG, CC BY-SA), danh sách JLPT của Jonathan Waller (tanos.co.uk, CC BY), Tatoeba (CC BY 2.0 FR), Unihan (Unicode License). Chi tiết và những nguồn **không** được import: `docs/business.md` mục 13.

Repo nên để **private**.
