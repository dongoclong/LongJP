# Design system – nihongo-app

> Mọi màn hình trong `apps/web` theo file này. Muốn đổi màu/font/khoảng cách → sửa token ở đây trước, rồi mới sửa code.
> Đọc cùng `docs/business.md` mục 11 (danh sách màn hình) và skill `frontend-dev`.
> **Mockup** (Claude Design canvas, chỉ chủ tài khoản mở được): https://claude.ai/artifact/AvAbGd2SoNrYBV8DRvRcVc – hàng **D** (Dashboard desktop + mobile, Ôn mobile) là bản Long duyệt; hàng **E/F** vẽ lại các tab (Ôn, Giáo trình, Nói, Đọc, Viết, Thống kê, Đào từ, Cài đặt). Hàng A/B/C là các hướng đã loại. Mockup và file này phải khớp nhau; lệch thì file này thắng, rồi sửa mockup.

Cập nhật lần cuối: 2026-12-24 – M8 đánh bóng (họa tiết 和柄 §2.4, một bề ngang §5.1, vòng ngày + dải tuần §5.2, chuyển động §7.1; agent chọn chi tiết, chờ Long xem). 2026-12-23 – làm mới toàn bộ giao diện: **bố cục A + màu B "桜×抹茶"** (Long chốt và duyệt bản D 2026-12-23). Bản cũ "vở chàm" xem git history.

---

## 1. Hướng thẩm mỹ

**Một câu:** *Hộp bánh wagashi ở tiệm trà: nền giấy ấm, các ngăn màu pastel bo tròn, mỗi ngăn một vị – và cây bút đỏ của giáo viên vẫn chấm bài.*

Long ngồi học mỗi ngày, nên app phải **dễ chịu, có màu, có nhịp**, nhưng mỗi màn vẫn chỉ có một việc chính. Chất liệu:

- **Giấy washi ấm** (`#FBF6F1`) làm nền, các khối trắng nổi lên bằng **bóng mềm** màu nâu ấm.
- **Matcha (抹茶)** là màu chính: nút chính, việc hôm nay, tiến độ.
- **Mỗi kỹ năng/tab một màu pastel** (mục 2.3) để nhìn là biết mình đang ở đâu: Nói hồng anh đào, Đọc tím hoa tử đằng, Thống kê vàng hoa hoàng bá, Đào từ xanh trời.
- **Giấy gói hoa văn 和柄** in rất nhạt trên khối đầu trang – mỗi tab một họa tiết (mục 2.4), như nắp hộp bánh.
- **Font kiểu sách giáo khoa (Klee One)** cho chữ đang học, ô **田字格** sau kanji to – giữ từ bản cũ.
- **Bút đỏ chấm bài** ○ △ × (Shu) – vẫn là thứ duy nhất màu đỏ trong app.

**Nguyên tắc:**
1. **Một nút chính mỗi màn**, nút chính có "gờ" (bóng đặc 4px phía dưới) để trông bấm được.
2. **Một câu hỏi, giữa màn hình** trong Ôn/Học/Shadowing. Màu chỉ nằm ở nhãn và khung, không chen vào câu hỏi.
3. **Màu mang nghĩa**: màu của tab/kỹ năng, của loại nội dung (kanji/từ/ngữ pháp), của trạng thái. Không tô màu cho đẹp.
4. **Bàn phím trước, chuột sau.** Mọi thứ nhìn thấy được đều có phím tắt nhìn thấy được.
5. **Mượt là không bao giờ phải chờ** (mục 7), không phải nhiều hiệu ứng.

**Sticker Ryū-chan** (`design/stickers/`) dùng ở khối việc hôm nay, chuỗi ngày, trang trống (`ryu-sleeping`) và màn chúc mừng – không vẽ lại, không chỉnh màu.

**Đã tránh có chủ ý:** nền kem + chữ serif + màu đất nung; nền đen + một màu neon; gradient trang trí; nhãn viết HOA giãn chữ; màu đỏ cho nút hay lỗi hệ thống; mỗi tab một bộ component riêng (màu khác nhau, hình khối giống nhau).

---

## 2. Màu

### 2.1 Bảng màu gốc

| Tên | Light | Dark | Dùng cho |
|---|---|---|---|
| 和紙 **Washi** – giấy | `#FBF6F1` | `#1B1715` | Nền trang |
| 白 **Shiro** – mặt nổi | `#FFFFFF` | `#25201D` | Khối, thẻ, nav, ô nhập |
| 墨 **Sumi** – mực | `#2B2624` | `#F1EAE4` | Chữ chính |
| 灰 **Hai** – chữ phụ | `#6E6560` | `#B5AAA3` | Chữ phụ, nhãn, icon nav chưa chọn |
| 線 **Sen** – viền | `#EFE6DE` | `#3A322E` | Viền nav, đường kẻ hàng |
| 線 đậm | `#E5D8CE` | `#4A403B` | Viền ô nhập, nhãn N4 dạng viền |
| 溝 **Mizo** – rãnh | `#F1ECE7` | `#332B27` | Nền thanh tiến độ, nền nhẹ (6%) |
| 朱 **Shu** – son đỏ | `#D2412A` | `#F07A63` | **Chỉ** dấu chấm ○ △ ×, con dấu hanko 龍 |

**Bốn màu vị** – mỗi màu có 3 tông: `nền` (khối, nhãn, nav đang chọn), `mực` (chữ trên nền đó, tiêu đề), `đậm` (thanh tiến độ, điểm nhấn):

