# Design system – nihongo-app

> Mọi màn hình trong `apps/web` theo file này. Muốn đổi màu/font/khoảng cách → sửa token ở đây trước, rồi mới sửa code.
> Đọc cùng `docs/business.md` mục 11 (danh sách màn hình) và skill `frontend-dev`.
> **Mockup** (Claude Design canvas, chỉ chủ tài khoản mở được): https://claude.ai/artifact/HkAapxKmomPKfUCDdQF32H – gồm Dashboard, Review (bấm Play để thử gõ), Lesson, Review mobile. Mockup và file này phải khớp nhau; lệch thì file này thắng, rồi sửa mockup.

Cập nhật lần cuối: 2026-12-02

---

## 1. Hướng thẩm mỹ

**Một câu:** *Vở luyện chữ của học sinh Nhật, chấm bằng bút đỏ của giáo viên.*

App là chỗ Long ngồi ôn mỗi ngày, nên phải yên tĩnh, tập trung vào **một câu hỏi** mỗi lần. Chất liệu lấy từ chính thế giới học tiếng Nhật:

- **Mực chàm (藍)** cho chữ và điều hướng – màu đồng phục, màu vải truyền thống Nhật.
- **Giấy vở hơi xanh xám**, không phải giấy kem.
- **Font kiểu sách giáo khoa (教科書体)** cho chữ đang học, để thấy đúng nét chữ như trong sách.
- **Ô chữ điền (田字格)** mờ phía sau chữ Hán to trong màn ôn.
- **Bút đỏ chấm bài** kiểu giáo viên Nhật: ○ đúng, △ gần đúng, × sai. Đây là **điểm nhấn duy nhất** của app.

**Nguyên tắc:**
1. **Một chỗ táo bạo:** dấu chấm bài ○△× bằng bút đỏ. Mọi thứ còn lại im lặng, kỷ luật.
2. **Một câu hỏi, giữa màn hình.** Không sidebar thông tin, không quảng cáo tính năng trong lúc ôn.
3. **Cấu trúc là thông tin.** Viền, nhãn, màu chỉ xuất hiện khi mang nghĩa (văn phong, kết quả, cấp JLPT) – không trang trí.
4. **Bàn phím trước, chuột sau.** Mọi thứ nhìn thấy được đều có phím tắt nhìn thấy được.
5. **Mượt là không bao giờ phải chờ** (mục 7), không phải nhiều hiệu ứng.

**Ngoại lệ:** sticker Ryū-chan có đổ bóng mềm kiểu minh họa – chỉ dùng cho sticker và màn chúc mừng streak.

**Đã tránh có chủ ý:** nền kem + chữ serif + màu đất nung; nền đen + một màu neon; giao diện chặt thành hàng loạt card bo tròn giống nhau có bóng mờ; nhãn viết HOA giãn chữ trên mỗi tiêu đề; gradient trang trí.

---

## 2. Màu

### 2.1 Bảng màu gốc

| Tên | Light | Dark | Dùng cho |
|---|---|---|---|
| 紙 **Kami** – giấy | `#F5F7F7` | `#121519` | Nền trang |
| 白 **Shiro** – mặt giấy | `#FFFFFF` | `#1A1E23` | Bề mặt nổi (ô ôn, panel) |
| 墨 **Sumi** – mực | `#1E2328` | `#E6E8EA` | Chữ chính |
| 藍 **Ai** – chàm | `#24426B` | `#8EB0DC` | Điều hướng, nút chính, link, focus |
| 朱 **Shu** – son đỏ | `#D2412A` | `#F07A63` | **Chỉ** cho dấu chấm ○ △ ×, con dấu hanko 龍. Không dùng cho nút, không dùng cho lỗi hệ thống |
| 若竹 **Wakatake** – tre non | `#3E9A7C` | `#6CC3A4` | Ryū-chan, thanh tiến độ, trạng thái "đã vững" |
| 山吹 **Yamabuki** – vàng hoa | `#D99A26` | `#E9B75A` | Cảnh báo nhẹ, "gần đúng" (nền), streak sắp mất |

