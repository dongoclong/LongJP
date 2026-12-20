# CLAUDE.md – nihongo-app

App học tiếng Nhật cá nhân của Long (backend dev, đang N5–N4, mục tiêu N3 cứng → N2 để làm BrSE ở Nhật).
Học để giao tiếp (chuẩn ngữ pháp), học theo mẹo (rule), bài luyện gõ phím, kiểm tra định kỳ dạng đề JLPT, ưu tiên nghe, mọi câu có văn phong. Phát triển trên macOS (máy chính của Long); bản dùng hằng ngày chạy 24/7 trên một máy ảo Azure for Students riêng (ADR 011, `docs/deploy.md`); CI trên GitHub Actions.

## Đọc theo thứ tự trước khi làm bất cứ gì

0. **`HANDOFF.md`** – đang làm dở gì, bước tiếp theo, đang chờ Long gì (hook SessionStart tự in kèm `git status`). Làm theo mục "Bàn giao giữa các phiên" bên dưới.
1. `docs/roadmap.md` – đang ở milestone nào, việc tiếp theo, tiêu chí "Xong khi" và "Không làm"
2. `docs/business.md` – nghiệp vụ (nguồn sự thật); `docs/brse-competency.md` – vì sao có từng tính năng
3. `docs/specs.md` – hành vi chi tiết (mở khóa, streak, chấm bài, AI tắt…); `docs/test-cases/*.yaml` – kết quả đúng phải ra
4. `docs/architecture.md` – stack, DB, API, CI, rủi ro; `docs/design.md` – giao diện (bắt buộc khi làm FE)
5. Skill: `.claude/skills/frontend-dev` (`apps/web`) hoặc `.claude/skills/backend-dev` (`apps/api`, `packages/*`, `scripts/`, `content/`)

Tài liệu mâu thuẫn nhau → **dừng và hỏi Long**, không tự chọn. Thứ tự ưu tiên khi cần tạm quyết: business > specs > architecture > design > skill.

## Ranh giới milestone (bắt buộc với agent)

- Mỗi lần chỉ làm **một milestone**, đúng thứ tự trong roadmap. Không tạo file, bảng, route, màn hình thuộc milestone sau.
- Thấy cần thứ gì ngoài milestone → ghi vào mục **"Đề xuất"** cuối `docs/roadmap.md`, không tự làm.
- Milestone chỉ xong khi đạt **mọi** dòng "Xong khi" của nó. Xong → cập nhật roadmap, commit, **dừng lại báo Long** (tóm tắt đã làm, cách kiểm tra, việc còn mở). Không tự sang milestone tiếp.
- Mỗi milestone làm trên branch `m<số>-<tên>` và mở PR vào `main`.

## Bàn giao giữa các phiên (bắt buộc – phiên có thể bị cắt bất cứ lúc nào)

Long dùng nhiều account Claude. Một phiên có thể **dừng đột ngột** (hết token, hết lượt) mà không kịp tóm tắt. Account khác **không thấy** chat, memory (`~/.claude`), todo của phiên trước – chỉ thấy **file trong repo**. Vì vậy mọi trạng thái phải nằm trong repo **trước** khi cần tới nó.

**Bắt đầu phiên**
1. Đọc `HANDOFF.md` (hook SessionStart đã in nó cùng `git status`, `git log`).
2. Đối chiếu: commit cuối và "Thay đổi chưa commit" trong HANDOFF có khớp `git status`/`git log` không? Có thay đổi lạ chưa được mô tả → `git diff` xem, ghi mô tả vào HANDOFF **trước** khi làm tiếp; không xóa/ghi đè thay đổi của phiên trước khi chưa hiểu nó.
3. Chạy lệnh kiểm tra (`pnpm lint && pnpm typecheck && pnpm test`, từ M1) để biết trạng thái thật, không tin mù HANDOFF.
4. Làm tiếp đúng "Bước tiếp theo". Mục "Đang chờ Long" còn câu chưa trả lời mà chặn bước đó → hỏi Long trước.

