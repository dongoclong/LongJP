# Design system – nihongo-app

> Mọi màn hình trong `apps/web` theo file này. Muốn đổi màu/font/khoảng cách → sửa token ở đây trước, rồi mới sửa code.
> Đọc cùng `docs/business.md` mục 11 (danh sách màn hình) và skill `frontend-dev`.
> **Mockup** (Claude Design canvas, chỉ chủ tài khoản mở được): https://claude.ai/artifact/7vGmoTSVpJPBCQUd1gwdiZ – hàng **B** (Hôm nay máy tính + điện thoại, Ôn) là bản Long chọn 2026-12-31. Hàng A là hướng đã loại. File này và mockup lệch nhau thì file này thắng.

Cập nhật lần cuối: 2026-12-31 – **hướng "Lưới Thụy Sĩ"** (Long chốt), thay toàn bộ hướng "桜×抹茶" (2026-12-23) và phần đánh bóng M8. Bản cũ xem git history.

---

## 1. Hướng thẩm mỹ

**Một câu:** *Áp phích Thụy Sĩ: nền trắng, một mảng màu xanh lớn, một con số hoặc một chữ thật to – và cây bút đỏ của giáo viên vẫn chấm bài.*

Long ngồi học mỗi ngày, nên app phải **đọc nhanh, không mỏi mắt, không có gì thừa**. Chất liệu:

- **Lưới và đường kẻ** thay cho thẻ nổi: các phần tách nhau bằng khoảng trắng và đường kẻ, không bằng bóng, nền màu hay khung bo tròn.
- **Cỡ chữ là trang trí duy nhất:** con số việc hôm nay và chữ đang học chiếm hẳn một mảng màn hình.
- **Một màu:** xanh `#0F766E`. Mỗi màn có **một mảng xanh** (`field`) chứa việc chính của màn đó; phần còn lại đen trên trắng.
- **Klee One** cho chữ đang học – giữ từ bản cũ.
- **Bút đỏ chấm bài** ○ △ × (Shu) – vẫn là thứ duy nhất màu đỏ trong app.

**Nguyên tắc:**
1. **Một nút chính mỗi màn:** nền xanh trên trang trắng, nền trắng trong mảng xanh.
2. **Câu hỏi và chỗ trả lời ở cạnh nhau**, mắt không phải đi xa.
3. **Căn trái.** Chỉ chữ đang học trong mảng xanh được căn giữa.
4. **Bàn phím trước, chuột sau.** Mọi thứ nhìn thấy được đều có phím tắt nhìn thấy được.
5. **Mượt là không bao giờ phải chờ** (mục 7), không phải nhiều hiệu ứng.

**Sticker Ryū-chan** (`design/stickers/`) dùng ở chuỗi ngày, trang trống (`ryu-sleeping`) và màn chúc mừng – không vẽ lại, không chỉnh màu. Đây là chỗ duy nhất có hình minh họa.

**Đã tránh có chủ ý:** bóng đổ, gradient, họa tiết nền, khối bo tròn, thẻ lồng thẻ; mỗi tab một màu; nhãn viết HOA giãn chữ; màu đỏ cho nút hay lỗi hệ thống.

---

## 2. Màu

### 2.1 Bảng màu

| Token | Light | Dark | Dùng cho |
|---|---|---|---|
| `paper` | `#FFFFFF` | `#101413` | Nền mọi thứ (trang, nav, ô nhập, panel nổi) |
| `ink` | `#111614` | `#EDF1EF` | Chữ chính, viền nút phụ, đường kẻ đậm đầu mỗi phần |
| `sub` | `#4B5552` | `#A7B2AE` | Chữ phụ, nhãn |
| `hint` | `#66706D` | `#8A9591` | Placeholder, chú thích mờ |
| `line` | `#D5DAD8` | `#2D3734` | Đường kẻ mảnh giữa các hàng |
| `line-strong` | `#8A9592` | `#66726D` | Viền ô nhập |
| `fill` | `#EAEEEC` | `#1D2422` | Rãnh thanh tiến độ, ô trống, hover |
| `teal` | `#0F766E` | `#0F766E` | **Mảng xanh**, nút chính (chữ trắng) |
| `teal-ink` | `#0F766E` | `#5CC4B9` | Xanh dùng làm **chữ, thanh, viền** trên nền trang: link, mục đang chọn, focus |
| `teal-soft` | `#E4F2F0` | `#14302D` | Nền nhạt: lựa chọn đang chọn, câu trả lời đúng |
| `caution` / `-ink` / `-soft` | `#B7791F` / `#6A4700` / `#FDF0D0` | `#E0AC4A` / `#F2CF7E` / `#332810` | Lỗi hệ thống, "gần đúng", sắp hết giờ, dưới điểm sàn |
| `shu` | `#D2412A` | `#F07A63` | **Chỉ** dấu chấm ○ △ ×, con dấu hanko 龍 |