Màu phụ: xám trung tính sinh từ Sumi ở các mức 64% (chữ phụ), 46% (gợi ý), 12% (viền), 6% (nền nhẹ).

### 2.2 Quy tắc

- **Không bao giờ để màu một mình mang nghĩa.** Kết quả luôn có **hình** (○ △ ×) + **chữ** ("Đúng", "Gần đúng – thiếu âm đục", "Sai").
- Chữ trên nền màu dùng tông đậm nhất của chính màu đó.
- Lỗi hệ thống (mất kết nối, lưu thất bại) dùng chàm + icon, **không dùng Shu** – Shu dành riêng cho chấm bài để giữ ý nghĩa.
- Tương phản chữ thường ≥ 4.5:1 ở cả light và dark.

### 2.3 Màu theo loại nội dung (nhãn nhỏ, viền trái 2px)

| Loại | Màu nhãn |
|---|---|
| kanji, radical | Ai |
| vocab | Wakatake |
| grammar | Yamabuki |
| rule (mẹo) | Sumi trên nền xám 6% |
| culture | Ai nhạt |
| passage, template | Sumi, viền xám |

Văn phong **không dùng màu**: hiển thị bằng nhãn chữ ngắn có ký hiệu: `書` văn viết · `話` văn nói công việc · `チャ` chat · `カジュ` đời thường · `標` trung tính.

---

## 3. Chữ

### 3.1 Font

| Vai trò | Font | Lý do |
|---|---|---|
| Giao diện, tiếng Việt, số | **Be Vietnam Pro** | Thiết kế cho dấu tiếng Việt, dấu không chồng lên nhau, có số tabular |
| Tiếng Nhật trong giao diện, câu ví dụ | **Noto Sans JP** | Rõ, đủ chữ, nhiều độ đậm |
| **Chữ đang học** (kanji/từ to trong ôn và lesson), furigana trong lesson | **Klee One** | Kiểu chữ sách giáo khoa: nét giống chữ viết tay chuẩn, nhìn đúng cấu tạo kanji (font gothic hay làm méo nét). Đây là lý do chính để chọn |

Tất cả là font mã nguồn mở, **tự host** qua `@fontsource` (app chạy offline), dùng bản chia theo `unicode-range` để chỉ tải phần chữ cần.

Mọi phần tử chứa tiếng Nhật có `lang="ja"`.

### 3.2 Thang chữ (tỉ lệ 1.25)

| Token | Cỡ | Dùng cho |
|---|---|---|
| `text-xs` | 13px | Nhãn, phím tắt, chú thích |
| `text-sm` | 14px | Chữ phụ |
| `text-base` | 16px | Chữ thường |
| `text-lg` | 20px | Tiêu đề khối, câu ví dụ tiếng Nhật |
| `text-xl` | 25px | Tiêu đề trang |
| `text-2xl` | 31px | Số lớn trên Dashboard |
| `study` | `clamp(72px, 14vw, 128px)` | Chữ đang học trong ôn (Klee One) |
| `study-word` | `clamp(40px, 8vw, 64px)` | Từ nhiều chữ / câu ngắn |

- Hai độ đậm: 400 và 600 (Be Vietnam Pro, Noto Sans JP); Klee One dùng 400.
- Line-height: tiếng Việt 1.6; tiếng Nhật 1.8; tiếng Nhật có furigana 2.1 (chừa chỗ cho `<rt>`, tránh nhảy dòng).
- Độ dài dòng tối đa ~70 ký tự Latin / ~38 ký tự Nhật.
- Không viết HOA cho nhãn. Viết hoa chữ đầu câu.

---

## 4. Khoảng cách, bo góc, viền

