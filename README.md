# nihongo-app

App học tiếng Nhật cá nhân của LongDN: học theo mẹo, gõ phím, ôn bằng SRS (FSRS), kiểm tra định kỳ theo đề JLPT, hướng tới N2 và làm BrSE.

Chạy local trên macOS (Windows cũng chạy được), CI trên GitHub Actions. Không hosting, không dịch vụ trả phí bắt buộc.

## Trạng thái

Xong **M6b phần 1 – Lấp khoảng trống BrSE** (chờ review): ngữ pháp N4 đủ 86 điểm (nháp chờ duyệt), **Đọc hiểu** có đồng hồ và tốc độ đọc, **dịch Nhật → Việt** trong Luyện viết, màn **Nói** với Shadowing và Buổi nói thật (real-talk). Trước đó **M6.5 – Giáo trình theo bài + dữ liệu N5–N3**: N5 Bài 1–25, N4 Bài 26–50, N3 30 bài, mỗi bài có mẹo, kanji, từ, ngữ pháp; ngữ pháp N5 (124 điểm) và 18 mẹo N5 là **nháp chờ duyệt**. Trước đó **M6 phần 1 – Mining + nền AI**: đào từ từ tài liệu thật, AI tuỳ chọn có che dữ liệu. Trước đó **M5c – Telegram bot**: ôn `/review`, quiz `/quiz`, nhắc buổi sáng / giữ streak 21:00 / lên chức / kết quả test qua Telegram. Trước đó: **M5b – Streak dễ thương**: ngoài học/ôn bằng bàn phím (M4), nghe, thống kê, test kanji và quiz cuối buổi (M5), giờ có chuỗi ngày học với Ryū-chan lớn dần, vé 有給休暇, cấp bậc 新入社員 → 会長, thẻ tem hanko tháng, kỳ nghỉ dài và màn chúc mừng cuối phiên. Chưa có Mining + AI (M6). Chi tiết: [`docs/roadmap.md`](docs/roadmap.md).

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

**Nhanh nhất – một lệnh:** cần sẵn Git (và `curl`). Clone repo rồi:

```bash
./dev.sh          # cài Node 24 (qua fnm/nvm nếu thiếu), pnpm, thư viện, tạo data/content.db lần đầu, migrate user.db → chạy dev (:5173)
./dev.sh start    # như trên nhưng build bản chạy thật ở http://localhost:3000
./dev.sh setup    # chỉ cài, không chạy
```

Chạy lại bao nhiêu lần cũng được (bước đã xong sẽ bỏ qua nhanh). Không cần `requirements.txt`: phiên bản Node nằm ở `.nvmrc`, pnpm ở `package.json` (`packageManager`), thư viện ở `pnpm-lock.yaml`. Windows: chạy trong Git Bash, cần cài Node 24 trước (`winget install OpenJS.NodeJS.LTS` hoặc nvm-windows) – script tự dùng bản v24 của nvm-windows mà không đổi Node toàn máy.

**Làm tay từng bước:**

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

Mở http://localhost:5173 → thấy Dashboard. Chưa có `data/content.db` thì Dashboard báo thiếu dữ liệu – chạy các lệnh ở mục Dữ liệu.

Không cần file `.env` để chạy thử: mọi biến có mặc định như `.env.example`. Muốn đổi thì `cp .env.example .env` rồi sửa.

**Kiểm tra và chạy bản build:**

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm build && pnpm start   # một tiến trình ở http://localhost:3000 (web + API)
```

**Mở từ điện thoại cùng Wi-Fi:** đặt trong `.env` `HOST=0.0.0.0` và `ACCESS_PIN=<ít nhất 4 ký tự>` (thiếu PIN thì server từ chối khởi động), `pnpm build && pnpm start`, mở `http://<IP-máy>:3000` (macOS: `ipconfig getifaddr en0`), nhập PIN.

**Windows:** `winget install Git.Git OpenJS.NodeJS.LTS GitHub.cli` (hoặc nvm-windows: `nvm install 24`), `corepack enable`; các lệnh `pnpm` giữ nguyên.