**Trong mảng xanh** (`.field`) mọi token đổi theo: chữ trắng, chữ phụ `#E3F3F0`, đường kẻ trắng 35%, rãnh trắng 22%, nút chính nền trắng chữ xanh, nút phụ viền trắng. Component không cần biết mình đang ở đâu.

Màu dark do agent đề xuất (Long chưa duyệt dark mode – mục 8).

### 2.2 Quy tắc

- **Không bao giờ để màu một mình mang nghĩa.** Kết quả luôn có **hình** (○ △ ×) + **chữ** ("Đúng", "Gần đúng – thiếu âm đục", "Sai"); tab có tên; trạng thái mục có chữ.
- Tab, kỹ năng, loại nội dung (kanji/từ/ngữ pháp) và cấp JLPT phân biệt bằng **chữ**, không bằng màu.
- Lỗi hệ thống (mất kết nối, lưu thất bại) dùng `caution` + icon, **không dùng Shu** – Shu dành riêng cho chấm bài.
- Tương phản chữ thường ≥ 4.5:1 ở cả light và dark (đã đo: trắng trên teal 5.5, chữ phụ trong mảng xanh 4.8, `sub` 7.7, `hint` 5.1, teal trên teal-soft 4.8; bản tối mọi cặp ≥ 6.0).
- Văn phong **không dùng màu**: nhãn chữ ngắn có ký hiệu `書` văn viết · `話` văn nói công việc · `チャ` chat · `カジュ` đời thường · `標` trung tính.

---

## 3. Chữ

### 3.1 Font

| Vai trò | Font | Lý do |
|---|---|---|
| Giao diện, tiếng Việt, số | **Be Vietnam Pro** | Thiết kế cho dấu tiếng Việt, dấu không chồng lên nhau, có số tabular |
| Tiếng Nhật trong giao diện, câu ví dụ | **Noto Sans JP** | Rõ, đủ chữ, nhiều độ đậm |
| **Chữ đang học** (kanji/từ to trong ôn và lesson), furigana trong lesson | **Klee One** | Kiểu chữ sách giáo khoa: nét giống chữ viết tay chuẩn, nhìn đúng cấu tạo kanji |

Tất cả là font mã nguồn mở, **tự host** qua `@fontsource` (app chạy offline), dùng bản chia theo `unicode-range` để chỉ tải phần chữ cần.

Mọi phần tử chứa tiếng Nhật có `lang="ja"`.

### 3.2 Thang chữ

| Token | Cỡ | Dùng cho |
|---|---|---|
| `text-xs` | 13px | Nhãn, phím tắt, chú thích |
| `text-sm` | 14px | Chữ phụ |
| `text-base` | 16px | Chữ thường, chữ nút |
| `text-lg` | 18px | Tiêu đề phần, câu ví dụ tiếng Nhật |
| `text-xl` | 21px | Tên việc trong danh sách "Sau đó", tên cấp |
| `text-2xl` | 30px | Chữ kết quả ("Đúng"), câu đang hỏi trong mảng xanh |
| `text-title` | `clamp(36px, 5vw, 56px)` | Tiêu đề trang trong mảng xanh |
| `text-hero` | `clamp(150px, 19vw, 248px)` | Con số việc hôm nay |
| `text-study` | `clamp(72px, 14vw, 140px)` | Chữ đang học ở trang mục, Học mới (Klee One) |
| `text-study-word` | `clamp(40px, 6vw, 72px)` | Từ nhiều chữ / câu ngắn |

- Trong mảng xanh của phiên ôn, một kanji to theo khung (tới 400px).
- Ba độ đậm: 400, 600 và 700 (700 cho tiêu đề và số lớn); Klee One dùng 400.
- Line-height: tiếng Việt 1.6; tiếng Nhật 1.8; tiếng Nhật có furigana 2.1 (chừa chỗ cho `<rt>`, tránh nhảy dòng).
- Độ dài dòng tối đa ~70 ký tự Latin / ~38 ký tự Nhật.
- Không viết HOA cho nhãn. Viết hoa chữ đầu câu. Tiêu đề không được gãy dòng giữa số và đơn vị (`0日` dùng `white-space: nowrap`).

---

## 4. Khoảng cách, bo góc, viền