- Lưới 4px. Token: `1`=4, `2`=8, `3`=12, `4`=16, `6`=24, `8`=32, `12`=48, `16`=64.
- Bo góc theo **cấp bậc**, không đồng loạt:
  - `radius-sm` 4px – phím `<Kbd>`, nhãn
  - `radius-md` 8px – nút, ô nhập
  - `radius-lg` 14px – **chỉ** mặt giấy ôn bài (khối chính của màn Review/Lesson)
  - Không bo tròn kiểu viên thuốc trừ con dấu hanko (tròn hẳn).
- Viền 1px màu xám 12%. Không dùng bóng đổ; độ nổi thể hiện bằng nền trắng trên nền giấy.
- Danh sách dài (item, rule, lịch sử) là **các hàng có đường kẻ**, không phải lưới card.

---

## 5. Layout

### 5.1 Khung app

- **Desktop (≥ 1024px):** thanh điều hướng dọc bên trái rộng 80px: icon + tên tiếng Việt + tên tiếng Nhật nhỏ bên dưới (Long chốt 2026-12-20 – chỉ icon khó nhận ra), tooltip có phím tắt `g d`, `g r`…; nội dung ở giữa, rộng tối đa 960px.
- **Tablet (640–1023px):** như desktop, nội dung full width có lề 24px.
- **Mobile (< 640px):** thanh điều hướng dưới cùng 5 mục (Hôm nay, Ôn, Học, Nói, Thêm), mỗi mục cũng có tên tiếng Việt + tiếng Nhật. Màn Review/Lesson ẩn thanh điều hướng để tập trung.
- Căn **trái** cho mọi màn có danh sách/nội dung đọc. Căn **giữa** chỉ cho câu hỏi trong Review/Lesson/Shadowing.

### 5.2 Dashboard – "Hôm nay"

Không phải lưới card thống kê. Đọc từ trên xuống như một tờ lịch việc trong ngày.

```
┌──────┬──────────────────────────────────────────────────────────┐
│  ◎   │  Hôm nay · thứ Tư 2/12                          (龍) 7日   │
│  ◇   │                                                [Ryū-chan] │
│  ▢   │  42  cần ôn            12  từ mới                          │
│  ◌   │  ────────────────────────────────────────                 │
│  …   │  [ Bắt đầu ôn  Enter ]   Học mới  L                        │
│      │  ┌ Test kanji đến hạn · 25 câu · 12 phút  Để mai [Làm test T]┐│
│      │                                                            │
│      │  Mẹo hôm nay ─────────────────────────────────────────    │
│      │  Hán Việt "-nh" → âm On kết thúc bằng イ                   │
│      │  生 sinh → セイ · 名 danh → メイ          Bạn sai 4/10 tuần này│
│      │                                                            │
│      │  Mẹo đang yếu · 7 ngày ───────────────────────────────    │
│      │  Biến âm っ            ▓▓▓▓▓░░░░░  52%                      │
│      │  Hán Việt -nh → イ      ▓▓▓▓▓▓░░░░  60%                      │
│      │  ～ている / ～てある    ▓▓▓▓▓▓▓░░░  67%                      │
│      │                                                            │
│      │  Tiến độ N4 · vững / đã học / tổng ───────────────────    │
│      │  Kanji    ▓▓▓▓▓▒░░░░  144 / 180 / 300                      │
│      │  Ngữ pháp ▓▓▓▒░░░░░░  39 / 52 / 130                        │
│      │  Từ vựng  ▓▓▓▓▒░░░░░  525 / 640 / 1500                     │
│      │                                                            │
│      │  Văn hóa công sở · chưa đọc: Tin xấu càng phải báo sớm      │
└──────┴──────────────────────────────────────────────────────────┘
```