| Vị | nền (L / D) | mực (L / D) | đậm (L / D) |
|---|---|---|---|
| 抹茶 **Matcha** | `#DCEFE0` / `#22382B` | `#1F4D38` / `#A9D8B9` | `#4E9A6C` / `#6DBA8C` |
| 桜 **Sakura** | `#F9DDE4` / `#3D2129` | `#7E2643` / `#F3A9BE` | `#E0708F` / `#E0708F` |
| 藤 **Fuji** | `#ECE5FA` / `#2C2541` | `#3E2A86` / `#C8B8F5` | `#9B7BE0` / `#A68BE6` |
| 黄蘗 **Kihada** | `#FBEBC8` / `#3B2F15` | `#6A4700` / `#F2CF7E` | `#D99A26` / `#E9B75A` |
| 空 **Sora** | `#DDEBFA` / `#1E2C3F` | `#1F4F86` / `#A9C9F0` | `#5B8FD0` / `#7FA9DE` |

Nút chính: nền `#2F6B4F` (dark `#6DBA8C`), chữ trắng (dark `#10261A`), gờ `#1F4D38` (dark `#2F6B4F`). Nền rất nhạt cho ô con trong khối (vd. ô ví dụ mẹo): `#F6F1FD` (Fuji, dark `#262033`), `#F3FAF4` (Matcha, dark `#1F2A22`). Cài đặt trung tính: nền `#F4EEE9` (dark `#302824`). Chữ gợi ý (placeholder, chú thích mờ): `#8E847E` (dark `#91867F`). Ô 田字格: nền `#FFFBF8`, nét `#EAD9CD` (dark: nền Shiro, nét `#4A403B`).

Màu dark do agent đề xuất (Long chưa duyệt dark mode – mục 8); light là màu trong mockup D.

### 2.2 Quy tắc

- **Không bao giờ để màu một mình mang nghĩa.** Kết quả luôn có **hình** (○ △ ×) + **chữ** ("Đúng", "Gần đúng – thiếu âm đục", "Sai"); tab có icon + tên.
- Chữ trên nền màu dùng tông **mực** của chính vị đó, không dùng Sumi.
- Lỗi hệ thống (mất kết nối, lưu thất bại) dùng Kihada + icon, **không dùng Shu** – Shu dành riêng cho chấm bài.
- Tương phản chữ thường ≥ 4.5:1 ở cả light và dark (đã đo: Hai trên Washi 5.3:1, chữ trắng trên nút chính 6.3:1, mực trên nền của cả 5 vị ≥ 6.9:1; bản tối mọi cặp ≥ 6.9:1).

### 2.3 Màu theo tab và loại nội dung

| Tab / màn | Vị |
|---|---|
| Hôm nay, Ôn, Học, Giáo trình, Viết | Matcha |
| Nói (Shadowing, Đọc to, Nói với AI) | Sakura |
| Đọc (bài đọc, mẫu câu) | Fuji |
| Thống kê, Test, Streak | Kihada |
| Đào từ (Mining) | Sora |
| Cài đặt | trung tính (nền `#F4EEE9`, mực Sumi) |

Màu tab dùng cho: mục nav đang chọn (nền + mực), khối đầu trang, thanh tiến độ của màn đó. Nút chính **luôn** Matcha để không phải đoán nút nào bấm.

| Loại nội dung (nhãn nhỏ bo tròn) | Vị |
|---|---|
| kanji, radical | Sakura |
| vocab | Matcha |
| grammar, rule (mẹo) | Fuji |
| culture, passage | Sora |
| template, exercise | trung tính (viền đậm, chữ Hai) |

Cấp JLPT (`N4`) là nhãn **viền** (viền đậm, chữ Hai), không nền. Văn phong **không dùng màu**: nhãn chữ ngắn có ký hiệu `書` văn viết · `話` văn nói công việc · `チャ` chat · `カジュ` đời thường · `標` trung tính.

### 2.4 Họa tiết 和柄 (khối đầu trang)

| Vị | Họa tiết | Vì sao |
|---|---|---|
| Matcha | 麻の葉 lá gai | Cây gai mọc nhanh và thẳng – học, tiến bộ |
| Sakura | 小桜 hoa anh đào nhỏ | Nói |
| Fuji | 立涌 sóng hơi nước | Các dòng chữ chạy dọc – đọc |
| Kihada | 七宝 vòng tròn nối nhau | Chuỗi ngày, số liệu, thi |
| Sora | 青海波 sóng biển | Đào từ |
| trung tính | không có | Cài đặt |

- Vẽ bằng SVG `<pattern>` (`Wagara`), nét 1.2px màu **mực** của khối, mờ 13%, tan dần về phía chữ (trái). Chỉ trên khối đầu trang; không dùng trên khối trắng, mặt giấy ôn hay sau chữ đang học.

---

## 3. Chữ

### 3.1 Font

| Vai trò | Font | Lý do |
|---|---|---|
| Giao diện, tiếng Việt, số | **Be Vietnam Pro** | Thiết kế cho dấu tiếng Việt, dấu không chồng lên nhau, có số tabular |
| Tiếng Nhật trong giao diện, câu ví dụ | **Noto Sans JP** | Rõ, đủ chữ, nhiều độ đậm |
| **Chữ đang học** (kanji/từ to trong ôn và lesson), chữ trong nhãn kỹ năng (読 書 話 課), furigana trong lesson | **Klee One** | Kiểu chữ sách giáo khoa: nét giống chữ viết tay chuẩn, nhìn đúng cấu tạo kanji |

Tất cả là font mã nguồn mở, **tự host** qua `@fontsource` (app chạy offline), dùng bản chia theo `unicode-range` để chỉ tải phần chữ cần.