- Lưới 4px. Token: `1`=4, `2`=8, `3`=12, `4`=16, `5`=20, `6`=24, `8`=32, `10`=40, `12`=48.
- Bo góc: **4px** cho mọi thứ bấm hoặc gõ được (nút, ô nhập, lựa chọn); 3px cho `<Kbd>`; mảng xanh, thanh tiến độ, ô ngày: **0**. Tròn hẳn chỉ dành cho nút micro.
- **Không có bóng đổ.** Thứ nổi trên trang (menu "Thêm", panel mẹo) có viền trên đậm 2px màu `ink`.
- **Đường kẻ:** đầu mỗi phần kẻ đậm 2px `ink`, giữa các hàng kẻ mảnh 1px `line`. Không đóng khung cả phần.
- Khoảng cách giữa hai cột nội dung 48px, giữa hai phần 48px (mobile 36px).

---

## 5. Layout

### 5.1 Khung app

- **Cột nội dung 1200px** ở giữa, lề 48px (tablet 32px, mobile 20px). Mảng xanh **tràn hết bề ngang** màn hình, chữ bên trong vẫn thẳng cột nội dung.
- **Từ 768px:** nav chữ nằm ngang trên cùng, cao 64px, dính khi cuộn, kẻ mảnh bên dưới. Mỗi mục: tên tiếng Việt (15px/600) + tên tiếng Nhật nhỏ bên dưới (Long yêu cầu 2026-12-20); mục đang mở chữ xanh + **vạch xanh 3px trượt** tới. Trang con giữ sáng tab mẹ (Văn hóa → Đọc, Thi thử/Chuỗi ngày → Thống kê, Duyệt → Cài đặt). Tooltip có phím tắt `g d`, `g r`…
- **Dưới 768px:** nav dưới cùng 5 mục (Hôm nay, Ôn, Học, Nói, Thêm), icon + tên, vạch xanh ở mép trên mục đang mở, vùng bấm ≥ 44px. Màn Review/Lesson ẩn nav để tập trung.
- **Đầu trang** (`PageHead`): mảng xanh ngay dưới nav: tiêu đề `text-title`, một câu giới thiệu, thanh chọn/nút chính của tab; bên phải là con số tổng (vd. "8 / 56 đã học") cỡ lớn thay cho vòng tròn.

### 5.2 Dashboard – "Hôm nay"

```
┌ Hôm nay  Ôn  Học  Nói  Thống kê  Viết  Đọc  Đào từ  Cài đặt ───────────┐
├──────────────────────────────┬─────────────────────────────────────────┤
│▓ Hôm nay      Thứ Năm, 31/12 ▓│ Sau đó                                  │
│▓                             ▓│ ─────────────────────────────────────── │
│▓   ██████   ██████           ▓│ Học mới                    [Học mới L]  │
│▓       ██   ██  ██           ▓│ 10 mục ở lô tiếp theo, còn 2846 mục     │
│▓   ██████   ██████           ▓│ ─────────────────────────────────────── │
│▓   ██       ██  ██           ▓│ Test kanji đến hạn  [Để mai][Làm test T]│
│▓   ██████   ██████           ▓│ 10 câu · 12 phút                        │
│▓ thẻ cần ôn, đã xong 0       ▓│ ─────────────────────────────────────── │
│▓ [ Bắt đầu ôn             ↵ ]▓│ T2 T3 T4 T5 T6 T7 CN      🥚 0日        │
├──────────────────────────────┴─────────────────────────────────────────┤
│ Giáo trình N5            Mẹo hôm nay              Luyện thêm            │
│ 1. Tự giới thiệu  8/56   Hán Việt -n/-m → ン      Đọc hiểu           →  │
│ ▬▬▬                      三 tam  サン             Viết               →  │
│ 2. Đồ vật…        3/47   人 nhân ジン             Nói                →  │
├────────────────────────────────────────────────────────────────────────┤
│ Mẹo đang yếu · Tiến độ JLPT (N5 N4 N3 N2) · Chờ duyệt                   │
└────────────────────────────────────────────────────────────────────────┘
```

- **Mảng xanh** (nửa trái, tràn mép) chứa **việc chính** của hôm nay: con số `text-hero`, một câu nói con số đó là gì, một nút trắng. Còn thẻ đến hạn → "28 / thẻ cần ôn, đã xong 9" + **Bắt đầu ôn**. Hết thẻ → số mục của lô tiếp theo + **Học mới**. Không còn gì → số 0 và câu "Hôm nay xong hết rồi", không có nút.
- **Sau đó** (nửa phải): mỗi việc còn lại một hàng – Học mới, test kanji đến hạn, tối đa một đề thi thử (specs S19 h2). Phím `L`, `T`.
- Dưới cùng nửa phải: **dải tuần** T2 → CN, mỗi ngày một ô vuông 36px: đã học = hanko 龍, dùng vé 休, kỳ nghỉ 暇, hôm nay chưa học = viền xanh; cạnh đó Ryū-chan + `N日`. Bấm mở Chuỗi ngày.
- **Ba cột** (mobile xếp dọc): **Giáo trình** của cấp đang học – 3 bài từ bài đang dở; **Mẹo hôm nay** + 3 chữ ví dụ; **Luyện thêm** – Đọc hiểu, Viết, Nói, và chuyện văn hóa chưa đọc.
- Dưới nữa: mẹo đang yếu, **Tiến độ JLPT** 4 cột N5–N2 (mobile chỉ cấp đang học), dòng **Chờ duyệt** (S20 ý 5).
- Mobile: mảng xanh → Sau đó → dải tuần → ba phần → còn lại.