**Trong khi làm (ghi trước – làm sau)**
- Chia task thành **bước nhỏ** (≤ ~20 phút hoặc một nhóm file liên quan), liệt kê trong HANDOFF mục "Kế hoạch".
- **Trước** khi bắt đầu một bước: ghi vào HANDOFF "Bước đang làm: …" kèm file sẽ đụng tới.
- **Xong** một bước: chạy test liên quan → commit (Conventional Commits; dở dang thì `wip: …`, sẽ squash khi merge PR) → cập nhật HANDOFF (tick bước, "Commit cuối", "Bước tiếp theo") **trong cùng commit**. Có remote → push ngay (account ở máy khác cần lấy được).
- Không để thay đổi chưa commit kéo dài quá **một bước**.
- **Mọi câu trả lời/quyết định của Long trong chat** → ghi ngay vào docs (business/specs/ADR) hoặc HANDOFF "Ghi chú bàn giao" trong cùng lượt. Chưa ghi = coi như mất.
- Không dùng todo list, memory của account hay tin nhắn chat làm **nơi duy nhất** lưu trạng thái.
- Phát hiện điều người sau cần biết mà docs chưa có (bẫy môi trường, lệnh đặc biệt, lỗi đang điều tra dở) → ghi HANDOFF "Ghi chú bàn giao".

**Kết thúc phiên bình thường / xong milestone**
- Cập nhật HANDOFF (xóa kế hoạch đã xong, ghi bước tiếp theo, thêm 1 dòng "Nhật ký phiên"), roadmap, commit, push.
- HANDOFF chỉ giữ **trạng thái hiện tại** (ngắn); lịch sử nằm ở git log và roadmap.

## Dữ liệu tiếng Nhật – không được bịa

Agent **không được tự viết ra** các dữ liệu sau vào `content/`, seed, fixture hay code:
âm đọc (On/Kun), Hán Việt, nghĩa, cấp JLPT, trọng âm (pitch accent), `ent_seq` của JMdict, số nét, thành phần kanji, câu ví dụ "có thật".

- Những dữ liệu đó **chỉ** đến từ nguồn đã import (JMdict, KANJIDIC2, KRADFILE, Unihan, Tatoeba, Kanjium, danh sách tanos) hoặc từ file `content/` có `reviewed: true`.
- Nguồn thiếu → **để trống và báo cáo** (build in danh sách thiếu), không điền cho đủ.
- Nội dung do AI soạn (kể cả do chính agent soạn khi Long yêu cầu) → `source: ai-draft`, `reviewed: false`. Chỉ Long đổi thành `true`.
- Test dùng dữ liệu trong `docs/test-cases/` và `content/_examples/`. Thấy test case có vẻ sai dữ liệu → hỏi Long, không sửa test cho khớp code.
- Từ vựng tham chiếu bằng `form` + `reading`; không viết tay `ent_seq`.

## File cấm commit / cấm tự ý sửa

**Không bao giờ commit:** `data/` (gồm `user.db`, `content.db`, `recordings/`), `.cache/`, `.env` và mọi `.env.*` trừ `.env.example`, file xuất Mining, mọi tài liệu khách hàng.

**Không sửa nếu Long chưa yêu cầu rõ:**
- `docs/business.md`, `docs/brse-competency.md` (đề xuất thay đổi → hỏi trước)
- `docs/test-cases/*.yaml` (đây là đáp án chuẩn)
- Nội dung `content/**` có `reviewed: true`
- Migration đã có trong `packages/db/migrations/` (chỉ thêm migration mới, không sửa cái cũ)
- `content/ids.snapshot.txt` (chỉ cập nhật qua `pnpm content:build --accept-ids` khi Long đồng ý)
- `.claude/skills/**`, `.claude/settings.json`, `.claude/hooks/**`, `CLAUDE.md` (riêng `HANDOFF.md` thì **phải** cập nhật thường xuyên)
- Trang ghi nguồn dữ liệu / license
- `design/stickers/**` (ảnh do Long thiết kế – không vẽ lại, không chỉnh màu)

## Luật cứng