- Hai con số "cần ôn / từ mới" là **chữ lớn** (56px, Be Vietnam Pro 600), không bọc trong card – ngoại lệ duy nhất của thang chữ, vì đây là thông tin quan trọng nhất trong ngày.
- Bài test đến hạn là một khung viền mảnh (không phải nút chính), chỉ hiện khi có test đến hạn.
- Thứ tự từ trên xuống cố định: việc hôm nay → mẹo hôm nay → mẹo đang yếu → tiến độ → văn hóa.
- Một nút chính duy nhất: **Bắt đầu ôn**. Nếu không có gì để ôn → nút chính thành **Học mới**.
- Ryū-chan + con dấu streak ở góc phải trên, nhỏ, không chiếm trung tâm.

### 5.3 Review – màn quan trọng nhất

```
┌──────────────────────────────────────────────────────────────────┐
│ ✕ Esc                         ▓▓▓▓▓▓▓▓░░░░░░  17 / 42             │
│                                                                    │
│                    ┌──────────────────────┐                        │
│                    │   ┼        ┼         │  ← ô 田字格 mờ         │
│                    │        晴             │  ← Klee One, 128px     │
│                    │   ┼        ┼         │                        │
│                    └──────────────────────┘                        │
│                     Đọc âm On  ·  kanji · N4                       │
│                                                                    │
│                ┌────────────────────────────────┐                  │
│                │ せい                        ○  │ ← dấu đỏ bút chấm│
│                └────────────────────────────────┘                  │
│                  Đúng · 晴 = TÌNH · Hán Việt -nh → イ               │
│                                                                    │
│   R nghe lại  F xem mẹo  E dễ  H furigana  Z tôi đúng  ↵ câu tiếp  │
└──────────────────────────────────────────────────────────────────┘
```

- Mặt giấy ôn (`radius-lg`, nền Shiro) là khối duy nhất có bo góc lớn.
- Vùng kết quả **luôn chiếm sẵn chỗ** (kể cả khi chưa trả lời) → không bao giờ nhảy layout.
- Ô nhập rộng tối đa 480px, chữ 25px, căn giữa.
- Dòng phím tắt ở đáy, chữ `text-xs`, màu xám 64%.
- Mobile: chữ học `clamp` nhỏ lại, ô nhập dính phía trên bàn phím ảo, dòng phím tắt ẩn.

### 5.4 Lesson

```
 Mẹo ──────────────────────────────────────────────────────────
 Phần chỉ âm 青 (セイ)
 Chữ có thành phần 青 thường đọc セイ.

  晴   清   静   精          ← dãy chữ thuộc mẹo, chữ đang học tô Ai
  ▔▔
 晴  はれ / セイ                                     ▶ nghe  N
 trời nắng · TÌNH
 今日は晴れです。  Hôm nay trời nắng.         標
                                       ← → chuyển chữ · Enter làm quiz
```

### 5.5 Các màn khác (nguyên tắc chung)

- **Item / Rule detail:** một cột đọc, căn trái, chữ lớn ở đầu, các phần cách nhau bằng đường kẻ + tiêu đề nhỏ.
- **Stats:** biểu đồ thanh ngang theo rule (dài nhất = yếu nhất ở trên cùng), không dùng biểu đồ tròn.
- **Speaking / Read-aloud:** văn bản ở giữa, nút ghi âm lớn hình tròn viền Ai (giữ Space để nói), sóng âm đơn giản một màu.
- **Test trắc nghiệm:** giống Review (một câu giữa màn) nhưng 4 lựa chọn dạng hàng có số 1–4 bên trái, đồng hồ đếm ngược nhỏ ở góc trên phải (đổi sang Yamabuki khi còn < 20% thời gian). **Không** hiện ○△× từng câu – chỉ chấm ở màn kết quả, giống thi thật.
- **Kết quả test:** điểm từng phần là thanh ngang có vạch điểm sàn và điểm đỗ; dưới là xu hướng các lần trước (đường đơn sắc), rồi danh sách câu sai.
- **Culture:** trình bày như một trang truyện ngắn: tiêu đề, đoạn truyện, câu thoại Nhật in Noto Sans JP lớn hơn, khối "Bài học" có viền trái Ai.