### 5.3 Review – màn quan trọng nhất

```
┌───────────────────────────────┬───────────────────────────────┐
│▓ Kanji                    N5 ▓│ ▬▬▬▬▬────────────  9 / 28 [✕] │
│▓                             ▓│                               │
│▓                             ▓│ Gõ cách đọc                   │
│▓            日               ▓│ にち                        ○ │
│▓         (tới 400px)         ▓│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ │
│▓                             ▓│ Đúng                          │
│▓                             ▓│ ───────────────────────────── │
│▓                             ▓│ Mẹo   Hán Việt -t → ツ / チ    │
│▓                             ▓│                               │
│▓ Đọc âm On                   ▓│ [Nghe lại R][Xem mẹo F][Dễ E] │
│▓ 日 = NHẬT                   ▓│ [Câu tiếp                  ↵] │
└───────────────────────────────┴───────────────────────────────┘
```

- **Chia đôi từ 900px** (và mọi màn ngang thấp < 760px, rộng ≥ 640px): trái là mảng xanh cao hết màn – loại thẻ + cấp ở trên, chữ đang hỏi ở giữa, đang hỏi gì + dòng phụ ở dưới; phải là tiến độ, ô trả lời, kết quả, nút.
- **Hẹp hơn:** tiến độ trên cùng, mảng xanh tràn ngang cao ~30% màn, rồi ô trả lời ngay bên dưới. Không cuộn từ cao 640px trở lên.
- Thanh tiến độ 4px vuông; nút thoát là ô vuông 44px viền `ink`.
- **Ô nhập** là một dòng kẻ, không phải hộp: chữ to căn trái (kana 48px, IME 34px, tiếng Việt 30px; mobile nhỏ hơn một bậc), gạch dưới 4px (chờ: `ink`; đang focus/đúng: `teal-ink`; gần đúng: `caution`; sai: `ink`, hiện đáp án bên dưới). Dấu ○△× ở cuối dòng.
- Trắc nghiệm: 4 hàng có đường kẻ, số 1–4 bên trái.
- **Kết quả**: chữ "Đúng / Gần đúng / Sai" cỡ `text-2xl`, dưới là các hàng nhãn – giá trị có đường kẻ. Vùng này **luôn chiếm sẵn chỗ** → không bao giờ nhảy layout.
- **Không để lỡ đáp án vì bấm vội:** Enter đúp (< 400ms) hoặc giữ Enter không bỏ qua câu sai, không ăn mất lượt gõ lại của câu gần đúng, không đóng màn kết thúc hay màn chúc mừng. Câu đang chờ server chấm: Enter đợi có kết quả. Trả lời đúng thì Enter đi tiếp ngay.
- **Không lộ đáp án:** thẻ mẹo và thẻ văn hóa chỉ hiện tên mẹo / tên bài học **sau** khi trả lời. Nghĩa dài chỉ hiện 3 nghĩa đầu.
- **Câu nghe:** dưới ô nhập có link "Chưa nghe được – để câu nghe lại sau" (mọi câu nghe rời phiên, màn kết thúc ghi còn lại mấy câu). Máy không có giọng Nhật thì nói rõ ở dòng phụ. Trả lời xong luôn hiện **mặt chữ** của từ (to, như đáp án khi sai) + nghĩa, kể cả khi đúng.
- **Tự đọc to** tiếng Nhật một lần sau mỗi câu đã chấm (không đọc khi "gần đúng" / "âm khác" – sẽ lộ đáp án); sang câu mới thì ngừng đọc. Nút loa 44px cạnh số đếm bật/tắt (phím `A`), loa gạch chéo = đang tắt.
- **Từ trùng cách viết** (一日 いちにち / ついたち): thẻ cách đọc kèm nghĩa, thẻ nghĩa kèm cách đọc, ở dòng phụ cuối mảng xanh.
- Mất mạng: báo "không lưu được" ở đúng câu đó (không bám sang câu sau), màn kết thúc ghi tổng số câu chưa lưu.
- Trả lời sai: đáp án đúng hiện to (`text-2xl`, từ ngắn dùng Klee One) trong vùng kết quả, các cách viết/đọc khác cũng được nhận thì nhỏ và nhạt bên cạnh (có chữ hiếm).
- Đang gõ thì cuối ô có nút vuông "Nộp" (đúng chỗ sẽ hiện dấu chấm) – điện thoại không cần phím Enter của bàn phím ảo.
- Từ **3 câu đúng liền**: nhãn "N câu đúng liền" dưới số đếm, không chiếm chỗ; chỉ nảy ở mốc 3, 5, 10, 20… (nảy ở mọi câu thì rối mắt).
- **Màn kết thúc:** % đúng là con số lớn trong mảng xanh, "x / y câu đúng", thời gian, chuỗi đúng dài nhất; bên dưới là "Cần xem lại" – mỗi câu sai một dòng (tiếng Nhật bên trái, cách đọc / nghĩa / dạng bài bên phải), bấm hoặc phím `1`–`9` mở mục đó **ngay trên màn này**, `Esc` đóng lại, danh sách vẫn còn. Không khen chê khi điểm thấp.
- Desktop: hàng nút phụ có viền (kèm phím tắt, bấm chuột cũng được), dưới là nút chính "Câu tiếp ↵" rộng hết cột; khu này giữ chiều cao ở cả hai pha; mobile: hàng nút 3 cột + nút chính 56px dính đáy, ô nhập dính trên bàn phím ảo.