Mọi phần tử chứa tiếng Nhật có `lang="ja"`.

### 3.2 Thang chữ

| Token | Cỡ | Dùng cho |
|---|---|---|
| `text-xs` | 13px | Nhãn, phím tắt, chú thích (nhãn bo tròn 12px/600 là ngoại lệ) |
| `text-sm` | 14px | Chữ phụ |
| `text-base` | 16px | Chữ thường, chữ nút |
| `text-lg` | 18px | Tiêu đề khối, câu ví dụ tiếng Nhật |
| `text-xl` | 22px | Tên cấp (N5) trong thẻ tiến độ |
| `text-2xl` | 28px | Tiêu đề trang (mobile 24px) |
| `big-number` | 64px (mobile 48px), 700 | Hai số "cần ôn / mục mới" trên Dashboard |
| `study` | `clamp(72px, 14vw, 140px)` | Chữ đang học trong ôn (Klee One) |
| `study-word` | `clamp(40px, 8vw, 64px)` | Từ nhiều chữ / câu ngắn |

- Ba độ đậm: 400, 600 và 700 (700 chỉ cho tiêu đề trang, số lớn, tên cấp, nút chính mobile); Klee One dùng 400 (600 trong nhãn kỹ năng).
- Line-height: tiếng Việt 1.6; tiếng Nhật 1.8; tiếng Nhật có furigana 2.1 (chừa chỗ cho `<rt>`, tránh nhảy dòng).
- Độ dài dòng tối đa ~70 ký tự Latin / ~38 ký tự Nhật.
- Không viết HOA cho nhãn. Viết hoa chữ đầu câu. Tiêu đề không được gãy dòng giữa số và đơn vị (`0日` dùng `white-space: nowrap`).

---

## 4. Khoảng cách, bo góc, viền, bóng

- Lưới 4px. Token: `1`=4, `2`=8, `3`=12, `4`=16, `5`=20, `6`=24, `8`=32, `10`=40, `12`=48.
- Bo góc theo **cỡ khối** (bo tròn là chất liệu của hướng này, nhưng vẫn có bậc):
  - `radius-sm` 6px – phím `<Kbd>`
  - `radius-md` 14px – nút, ô nhập, mục nav, ô con trong khối
  - `radius-lg` 20px – khối/thẻ nội dung (mẹo, tiến độ, danh sách)
  - `radius-xl` 24px – khối đầu trang (việc hôm nay) và mặt giấy ôn
  - `radius-full` – nhãn (kanji, N4, "Mẹo hôm nay"), chip chuỗi ngày, hanko
- Bóng: `shadow-soft` = `0 6px 20px rgba(120,80,60,.08)` cho khối trắng trên nền giấy; `shadow-sm` = `0 4px 12px rgba(120,80,60,.08)` cho nút trắng nhỏ, chip. Khối **có màu** (Matcha, Kihada…) không đổ bóng. Dark mode: không bóng, khối nổi bằng nền Shiro sáng hơn Washi.
- Nút chính có **gờ**: `box-shadow: 0 4px 0 <mực Matcha>`; khi nhấn dịch xuống 2px và gờ còn 2px.
- Viền 1px Sen chỉ dùng cho nav và đường kẻ giữa các hàng; khối không có viền.
- Danh sách dài (item, rule, lịch sử) vẫn là **các hàng có đường kẻ** bên trong một khối trắng, không phải lưới card.

---

## 5. Layout

### 5.1 Khung app

- **Một bề ngang cho mọi trang:** khối đầu trang và nội dung luôn rộng hết cột 960px – đổi tab khung không nhảy. Trang ít nội dung thì chia 2 cột hoặc đặt nội dung vào khối trắng rộng hết cột; không để cột hẹp dạt trái, trống bên phải.
- **Desktop (≥ 1024px):** nav dọc bên trái rộng **96px**, nền Shiro, viền phải Sen, **dính cao hết màn** (`position: sticky; top: 0; height: 100dvh`) – trang dài không bị hở. Mỗi mục: icon 22px + tên tiếng Việt (12px/600) + tên tiếng Nhật (10px, cùng màu – không làm mờ, xem §8), bo `radius-md`; mục đang chọn có **ô nền trượt** tới, mang nền + mực của vị tab đó (2.3). Trang con giữ sáng tab mẹ (Văn hóa → Đọc, Thi thử/Chuỗi ngày → Thống kê, Duyệt → Cài đặt). Tooltip có phím tắt `g d`, `g r`… Nội dung ở giữa, rộng tối đa **1040px**, lề 32px trên / 40px hai bên.
- **Tablet (640–1023px):** như desktop, nội dung full width có lề 24px.
- **Mobile (< 640px):** nav dưới cùng 5 mục (Hôm nay, Ôn, Học, Nói, Thêm) dạng lưới 5 cột, nền Shiro, viền trên Sen, mục đang chọn tô màu như desktop, vùng bấm ≥ 44px. Màn Review/Lesson ẩn nav để tập trung.
- Căn **trái** cho mọi màn có danh sách/nội dung đọc. Căn **giữa** chỉ cho câu hỏi trong Review/Lesson/Shadowing.

### 5.2 Dashboard – "Hôm nay"

Đọc từ trên xuống như tờ lịch việc trong ngày, nhưng chia thành **ngăn màu**:

```
┌──────┬──────────────────────────────────────────────────────────────┐
│ ◎    │ Hôm nay · Thứ Tư, 23/12                  ( 🐉 0日 học hôm nay…) │
│ Hôm  │ ┌ Matcha ─────────────────────────────────────────────────┐   │
│ nay  │ │  28            10                                 Ryū-  │   │
│ ◇ Ôn │ │  thẻ cần ôn    mục mới · lô tiếp theo             chan  │   │
│ ▢ Học│ │  còn 1589 mục chờ học                                   │   │
│ …    │ │  [ Bắt đầu ôn ↵ ]  [ Học mới L ]                         │   │
│      │ └─────────────────────────────────────────────────────────┘   │
│      │ ┌ Kihada ─ ⏱ Test kanji đến hạn · 10 câu · 12 phút  Để mai [Làm test T] ┐
│      │ ┌ Mẹo hôm nay (Fuji) ────────┐ ┌ Luyện thêm ───────────────┐  │
│      │ │ Hán Việt "-nh" → イ         │ │ 読 Đọc hiểu  書 Viết       │  │
│      │ │ [生 sinh→セイ] [名 danh→メイ]│ │ 話 Nói       課 Giáo trình │  │
│      │ └────────────────────────────┘ └───────────────────────────┘  │
│      │ Tiến độ JLPT                         vững / đã học / tổng     │
│      │ ┌ N5 ─────────┐ ┌ N4 ─────────┐ ┌ N3 ─────────┐                │
│      │ │ Kanji  ▓▓░░ │ │ …           │ │ …           │                │
│      │ │ Ngữ pháp ▓░ │ │             │ │             │                │
│      │ │ Từ vựng ▓░░ │ │             │ │             │                │
│      │ └─────────────┘ └─────────────┘ └─────────────┘                │
│      │ Chờ duyệt: 18 mẹo · 210 ngữ pháp …  (chỉ khi có content/)     │
└──────┴──────────────────────────────────────────────────────────────┘
```

- Khối **Matcha** (`radius-xl`, padding 32px) chứa hai số `big-number`: "thẻ cần ôn" và "mục mới · lô tiếp theo" (số = cỡ lô tiếp theo, specs S20 ý 4) + dòng nhỏ "còn N mục chờ học"; bên phải là Ryū-chan 150px (mobile 74px góc trên phải) trong **vòng tiến độ ngày** (`Ring`, nét Matcha đậm trên nền trắng) + dòng "Hôm nay xong 9/23 thẻ" (specs S20 ý 6).
- Cuối khối, sau đường kẻ mờ: **dải tuần** T2 → CN, mỗi ngày một ô tròn 36px: đã học = hanko 龍, dùng vé 休, kỳ nghỉ 暇, hôm nay chưa học = vòng nét đứt; bấm mở Chuỗi ngày.
- Nút chính **Bắt đầu ôn** (Matcha, có gờ); nút phụ **Học mới** nền trắng chữ mực Matcha. Không có gì để ôn → **Học mới** thành nút chính.
- Test đến hạn là khối **Kihada** mỏng (`radius-lg`, padding 16/20), chỉ hiện khi có test: dòng test kanji, rồi tối đa một dòng thi thử (specs S19 h2). Phím `T` mở dòng đầu tiên.
- Hai khối trắng cạnh nhau (mobile xếp dọc): **Mẹo hôm nay** (nhãn Fuji, chữ ví dụ Klee One trong ô Fuji nhạt) và **Luyện thêm** (4 ô vị: 読 Đọc hiểu Fuji, 書 Viết Matcha, 話 Nói Sakura, 課 Giáo trình Sora) + một dòng chuyện văn hóa chưa đọc / đọc đã lâu.
- **Tiến độ JLPT**: 4 thẻ trắng N5/N4/N3/N2 (mobile chỉ cấp hiện tại), mỗi thẻ 3 thanh 10px bo tròn: Kanji Sakura, Ngữ pháp Fuji, Từ vựng Matcha; số dạng tabular.
- Chip **chuỗi ngày** góc phải trên: nền trắng bo tròn, `shadow-soft`, sticker + `N日` + câu ngắn.
- Dòng **Chờ duyệt** (S20 ý 5) cuối trang, chữ Hai, link tới Duyệt nội dung.
- Thứ tự cố định: việc hôm nay → test → mẹo + luyện thêm → tiến độ → chờ duyệt.

### 5.3 Review – màn quan trọng nhất

```
┌──────────────────────────────────────────────┐
│ [✕]  ▓▓▓▓▓▓▓░░░░░░░░░░░ (Matcha)  17/42 [loa] │
│ ┌──────────────────────────────────────────┐ │
│ │ (kanji)(N4)                              │ │  ← nhãn Sakura + nhãn viền
│ │          ┌ 田字格 nét đứt ┐               │ │
│ │          │      晴        │  Klee One     │ │
│ │          └───────────────┘               │ │
│ │              Đọc âm On                   │ │  ← mực Matcha 600
│ └──────────────────────────────────────────┘ │
│  Gõ romaji – tự thành hiragana               │
│  ┌──────────────────────────────────────┐    │
│  │              せい                  ○  │    │  ← dấu đỏ tự vẽ
│  └──────────────────────────────────────┘    │
│  Đúng · 晴 = TÌNH                            │  ← vùng kết quả chiếm sẵn chỗ
│  Hán Việt -nh → イ                            │
│  [Nghe lại] [Xem mẹo] [Dễ]                   │  ← trắng / Fuji / trắng
│  [            Câu tiếp ↵            ]        │  ← nút chính Matcha có gờ
└──────────────────────────────────────────────┘
```