- **Business trước, code sau.** Yêu cầu mới làm thay đổi nghiệp vụ → hỏi Long, sửa `business.md`/`specs.md` trước.
- **ID nội dung là chuỗi ổn định** (`k:晴`, `v:<ent_seq>`, `g:<slug>`, `r:<slug>`…). Không ID tự tăng cho nội dung. Đổi/xóa ID chỉ qua migration hoặc `deprecated` (specs.md S6).
- **Câu chuyện văn hóa từ trải nghiệm thật** phải ẩn danh hoàn toàn trước khi vào `content/culture/`.
- **Dữ liệu nhạy cảm không đi ra ngoài:** Mining, real-talk log, ghi âm không bao giờ gửi tới AI, Telegram hay log (specs.md S11).
- **Telegram bot** chỉ trả lời `TELEGRAM_ALLOWED_CHAT_ID`.
- Chỉ import dữ liệu có license mở đã liệt kê ở `docs/business.md` mục 13.
- **Không có bài tập viết tay.** Bài luyện gõ phím; bài kiểm tra trắc nghiệm; Shadowing/Speaking/Read-aloud dùng giọng nói.
- **Mọi item phải có `register`** và ít nhất một `track`.
- **AI là tùy chọn.** App phải chạy đầy đủ khi `AI_ENABLED=false` (specs.md S7).
- **Server là nơi chấm điểm cuối cùng.** FE chấm trước để phản hồi nhanh bằng chung hàm trong `packages/shared`.
- Không thêm dịch vụ trả phí. Hosting duy nhất: **một máy ảo riêng** của Long (Azure for Students – ADR 011, Long chốt 2026-12-20); không thêm dịch vụ hosting/cloud nào khác khi Long chưa đồng ý. Thư viện mới phải có lý do; quyết định lớn → ADR.

## Ngôn ngữ

- Giao diện: tiếng Việt (chuỗi trong `apps/web/src/i18n/vi.ts`).
- Code, tên biến, comment, commit message: tiếng Anh.
- Tài liệu trong `docs/`: tiếng Việt, thuật ngữ kỹ thuật giữ tiếng Anh.

## Lệnh (có từ M1)

```bash
pnpm install
pnpm dev               # web :5173 + api :3000
pnpm lint              # Biome
pnpm typecheck
pnpm test              # Vitest
pnpm build && pnpm start
pnpm content:download  # tải JMdict/KANJIDIC2… về .cache/sources
pnpm content:validate
pnpm content:build     # sinh data/content.db
pnpm db:generate       # sinh migration user.db sau khi sửa schema
pnpm db:migrate
pnpm db:backup
```

## Quy trình mỗi task

1. Đọc HANDOFF + roadmap, xác định mục đang làm và dòng "Không làm" của milestone. Ghi kế hoạch các bước vào HANDOFF.
2. Làm theo skill FE/BE tương ứng. Hành vi có trong `specs.md` → làm đúng như vậy; có test case trong `docs/test-cases/` → biến thành test trước rồi mới code. Mỗi bước xong → commit + cập nhật HANDOFF (mục "Bàn giao giữa các phiên").
3. Trước khi báo xong: `pnpm lint && pnpm typecheck && pnpm test` phải xanh.
4. Cập nhật `docs/roadmap.md` (tick mục, ghi ngày + ghi chú ngắn) và HANDOFF. Quyết định mới → ADR.
5. Commit: Conventional Commits, tiếng Anh, ngắn gọn (`feat: add review answer endpoint`, `refactor: extract kana normalizer`, `docs: update roadmap M2`).

## Làm việc với Long

- Long code app này trên **macOS** (zsh, Homebrew): lệnh và đường dẫn viết cho macOS trước; chỉ thêm bản Windows khi cần. Đưa từng bước, có lệnh kiểm tra kết quả.
- Code phải chạy được trên cả macOS và Windows: dùng `node:path`, không hardcode `/` hay `\`, không dùng lệnh shell riêng của một hệ điều hành trong script `package.json`.
- Long hay tự viết bản nháp rồi nhờ chỉnh – sửa trên bản của Long, đừng viết lại từ đầu.
- Trả lời ngắn gọn, tự nhiên. Không viết tài liệu kiểu template rườm rà.