### 5.4 Lesson / thẻ học

Một tờ căn trái (`ItemSheet`), dùng chung cho Học mới, trang mục và trang mẹo. Kanji: chữ lớn trên mảng xanh vuông bên trái, On/Kun/Hán Việt/nghĩa bên phải (mobile: xếp dọc). Đầu màn giống phiên ôn: tên bước, thanh tiến độ, vị trí, thoát.

Thứ tự trên thẻ từ vựng (specs S20 ý 3): chữ học (Klee One) + cách đọc → **chip Hán Việt** từng chữ (ô viền mảnh, chữ kanji Klee One + âm Hán Việt in hoa) → **nghĩa** (tiếng Việt nếu đã duyệt; không thì tối đa 3 nghĩa tiếng Anh + chip `EN` viền + "xem thêm") → **câu ví dụ** (tối đa 2, từ đang học gạch chân xanh, nút `▶ nghe`) → **Cách viết khác** (thu gọn, `<details>`).

```
 Mẹo ────────────────────────────────────────────────────
 Phần chỉ âm 青 (セイ) – Chữ có thành phần 青 thường đọc セイ.
 [晴] [清] [静] [精]        ← chữ đang học màu xanh, gạch chân

 晴れ  はれ                                       ▶ nghe  N
 (晴 TÌNH)                                        ← chip Hán Việt
 trời nắng
 今日は晴れです。  Hôm nay trời nắng.     ▶ nghe   標
                                  ← → chuyển chữ · Enter làm quiz
```

### 5.5 Các màn khác (nguyên tắc chung)

- **Đầu mỗi tab:** `PageHead` (5.1) chứa việc chính của tab đó và nút chính.
- **Danh sách và form nằm trong phần có tiêu đề** (`Section`: kẻ đậm 2px + tiêu đề 18px). Hai cột thì mỗi cột xếp độc lập (cột ngắn không để lỗ giữa trang).
- **Giáo trình:** đầu trang có nút "Tiếp tục: Bài n" + số mục đã học; danh sách bài là các hàng có đường kẻ, số bài to bên trái, 2 cột từ 768px, đọc **từ trên xuống rồi sang cột** (↓ đi xuống); bài đang dở có số màu xanh và nhãn chữ, bài xong có dấu ✓.
- **Một bài:** kanji là lưới ô vuông; mẹo, từ, ngữ pháp là hàng có nhãn trạng thái bằng chữ (đã vững nền xanh nhạt · còn lại viền · chưa mở + 🔒).
- **Item / Rule detail:** một tờ căn trái, chữ lớn ở đầu, các phần cách nhau bằng đường kẻ + tiêu đề nhỏ.
- **Stats:** đầu trang có % đúng cỡ lớn; hai cột: mẹo (yếu nhất ở trên), lỗi lặp lại | kỹ năng, cấp, dạng câu; cuối trang là độ phủ mỗi cấp. Thanh ngang vuông 4px, nhãn và số ở trên thanh.
- **Chuỗi ngày:** thẻ tem tháng bên trái, cấp bậc và vé nghỉ phép bên phải.
- **Đọc hiểu:** bài đọc bên trái (đứng yên khi cuộn câu hỏi), câu hỏi bên phải từ 1024px; mobile xếp dọc.
- **Speaking / Read-aloud:** văn bản lớn căn trái, nút ghi âm tròn lớn màu xanh (`Space`: bắt đầu / câu sau / xong), sóng âm một màu. Câu đang đọc nền `teal-soft`, câu khác nhạt đi; từ máy nghe sai: nền `caution-soft` + gạch chân (không dùng Shu – đây không phải dấu chấm).
- **Test trắc nghiệm:** 4 lựa chọn là 4 hàng có số 1–4 bên trái; đồng hồ đếm ngược ở góc phải trên (đổi sang `caution` khi còn < 20% thời gian). **Không** hiện ○△× từng câu – chỉ chấm ở màn kết quả. Thi thử đầy đủ: đồng hồ của **phần đang làm**; giữa hai phần là màn nghỉ (tên phần sắp tới, số câu, số phút, các phần đã xong) với một nút chính.
- **Kết quả test:** tổng điểm cỡ lớn trong mảng xanh; điểm từng phần là thanh ngang có vạch điểm sàn và điểm đỗ; dưới là xu hướng các lần trước (`TrendLine`: đường 2px một màu, chấm 8px bấm được, vạch điểm đỗ nét đứt có nhãn, chỉ ghi số ở điểm cuối, rê chuột/focus hiện ngày + điểm), rồi danh sách câu sai.
- **Culture:** như trang truyện ngắn: tiêu đề, đoạn truyện, câu thoại Nhật Noto Sans JP lớn hơn, phần "Bài học" có vạch xanh 4px bên trái.
- **Cài đặt:** các nhóm là `Section`, 2 cột từ 768px, mỗi dòng một cài đặt có đường kẻ.
- **Duyệt nháp (nội dung, nghĩa):** mỗi nháp một phần. Nháp vừa hiện < 0,4 giây hoặc phím Enter đang giữ → Enter **không** duyệt (bấm thừa một lần không được duyệt luôn mục kế khi chưa đọc); nháp đã sửa thì duyệt được ngay.
- **Trang trống / chưa có dữ liệu:** sticker `ryu-sleeping` + một câu + một nút (nếu có việc để làm).