- Mặt giấy ôn: nền Shiro, `radius-xl`, `shadow-soft`. Ô 田字格 nền `#FFFBF8`, viền `#EAD9CD` 1.5px, `radius` 12px, hai đường nét đứt cùng màu.
- Thanh tiến độ 10px bo tròn, nền `#F1E6DD`, phần đã làm Matcha đậm; nút thoát là ô trắng 44px bo `radius-md`.
- Vùng kết quả **luôn chiếm sẵn chỗ** (≥ 56px) → không bao giờ nhảy layout.
- Ô nhập: chữ 26px/600 căn giữa, `radius-md` 16px, viền 2px (chờ: viền đậm; đúng: Matcha; gần đúng: Kihada + nền Kihada nhạt; sai: viền đậm, hiện đáp án bên dưới).
- **Màn rộng (từ 900px) chia đôi** (Long chọn 2026-12-31, tối đa 72rem): bên trái thẻ câu hỏi cao gần hết màn, ô 田字格 và chữ to theo (tới 360px); bên phải ô nhập / lựa chọn, kết quả, hàng phím tắt, nút "Câu tiếp" hết chiều ngang, đáy thẳng với đáy thẻ. Ô nhập đứng yên khi hiện kết quả. Màu, bo góc, bóng như cũ.
- **Dưới 900px một cột giữa** (tối đa 48rem): nút thoát, thanh tiến độ, thẻ và ô nhập cùng thẳng hàng, không kéo sát hai mép màn hình.
- Góc trên trái thẻ: nhãn loại (màu theo vị) + cấp JLPT. Đáy thẻ: đang hỏi gì ("Đọc âm On").
- **Một màn, không cuộn:** cao thẻ theo cao màn hình (`--card-h`), nên thẻ + ô nhập / 4 lựa chọn + kết quả + nút nằm gọn từ cao 640px trở lên. Cửa sổ hẹp dưới 900px mà thấp (< 760px): thẻ trắc nghiệm để lựa chọn **cạnh** thẻ. Điện thoại thấp: có kết quả thì trang tự cuộn vừa đủ để thấy.
- **Không để lỡ đáp án vì bấm vội:** Enter đúp (< 400ms) hoặc giữ Enter không bỏ qua câu sai, không ăn mất lượt gõ lại của câu gần đúng, không đóng màn kết thúc hay màn chúc mừng. Câu đang chờ server chấm: Enter đợi có kết quả. Trả lời đúng thì Enter đi tiếp ngay.
- **Không lộ đáp án:** thẻ mẹo và thẻ văn hóa chỉ hiện tên mẹo / tên bài học **sau** khi trả lời. Nghĩa dài chỉ hiện 3 nghĩa đầu.
- **Câu nghe:** dưới ô nhập có link "Chưa nghe được – để câu nghe lại sau" (mọi câu nghe rời phiên, màn kết thúc ghi còn lại mấy câu). Máy không có giọng Nhật thì nói rõ ngay dưới thẻ. Trả lời xong luôn hiện **mặt chữ** của từ (to, như đáp án khi sai) + nghĩa, kể cả khi đúng.
- **Tự đọc to** tiếng Nhật một lần sau mỗi câu đã chấm (không đọc khi "gần đúng" / "âm khác" – sẽ lộ đáp án); sang câu mới thì ngừng đọc. Nút loa 44px cạnh số đếm bật/tắt (phím `A`), loa gạch chéo = đang tắt.
- **Từ trùng cách viết** (一日 いちにち / ついたち): thẻ cách đọc kèm nghĩa, thẻ nghĩa kèm cách đọc, ở dòng phụ dưới thẻ.
- Mất mạng: báo "không lưu được" ở đúng câu đó (không bám sang câu sau), màn kết thúc ghi tổng số câu chưa lưu.
- Trả lời sai: đáp án đúng hiện to (`text-2xl`, từ ngắn dùng Klee One) trong vùng kết quả, các cách viết/đọc khác cũng được nhận thì nhỏ và nhạt bên cạnh (có chữ hiếm); trả lời đúng: nền ô nhập Matcha nhạt.
- Đang gõ thì cuối ô có nút tròn "Nộp" (đúng chỗ sẽ hiện dấu chấm) – điện thoại không cần phím Enter của bàn phím ảo.
- Từ **3 câu đúng liền**: chip Kihada "N câu đúng liền" dưới số đếm, không chiếm chỗ; chỉ nảy ở mốc 3, 5, 10, 20… (nảy ở mọi câu thì rối mắt).
- **Màn kết thúc** (màn rộng: khối điểm bên trái đứng yên, "Cần xem lại" bên phải; đúng hết thì một cột giữa)**:** khối giấy có vòng % đúng, "x / y câu đúng", thời gian, chuỗi đúng dài nhất; bên dưới là "Cần xem lại" – mỗi câu sai một dòng (tiếng Nhật bên trái, cách đọc / nghĩa / dạng bài bên phải), bấm hoặc phím `1`–`9` mở mục đó **ngay trên màn này**, `Esc` đóng lại, danh sách vẫn còn. Không khen chê khi điểm thấp.
- Desktop: hàng hành động dưới vùng kết quả, mỗi nút kèm phím tắt (bấm chuột cũng được) và nút "Câu tiếp ↵"; hàng này giữ chiều cao ở cả hai pha; mobile: hàng nút 3 cột + nút chính 56px dính đáy, ô nhập dính trên bàn phím ảo.

### 5.4 Lesson / thẻ học

Một khối giấy (`ItemSheet`), dùng chung cho Học mới, trang mục và trang mẹo. Kanji: chữ lớn trên ô 田字格 bên trái, On/Kun/Hán Việt/nghĩa bên phải (mobile: xếp dọc). Đầu màn giống phiên ôn: thoát, tên bước, thanh tiến độ, vị trí.

