# Sticker streak – Ryū-chan 龍

Thiết kế gốc của Long (`_sheet-original.png`). Các file lẻ được cắt từ ảnh gốc, nền trong suốt, có bản `.png` và `.webp` (dùng `.webp` trong app, `.png` làm dự phòng).

**Không sửa / không vẽ lại** các file này nếu Long chưa yêu cầu (CLAUDE.md).

| File | Dùng khi | Mốc `currentStreak` |
|---|---|---|
| `ryu-0-egg` | Trứng | 0–2 |
| `ryu-1-hatched` | Nở | 3–6 |
| `ryu-2-horns` | Mọc sừng | 7–13 |
| `ryu-3-wings` | Mọc cánh | 14–29 |
| `ryu-4-flying` | Biết bay | 30–99 |
| `ryu-5-adult` | Trưởng thành | ≥ 100 |
| `ryu-sleeping` | Streak đã đứt (specs.md S3.2), tới khi học lại | – |
| `hanko-ryu` | Con dấu mỗi ngày học xong (thẻ tem tháng, màn chúc mừng) | – |
| `ryu-head-mini` | Icon nhỏ: vé 有給, thông báo, favicon gợi ý | – |

## Huy hiệu vẽ bằng code (không dùng ảnh)

Vé 有給休暇, huy hiệu cấp bậc (新入社員 → 会長) và danh hiệu ẩn イケメンBrSE trong ảnh gốc chỉ là **mẫu style**. Trong app chúng là component (chữ thay đổi theo cấp, tránh lỗi chính tả cứng trong ảnh – ảnh gốc ghi "về nghỉ phép", đúng là "vé nghỉ phép"):

| Component | Nền | Viền | Chữ | Trang trí |
|---|---|---|---|---|
| `LeaveTicket` | `#FEF3D7` | `#E9A15A` 2px, bo 18px, đường cắt nét đứt dọc | `#8A4F05` | `ryu-head-mini` bên phải |
| `RankBadge` | `#E6F6EF` | `#7CCFAE` 2px, bo 14px | `#1F7A58` | 2 cành lá hai bên (SVG nét) |
| `SecretTitle` | `#FDEEF3` | `#E58AA8` 2px, bo 14px | `#C2416F` | hoa anh đào bên trái (SVG) |

## Kỹ thuật

- Hiển thị tối đa 140 px (Dashboard ~56 px, màn chúc mừng ~140 px); ảnh nguồn ~300 px nên đủ nét trên màn hình Retina.
- Đặt `width`/`height` cố định để không nhảy layout (design.md mục 7.2). Preload sticker của giai đoạn hiện tại.
- Phong cách có đổ bóng mềm – ngoại lệ có chủ ý cho minh họa; phần giao diện còn lại vẫn phẳng theo design.md.
- Khi tới M5b: sao chép thư mục này sang `apps/web/public/stickers/` (giữ nguyên tên file).