---

## 6. Thành phần chính

| Component | Ghi chú thiết kế |
|---|---|
| `.field` | Mảng xanh; đổi token cho mọi thứ bên trong (2.1) |
| `Button` | Chính: nền xanh chữ trắng (trong mảng xanh: nền trắng chữ xanh), 16px/600, bo 4px, phẳng; phụ: viền 1px màu chữ, nền trong suốt; nút chữ: không viền. `wide`: rộng hết cột, chữ trái – phím tắt phải (nút chính của Hôm nay và Ôn). Hover: đậm/nhạt một bậc |
| `PageHead` | Đầu trang (5.1); `figure` + `figureLabel` là con số lớn bên phải |
| `Panel` / `Section` | Một phần của trang: kẻ đậm 2px trên cùng, không nền; `Section` có tiêu đề 18px/700 (+ nút nhỏ bên phải). `Panel tone="field"`: mảng xanh trong trang; `tone="caution"`: nền `caution-soft` |
| `EmptyPanel` | Chỗ trống có Ryū-chan ngủ (5.5) |
| `Segmented`, `TabList` | Hàng chữ, lựa chọn đang chọn có vạch 3px **trượt** tới; không có rãnh nền |
| `Slider` | Vạch trượt dùng chung cho nav và thanh chọn |
| `AccuracyRow` | Nhãn và "% · đúng/tổng" trên một dòng, thanh 4px bên dưới; chưa đủ dữ liệu thì nhạt |
| `WeekStrip` | Dải tuần (5.2) |
| `Pill` (nhãn) | Chữ 13px/600 bo 4px, viền `line-strong`; `tone="soft"` nền xanh nhạt, `tone="caution"` nền vàng nhạt |
| `StudyCard` | Mảng xanh của phiên ôn: `labels` ở trên, chữ ở giữa, `asking` + dòng phụ ở dưới |
| `SessionHeader` / `SessionSummary` | Đầu và màn kết thúc của mọi phiên toàn màn hình (mục 5.3) |
| `AnswerInput` | Dòng kẻ (5.3): chờ · đang gõ IME · đúng · gần đúng (△, rung nhẹ 2 lần 4px) · sai |
| `GradeMark` | ○ △ × SVG nét bút, màu Shu, xoay -6°, tự vẽ 260ms |
| `Progress` | Thanh 4px vuông, nền `fill`, phần đạt `teal-ink`, phần đã học chưa vững cùng màu 40% |
| `Kbd` | ↵ ← → ↑ ↓ vẽ bằng icon (font giao diện không có ký tự này); **ẩn trên màn cảm ứng**. 11px/600, viền 1px `currentColor` mờ 50%, chữ không mờ – theo màu chữ của nút chứa nó |
| `RegisterTag` | Ký hiệu Nhật + tooltip tiếng Việt, không màu |
| `Furigana` | `<ruby>` với `rt` 50% cỡ chữ, chữ `sub`; công tắc ẩn/hiện toàn cục phím `H` |
| `HankoStamp` | Con dấu 龍 trong bộ sticker, xoay -12° |
| `RyuChan` | Ảnh WebP theo 6 giai đoạn + trạng thái ngủ, từ bộ sticker của Long (`design/stickers/`); kích thước cố định, preload giai đoạn hiện tại |
| `LeaveTicket`, `RankBadge`, `SecretTitle` | Vẽ bằng code theo style bộ sticker (màu và viền ở `design/stickers/README.md`) – không theo màu của hướng này |
| `Skeleton` | Khối `fill` đúng kích thước nội dung thật; nhấp nháy opacity 1.2s (tắt khi reduced-motion) |