---

## 6. Thành phần chính

| Component | Ghi chú thiết kế |
|---|---|
| `StudyCard` | Nền Shiro, `radius-lg`, ô 田字格 vẽ bằng SVG 2 đường nét đứt màu xám 12% chỉ khi đang hỏi một kanji đơn |
| `AnswerInput` | Trạng thái: chờ (viền xám) · đang gõ IME (gạch chân Ai dưới phần đang chuyển) · đúng (dấu ○ đỏ ở cuối ô) · gần đúng (dấu △, nền Yamabuki 10%, rung nhẹ 2 lần 4px) · sai (dấu ×, hiện đáp án đúng bên dưới) |
| `GradeMark` | ○ △ × vẽ bằng SVG nét bút (đầu nét hơi to, cuối nét thon), màu Shu, xoay -6° như tay giáo viên |
| `Kbd` | Nền xám 6%, viền 12%, `radius-sm`, chữ `text-xs` |
| `RegisterTag` | Ký hiệu Nhật + tooltip tiếng Việt, không màu |
| `JlptBadge` | Chữ `N4` nhỏ, viền 1px, không nền |
| `Furigana` | `<ruby>` với `rt` 50% cỡ chữ, màu xám 64%; công tắc ẩn/hiện toàn cục phím `H` |
| `HankoStamp` | Vòng tròn viền Shu 2.5px, chữ 龍 bên trong, xoay -12° |
| `RyuChan` | Ảnh WebP theo 6 giai đoạn + trạng thái ngủ, từ bộ sticker của Long (`design/stickers/`); kích thước cố định, preload giai đoạn hiện tại |
| `LeaveTicket`, `RankBadge`, `SecretTitle` | Vẽ bằng code theo style bộ sticker (màu và viền ở `design/stickers/README.md`) |
| `ProgressRule` | Thanh 4px, nền xám 12%, phần đã đạt Wakatake |

shadcn/ui được dùng làm **khung hành vi** (dialog, dropdown, tooltip, toast…), còn màu/viền/bo góc lấy từ token ở file này.

---

## 7. Chuyển động và độ mượt

### 7.1 Chuyển động

| Token | Thời gian | Easing | Dùng cho |
|---|---|---|---|
| `dur-fast` | 120ms | `cubic-bezier(0.2, 0, 0, 1)` | Hover, focus, đổi trạng thái nút |
| `dur-base` | 180ms | `cubic-bezier(0.2, 0, 0, 1)` | Chuyển câu hỏi, mở panel |
| `dur-mark` | 260ms | `cubic-bezier(0.3, 0, 0.2, 1)` | Nét bút ○△× tự vẽ (stroke-dashoffset) |
| `dur-celebrate` | ≤ 2000ms tổng | – | Màn chúc mừng streak (bỏ qua bằng phím bất kỳ) |

- **Chuyển câu:** câu cũ mờ đi + dịch lên 8px (120ms) → câu mới hiện ra (180ms). Không trượt ngang cả màn.
- **Chấm bài:** nét bút ○ tự vẽ 260ms – đây là chuyển động đáng chú ý duy nhất trong phiên ôn.
- Chỉ animate `opacity` và `transform` (không animate width/height/top/left).
- Không có hiệu ứng xuất hiện cho từng khối khi mở trang. Không hover-nhảy card.
- `prefers-reduced-motion: reduce` → bỏ mọi dịch chuyển; dấu ○△× hiện ngay, không vẽ nét.

### 7.2 Độ mượt – ngân sách hiệu năng

| Chỉ số | Mục tiêu |
|---|---|
| Phím Enter → hiện dấu chấm | < 50ms (chấm sơ bộ ở FE bằng `checkAnswer`, server xác nhận ngầm) |
| Enter → câu tiếp theo hiện | < 100ms (đã tải trước) |
| Chuyển trang khi dữ liệu đã cache | < 100ms |
| Mở app lần đầu (localhost) | < 1s tới khi dùng được |
| Nhảy layout (CLS) | ~0 |