Thứ tự trên thẻ từ vựng (specs S20 ý 3): chữ học (Klee One) + cách đọc → **chip Hán Việt** từng chữ (chip `radius-full` nền Sakura nhạt, chữ kanji Klee One + âm Hán Việt in hoa nhỏ) → **nghĩa** (tiếng Việt nếu đã duyệt; không thì tối đa 3 nghĩa tiếng Anh + chip `EN` viền + "xem thêm") → **câu ví dụ** (tối đa 2, từ đang học gạch chân Matcha, nút `▶ nghe`) → **Cách viết khác** (thu gọn, `<details>`).

```
 Mẹo (nhãn Fuji) ───────────────────────────────────────
 Phần chỉ âm 青 (セイ) – Chữ có thành phần 青 thường đọc セイ.
 [晴] [清] [静] [精]        ← ô Fuji nhạt; chữ đang học viền Fuji đậm

 晴れ  はれ                                       ▶ nghe  N
 (晴 TÌNH)                                        ← chip Hán Việt
 trời nắng
 今日は晴れです。  Hôm nay trời nắng.     ▶ nghe   標
                                  ← → chuyển chữ · Enter làm quiz
```

### 5.5 Các màn khác (nguyên tắc chung)

- **Đầu mỗi tab:** tiêu đề trang + khối màu của vị tab (2.3) chứa việc chính của tab đó và nút chính (vd. Nói: khối Sakura "Shadowing hôm nay"; Đào từ: khối Sora "Dán câu mới").
- **Danh sách và form nằm trong khối trắng có tiêu đề** (`Section`), không để trần trên nền giấy. Hai cột thì mỗi cột xếp độc lập (cột ngắn không để lỗ giữa trang).
- **Giáo trình:** khối đầu có nút "Tiếp tục: Bài n" + vòng số mục đã học; danh sách bài là các thẻ trắng, 2 cột từ 768px, đọc **từ trên xuống rồi sang cột** (↓ đi xuống); bài đang dở viền màu tab, bài xong số trên nền Matcha.
- **Một bài:** kanji là lưới ô 田字格; mẹo, từ, ngữ pháp là hàng có nhãn trạng thái (đã vững Matcha · đang học Sora · chờ học Kihada · chưa mở viền + 🔒).
- **Item / Rule detail:** một khối trắng, căn trái, chữ lớn ở đầu, các phần cách nhau bằng đường kẻ Sen + tiêu đề nhỏ.
- **Stats:** khối Kihada tóm tắt trên cùng (số câu đúng + vòng %); hai cột khối trắng: mẹo (yếu nhất ở trên), lỗi lặp lại | kỹ năng, cấp, dạng câu; cuối trang là độ phủ mỗi cấp một khối. Thanh ngang bo tròn, nhãn và số ở trên thanh.
- **Chuỗi ngày:** thẻ tem tháng bên trái, cấp bậc và vé nghỉ phép bên phải.
- **Đọc hiểu:** bài đọc bên trái (đứng yên khi cuộn câu hỏi), câu hỏi bên phải từ 1024px; mobile xếp dọc.
- **Speaking / Read-aloud:** văn bản ở giữa trong mặt giấy trắng, nút ghi âm tròn lớn nền Sakura đậm (`Space`: bắt đầu / câu sau / xong), sóng âm một màu Sakura. Câu đang đọc có nền màu tab, câu khác mờ đi; từ máy nghe sai: nền Kihada nhạt + gạch chân (không dùng Shu – đây không phải dấu chấm).
- **Test trắc nghiệm:** giống Review nhưng 4 lựa chọn là 4 hàng trắng bo `radius-md` có số 1–4 bên trái; đồng hồ đếm ngược là chip góc phải trên (đổi sang Kihada khi còn < 20% thời gian). **Không** hiện ○△× từng câu – chỉ chấm ở màn kết quả. Thi thử đầy đủ: đồng hồ của **phần đang làm**; giữa hai phần là màn nghỉ căn giữa (tên phần sắp tới, số câu, số phút, các phần đã xong) với một nút chính.
- **Kết quả test:** điểm từng phần là thanh ngang có vạch điểm sàn và điểm đỗ; dưới là xu hướng các lần trước (`TrendLine`: đường 2px một màu Kihada đậm, chấm 8px bấm được, vạch điểm đỗ nét đứt có nhãn, chỉ ghi số ở điểm cuối, rê chuột/focus hiện ngày + điểm), rồi danh sách câu sai.
- **Culture:** như trang truyện ngắn trong khối trắng: tiêu đề, đoạn truyện, câu thoại Nhật Noto Sans JP lớn hơn, khối "Bài học" nền Sora nhạt.
- **Cài đặt:** các nhóm là khối trắng, 2 cột từ 768px, mỗi dòng một cài đặt có đường kẻ Sen; công tắc bật là Matcha.
- **Duyệt nháp (nội dung, nghĩa):** mỗi nháp một khối trắng. Nháp vừa hiện < 0,4 giây hoặc phím Enter đang giữ → Enter **không** duyệt (bấm thừa một lần không được duyệt luôn mục kế khi chưa đọc); nháp đã sửa thì duyệt được ngay.
- **Trang trống / chưa có dữ liệu:** sticker `ryu-sleeping` + một câu + một nút (nếu có việc để làm).

---

## 6. Thành phần chính