shadcn/ui được dùng làm **khung hành vi** (dialog, dropdown, tooltip, toast…), còn màu/viền/bo góc lấy từ token ở file này.

---

## 7. Chuyển động và độ mượt

### 7.1 Chuyển động

| Token | Thời gian | Easing | Dùng cho |
|---|---|---|---|
| `dur-fast` | 120ms | `cubic-bezier(0.2, 0, 0, 1)` | Hover, focus, đổi trạng thái nút |
| `dur-base` | 180ms | `cubic-bezier(0.2, 0, 0, 1)` | Chuyển câu hỏi, mở panel, chuyển trang |
| `dur-mark` | 260ms | `cubic-bezier(0.3, 0, 0.2, 1)` | Nét bút ○△× tự vẽ (stroke-dashoffset) |
| `dur-celebrate` | ≤ 2000ms tổng | – | Màn chúc mừng streak (bỏ qua bằng phím bất kỳ) |

- **Chuyển câu:** câu cũ mờ đi + dịch lên 8px (120ms) → câu mới hiện ra (180ms). Không trượt ngang cả màn. (Đã có: `question-in`.)
- **Chấm bài:** nét bút ○ tự vẽ 260ms – chuyển động đáng chú ý duy nhất trong phiên ôn. (Đã có: `draw-mark`.)
- **Chuyển trang** (`dur-base`): trang cũ đứng yên tới khi trang mới tải xong code, rồi trang mới hiện mờ dần; nav đứng yên, vạch ở nav trượt tới tab mới. **Không dùng View Transitions API**: lúc nó chạy, lớp ảnh chụp che cả trang và mọi cú bấm bị mất (đo 2026-12-24: bấm hai tab cách nhau 200ms mất một nửa). Đổi tab con/cấp trong trang không có hiệu ứng.
- **Vạch chọn trượt** (nav, thanh chọn): 200ms, `ease-standard`, không nảy.
- **Thanh tiến độ** chạy đầy một lần khi hiện ra (`dur-bar` 600ms), sau đó trượt theo số mới.
- Chỉ animate `opacity` và `transform` (không animate width/height/top/left). Ngoại lệ: nét vẽ (`stroke-dashoffset`) và cỡ của vạch chọn trượt (phần tử tuyệt đối, không đẩy ai).
- Không có hiệu ứng xuất hiện cho từng khối khi mở trang. Không hover-nhảy card (hover chỉ đổi nền hoặc gạch chân).
- `prefers-reduced-motion: reduce` → bỏ mọi dịch chuyển; dấu ○△× hiện ngay, không vẽ nét; skeleton không nhấp nháy.

### 7.2 Độ mượt – ngân sách hiệu năng

| Chỉ số | Mục tiêu |
|---|---|
| Phím Enter → hiện dấu chấm | < 50ms (chấm sơ bộ ở FE bằng `checkAnswer`, server xác nhận ngầm) |
| Enter → câu tiếp theo hiện | < 100ms (đã tải trước) |
| Chuyển trang khi dữ liệu đã cache | < 100ms |
| Mở app lần đầu (localhost) | < 1s tới khi dùng được |
| Nhảy layout (CLS) | ~0 |

Cách đạt:
- **Tải trước dữ liệu trang** khi rê chuột / focus vào mục nav (`queryClient.prefetchQuery`) – Long đồng ý 2026-12-23.
- **Tải trước** 10 câu tiếp theo + audio của chúng khi bắt đầu phiên; khi còn 3 câu thì tải tiếp.
- **Giao diện lạc quan:** hiện kết quả ngay theo chấm sơ bộ; nếu server chấm khác (hiếm) thì sửa lại kèm thông báo nhỏ.
- **Chừa chỗ sẵn** cho furigana, vùng kết quả, ảnh Ryū-chan (kích thước cố định) → không nhảy layout.
- Chia code theo route; router tải code trang mới **trước khi** đổi màn (không nháy trắng); lúc rảnh tải sẵn mọi trang. Mạng chậm > 250ms → vạch tiến độ 3px trên cùng.
- Skeleton chỉ hiện khi dữ liệu tới chậm hơn 120ms.
- Khối nằm **phía trên** nội dung khác mà có thể vắng mặt (băng test đến hạn ở Hôm nay) → chờ biết có hay không rồi mới hiện phần bên dưới, không chen vào sau.
- Quay lại trang cũ → về đúng vị trí đang cuộn.
- Font: preload Be Vietnam Pro 400/600/700; CSS của font Nhật tải sau lần vẽ đầu (hàng trăm `@font-face`); font Nhật tải theo `unicode-range`; `font-display: swap`.
- Dữ liệu đang tải dùng `Skeleton` đúng kích thước nội dung thật, không dùng spinner hay chữ "đang tải" giữa màn.