## Duyệt nội dung nháp (từ M7)

**Cài đặt → Duyệt nội dung**: từng mục nháp (mẹo, ngữ pháp, bài đọc, đề viết) hiện đủ giải thích, ví dụ, câu hỏi và đáp án. `Enter` duyệt · `E` sửa YAML (`Ctrl+Enter` lưu và duyệt) · `→` bỏ qua. App ghi `reviewed: true` vào đúng file trong `content/` (chỉ đổi đúng mục đó). Xong thì commit file và chạy `pnpm content:build` (bài đọc mới cần `--accept-ids`). Chỉ dùng trên máy có repo (không chạy trên máy ảo).

**Mẫu câu BrSE (từ M7):** 37 câu nháp theo chủ đề 報連相, họp, email, chat/điện thoại, xin lỗi, kính ngữ (`content/phrases/brse.yaml`). Duyệt ở tab **Mẫu câu** → thành thẻ: đọc tình huống + nghĩa, gõ lại câu tiếng Nhật (gõ đúng ý nhưng sai văn phong → gần đúng).

## Chạy 24/7 trên máy ảo (từ M6c)

Muốn dùng khi Mac tắt (điện thoại + bot Telegram): máy ảo Azure for Students + HTTPS, làm theo [`docs/deploy.md`](docs/deploy.md). Trên máy ảo đặt `PUBLIC_URL` và `ACCESS_PIN` ≥ 8 ký tự; cập nhật bằng `bash deploy/update.sh`.

## Dữ liệu (từ M2)

```bash
pnpm content:download   # tải JMdict, KANJIDIC2, KRADFILE, Unihan, câu Tatoeba về .cache/sources (~27 MB, kiểm sha256 theo content/sources.lock.json)
                        # Tatoeba xuất bản lại hằng tuần: có file rồi thì dùng file đó, --refresh-rolling để tải bản mới
pnpm content:validate   # kiểm tra YAML trong content/
pnpm content:build      # sinh data/content.db (~1 phút, ~145 MB) + data/content-build-report.json
pnpm db:migrate         # tạo/cập nhật data/user.db
pnpm db:backup          # sao lưu user.db vào BACKUP_DIR (đặt trong .env, ví dụ thư mục iCloud Drive)
```

Build in báo cáo: kanji thiếu Hán Việt, từ chưa có nghĩa tiếng Việt, dòng danh sách không tra được trong JMdict, số từ có/không có câu ví dụ Tatoeba (danh sách ở `vocabWithoutSentence` của báo cáo). ID item mới so với `content/ids.snapshot.txt`: ID biến mất → build lỗi (specs.md S6).

**Học trên giao diện (từ M4):** sau `pnpm content:build`, `pnpm dev`, mở http://localhost:5173. Mọi thao tác có phím tắt: `Enter` bắt đầu/nộp/câu tiếp, `Esc` thoát, `?` xem toàn bộ phím trong phiên ôn, `g d` / `g r` / `g l` / `g t` (thống kê) / `g s` chuyển màn.

**Giáo trình (từ M6.5):** `g l` mở **Giáo trình**: chọn cấp (`1`–`3`), `↑ ↓` chọn bài, `Enter` mở (không chọn gì → bài đang dở). Trong bài: mẹo, kanji, từ, ngữ pháp kèm trạng thái; `Enter` = **Học bài này** (lô Lesson chỉ lấy mục của bài, vẫn chia theo mẹo), `← →` bài trước/sau, **Học vượt** trên mục 🔒. Mục "nháp – chờ duyệt" chưa học được cho tới khi đổi `reviewed: true` trong YAML.
Dữ liệu bài: `content/curriculum/<cấp>.yaml` (tên bài, ngữ pháp, mẹo soạn tay; kanji/từ chia bằng `pnpm --filter @nihongo/scripts run generate-curriculum N5`). Mẹo: `content/rules/*.yaml` – thành viên do build tự tìm theo `match` (specs.md S17). Duyệt nội dung nháp (`content/grammar/n5.yaml`, `content/rules/n5.yaml`) xong thì chạy `pnpm content:build --accept-ids` để ghi ID mới vào snapshot.