| Component | Ghi chú thiết kế |
|---|---|
| `Button` | Chính: nền Matcha `#2F6B4F`, chữ trắng 16px/600, `radius-md`, padding 14/24, gờ 4px; phụ: nền trắng, chữ mực Matcha (trên nền màu) hoặc `shadow-sm` (trên nền giấy); nút chữ: trong suốt, chữ mực của khối. Phím tắt `Kbd` nằm trong nút |
| `Panel` (khối) | `tone="plain"`: Shiro + `shadow-soft` + `radius-lg`; `tone="<vị>"`: nền vị, chữ mực vị, không bóng, `radius-xl` cho khối đầu trang |
| `Section` | Khối trắng có tiêu đề 18px/600 – chỗ mặc định cho danh sách, biểu mẫu trong trang |
| `Segmented`, `TabList` | Rãnh mờ bo 22px, ô chọn màu trắng (tối: sáng hơn nền khối một bậc) **trượt** tới lựa chọn mới |
| `Section` / `EmptyPanel` | Khối trắng có tiêu đề (+ nút nhỏ bên phải) / chỗ trống có Ryū-chan ngủ (5.5) |
| `AccuracyRow` | Nhãn và "% · đúng/tổng" trên một dòng, thanh 6px bên dưới; chưa đủ dữ liệu thì nhạt |
| `Slider` | Ô nền trượt dùng chung cho nav và thanh chọn |
| `Ring` | Vòng tiến độ 5/100 nét tròn đầu, chạy đầy một lần 900ms; bên trong là Ryū-chan hoặc số % |
| `WeekStrip` | Dải tuần (5.2) |
| `Pill` (nhãn) | `radius-full`, 12px/600, padding 4/10; loại nội dung theo 2.3; `variant="outline"` cho cấp JLPT |
| `StudyCard` | Nền Shiro, `radius-xl`, `shadow-soft`; ô 田字格 SVG chỉ khi đang hỏi một kanji đơn; `labels` góc trên trái, `asking` ở đáy |
| `SessionHeader` / `SessionSummary` | Đầu và màn kết thúc của mọi phiên toàn màn hình (mục 5.3) |
| `AnswerInput` | Trạng thái: chờ · đang gõ IME (gạch chân Matcha dưới phần đang chuyển) · đúng (○ đỏ cuối ô, viền Matcha) · gần đúng (△, nền Kihada nhạt, rung nhẹ 2 lần 4px) · sai (×, hiện đáp án bên dưới) |
| `GradeMark` | ○ △ × SVG nét bút, màu Shu, xoay -6°, tự vẽ 260ms |
| `Progress` | Thanh 10px bo tròn, nền Mizo, phần đạt dùng màu **đậm** của vị (kanji Sakura, ngữ pháp Fuji, từ Matcha) |
| `NavItem` | Icon + tên Việt + tên Nhật; đang chọn = nền + mực vị của tab |
| `StreakChip` | Nền trắng `radius-full`, `shadow-soft`, sticker 32–36px + `N日` 700 |
| `Kbd` | ↵ ← → ↑ ↓ vẽ bằng icon (font giao diện không có ký tự này); **ẩn trên màn cảm ứng**. 11px/600, viền 1px `currentColor` mờ 50%, chữ không mờ, `radius-sm` – theo màu chữ của nút chứa nó |
| `RegisterTag` | Ký hiệu Nhật + tooltip tiếng Việt, không màu |
| `Furigana` | `<ruby>` với `rt` 50% cỡ chữ, chữ Hai; công tắc ẩn/hiện toàn cục phím `H` |
| `HankoStamp` | Vòng tròn viền Shu 2.5px, chữ 龍 bên trong, xoay -12° |
| `RyuChan` | Ảnh WebP theo 6 giai đoạn + trạng thái ngủ, từ bộ sticker của Long (`design/stickers/`); kích thước cố định, preload giai đoạn hiện tại |
| `LeaveTicket`, `RankBadge`, `SecretTitle` | Vẽ bằng code theo style bộ sticker (màu và viền ở `design/stickers/README.md`) |
| `Skeleton` | Khối Mizo đúng kích thước nội dung thật, bo như khối thật; nhấp nháy opacity 1.2s (tắt khi reduced-motion) |

shadcn/ui được dùng làm **khung hành vi** (dialog, dropdown, tooltip, toast…), còn màu/viền/bo góc lấy từ token ở file này.

---

## 7. Chuyển động và độ mượt

### 7.1 Chuyển động

| Token | Thời gian | Easing | Dùng cho |
|---|---|---|---|
| `dur-fast` | 120ms | `cubic-bezier(0.2, 0, 0, 1)` | Hover, focus, đổi trạng thái nút, nhấn nút (gờ 4px → 2px) |
| `dur-base` | 180ms | `cubic-bezier(0.2, 0, 0, 1)` | Chuyển câu hỏi, mở panel, chuyển trang |
| `dur-mark` | 260ms | `cubic-bezier(0.3, 0, 0.2, 1)` | Nét bút ○△× tự vẽ (stroke-dashoffset) |
| `dur-celebrate` | ≤ 2000ms tổng | – | Màn chúc mừng streak (bỏ qua bằng phím bất kỳ) |