---

## 8. Dark mode

- Theo hệ điều hành mặc định, có công tắc trong Settings (Sáng / Tối / Theo hệ thống). Long chưa xem bản tối của hướng này – màu tối ở 2.1 là agent đề xuất, Long đổi được.
- Nền gần đen ngả xanh (`#101413`); mảng xanh và nút chính giữ nguyên màu, chữ/thanh/link xanh dùng `teal-ink` sáng hơn.
- Shu sáng lên (`#F07A63`) để dấu chấm vẫn nổi trên nền tối.
- Sticker và huy hiệu vẽ theo bộ sticker giữ nguyên màu.

---

## 9. Khả năng truy cập (mức sàn, không bàn cãi)

- Focus bàn phím luôn nhìn thấy: viền `teal-ink` 3px cách 2px (trong mảng xanh: viền trắng).
- Mọi icon-only button có `aria-label` tiếng Việt.
- Kết quả chấm được đọc bằng `aria-live="polite"`.
- Vùng bấm trên mobile ≥ 44×44px.
- Không có thông tin chỉ truyền bằng màu (xem 2.2).

---

## 10. Token cho code

Đặt ở `apps/web/src/styles/tokens.css` (biến CSS), Tailwind đọc qua theme (`index.css`):

| Class Tailwind | Token |
|---|---|
| `bg-background`, `bg-card` | `paper` |
| `text-foreground`, `border-foreground` | `ink` |
| `text-muted-foreground` | `sub` |
| `text-hint` | `hint` |
| `border-border` (mặc định) | `line` |
| `border-input` | `line-strong` |
| `bg-muted` | `fill` |
| `bg-primary` + `text-primary-foreground` | `teal` + trắng |
| `text-accent`, `bg-accent`, `border-accent`, `ring` | `teal-ink` |
| `bg-accent-soft` | `teal-soft` |
| `text-destructive`, `text-caution-ink`, `bg-caution-soft`, `bg-caution` | `caution` |
| `text-mark` | `shu` |

`.field` gán lại các biến trên cho mảng xanh; `.bleed` làm một khối tràn hết bề ngang mà nội dung vẫn thẳng cột. Font: `--font-study` (Klee One), `--font-ja` (Noto Sans JP), `--font-ui` (Be Vietnam Pro). Chuyển động: `--dur-*`, `--ease-*`. Component không ghi thẳng mã màu.

---

## 11. Tham khảo cảm giác (chỉ tham khảo, không sao chép)

- Nhịp ôn một câu/màn hình: WaniKani, jpdb.
- Cảm giác gõ phím tức thì, tối giản: Monkeytype.
- Lưới, chữ lớn, một màu: áp phích Thụy Sĩ thập niên 1960.
- Chất liệu học: sách giáo khoa tiểu học Nhật, bút đỏ chấm bài ○△×, con dấu hanko.

---

## 12. Checklist review UI (trước khi merge một màn)

- [ ] Có đúng một nút chính trên màn; mỗi màn tối đa một mảng xanh lớn
- [ ] Shu chỉ xuất hiện ở dấu chấm bài / hanko
- [ ] Không bóng đổ, không khối bo tròn, không màu ngoài bảng 2.1
- [ ] Không nhảy layout khi trả lời, khi hiện furigana, khi tải xong dữ liệu (có skeleton đúng cỡ)
- [ ] Dùng hết bằng bàn phím; phím tắt hiển thị
- [ ] Đúng ở 375px, 1024px, 1440px; đúng ở light và dark; chữ trong mảng xanh thẳng cột với nội dung
- [ ] `prefers-reduced-motion` đã xử lý
- [ ] Chữ phụ dùng màu có sẵn, **không làm mờ bằng `opacity`** (dễ tụt dưới 4.5:1); link chữ ngắn có class `tap` (vùng bấm lớn trên màn cảm ứng)
- [ ] Nút chỉ có phím tắt (`Kbd`) sẽ trống trên điện thoại → phải có icon hoặc chữ
- [ ] Tiếng Nhật có `lang="ja"`, chữ đang học dùng `--font-study`