**Mining + AI (từ M6 phần 1):** mục **Đào từ** (`g m`): dán email/ticket/spec tiếng Nhật → tách từ ngay trên máy (kuromoji, lần đầu mất vài giây để nạp từ điển) → tích từ chưa biết → **Thêm vào hàng học** (lên đầu hàng đợi Học mới). Văn bản chỉ nằm trong `data/user.db`, không gửi đi đâu.
AI là tuỳ chọn: đặt `AI_ENABLED=true`, `ANTHROPIC_API_KEY=…` trong `.env` (model mặc định `claude-haiku-5-5`, giới hạn `AI_DAILY_LIMIT` lượt/ngày). Khi bật, mỗi từ trong Mining có nút **Giải thích câu (AI)**: app che email/số điện thoại/URL/dãy số/từ trong danh sách che (Cài đặt → AI) → hiện đúng nội dung sẽ gửi → bạn bấm **Gửi** mới gửi.

**Luyện viết + nhập vai (từ M6 phần 2):** mục **Viết** (`g w`): dịch Việt → Nhật và **Nhật → Việt** (mỗi chiều 978 câu Tatoeba; Nhật → Việt có thêm đoạn spec/email/ticket nháp, ô nhập tiếng Việt), đổi văn phong, viết email, nhập vai bằng gõ. Gõ bằng IME, `Enter` nộp (email: `Ctrl+Enter`). Bật AI → AI chấm (gần đúng thì sửa và nộp lại 1 lần); tắt AI → xem đáp án mẫu rồi tự chấm `1` Tốt / `2` Tạm / `3` Chưa. Mỗi đề có lịch ôn riêng, tối đa 5 đề mới/ngày. Đề do agent soạn (`content/exercises/*.yaml`) chỉ hiện khi đã `reviewed: true`.

**Đọc hiểu (từ M6b):** mục **Đọc** (`g o`): đoạn văn N5/N4 (email, spec, thông báo) + câu hỏi trắc nghiệm, đồng hồ đếm lên với thời gian gợi ý, `1–4` chọn đáp án, `←/→` đổi câu, `Enter` nộp. Kết quả có tốc độ đọc (chữ/phút) và xu hướng 10 lần gần nhất. Mỗi bài có lịch ôn riêng, tối đa 2 bài mới/ngày. Bài nháp (`content/passages/*.yaml`) chỉ hiện khi đã `reviewed: true`.

**Nói (từ M6b):** mục **Nói** (`g n`; điện thoại: thanh dưới 5 mục, các mục khác trong **Thêm**). Tab **Shadowing**: nghe câu (ví dụ của từ đã học + câu của bạn) → nói theo → tự đánh giá `1` Tốt / `2` Tạm / `3` Chưa; `R` nghe lại, `S` đổi tốc độ, không cần micro. Tab **Buổi nói thật**: sau buổi họp/nói chuyện thật ghi câu không nghe kịp / không nói được → thêm từng câu vào hàng ôn (câu chưa có câu đúng chờ bổ sung). Câu có câu đúng thành thẻ gõ lại câu (`phrase-recall`) ở đầu hàng Học mới. Chỉ lưu trên máy – không gửi AI, không gửi Telegram.

**Nghĩa tiếng Việt do AI dịch nháp (từ M6 phần 2):** `pnpm content:draft-vi -- --level N5 --limit 100` in số từ + ước tính token (không gửi gì); thêm `--yes` để gửi (cần `GEMINI_API_KEY` – lấy miễn phí ở Google AI Studio, ưu tiên dùng – hoặc `ANTHROPIC_API_KEY`; ADR 012). Nháp ghi vào `content/overrides/meanings-vi/n5.yaml` (`reviewed: false`, bỏ qua từ đã có). Duyệt ở **Cài đặt → Duyệt nghĩa tiếng Việt**: sửa nếu cần, `Enter` chấp nhận (ghi `reviewed: true` vào file), **Xoá nháp** nếu sai. Xong thì commit file và chạy `pnpm content:build`.