- **Chuyển câu:** câu cũ mờ đi + dịch lên 8px (120ms) → câu mới hiện ra (180ms). Không trượt ngang cả màn. (Đã có: `question-in`.)
- **Chấm bài:** nét bút ○ tự vẽ 260ms – chuyển động đáng chú ý duy nhất trong phiên ôn. (Đã có: `draw-mark`.)
- **Chuyển trang** (`dur-base`): trang cũ đứng yên tới khi trang mới tải xong code, rồi trang mới hiện mờ dần; nav đứng yên, ô nền ở nav trượt tới tab mới. **Không dùng View Transitions API**: lúc nó chạy, lớp ảnh chụp che cả trang và mọi cú bấm bị mất (đo 2026-12-24: bấm hai tab cách nhau 200ms mất một nửa). Đổi tab con/cấp trong trang không có hiệu ứng.
- **Ô chọn trượt** (nav, thanh chọn): 260ms, `ease-spring` (vượt đích rất nhẹ).
- **Thanh và vòng tiến độ** chạy đầy một lần khi hiện ra (`dur-bar` 600ms), sau đó trượt theo số mới.
- Chỉ animate `opacity` và `transform` (không animate width/height/top/left). Ngoại lệ: nét vẽ (`stroke-dashoffset`) và cỡ của ô chọn trượt (phần tử tuyệt đối, không đẩy ai).
- Không có hiệu ứng xuất hiện cho từng khối khi mở trang. Không hover-nhảy card (hover chỉ đổi nền/bóng).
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

- Theo hệ điều hành mặc định, có công tắc trong Settings (Sáng / Tối / Theo hệ thống). Long chưa xem bản tối của hướng mới – màu tối ở 2.1 là agent đề xuất, Long đổi được.
- Nền tối là nâu than ấm (`#1B1715`), không đen tuyền; khối Shiro sáng hơn nền một bậc, **không bóng**.
- Khối màu dùng tông nền tối của vị + chữ mực sáng; thanh tiến độ giữ tông đậm.
- Shu sáng lên (`#F07A63`) để dấu chấm vẫn nổi trên nền tối.
- Ô 田字格 trong dark mode: nền Shiro, đường kẻ `#4A403B`.
- Sticker và huy hiệu vẽ theo bộ sticker giữ nguyên màu.

---

## 9. Khả năng truy cập (mức sàn, không bàn cãi)

- Focus bàn phím luôn nhìn thấy: viền Matcha đậm (`#2F6B4F`, dark `#6DBA8C`) 2px cách 2px.
- Mọi icon-only button có `aria-label` tiếng Việt.
- Kết quả chấm được đọc bằng `aria-live="polite"`.
- Vùng bấm trên mobile ≥ 44×44px.
- Không có thông tin chỉ truyền bằng màu (xem 2.2).

---

## 10. Token cho code

Đặt ở `apps/web/src/styles/tokens.css` (biến CSS), Tailwind đọc qua theme; shadcn/ui ánh xạ như sau:

| Biến shadcn | Token |
|---|---|
| `--background` | Washi |
| `--card`, `--popover` | Shiro |
| `--foreground` | Sumi |
| `--primary` | nút chính Matcha (`#2F6B4F`) |
| `--primary-foreground` | trắng (dark `#10261A`) |
| `--muted` | Mizo |
| `--muted-foreground` | Hai |
| `--border`, `--input` | Sen / Sen đậm |
| `--ring` | nút chính Matcha |
| `--destructive` | mực Kihada + icon (không dùng Shu – xem 2.2) |
| `--radius` | 14px |

Token riêng: `--washi`, `--shiro`, `--sumi`, `--hai`, `--sen`, `--sen-strong`, `--mizo`, `--shu`; mỗi vị `--<vị>-bg`, `--<vị>-ink`, `--<vị>-strong` (`matcha`, `sakura`, `fuji`, `kihada`, `sora`); `--primary-edge` (gờ nút chính); `--mark` (Shu); `--tab-bg`, `--tab-ink` (đặt theo tab đang mở ở khung app, mặc định Matcha); `--shadow-soft`, `--shadow-sm`; `--radius-sm|md|lg|xl`; `--font-study` (Klee One), `--font-ja` (Noto Sans JP), `--font-ui` (Be Vietnam Pro); `--dur-*`, `--ease-standard`. Token cũ (`--kami`, `--ai`, `--wakatake`, `--yamabuki`, `--growth`, `--caution`) đổi tên/ánh xạ sang token mới ở U3, không để hai bộ song song.

---

## 11. Tham khảo cảm giác (chỉ tham khảo, không sao chép)

- Nhịp ôn một câu/màn hình: WaniKani, jpdb.
- Cảm giác gõ phím tức thì, tối giản: Monkeytype.
- Màu pastel ấm, khối bo tròn, nút có gờ: hộp bánh wagashi, sổ tay văn phòng phẩm Nhật.
- Chất liệu học: vở luyện chữ 田字格, sách giáo khoa tiểu học Nhật, bút đỏ chấm bài ○△×, con dấu hanko.

---

## 12. Checklist review UI (trước khi merge một màn)

- [ ] Có đúng một nút chính trên màn, và nó là Matcha
- [ ] Shu chỉ xuất hiện ở dấu chấm bài / hanko
- [ ] Màu của tab đúng bảng 2.3 (nav đang chọn + khối đầu trang)
- [ ] Không nhảy layout khi trả lời, khi hiện furigana, khi tải xong dữ liệu (có skeleton đúng cỡ)
- [ ] Dùng hết bằng bàn phím; phím tắt hiển thị
- [ ] Đúng ở 375px, 1024px, 1440px; đúng ở light và dark; nav trái cao hết trang
- [ ] `prefers-reduced-motion` đã xử lý
- [ ] Chữ phụ dùng màu có sẵn, **không làm mờ bằng `opacity`** (dễ tụt dưới 4.5:1); link chữ ngắn có class `tap` (vùng bấm lớn trên màn cảm ứng)
- [ ] Nút chỉ có phím tắt (`Kbd`) sẽ trống trên điện thoại → phải có icon hoặc chữ
- [ ] Tiếng Nhật có `lang="ja"`, chữ đang học dùng `--font-study`