Cách đạt:
- **Tải trước** 10 câu tiếp theo + audio của chúng khi bắt đầu phiên; khi còn 3 câu thì tải tiếp.
- **Giao diện lạc quan:** hiện kết quả ngay theo chấm sơ bộ; nếu server chấm khác (hiếm) thì sửa lại kèm thông báo nhỏ.
- **Chừa chỗ sẵn** cho furigana, vùng kết quả, ảnh Ryū-chan (kích thước cố định) → không nhảy layout.
- Chia code theo route; màn Review không tải thư viện biểu đồ.
- Font: preload Be Vietnam Pro; font Nhật tải theo `unicode-range`; `font-display: swap`.
- Dữ liệu dashboard dùng skeleton đúng kích thước nội dung thật, không dùng spinner giữa màn.

---

## 8. Dark mode

- Theo hệ điều hành mặc định, có công tắc trong Settings (Sáng / Tối / Theo hệ thống).
- Nền tối là xanh than (`#121519`), không đen tuyền; mặt giấy ôn sáng hơn nền một bậc.
- Shu sáng lên (`#F07A63`) để dấu chấm vẫn nổi trên nền tối.
- Ô 田字格 trong dark mode dùng xám 16% để vẫn thấy.

---

## 9. Khả năng truy cập (mức sàn, không bàn cãi)

- Focus bàn phím luôn nhìn thấy: viền Ai 2px cách 2px.
- Mọi icon-only button có `aria-label` tiếng Việt.
- Kết quả chấm được đọc bằng `aria-live="polite"`.
- Vùng bấm trên mobile ≥ 44×44px.
- Không có thông tin chỉ truyền bằng màu (xem 2.2).

---

## 10. Token cho code

Đặt ở `apps/web/src/styles/tokens.css` (biến CSS), Tailwind đọc qua theme; shadcn/ui ánh xạ như sau:

| Biến shadcn | Token |
|---|---|
| `--background` | Kami |
| `--card`, `--popover` | Shiro |
| `--foreground` | Sumi |
| `--primary` | Ai |
| `--primary-foreground` | Shiro |
| `--muted` | xám 6% |
| `--muted-foreground` | xám 64% |
| `--border`, `--input` | xám 12% |
| `--ring` | Ai |
| `--destructive` | Ai đậm + icon (không dùng Shu – xem 2.2) |
| `--radius` | 8px |

Token riêng thêm: `--mark` (Shu), `--growth` (Wakatake), `--caution` (Yamabuki), `--font-study` (Klee One), `--font-ja` (Noto Sans JP), `--font-ui` (Be Vietnam Pro), `--dur-*`, `--ease-standard`.

---

## 11. Tham khảo cảm giác (chỉ tham khảo, không sao chép)

- Nhịp ôn một câu/màn hình: WaniKani, jpdb.
- Cảm giác gõ phím tức thì, tối giản: Monkeytype.
- Chất liệu: vở luyện chữ 田字格, sách giáo khoa tiểu học Nhật, bút đỏ chấm bài ○△×, con dấu hanko.

---

## 12. Checklist review UI (trước khi merge một màn)

- [ ] Có đúng một nút chính trên màn
- [ ] Shu chỉ xuất hiện ở dấu chấm bài / hanko
- [ ] Không nhảy layout khi trả lời, khi hiện furigana, khi tải xong dữ liệu
- [ ] Dùng hết bằng bàn phím; phím tắt hiển thị
- [ ] Đúng ở 375px, 1024px, 1440px; đúng ở light và dark
- [ ] `prefers-reduced-motion` đã xử lý
- [ ] Tiếng Nhật có `lang="ja"`, chữ đang học dùng `--font-study`