**Telegram bot (từ M5c):** ôn và nhận nhắc qua Telegram khi máy tính ở nhà đang bật (bot chạy cùng server, không cần mở port).

1. Trong Telegram, nhắn `@BotFather` → `/newbot` → đặt tên → nhận **token** dạng `123456:ABC…`.
2. Lấy **chat id** của bạn: khi server **chưa** chạy bot, nhắn cho bot mới một câu bất kỳ, rồi mở `https://api.telegram.org/bot<TOKEN>/getUpdates` trên trình duyệt – số trong `"chat":{"id":…}` là chat id.
3. Trong `.env`: `TELEGRAM_ENABLED=true`, `TELEGRAM_BOT_TOKEN=<token>`, `TELEGRAM_ALLOWED_CHAT_ID=<chat id>` → khởi động lại (`./dev.sh start` hoặc `pnpm start`). Log hiện `Telegram bot @… polling`.
4. Lệnh: `/review` (gõ câu trả lời; `/z` = "Tôi đúng"), `/quiz`, `/today`, `/tip`, `/streak`, `/stop`; từ M6 phần 2: `/ask <câu hỏi>` (cần AI), `/roleplay` nhập vai bằng tin nhắn (`/end` kết thúc; AI tắt thì tự chấm theo câu mẫu). Giờ tin sáng, loại tin, số thẻ mỗi phiên: Cài đặt → Telegram.

Bot chỉ trả lời đúng chat id trên (người khác nhắn không nhận được gì). Không bao giờ gửi nội dung Mining/real-talk. Máy tắt thì bot tắt (R15) – không gửi bù tin đã lỡ.

**Streak (từ M5b):** học xong một phiên Review/Lesson là ngày đó được tính (đóng dấu hanko). Bấm Ryū-chan ở góc Dashboard để xem chuỗi, vé, cấp bậc và thẻ tem tháng; kỳ nghỉ dài bật trong Cài đặt.

**Kiểm tra định kỳ (từ M5):** Dashboard hiện "Test kanji đến hạn" sau 3 ngày học (phím `T`, hoặc "Để mai"); cuối phiên ôn/học có quiz (phím `Q`). Trong bài: `1–4` chọn, `←/→` chuyển câu, `M` đánh dấu, `N` nộp bài, `Esc` thoát (bài vẫn giữ, làm tiếp sau).

**E2E (Playwright):**

```bash
pnpm --filter @nihongo/web exec playwright install chromium   # lần đầu
pnpm --filter @nihongo/web test:e2e                           # build web + luồng ôn ○ / △ / × / âm khác / Z, test kanji, Mining, Đọc hiểu, Nói
```

**Thử API bằng curl (từ M3):** sau `pnpm content:build`, chạy `pnpm dev` rồi:

```bash
curl -s localhost:3000/api/dashboard                      # số thẻ đến hạn, lesson còn, quota thẻ mới
curl -s localhost:3000/api/lessons/next                   # lô lesson tiếp theo (kèm nội dung item)
curl -s -X POST localhost:3000/api/lessons/complete   -H 'Content-Type: application/json' -d '{"itemIds":["k:日"]}'
curl -s localhost:3000/api/reviews/due                    # câu hỏi đến hạn
curl -s -X POST "localhost:3000/api/reviews/$(node -p 'encodeURIComponent("k:日#kanji-reading")')/answer"   -H 'Content-Type: application/json' -d '{"answer":"nichi","mode":"lesson"}'
```

Lệnh đầy đủ ở `CLAUDE.md`.

## Nguồn dữ liệu

JMdict, KANJIDIC2, KRADFILE/RADKFILE (EDRDG, CC BY-SA), danh sách JLPT của Jonathan Waller (tanos.co.uk, CC BY), Tatoeba – câu ví dụ và chỉ mục `jpn_indices` (CC BY 2.0 FR), Unihan (Unicode License). Chi tiết và những nguồn **không** được import: `docs/business.md` mục 13.

Repo nên để **private**.
