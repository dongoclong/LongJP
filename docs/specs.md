# Đặc tả hành vi (specs)

> `business.md` nói **làm gì**. File này nói **chính xác hệ thống xử lý thế nào** ở những chỗ dễ hiểu sai.
> Code phải khớp file này. Mỗi mục có test case chuẩn trong `docs/test-cases/`. Đổi hành vi → sửa file này + test case trước, rồi mới sửa code.

Cập nhật lần cuối: 2026-12-03

---

## S1. Độ vững và mở khóa

### S1.1 Thẻ "vững"

Một card **vững** khi đồng thời:
- `state = Review` (không phải New / Learning / Relearning), và
- `stability ≥ UNLOCK_STABILITY_DAYS` (mặc định **7** ngày, chỉnh được 3–21 trong Settings).

Lý do chọn 7: với FSRS, một thẻ thường cần khoảng 2 lần ôn đúng sau khi học mới đạt mức này, tương đương mức "Guru" của WaniKani tính theo thời gian.

### S1.2 Item "vững"

Mỗi loại item có **thẻ cốt lõi** (đánh dấu `core` ở S5). Item vững khi **mọi thẻ cốt lõi** của nó vững. Thẻ không cốt lõi (nghe chép, 表記, chuyển văn phong…) **không** chặn mở khóa.

### S1.3 Mở khóa

- Item chuyển `locked → available` khi **mọi** item trong `requires` của nó đã vững.
- Item không có `requires` → `available` ngay khi build nội dung (theo thứ tự `syllabusOrder` / `sort_key`).
- Kiểm tra mở khóa chạy: sau mỗi lần trả lời review, và một lần khi server khởi động (cho trường hợp đổi nội dung/cấu hình).
- "Học vượt" thủ công: chuyển thẳng `locked → available`, ghi `unlocked_reason = 'manual'`.

### S1.4 Trạng thái item (`item_progress.status`)

| Trạng thái | Nghĩa | Chuyển sang khi |
|---|---|---|
| `locked` | Chưa đủ điều kiện | – |
| `available` | Được đưa vào hàng đợi Lesson | S1.3 |
| `learning` | Đã hoàn thành lesson, đã có thẻ | Hoàn thành lesson chứa item (thẻ tạo theo S5) |
| `learned` | Item **đã vững ít nhất một lần** (S1.2), ghi `learned_at` | Lần đầu item vững |

Mọi chuyển trạng thái là **một chiều** (không lùi, kể cả khi quên – S2). "Đang vững hay không" ở hiện tại luôn tính trực tiếp theo S1.2, không đọc từ `status`.

---

## S2. Quên sau khi đã mở khóa

**Mở khóa là một chiều: đã mở thì không bao giờ khóa lại.**

Khi item nền bị quên (thẻ cốt lõi vào `Relearning` hoặc stability tụt dưới ngưỡng):
- Item con giữ nguyên trạng thái (`available` / `learning` / `learned`).
- Item con **chưa học** (`available`): Lesson **tạm hoãn** đưa vào lô mới cho tới khi item nền vững lại, trừ khi hàng đợi lesson không còn item nào khác.
- Item con **đang học**: vẫn ôn bình thường. Khi Long trả lời **sai** thẻ của item con, phần phản hồi hiện thêm item nền liên quan (ví dụ sai 晴れ → hiện kanji 晴 và mẹo của nó).
- Dashboard "Mẹo đang yếu" tự phản ánh vì lỗi được ghi theo rule.

Lý do: khóa lại gây rối (thẻ biến mất rồi hiện lại) và phạt hai lần cho một lần quên.

---

## S3. Streak và vé 有給休暇

### S3.1 Định nghĩa

- **Ngày học** theo `getStudyDay()` (giờ VN, bắt đầu 04:00).
- Một ngày **hoàn thành** khi trong ngày đó có ít nhất **một phiên Review hoặc Lesson kết thúc** (đã trả lời ≥ 1 thẻ và phiên đóng bình thường hoặc hết thẻ). Mở app, chỉ đọc, chỉ làm Practice, chỉ làm test **không** tính.
- Bot Telegram `/review` cũng tính (cùng service).

### S3.2 Đếm streak

- `currentStreak` = số **ngày hoàn thành** liên tiếp, không bị đứt chuỗi.
- Ngày được che bằng vé: **không đứt chuỗi nhưng không cộng** vào `currentStreak` (giống "streak freeze").
- Cấp bậc (新入社員 → 会長) tính theo `bestStreak`, **không bao giờ giáng chức**.
- Giai đoạn Ryū-chan tính theo `currentStreak`; streak đứt → Ryū-chan ở trạng thái **ngủ** cùng giai đoạn cũ, học lại ngày đầu tiên thì thức dậy và đi tiếp từ giai đoạn tương ứng với streak mới (nhưng không thấp hơn "nở").

### S3.3 Nhận vé

- Mỗi khi `currentStreak` chạm bội số của 7 (7, 14, 21…) → +1 vé, tối đa **3** vé.
- Ngày che bằng vé không tính vào chu kỳ 7.

### S3.4 Dùng vé (xử lý "lười", không cần app mở)

Hàm `settleStreak(today)` chạy khi server khởi động, mỗi lần sang ngày học mới (bộ hẹn giờ), và trước khi trả về `/api/streak`:

1. Lấy `lastSettledDay` (lưu trong settings).
2. Duyệt các ngày từ `lastSettledDay + 1` đến `today - 1`, gom thành các **đoạn ngày nghỉ liên tiếp** (ngày không hoàn thành, không nằm trong kỳ nghỉ dài):
   - Ngày hoàn thành → bình thường (cộng streak, có thể nhận vé theo S3.3).
   - Một đoạn nghỉ dài `n` ngày **và** `n ≤ số vé đang có` → trừ `n` vé, ghi `used_leave_ticket = true` cho từng ngày; chuỗi không đứt.
   - Một đoạn nghỉ dài `n` ngày **và** `n > số vé` → **đứt chuỗi**: `currentStreak = 0`, **không trừ vé nào** (đằng nào cũng đứt, giữ vé cho chuỗi sau).
   - Đoạn nghỉ **chạm tới hôm qua** và chưa kết thúc: xử lý như trên với `n` = số ngày đã qua; hôm nay chưa xét (Long còn thời gian học).
3. Cập nhật `lastSettledDay = today - 1`.
4. Nếu đã dùng vé hoặc đứt chuỗi → tạo thông báo (`notifications.kind = 'streak_settled'`): "Đã dùng 2 vé 有給 cho 03–04/12" / "Ryū-chan đã ngủ, streak cao nhất vẫn là 21 ngày".

Máy tắt 5 ngày → lần mở tiếp theo xử lý đủ 5 ngày theo đúng quy tắc trên.

### S3.5 Kỳ nghỉ dài (休暇モード)

- Bật **trước** trong Settings, tối đa 14 ngày/lần.
- Trong kỳ nghỉ: streak đóng băng (không đứt, không cộng, không trừ vé), không gửi nhắc streak.
- Học trong kỳ nghỉ vẫn tính ngày hoàn thành và cộng streak bình thường.
- Không bật lùi ngày được (không cứu streak sau khi đã đứt).

### S3.6 Hôm nay hoàn thành → cập nhật ngay

Màn chúc mừng hiện cuối phiên (business 10.1), nên streak phải tăng **ngay khi phiên đầu tiên trong ngày kết thúc**, không đợi sang ngày.

`recordCompletion(today)` – gọi khi một phiên Review/Lesson kết thúc hợp lệ (S3.1):
1. Gọi `settleStreak(today)` trước (xử lý các ngày nghỉ trước đó).
2. Nếu hôm nay đã `completed` → không làm gì (idempotent: phiên thứ 2, thứ 3 trong ngày không cộng thêm).
3. Ghi `completed = true` cho hôm nay; `currentStreak += 1`; cập nhật `bestStreak`; nhận vé theo S3.3; kiểm tra mốc (giai đoạn Ryū-chan, cấp bậc, danh hiệu) → nếu chạm mốc thì trả cờ `celebrate` cho màn cuối phiên + tạo `notifications.kind = 'milestone'`.

`settleStreak` **không cộng lại** ngày đã `completed` (đã cộng lúc ghi nhận). Cả hai hàm phải cho cùng kết quả như khi phát lại tuần tự chuỗi ngày trong `docs/test-cases/streak.yaml`. Hôm nay chưa học là **chưa xét**, không phải ngày nghỉ.

Danh hiệu ẩn イケメンBrSE tính theo `bestStreak` (giống cấp bậc, không mất).

### S3.7 Mốc, màn chúc mừng và API (M5b)

Các mục dưới là **mặc định agent chọn** khi làm M5b (2026-12-05); Long đổi được.

| Mốc | Theo | Giá trị |
|---|---|---|
| Giai đoạn Ryū-chan | `currentStreak` | trứng 0–2 · nở 3–6 · mọc sừng 7–13 · mọc cánh 14–29 · biết bay 30–99 · trưởng thành ≥ 100 (`design/stickers/README.md`). Streak đứt → **ngủ** (sticker `ryu-sleeping`) cho tới ngày học tiếp theo; thức dậy thì giai đoạn = theo streak mới nhưng **không thấp hơn "nở"** nếu `bestStreak` ≥ 3 |
| Cấp bậc | `bestStreak` | chưa có (< 3) · 新入社員 3 · 主任 7 · 係長 14 · 課長 30 · 部長 60 · 本部長 80 · 社長 100 · 会長 365 |
| Danh hiệu ẩn | `bestStreak` | イケメンBrSE khi ≥ 100 |

- **Ghi nhận hoàn thành:** web gọi `POST /api/streak/complete` khi một phiên Review/Lesson kết thúc (hết thẻ hoặc thoát bằng Esc) mà phiên đó đã trả lời ≥ 1 thẻ. Server chỉ ghi khi hôm nay có ít nhất một dòng `review_logs` mode `lesson`/`review` (S3.1), rồi chạy `recordCompletion(today)`. Gọi lại trong ngày không cộng thêm.
- **Kết quả trả về:** trạng thái streak + `celebrate`: `stamp` (lần hoàn thành đầu tiên trong ngày – đóng dấu hanko vào thẻ tem tháng), cộng thêm các mốc vừa chạm: giai đoạn Ryū-chan mới, cấp bậc mới, danh hiệu ẩn, vé mới.
- **Màn chúc mừng:** chỉ ở cuối phiên (không chen giữa lúc ôn). Có mốc → Ryū-chan + mốc (huy hiệu cấp bậc / vé / danh hiệu); không có mốc mà là lần đầu trong ngày → con dấu hanko đóng xuống. Tổng ≤ 2 giây, phím bất kỳ hoặc bấm để bỏ qua; `prefers-reduced-motion` → hiện tĩnh.
- **Lời chúc tiếng Nhật của Ryū-chan** (business 10.1) cần nội dung tự soạn đã duyệt (`reviewed: true`) → chưa làm ở M5b, ghi ở mục Đề xuất của roadmap.
- **Settle:** khi server khởi động, mỗi phút kiểm tra nếu đã sang ngày học mới, và trước `GET /api/streak`. Kết quả settle có dùng vé hoặc đứt chuỗi → ghi `settings.streakNotice` (Dashboard hiện 1 dòng trong ngày đó) + một dòng `notifications` kind `streak_settled` chưa gửi (để M5c gửi Telegram).
- **Kỳ nghỉ dài:** một kỳ tại một thời điểm, `from` ≥ hôm nay, `to` ≥ `from`, tối đa 14 ngày. Hủy được bất cứ lúc nào: ngày đã qua vẫn tính là nghỉ, từ hôm nay trở đi thì không. Ngày đã settle không đổi.
- **Thẻ tem tháng:** lưới các ngày học của tháng: hanko ở ngày hoàn thành, vé ở ngày che bằng vé, ký hiệu nghỉ ở ngày kỳ nghỉ.

---

## S4. Chấm bài tự động

### S4.1 Chuẩn hóa (áp dụng trước mọi so sánh)

1. Unicode NFKC (đưa chữ toàn độ rộng/nửa độ rộng về một dạng).
2. Bỏ khoảng trắng đầu/cuối; khoảng trắng giữa: bỏ với tiếng Nhật, gộp thành 1 với tiếng Việt.
3. Bỏ dấu câu: `。、．，！？!?.,「」『』()（）` và dấu ngoặc kép.
4. Ô `kana`: romaji → hiragana bằng wanakana (`n` cuối → `ん`); katakana → hiragana; giữ `ー` nhưng so sánh thêm biến thể thay `ー` bằng nguyên âm tương ứng.
5. Tiếng Việt: chữ thường, chuẩn hóa NFC, **bỏ mọi dấu** khi so sánh – cả dấu thanh lẫn dấu ă/â/ê/ô/ơ/ư (đ → d). Ví dụ `trời nắng` ≡ `troi nang`.

### S4.2 Thứ tự kiểm tra (dừng ở bước đầu tiên khớp)

1. Khớp một đáp án trong `accepted` → **correct**.
2. Khớp một cách đọc/cách viết **hợp lệ khác** của item nhưng không phải cái đang hỏi (ví dụ hỏi âm On, gõ âm Kun; hoặc âm On chưa dạy) → **other** (không chấm, nhập lại; không ghi lỗi).
3. Khớp một quy tắc "gần đúng" ở S4.3 → **near** (nhập lại 1 lần; ghi `error_type`).
4. Còn lại → **wrong**.

Lần nhập lại sau `near`: đúng → `correct` nhưng rating FSRS là **`Hard`** (đã cần gợi ý); sai lần nữa → `wrong` (`Again`). Lần nhập lại sau `other` chấm như lần đầu.

### S4.3 Quy tắc "gần đúng" cho câu trả lời kana

So `given` với từng đáp án `expected` (đã chuẩn hóa). Chỉ xét khi độ dài chênh ≤ 1. Thứ tự ưu tiên = thứ tự dòng trong bảng (khớp dòng trên thì không xét dòng dưới).

| `error_type` | Phát hiện | Ví dụ (expected → given) |
|---|---|---|
| `missing-dakuten` | Bỏ hết dấu `゛` của cả hai chuỗi thì bằng nhau, và given thiếu dấu ở ≥ 1 vị trí | かいぎ → かいき |
| `extra-dakuten` | Như trên nhưng given thừa dấu | せい → ぜい |
| `missing-handakuten` | Bỏ hết `゜`/`゛` thì bằng nhau, khác ở cặp ぱ/は (pa↔ha) | いっぽん → いっほん |
| `missing-sokuon` | Xóa `っ` khỏi expected thì bằng given | きって → きて · がっこう → がこう |
| `extra-sokuon` | Xóa `っ` khỏi given thì bằng expected | きて → きって |
| `long-vowel` | Hai chuỗi bằng nhau sau khi gộp/bỏ nguyên âm dài (う sau o/u, い sau e, あ/い/う/え/お lặp, ー) | せんせい → せんせ · おおきい → おうきい · おばあさん → おばさん |
| `small-kana` | Đổi ゃゅょぁぃぅぇぉっ ↔ やゆよあいうえおつ thì bằng nhau | びょういん → びよういん |
| `typo-kana` | Khác đúng 1 ký tự (thay/thêm/bớt), không thuộc các loại trên, và given **không** là một từ hợp lệ khác trong `dict_forms` | とけい → とけき |

Nếu `given` là một từ có thật khác (ví dụ びよういん = 美容院) → vẫn **near** loại `small-kana` nhưng phản hồi ghi rõ "びよういん là từ khác (美容院)". Đây là bẫy kinh điển của đề thi.

Khác đúng 1 ký tự mà `given` là một từ có thật khác và không thuộc các loại trên → **wrong** (đã gõ ra một từ khác), phản hồi ghi từ đó.

### S4.4 Theo dạng bài

| Dạng (card type) | `accepted` lấy từ | Gần đúng | Ghi chú |
|---|---|---|---|
| `kanji-reading` | Thẻ hỏi **một loại âm**: On nếu kanji có âm On đã dạy, ngược lại Kun (ghi rõ trên câu hỏi). `accepted` = các âm **đã dạy** thuộc loại đang hỏi (`taughtReadings` trong YAML) | S4.3 | Âm thuộc loại kia, hoặc âm hợp lệ chưa dạy (theo KANJIDIC2, kể cả dạng có okurigana như はれ của 晴) → `other` |
| `radical-meaning` | `meaning_vi` của bộ thủ | S4.5 | |
| `kanji-meaning` | `meanings_vi` (+ đồng nghĩa) | S4.5 | Chưa có nghĩa tiếng Việt đã duyệt → trắc nghiệm 4 lựa chọn tiếng Anh (S8.2) |
| `vocab-reading` | Mọi cách đọc của từ | S4.3 | **Từ trùng cách viết** (一日 = いちにち / ついたち; Long chốt 2026-12-24): gõ cách đọc của từ kia → `other` (gõ lại, không ghi lỗi); thẻ hiện kèm nghĩa để biết đang hỏi từ nào |
| `vocab-meaning` | `meanings_vi` | S4.5 | Từ trùng cách viết → hiện kèm cách đọc. Chưa có nghĩa tiếng Việt đã duyệt → chuyển sang trắc nghiệm 4 lựa chọn tiếng Anh |
| `vocab-writing` (表記, gõ qua IME) | Mọi cách viết trong JMdict của từ | `confusable-kanji` nếu khác đúng 1 kanji và kanji đó nằm trong nhóm dễ nhầm; `wrong-okurigana` nếu phần kanji đúng, okurigana khác | Gõ toàn kana khi đáp án có kanji → `other` ("hãy chuyển sang kanji") |
| `vocab-recall` (nghĩa → gõ từ) | Cách viết + cách đọc | S4.3 trên cách đọc | Chấp nhận gõ kana thuần. Từ chỉ có kana: ô `kana` (gõ romaji) |
| `grammar-cloze` | `accepted` trong YAML câu hỏi | `nearMiss` khai báo trong YAML (kèm gợi ý) → `grammar-near` | Không tự suy luận chia thể |
| `grammar-contrast` | Như `grammar-cloze`, dùng các câu hỏi có `contrastWith` | Như trên | Câu hỏi hiện 2 mẫu dễ nhầm làm gợi ý, Long **gõ** mẫu đã chia vào chỗ trống |
| `listening-dictation` | Câu gốc | Đổi cả hai về cách đọc (kuromoji) rồi tính tỉ lệ lỗi ký tự (CER) | CER ≤ 5% correct · ≤ 15% near (`dictation-minor`) · còn lại wrong. Luôn hiện so sánh khác biệt. **Từ chỉ có kana** (S5): ô `kana`, chấm như `vocab-reading` (S4.3), FE chấm trước được. Cách viết của từ (エレベーター) và nghĩa hiện sau khi trả lời, **cả khi đúng** |
| `phrase-recall` | `ja` + `accepted` (biến thể tự nhiên cùng văn phong) trong YAML phrase | Xem dưới bảng | Luôn hiện câu mẫu + so sánh khác biệt sau khi chấm |
| `rule-question` | `accepted` trong YAML rule | S4.3 / S4.5 tùy kiểu | |
| Trắc nghiệm (test) | Một đáp án đúng | Không có | Chấm ở cuối bài |
| Dịch, chuyển văn phong, email, nhập vai | AI (S7) | AI trả `near` → nhập lại 1 lần như S4.2 | Không có AI → tự chấm có đáp án mẫu |

**`phrase-recall`** (gõ nguyên câu qua IME), theo thứ tự:
1. Bằng một câu trong `accepted` sau chuẩn hóa S4.1 → correct.
2. Cách đọc (kuromoji) bằng cách đọc của một câu `accepted` → correct (chỉ khác cách viết kanji/kana).
3. Bằng một bản `altRegisters` (khác văn phong) → **near** `wrong-register`, phản hồi "Đúng ý nhưng đây là bản `<register>`; tình huống này cần `<register>`".
4. CER trên cách đọc ≤ 10% so với câu `accepted` gần nhất → **near** `phrase-minor`.
5. Còn lại → wrong. Có phím "Tôi đúng" (Z) như S4.5; câu được lưu để bổ sung vào `accepted`.

### S4.5 Nghĩa tiếng Việt

So sánh sau chuẩn hóa S4.1 bước 5:
- Bằng một nghĩa/đồng nghĩa → correct.
- **Không bắt gõ phần phụ** (Claude thêm khi duyệt nghĩa thay Long 2026-12-24 – trước đó 暑い "nóng (thời tiết)" gõ "nóng" bị chấm sai): chữ trong ngoặc là ghi chú, gõ hay không đều đúng; `anh/chị` = "anh" hoặc "chị"; bỏ `…`; "con, cái, chiếc, sự, màu, cuộc" đứng đầu có hay không đều được (trừ "cái này/đó/kia/nào" – これ khác この).
- Khoảng cách Levenshtein ≤ 1 (chuỗi 5–9 ký tự) hoặc ≤ 2 (≥ 10 ký tự) → correct (lỗi gõ nhẹ, không ghi lỗi).
- Còn lại → wrong. Nút "Tôi đúng" (Z) ghi đè; câu trả lời được lưu vào `review_logs` để thêm đồng nghĩa sau.

### S4.6 `error_type` → rule (cho thống kê)

Đây là **danh sách đầy đủ** `ErrorType` (hằng số trong `packages/shared/constants.ts`; không nơi nào khác được tự đặt tên):

| `error_type` | Sinh ra ở | Rule |
|---|---|---|
| `missing-dakuten`, `extra-dakuten`, `missing-handakuten` | S4.3 | `r:dakuten` (âm đục/bán đục) |
| `missing-sokuon`, `extra-sokuon` | S4.3 | `r:sound-change-sokuon` |
| `long-vowel` | S4.3 | `r:long-vowel` |
| `small-kana` | S4.3 | `r:small-kana-youon` |
| `typo-kana` | S4.3 | không gắn rule |
| `confusable-kanji` | `vocab-writing` | rule `confusable` chứa cặp kanji đó |
| `wrong-okurigana` | `vocab-writing` | `r:okurigana` |
| `grammar-near` | `grammar-cloze`, `grammar-contrast` (`nearMiss`) | không gắn rule riêng |
| `dictation-minor` | `listening-dictation` | không gắn rule |
| `phrase-minor` | `phrase-recall` | không gắn rule |
| `wrong-register` | `phrase-recall` | không gắn rule riêng |

`r:dakuten`, `r:long-vowel`, `r:small-kana-youon`, `r:okurigana` là các **rule hệ thống** loại `kana-orthography` (business 5.1). Lỗi gõ nghĩa tiếng Việt không có `error_type` (S4.5).

- `review_logs.rule_ids` chỉ lưu **các rule mà item thuộc về** (`rule_items`) tại thời điểm trả lời. Mọi lần sai đều cộng vào các rule này.
- Rule theo `error_type` **suy ra lúc tính thống kê** từ bảng trên, không lưu cứng. Nhờ vậy rule hệ thống soạn sau vẫn nhận được lịch sử lỗi cũ.

### S4.7 Hàm `checkAnswer` và nơi chấm

Một hàm thuần trong `packages/shared/answer-checker`, không import DB, kuromoji hay mạng. Thứ cần tra cứu được **truyền vào**:

```ts
checkAnswer(input: CheckInput, ctx?: CheckContext): CheckResult

CheckInput = {
  cardType; inputMode: 'kana' | 'ime' | 'vi' | 'choice'   // choice = trắc nghiệm S5.3
  given: string
  accepted: string[]                 // S4.4
  acceptedReadings?: string[]        // vocab-recall: cách đọc để xét gần đúng S4.3
  otherValid?: string[]              // cách đọc/viết hợp lệ khác → 'other'
  nearMiss?: { answer: string; hint: string }[]
  confusableGroups?: string[][]      // nhóm kanji dễ nhầm
  altRegisters?: { register: Register; ja: string }[]
}
CheckContext = {
  toReading?: (text: string) => string                  // kuromoji – chỉ có ở server
  lookupWord?: (kana: string) => { form: string } | null // dict_forms – chỉ có ở server
}
CheckResult = {
  result: 'correct' | 'other' | 'near' | 'wrong'
  errorType?: ErrorType   // chỉ khi near (S4.6)
  hint?: string           // gợi ý near / lý do other
  otherWord?: string      // "びよういん là từ khác (美容院)"
  diff?: DiffSegment[]    // nghe chép, phrase
}
```

- **FE chấm trước** (phản hồi < 50ms – design.md 7.2) cho mọi card type không cần `ctx`: `radical-meaning`, `kanji-*`, `vocab-*`, `grammar-*`, `rule-question`. Thiếu `lookupWord` nên FE có thể khác server ở `typo-kana` / "từ khác" → hiện kết quả FE ngay, server trả khác thì sửa lại kèm thông báo nhỏ.
- **Chỉ server chấm**: `listening-dictation` (trừ ô `kana`), `phrase-recall` (cần `toReading`). FE hiện trạng thái "đang chấm" trong vùng kết quả đã chừa sẵn chỗ (không nhảy layout); mục tiêu < 300ms trên localhost.
- Kết quả cuối cùng luôn là kết quả server.

---

## S5. Sinh thẻ từ item

Thẻ được tạo khi item được học (hoàn thành lesson), không tạo trước.

| Item | Card type | Core | Ô nhập |
|---|---|---|---|
| radical | `radical-meaning` | ✔ | vi |
| kanji | `kanji-reading` | ✔ | kana |
| kanji | `kanji-meaning` | ✔ | vi |
| vocab | `vocab-reading` – chỉ từ có kanji | ✔ | kana |
| vocab | `vocab-meaning` | ✔ | vi |
| vocab | `vocab-writing` (表記) | | ime |
| vocab | `vocab-recall` | | ime/kana |
| vocab | `listening-dictation` | ✔ với từ chỉ có kana | ime/kana |
| grammar | `grammar-cloze` | ✔ | ime/kana |
| grammar | `grammar-contrast` (gõ đúng mẫu trong cặp dễ nhầm) | | ime/kana |
| phrase | `phrase-recall` (tình huống → gõ câu) | ✔ | ime |
| phrase | `phrase-register` | | ime – cần AI hoặc đáp án mẫu |
| rule | `rule-question` | ✔ | theo YAML |
| culture | `culture-quiz` | ✔ | chọn |

**Từ chỉ có kana** (アパート, あそこ; Long chốt 2026-12-24): không có thẻ `vocab-reading` vì đáp án nằm ngay trên thẻ. Thẻ cốt lõi là **nghe → gõ** (`listening-dictation`) + `vocab-meaning`; `vocab-recall` mở khi item vững. Không lấy "nghĩa → gõ từ" làm thẻ đầu vì nghĩa của từ chức năng (あれ/それ, もう/まだ) quá mơ hồ. Thẻ `vocab-reading` cũ của các từ này bị `suspended` lúc khởi động (lịch sử giữ nguyên), thẻ nghe được tạo thêm ở trạng thái New, tính vào giới hạn/ngày (S6).

**Chưa nghe được** (đang ở công ty, không có tai nghe): thẻ nghe có nút "Để câu nghe lại sau" → mọi thẻ nghe rời khỏi phiên này, không chấm, vẫn đến hạn.

Thẻ không cốt lõi được mở dần, không dội nhiều thẻ cùng lúc:
- vocab: `vocab-writing` khi item vững; `vocab-recall`, `listening-dictation` khi `vocab-writing` vững.
- grammar: `grammar-contrast` khi item vững **và** YAML có ít nhất một câu hỏi `contrastWith`.

Card ID: `<itemId>#<cardType>` (ví dụ `k:晴#kanji-reading`). ID câu hỏi trong YAML dạng `<itemId>#q<n>` – card type không bao giờ có dạng `q<n>` nên không trùng.

### S5.1 Giới hạn thẻ mới mỗi ngày

- Tính theo **thẻ**, không theo item (mặc định 30 thẻ ≈ 10–15 item), theo ngày học.
- Thẻ tính vào giới hạn: thẻ core tạo khi hoàn thành lesson, thẻ phụ mở dần, thẻ sinh thêm do card type mới (S6), thẻ của nội dung cá nhân (S13).
- Lesson chỉ lấy lô khi còn đủ quota cho **cả lô**. Hết quota → Dashboard ghi "Đã đủ thẻ mới hôm nay"; thẻ phụ mở dần chờ sang ngày sau. Long có thể nâng giới hạn trong Settings.

### S5.2 Chia lô Lesson

Hàng đợi = item `available` (trừ item hoãn theo S2), xếp theo `sort_key`:
1. Cấp JLPT (N5 trước); item ngoài JLPT (`null`) xếp sau cấp hiện tại của Long.
2. Trong cấp: grammar theo `syllabusOrder`; item khác theo thứ tự rule (rule `jlptLevel` thấp trước, rồi thứ tự trong file YAML), item không thuộc rule nào xếp sau; cuối cùng theo `frequency_rank`.

Lấy item đầu hàng đợi:
- **Item có rule:** chọn rule đầu tiên (theo thứ tự trên) của item mà rule đó `reviewed: true` → lô = thẻ rule (nếu rule chưa học thì học rule trước, tạo thẻ `rule-question`) + các item `available` khác thuộc rule đó, tối đa 10. Rule có ít item hơn → học hết, không độn item ngoài rule.
- **Item thuộc nhiều rule:** học ở lô của rule đầu tiên. Ở các rule khác, item hiện trong danh sách của thẻ rule với nhãn "đã học".
- **Item không thuộc rule nào:** lô "không mẹo" gồm tối đa 10 item cùng loại liên tiếp trong hàng đợi, không có thẻ rule.

### S5.3 Dạng không gõ phím (ngoại lệ có chủ ý của business 2.2)

| Dạng | Cách trả lời | Lý do |
|---|---|---|
| Bài kiểm tra định kỳ, Telegram `/quiz` | Chọn 1–4 | Mô phỏng phòng thi |
| Câu hỏi đọc hiểu / nghe hiểu theo đoạn (`passage`), Listening "chọn ý chính" | Chọn | Đúng dạng đề 読解 / 聴解 |
| `culture-quiz` | Chọn (có AI thì gõ câu trả lời được – business 7.1) | Chọn cách xử lý tình huống |
| `kanji-meaning` / `vocab-meaning` khi chưa có nghĩa tiếng Việt đã duyệt | Chọn nghĩa tiếng Anh | Tạm thời, tới khi duyệt nghĩa (S8.2) |
| Tự chấm khi không có AI (S7.1), Shadowing | Chọn Tốt / Tạm / Chưa | Không chấm tự động được |
| Speaking, Read-aloud | Giọng nói (luôn sửa được bằng gõ) | Luyện nói |

Mọi dạng khác là gõ phím. Thêm dạng không gõ mới → phải thêm vào bảng này.

Thẻ `rule-question` và `culture-quiz` (web và Telegram): tên mẹo / tên bài học chỉ hiện **sau** khi trả lời, vì nó chứa đáp án.

---

## S6. Cập nhật nội dung khi đã có lịch sử ôn

| Thay đổi trong `content/` | Hệ quả với `user.db` | Bắt buộc |
|---|---|---|
| Sửa chữ hiển thị (giải thích, nghĩa, ví dụ, câu chuyện) | Không đổi lịch | – |
| Thêm đáp án vào `accepted` / đồng nghĩa | Áp dụng từ lần ôn sau | – |
| Override nghĩa tiếng Việt chuyển `reviewed: false → true` | Thẻ nghĩa đổi từ trắc nghiệm tiếng Anh sang gõ tiếng Việt từ lần ôn sau; **giữ nguyên lịch FSRS** | – |
| **Bớt** đáp án khỏi `accepted` | Áp dụng từ lần ôn sau; không chấm lại lịch sử | Ghi trong CHANGELOG nội dung |
| Thêm card type mới cho loại item | Item đã học được tạo thẻ mới ở trạng thái New, đưa vào hàng **thẻ mới** (tính vào giới hạn/ngày) | – |
| Thêm/bớt `requires` | Chạy lại kiểm tra mở khóa; **không khóa lại** item đã mở (S2) | Không tạo vòng |
| Đổi `jlptLevel`, `tracks`, `register`, tag | Chỉ ảnh hưởng thống kê/lọc | – |
| Thêm item mới | Thành `locked`/`available` theo S1 | ID mới theo quy ước |
| **Đổi ID / slug** | Cấm sửa trực tiếp | Thêm file `content/migrations/YYYYMMDD-<tên>.yaml` (`from: id cũ`, `to: id mới`); server áp dụng một lần lúc khởi động, ghi vào `settings.applied_content_migrations` |
| **Xóa item** | Cấm xóa | Đánh `deprecated: true` → thẻ `suspended`, ẩn khỏi lesson/test, lịch sử giữ nguyên |
| Gộp 2 item | Migration `from` → `to`; lịch sử gộp, card trùng type giữ card có `last_review` mới hơn | |

`pnpm content:build` so với `content/ids.snapshot.txt`: ID biến mất mà không có migration hoặc `deprecated` → **build lỗi**.

Cách server áp dụng migration (2026-12-24): build chép các cặp `from → to` vào bảng `content_migrations` của `content.db`; lúc khởi động, trước mọi bước khác, server chuyển `item_progress`, `cards`, `review_logs`, `test_answers`, `shadowing_logs`, `user_items` từ ID cũ sang ID mới trong một transaction. Nếu ID mới đã có tiến độ thì gộp: trạng thái đi xa hơn thắng, thẻ trùng type giữ thẻ có `last_review` mới hơn, lịch sử trả lời giữ đủ.

**Dòng danh sách JLPT bị sai** (từ chỉ viết kana khớp nhiều mục JMdict, dòng bị cắt chữ): sửa ở `content/lists/aliases.tsv` – chỉ đúng mục bằng cách viết + cách đọc (thêm một nghĩa tiếng Anh nếu vẫn chưa duy nhất), không viết `ent_seq`. Dòng không khớp đúng **một** mục → build lỗi. Các file `n5…n1-vocab.tsv` giữ nguyên như nguồn.

---

## S7. Khi AI tắt, chạm giới hạn, hoặc lỗi; khi micro/nhận dạng giọng nói lỗi

### S7.1 AI

| Tình huống | Hành vi |
|---|---|
| `AI_ENABLED=false` | Bài cần AI (dịch, chuyển văn phong, email, nhập vai, Speaking, Read-aloud cấp 2–3, bot cấp 3) **vẫn hiện** nhưng ở chế độ **tự chấm**: Long làm bài → app hiện đáp án mẫu (có trong YAML) → Long tự đánh giá Tốt/Tạm/Chưa → map sang `Good`/`Hard`/`Again`. Bài không có đáp án mẫu → ẩn khỏi hàng đợi, ghi chú "cần AI". Riêng Read-aloud tự chấm bằng checklist (S21) |
| Chạm `AI_DAILY_LIMIT` | Như trên (tự chấm) + thông báo "Hết lượt AI hôm nay, mở lại lúc 04:00". Không chặn phần còn lại của app |
| Lỗi mạng / timeout (`AI_TIMEOUT_MS`, mặc định 20000) | Thử lại 1 lần; vẫn lỗi → tự chấm. **Bài làm của Long luôn được lưu trước khi gọi AI**, không bao giờ mất |
| AI trả kết quả sai định dạng | Kiểm tra bằng zod; sai → coi như lỗi, tự chấm |
| Lượt bị hủy giữa chừng (đóng tab) | Không tính vào giới hạn nếu chưa nhận phản hồi |

AI trả về JSON cố định: `{ "verdict": "correct" | "near" | "wrong", "issues": [{ "type", "text_vi" }], "suggestion_ja": string, "register_ok": boolean }`.

### S7.2 Micro và nhận dạng giọng nói

| Tình huống | Hành vi |
|---|---|
| Trình duyệt không hỗ trợ nhận dạng giọng nói | Speaking chuyển sang **nhập vai bằng gõ**; Read-aloud chỉ ghi âm + nghe lại tự so (không chấm khớp chữ) |
| Truy cập qua IP LAN (`http`) | Như trên, kèm hướng dẫn: dùng trên máy tính (`localhost`) hoặc bật HTTPS cho LAN |
| Long từ chối quyền micro | Hiện hướng dẫn bật lại quyền (macOS: System Settings → Privacy & Security → Microphone; trình duyệt: biểu tượng ổ khóa) + nút "Dùng bằng gõ" |
| Không nghe thấy gì 8 giây | Dừng ghi, nhắc "Chưa nghe thấy – nói lại hoặc gõ" |
| Nhận dạng lỗi mạng | Thử lại 1 lần; lỗi tiếp → chuyển sang gõ cho lượt đó |
| Chữ nhận dạng sai | Luôn cho sửa bằng gõ trước khi gửi (R13); thống kê tỉ lệ phải sửa |

---

## S8. Ranh giới cấp JLPT ở giai đoạn 1

### S8.1 Phạm vi build

- **Mô hình dữ liệu** hỗ trợ đủ N5–N1 (không hardcode).
- **Nội dung build** giai đoạn 1 gồm:
  1. Toàn bộ item trong danh sách N5, N4, N3 và **N2** (`content/lists/`) – N2 thêm 2026-12-24 theo yêu cầu của Long, xếp sau N3 trong hàng đợi Lesson;
  2. **Cộng thêm** item mang tag `spec` hoặc thuộc track `brse`, **bất kể cấp** (có thể là N2/N1/null).
- Item nhóm 2 hiển thị đúng cấp thật (huy hiệu `N2`), **không** tính vào độ phủ giáo trình N5–N2, **không** xuất hiện trong bài test của cấp thấp hơn cấp của nó; chỉ xuất hiện trong Lesson/Review/Practice và bài test track BrSE.
- Bài test cấp X chỉ lấy item có `jlptLevel ≤ X` (N5 là cấp thấp nhất).

### S8.2 Cổng duyệt nội dung (`reviewed`)

| Loại dữ liệu | `reviewed: false` thì |
|---|---|
| Nội dung tự soạn trong `content/` (rule, grammar, câu hỏi, phrase, culture, passage, template, câu ví dụ tự soạn) | **Không** vào Lesson / Review / Test |
| Item import (kanji, từ vựng từ KANJIDIC2/JMdict theo `content/lists/`) | Item **vẫn học được** bằng dữ liệu import |
| Override cho item import (`content/overrides/**`: nghĩa tiếng Việt, Hán Việt, `taughtReadings`…) | **Bỏ qua** override đó, dùng dữ liệu import. Thiếu nghĩa tiếng Việt đã duyệt → hiển thị nghĩa tiếng Anh, thẻ nghĩa chuyển sang trắc nghiệm tiếng Anh (S5.3) |

Hán Việt lấy từ Unihan là dữ liệu import: hiển thị được, override đã duyệt thắng. Thiếu `taughtReadings` đã duyệt → `kanji-reading` dùng **mọi** âm đọc KANJIDIC2 của loại đang hỏi làm `accepted`.

### S8.3 Từ thêm từ Mining

- Từ chọn trong Mining được thêm thành **item cá nhân** trong `user.db` (`user_items`, `origin = 'mining'`), ID vẫn là `v:<ent_seq>`. Dữ liệu item lấy từ `dict_entries` (content.db) + override nghĩa tiếng Việt nếu có.
- Bất kể cấp JLPT (kể cả N2/N1/null): không cần có trong `content/lists/`, không có `requires` → `available` ngay, vào đầu hàng đợi Lesson.
- Giống item nhóm 2 ở S8: hiển thị đúng cấp thật, **không** tính vào độ phủ, **không** vào bài test của cấp thấp hơn.
- Từ đã là item trong content.db → chỉ chuyển nó lên đầu hàng đợi, không tạo bản trùng.
- **Không** lưu câu ngữ cảnh từ tài liệu khách hàng vào item; câu ví dụ của thẻ lấy từ nguồn thường (Tatoeba/tự soạn) hoặc không có (S11).

---

## S9. Độ phủ giáo trình và điều kiện mở "Thi thử đầy đủ"

- **Mẫu số** là checklist trong `content/syllabus/<cấp>.yaml` (danh sách ID bắt buộc của cấp đó cho kanji, từ vựng, ngữ pháp), **không** phải số item đang có trong DB. Item có trong checklist nhưng chưa có nội dung → tính là **chưa học**. Vì vậy thiếu dữ liệu không làm độ phủ đẹp giả.
- Checklist có cờ `complete: true|false`. `false` → Dashboard ghi "Giáo trình N4 chưa nhập đủ (đã có 180/300 kanji)" và **không tự mở** thi thử đầy đủ; Long vẫn có thể bấm làm thủ công.
- **Đã học** = `status ∈ {learning, learned}` (S1.4). **Vững** = S1.2, tính tại thời điểm xem.
- Mở thi thử đầy đủ cấp X khi **cả ba**: kanji, từ vựng, ngữ pháp đạt **≥ 80% đã học** và checklist `complete: true`.
- 6 tuần trước ngày thi đã khai báo (Settings) → mở hằng tuần bất kể độ phủ (chi tiết: S19 "Chi tiết (h2)").

---

## S10. Sinh câu hỏi dạng JLPT mà không chép đề

Nguyên tắc: **dạng câu hỏi** (format) học theo đề thật; **nội dung** (câu, đáp án nhiễu) phải từ dữ liệu trong app hoặc tự soạn. Không chép câu từ đề chính thức, sách luyện thi, hay website luyện thi.

| Dạng | Cách sinh | Cần duyệt? |
|---|---|---|
| 漢字読み | Câu ví dụ (Tatoeba đã lọc / tự soạn) chứa từ đích, gạch chân từ đó. Nhiễu sinh bằng **luật biến đổi** từ đáp án đúng: đổi âm đục, thêm/bớt っ, đổi trường âm, đổi âm On ↔ Kun của cùng kanji. Loại nhiễu trùng một cách đọc hợp lệ | Không (sinh tất định từ dữ liệu có cấu trúc) |
| 表記 | Như trên; nhiễu là kanji **dễ nhầm hình** (`item_links.confusable`) và kanji **đồng âm** (cùng âm On trong KANJIDIC2) | Không |
| 文脈規定 | Câu có chỗ trống; nhiễu là từ cùng loại từ, cùng cấp, khác nghĩa. **AI kiểm tra** chỉ có đúng một đáp án hợp lý | **Có** |
| 言い換え類義 | Cặp từ/câu đồng nghĩa khai báo trong YAML | **Có** |
| 用法 | 4 câu dùng từ đích, 3 câu dùng sai do AI nháp | **Có** |
| 文法形式の判断 | Từ `grammar_questions` (YAML), nhiễu là mẫu trong nhóm dễ nhầm | **Có** |
| 文の組み立て (★) | Lấy câu đã duyệt, tách cụm bằng kuromoji, chọn 4 cụm liên tiếp, xáo trộn, ★ ở vị trí 3. **AI kiểm tra** chỉ có một thứ tự đúng | **Có** |
| 読解 | Đoạn văn tự soạn/AI nháp theo cấp (`passage`), câu hỏi trong YAML | **Có** |
| 聴解 (nhiều người) | Kịch bản hội thoại YAML (`passage` kind `dialogue`, `speakers`), mỗi nhân vật một giọng (giọng hệ điều hành, sau này VOICEVOX), câu hỏi trong YAML | **Có** |

"Cần duyệt" = câu hỏi có `reviewed: true` mới vào bài test. Câu AI nháp nằm trong `content/questions/` với `reviewed: false` cho tới khi Long duyệt.

### S10.1 Kết quả bài test → lịch ôn

Áp dụng cho mọi bài trong `tests` (quiz cuối buổi, test kanji, thi thử). Câu **đúng**: không đổi lịch. Câu **sai**: đặt `due = now` cho **thẻ tương ứng với dạng câu**, không chấm rating FSRS (FSRS chấm ở lần ôn tiếp theo):

| Dạng câu | Thẻ bị đặt đến hạn |
|---|---|
| 漢字読み | `kanji-reading` (item là kanji) hoặc `vocab-reading` (item là từ) |
| 表記 | `vocab-writing`; chưa có thẻ này → `vocab-reading` |
| 文脈規定, 言い換え類義, 用法 | `vocab-meaning` |
| 文法形式の判断, 文の組み立て, 文章の文法 | `grammar-cloze` (+ `grammar-contrast` nếu có) |
| 読解, 聴解 | Không có thẻ (passage không sinh thẻ); chỉ ghi lỗi theo rule |

- Item chưa học (chưa có thẻ) hoặc thẻ `suspended` → chỉ ghi `test_answers` + lỗi theo rule, không tạo thẻ.
- Thẻ đã đến hạn sẵn → giữ `due` cũ (không đẩy lùi).

### S10.2 Test kanji và quiz cuối buổi (M5)

Long chốt 2026-12-03: câu ví dụ lấy từ **Tatoeba**; câu test kanji hỏi trên **từ đã học có chứa kanji**. Các mục ghi "mặc định" là agent tự chọn, Long đổi được.

**Câu ví dụ (Tatoeba).**
- Nguồn: `jpn_indices` (bảng chỉ mục của Tanaka corpus: mỗi câu tiếng Nhật kèm danh sách từ gốc JMdict, cách đọc khi cần phân biệt, dạng xuất hiện trong câu, dấu `~` = ví dụ đã được kiểm tra) + `jpn_sentences` (chữ của câu).
- Một câu được gắn với từ vựng `v:<ent_seq>` khi chỉ mục ghi đúng từ gốc = `form` của item (và cách đọc, nếu chỉ mục có ghi, = `reading`) **và** dạng xuất hiện trong câu giống hệt `form` (không chia thể – để đáp án là đúng cách đọc của item).
- Lọc (mặc định): câu 6–40 ký tự, từ đích xuất hiện đúng 1 lần. Mỗi từ giữ tối đa 5 câu, ưu tiên câu có `~`, rồi câu ngắn hơn, rồi ID nhỏ hơn.
- Câu ví dụ **không phải item học** (không có thẻ, không nằm trong `ids.snapshot.txt`); ID `s:tatoeba:<id>`. Tatoeba xuất bản lại hằng tuần → tập câu có thể đổi giữa các lần build, không ảnh hưởng lịch ôn. Giao diện ghi nguồn "Tatoeba #<id>" (CC BY 2.0 FR).

**Dạng câu (cả test kanji và quiz cuối buổi).** Chỉ 2 dạng không cần duyệt ở S10:
- **漢字読み:** câu Tatoeba, gạch chân từ đích, chọn cách đọc. Nhiễu theo luật S10 (đổi âm đục, thêm/bớt っ, đổi trường âm, kana nhỏ, thay cách đọc **kanji đầu** bằng âm On/Kun khác của chính kanji đó – từ nhiều kanji chỉ khi cách đọc của từ bắt đầu bằng một cách đọc của kanji đó). Mỗi nhiễu lấy từ một luật khác nhau trước; luật đơn không đủ 3 nhiễu → thêm nhiễu đổi **hai lần** theo cùng các luật. Loại nhiễu trùng một cách đọc hợp lệ của từ, và dạng kana không từ nào có (っ/ん/kana nhỏ đứng đầu; っ trước âm đục, nguyên âm, ん hoặc ở cuối; っ ngay sau ん/trường âm; ち→ぢ, つ→づ).
- **表記:** câu Tatoeba, từ đích hiện bằng kana (gạch chân), chọn cách viết. Nhiễu: thay **một** kanji của từ bằng (a) kanji dễ nhầm (`item_links.confusable`) hoặc **giống hình** (chung ≥ 50% thành phần KRADFILE, số nét chênh ≤ 3), (b) kanji **đồng âm** (cùng một âm On trong KANJIDIC2, kanji thông dụng hơn trước). Kanji thay thế lấy trong khoảng 2500 kanji thông dụng (KANJIDIC2 frequency ≤ 2500, bảng `kanji_ref`). Loại nhiễu là một cách viết có thật trong JMdict (bất kỳ từ nào).
- Từ không có câu Tatoeba → hiện **từ đứng một mình** (vẫn gạch chân). Không đủ 3 nhiễu → bỏ dạng đó cho từ này; cả hai dạng đều không được → bỏ từ.
- 4 lựa chọn xáo trộn, chọn bằng phím 1–4; không hiện đúng/sai từng câu (design.md 5.5); chấm khi nộp bài.

**Test kanji.**
- **Đến hạn** (mặc định): đã qua **3 ngày học** kể từ lần test kanji gần nhất (hoặc từ lúc có kanji đầu tiên ở trạng thái `learning`), **và** có ít nhất **5 kanji** chọn được. "Để mai" dời sang ngày học kế tiếp (`postponed_to`), dời bao nhiêu lần cũng được nhưng mỗi lần chỉ 1 ngày.
- **Chọn kanji:** tối đa 25 câu. 60% từ **kanji mới** (lesson hoàn thành sau lần test kanji trước), 40% từ **kanji yếu** (kanji đã học còn lại, xếp theo tỉ lệ sai thẻ của kanji trong 14 ngày rồi stability thấp nhất). Một nhóm thiếu thì lấy bù từ nhóm kia.
- **Mỗi kanji một câu**, hỏi trên một **từ đã học** (`status ∈ {learning, learned}`) có chứa kanji đó, ưu tiên từ có câu Tatoeba; xen kẽ 漢字読み / 表記. Kanji chưa có từ đã học → 漢字読み trên **kanji lẻ** (không có câu): đáp án = âm `accepted` đầu tiên của thẻ `kanji-reading` (hiện bằng hiragana), nhiễu như trên + cách đọc (cùng loại On/Kun) của kanji **giống hình**; loại mọi cách đọc hợp lệ của kanji đó.
- Thời gian: 12 phút (S12). Hết giờ → tự nộp, câu chưa trả lời tính **sai** (giờ nộp ghi là đúng hạn chót). Đang có bài dở → mở lại bài đó, không tạo bài mới. Long bấm làm test trước hạn được, miễn đủ 5 kanji.
- Câu sai → S10.1 (kanji lẻ → `kanji-reading`; từ: 漢字読み → `vocab-reading`, 表記 → `vocab-writing` hoặc `vocab-reading`).
- Kết quả: số đúng theo từng dạng (漢字読み, 表記) + tổng; không có điểm JLPT ước tính (chỉ thi thử ở M7).
- **Xu hướng** (business 8.1b; M9): màn kết quả và màn Thống kê vẽ tối đa **10 lần gần nhất** của cùng loại bài (thi thử: cùng loại + cùng cấp), trục 0–100%. Test kanji, quiz: % câu đúng. Thi thử: điểm ước tính / 180, có vạch điểm đỗ. Mới có một lần → chỉ ghi số, không vẽ đường. Bấm một điểm mở lại kết quả lần đó.

**Quiz cuối buổi.**
- Sau khi kết thúc phiên Review hoặc Lesson (đã trả lời ≥ 1 thẻ), app đề nghị quiz; bỏ qua được (Esc).
- Lấy **từ vựng** có thẻ tạo trong **3 ngày học gần nhất**, tối đa 10 câu (ưu tiên từ học gần nhất), mỗi từ một câu, xen kẽ 漢字読み / 表記. Dưới **3 câu** sinh được → không đề nghị quiz. Mỗi ngày học tối đa một quiz đã nộp.
- Ngữ pháp (文法形式の判断) chỉ thêm khi có câu hỏi `reviewed: true` – M7.
- Không giới hạn thời gian. Câu sai → S10.1.

---

## S11. Dữ liệu nhạy cảm và AI

**Mặc định từ chối.** Các nguồn sau **không bao giờ** được đưa vào lời gọi AI, bot Telegram, hay log:
- `mining_entries.source_text` và `mining_entries.sentence` (email/ticket/spec khách hàng và câu trích từ đó);
- `real_talk_logs` và item cá nhân sinh từ real-talk (`user_items.origin = 'real-talk'`, S13);
- bản ghi âm (`data/recordings/`).

Item từ vựng thêm từ Mining (S8.3) **được** gửi đi như item thường, vì chỉ mang dữ liệu từ điển, không mang câu ngữ cảnh.

Cho phép có kiểm soát:
- Mining chỉ tách từ **trên máy** (kuromoji). Muốn AI giải thích **một câu** từ Mining → Long bấm nút riêng, app **che** trước khi gửi: email, số điện thoại, URL, số liệu dài, và mọi từ trong danh sách **che từ** (`settings.redactTerms` – tên khách hàng, tên dự án, tên người do Long khai báo) → hiện **bản xem trước đúng nội dung sẽ gửi** → Long xác nhận mới gửi.
- Bài Workplace (dịch spec, viết 議事録…) chỉ dùng nội dung **tự soạn hoặc đã ẩn danh** trong `content/`.
- Speaking/Read-aloud: chỉ gửi chữ đã nhận dạng, không gửi file âm thanh lên AI.

**Máy ảo riêng (ADR 011, Long chốt 2026-12-20):** `user.db` – kể cả Mining, real-talk, sau này ghi âm – được phép nằm trên máy ảo Linux riêng của Long (Azure for Students). Điều kiện: chỉ truy cập qua HTTPS + PIN ≥ 8 ký tự (architecture R18); không ai khác có tài khoản trên máy; backup mã hóa ở phía Long (kéo về Mac). Mọi quy tắc trên (không AI, không Telegram, không log) giữ nguyên.

Kỹ thuật: `AiProvider` nhận dữ liệu qua kiểu `SafeText` (chỉ tạo được từ nội dung `content/`, câu trả lời của Long, hoặc qua hàm `redact()` có xác nhận). Module `mining` không được import vào `providers/ai` (có test kiểm tra import). Log chỉ ghi số lượt/token, không ghi nội dung prompt.

---

## S12. Tham số mặc định

| Tham số | Mặc định | Chỉnh được |
|---|---|---|
| `UNLOCK_STABILITY_DAYS` | 7 | 3–21 |
| Thẻ mới/ngày | 30 | 0–100 |
| Lô lesson | tối đa 10 item (rule ít hơn thì học hết nhóm – S5.2) | – |
| Thẻ/phiên bot Telegram | 20 | 5–50 |
| Nhập lại sau "gần đúng" | 1 lần | – |
| Vé 有給 tối đa | 3 | – |
| Kỳ nghỉ dài tối đa | 14 ngày | – |
| Test kanji | 3 ngày học, 25 câu, 12 phút, ≥ 5 kanji (S10.2) | 1–14 ngày, 5–50 câu, 5–60 phút (Cài đặt → Kiểm tra và kỳ thi) |
| Tốc độ đọc (TTS) | 1.0 | 0.75 / 1.0 / 1.25 |
| Tự đọc to sau khi trả lời (Long chốt 2026-12-24) | Bật | Bật / tắt – Cài đặt hoặc nút loa trong phiên (phím `A`), lưu theo trình duyệt; câu điền chỗ trống đọc cả câu đã điền; từ trùng cách viết đọc theo **cách đọc** (`speech` trong câu hỏi), không để máy tự đoán từ mặt chữ |
| Quiz cuối buổi | tối đa 10 câu | 3–20 |
| Thi thử rút gọn | 14 ngày một lần (vừa làm đề đầy đủ cùng cấp cũng tính) | 7–60 ngày |
| Ngày thi JLPT | chưa khai báo | cấp + ngày (S19 h2) |
| Ngưỡng mở thi thử | 80% đã học (cả 3 phần) | có |
| `AI_DAILY_LIMIT` | 50 | có |
| `AI_TIMEOUT_MS` | 20000 | có |
| Im lặng khi ghi âm | 8 giây | – |
| Bản ghi âm giữ lại (S21) | 3 lần gần nhất mỗi bài | 0–10 (Cài đặt) |
| CER nghe chép | ≤ 5% đúng, ≤ 15% gần đúng | – |
| CER `phrase-recall` (gần đúng) | ≤ 10% | – |
| Số lần trả lời tối thiểu để tính "mẹo yếu" | 5 lần / 7 ngày | – |
| Tin Telegram chủ động/ngày | 3 | 0–3 |

---

## S13. Nội dung cá nhân trong `user.db`

Ngoài `content/`, có những item chỉ của Long, lưu trong `user.db` bảng `user_items` (`item_id`, `origin`, `data` JSON, `created_at`):

| `origin` | ID | Từ đâu |
|---|---|---|
| `mining` | `v:<ent_seq>` | Từ chọn trong Mining (S8.3) |
| `speaking` | `u:<uuid>` | Câu Long nói sai trong Speaking, kèm câu sửa của AI |
| `read-aloud` | `u:<uuid>` | Câu đọc sai / nói lủng củng trong Read-aloud |
| `real-talk` | `u:<uuid>` | Câu không nghe kịp / không nói được trong buổi nói thật |
| `manual` | `u:<uuid>` | Long tự thêm |

Quy tắc:
- **Không có gì tự vào hàng ôn.** Cuối buổi Speaking/Read-aloud/Real-talk, app hiện danh sách câu đề xuất; Long xem, sửa nếu cần, rồi bấm thêm từng câu. **Lần bấm thêm này chính là bước duyệt** (thay cho `reviewed: true`), vì vậy không trái luật "AI soạn phải được duyệt".
- Câu do AI sửa mang nhãn "AI gợi ý" trên thẻ suốt đời thẻ (Long vẫn biết nguồn).
- Item `u:` sinh thẻ `phrase-recall` (gõ câu đúng khi xem tình huống/câu sai) và dùng được trong Shadowing. Thẻ tính vào giới hạn thẻ mới (S5.1).
- Không tính vào độ phủ, không vào bài test.
- `origin = 'real-talk'` là dữ liệu nhạy cảm (S11): không gửi AI/Telegram, không hiện trong Telegram `/review`.
- Real-talk không dùng AI để tạo bài: câu đề xuất chính là câu Long ghi; Long tự gõ câu đúng (hoặc để trống, sau này tra rồi bổ sung).

---

## S14. Dashboard: "Mẹo hôm nay", mẹo yếu, câu chuyện văn hóa

- **Cố định trong ngày:** tính ở lần đầu mở Dashboard của ngày học, lưu `settings.tipOfDay = { studyDay, ruleId }`.
- **Tỉ lệ sai của rule** trong 7 ngày = số lần trả lời sai / tổng lần trả lời (Review, Lesson, Test) gắn với rule (theo `rule_ids` + suy ra từ `error_type` – S4.6). Rule có **< 5 lần** trả lời không được xếp hạng.
  - 7 ngày = 7 **ngày học** tính cả hôm nay. "Sai" = kết quả không phải `correct` (`near` tính là sai); "Tôi đúng" (`overridden`) tính là **đúng**. Practice không tính. Màn Stats dùng cùng cách đếm (cửa sổ 7 hoặc 30 ngày).
- **Mẹo hôm nay:** rule xếp hạng có tỉ lệ sai cao nhất, ghi kèm tỉ lệ ("Bạn sai 4/10 tuần này"). Bằng nhau → rule lâu chưa làm mẹo hôm nay hơn. Không lặp lại rule của hôm qua nếu có lựa chọn khác.
- **Chưa đủ dữ liệu** (ngày đầu, ít ôn): lấy rule của item học gần nhất mà chưa từng làm mẹo hôm nay, không ghi tỉ lệ; vẫn không có → rule đầu tiên theo thứ tự Lesson (S5.2); không có rule nào `reviewed: true` → ẩn ô.
- **3 mẹo đang yếu:** 3 rule xếp hạng có tỉ lệ sai cao nhất, trừ mẹo hôm nay. Ít hơn 3 → hiện bấy nhiêu; không có → ẩn khối.
- **Câu chuyện văn hóa:** chuyện chưa đọc (theo thứ tự trong file); đọc hết rồi → chuyện đọc lâu nhất (> 30 ngày); không có → ẩn dòng.

---

## S15. Thông báo Telegram chủ động

Tối đa **3 tin chủ động / ngày học** (lệnh do Long gõ và câu trả lời của bot không tính).

| Ưu tiên | `kind` | Khi nào | Ghi chú |
|---|---|---|---|
| 1 | `streak_warning` | 21:00 nếu hôm nay chưa học và không trong kỳ nghỉ | **Luôn giữ 1 chỗ** cho tin này tới 21:00 trong ngày chưa học |
| 2 | `morning` | Giờ sáng trong Settings | Gộp: số thẻ đến hạn, test đến hạn, kết quả `streak_settled` (nếu có) – một tin |
| 3 | `milestone` | Ngay khi chạm mốc (S3.6) | |
| 4 | `test_result` | Ngay sau khi nộp bài test | |
| 5 | `tip` | Sau tin sáng, nếu còn chỗ | Mẹo hôm nay (S14) hoặc câu chuyện văn hóa |

- Hết chỗ → tin ưu tiên thấp hơn **bị bỏ**, không gửi bù hôm sau (thông tin vẫn có trên Dashboard).
- Ghi `notifications` **trước** khi gửi (chống gửi trùng khi server khởi động lại).
- Máy tắt lúc tới giờ → không gửi bù khi mở lại, trừ tin `morning` nếu vẫn còn trong buổi sáng (trước 12:00).

### S15.1 Bot – mặc định khi làm M5c

Agent chọn (2026-12-05); Long đổi được.

- **Giờ:** tin sáng mặc định **07:30** (Settings, giờ VN); nhắc streak **21:00**. Mỗi loại tin bật/tắt riêng trong Settings; tắt `streak_warning` thì không giữ chỗ cho nó.
- **"Giữ 1 chỗ" cho `streak_warning`:** trước 21:00 của ngày chưa học, tin chủ động khác chỉ được gửi khi sau nó vẫn còn ≥ 1 chỗ (tức tối đa 2 tin khác). Học xong hoặc đang kỳ nghỉ → không giữ chỗ.
- **`milestone`, `test_result`, `streak_settled`** được ghi vào `notifications` khi sự kiện xảy ra (chưa gửi); bộ hẹn giờ (mỗi phút) gửi theo thứ tự ưu tiên khi còn chỗ. `streak_settled` không có tin riêng: gộp vào tin sáng (bỏ nếu tin sáng bị tắt/không gửi được). Ghi `sent_at` **trước** khi gọi Telegram; lỗi mạng thì log, không gửi lại tin đó (tránh trùng).
- **`/review`:** tối đa N thẻ đến hạn lâu nhất (N = 20, Settings 5–50); thẻ anh em không liền nhau. Gõ trả lời bằng bàn phím Nhật của điện thoại (romaji cũng được, như ô kana trên web); thẻ trắc nghiệm (nghĩa chưa có tiếng Việt đã duyệt) dùng nút. Có lệnh `/z` = "Tôi đúng" cho câu vừa chấm sai. Chấm bằng cùng service với web (`answerCard`, mode `review`).
- **R17:** bot nhớ `last_review` của thẻ lúc gửi câu hỏi; lúc chấm mà `last_review` đã khác (vừa ôn trên web) → bỏ câu đó, báo "đã ôn trên web", sang câu tiếp.
- Phiên `/review` kết thúc (hết thẻ hoặc `/stop`) sau ≥ 1 câu → tính ngày hoàn thành như web (S3.1, S3.7). Phiên bỏ dở > 2 giờ → coi như kết thúc ở lần nhắn tiếp theo.
- **`/quiz`:** chính là quiz cuối buổi của ngày (S10.2), trả lời bằng nút 1–4, nộp ở câu cuối; không có quiz → báo lý do. `/tip` = Mẹo hôm nay (S14). `/today` = số thẻ đến hạn, mục mới, test kanji đến hạn, streak. `/streak` = chuỗi, vé, cấp bậc.
- Mọi tin của bot bằng tiếng Việt; tiếng Nhật giữ nguyên. Không bao giờ gửi `user_items` có `origin = 'real-talk'` hay nội dung Mining (S11).

---

## S16. Mining và bài luyện cần AI (M6)

Long chốt 2026-12-05:
- **M6 làm thành 2 PR**: phần 1 = Mining + nền AI an toàn; phần 2 = bài luyện viết/nhập vai, AI dịch nháp nghĩa tiếng Việt, bot Telegram cấp 3.
- **Nguồn đề bài:** dịch Việt → Nhật lấy cặp câu **Tatoeba jpn–vie** (dữ liệu import, câu tiếng Nhật làm đáp án mẫu – dùng được khi tắt AI, S7.1). Kịch bản nhập vai, tình huống email, câu chuyển văn phong do agent **soạn nháp** (`source: ai-draft`, `reviewed: false`) – chỉ hiện sau khi Long duyệt (S8.2).
- **Model mặc định:** `claude-haiku-5-5` (đặt `AI_MODEL` trong `.env` để đổi).

Mặc định agent chọn khi làm phần 1 (Long đổi được):
- **Tách từ:** kuromoji (IPADIC) trên server; mỗi từ nội dung (danh từ, động từ, tính từ, trạng từ…; bỏ trợ từ, trợ động từ, dấu câu, số) lấy **dạng gốc** + cách đọc, tra `dict_forms` (gốc + cách đọc trước, chỉ gốc nếu duy nhất). "Đã biết" = item có `status ∈ {learning, learned}`; "đang chờ học" = có trong hàng đợi (available/locked hoặc item cá nhân chưa học).
- **Văn bản dán vào** lưu ở `mining_entries` (chỉ `user.db`), giữ nguyên trên máy, không gửi đi đâu (S11). Mỗi từ được thêm lưu `surface`, `lemma`, câu chứa nó (`sentence`) – cũng chỉ trong `user.db`; **item cá nhân không mang câu đó** (S8.3).
- **Học vượt và Mining không bị hoãn:** item Long tự mở (`unlocked_reason = 'manual'` – "học vượt" S1.3, hoặc từ chọn trong Mining) không bị quy tắc hoãn của S2 đẩy xuống cuối hàng đợi Lesson; S2 chỉ áp cho item tự mở khóa rồi item nền bị quên. Từ Mining đã có trong content.db mà còn khóa → mở thủ công + lên đầu hàng đợi.
- **Item cá nhân từ Mining:** dữ liệu lấy từ `dict_entries` (JMdict), nghĩa tiếng Anh tới khi có nghĩa tiếng Việt đã duyệt; track `brse` (từ tài liệu công việc); không vào bài test (S8.3).
- **"Giải thích câu này" (AI):** chỉ khi Long bấm; app chạy `redact()` (email, số điện thoại, URL, chuỗi số ≥ 4 chữ số, mọi từ trong `settings.redactTerms`) → hiện bản sẽ gửi → Long bấm xác nhận mới gửi (S11). Log chỉ ghi số lượt/token.

Long chốt 2026-12-07 (phần 2):
- **Bài luyện viết** (dịch Việt → Nhật, chuyển văn phong, viết email): màn **Luyện viết** riêng (`g w`). Mỗi đề có **lịch FSRS riêng** (không trộn vào phiên Review thẻ ngắn, không tính quota thẻ mới của Lesson). Chấm: AI (S7.1, JSON cố định) hoặc tự chấm Tốt/Tạm/Chưa → `Good`/`Hard`/`Again`.
- **Đề dịch Việt → Nhật** (mặc định agent chọn, Long đổi được): cặp Tatoeba jpn–vie (`vie_sentences` + `jpn-vie_links`, CC BY 2.0 FR); câu Nhật 6–40 ký tự, có dòng `jpn_indices`; cấp = cấp khó nhất trong các từ của câu (bỏ qua trợ từ 1 chữ kana); câu có từ chứa kanji ngoài N5–N3 bị bỏ. Đề bài = bản dịch Việt đầu tiên, đáp án mẫu = câu Nhật; văn phong `neutral` nếu kết thúc bằng です/ます (kể cả ～ですね), còn lại `casual`. ID `x:tatoeba:<id câu Nhật>`. Lần build 2026-12-07: 978 đề (N5 239, N4 296, N3 443). Câu ví dụ có bản dịch thì `sentences.vi` cũng được điền.
- **Nhập vai bằng gõ:** chat **nhiều lượt** theo kịch bản (AI đóng vai người Nhật, tối đa 8 lượt của Long), hết buổi AI nhận xét (lỗi, kính ngữ, câu tự nhiên hơn). AI tắt → từng lượt hiện câu mẫu trong kịch bản YAML để tự chấm.
- **Chi tiết chấm/lịch** (mặc định agent chọn 2026-12-07, Long đổi được): chỉ đề `reviewed: true` được phục vụ. Bài đến hạn trước, rồi đề mới theo thứ tự cấp; đề mới tối đa **5/ngày** (`settings.writingNewPerDay`, 1–30), đếm theo thẻ `exercise_cards` tạo trong ngày học. Thẻ của đề chỉ được tạo khi chấm xong lần đầu. Câu trả lời lưu **trước** khi gọi AI. AI: `correct` → `Good`; `wrong` → `Again`; `near` → nhập lại **1 lần**, lúc đó chưa hiện câu sửa/đáp án mẫu (S4.2), lần 2 `correct` → `Hard`, còn lại `Again`. AI tắt / hết lượt ngày / lỗi → hiện đáp án mẫu, tự chấm; đề không có đáp án mẫu (vd. email chưa có mẫu) bị **ẩn** khi đó và đếm "cần AI". Nhập vai: AI lỗi giữa chừng → phần còn lại tự chấm theo câu mẫu; Long được kết thúc sớm (≥ 1 lượt); nhận xét AI `correct`/`near`/`wrong` → `Good`/`Hard`/`Again`. Không có AI, số lượt = số câu mẫu trong kịch bản.
- **Chi tiết nghĩa nháp** (mặc định agent chọn 2026-12-07): lệnh `pnpm content:draft-vi -- --level N5 --limit 100` chỉ in số từ + ước tính token; phải thêm `--yes` mới gửi. Nhà cung cấp (ADR 012, Long chốt 2026-12-23): có `GEMINI_API_KEY` → **Gemini** (model `GEMINI_MODEL`, mặc định `gemini-flash-latest`), không thì Anthropic; `--provider gemini|anthropic` để chọn hẳn. Gửi đi chỉ có từ, cách đọc, từ loại, nghĩa tiếng Anh JMdict (không có dữ liệu cá nhân). AI chỉ dịch từ nghĩa tiếng Anh, 1–3 nghĩa ngắn; 40 từ/lượt gọi; ghi sau mỗi lượt vào `content/overrides/meanings-vi/<cấp>.yaml`. Màn Duyệt nghĩa: nghĩa cách nhau bằng `;`; "Bỏ qua" để sau; "Xoá nháp" xoá mục khỏi file (lần chạy sau dịch lại); mục đã `reviewed: true` không bao giờ bị màn này sửa.
- **Nghĩa nháp do agent dịch trong phiên** (Long dùng gói Claude Pro, không cần API key – 2026-12-23): cùng quy tắc của `draft-vi` (chỉ dựa trên nghĩa tiếng Anh JMdict, 1–3 nghĩa ngắn), ghi vào `content/overrides/meanings-vi/<cấp>.yaml`, `ai-draft`/`reviewed: false`, duyệt ở màn Duyệt nghĩa như bản do script. Từ mà danh sách JLPT ghép nhầm mục JMdict (nghĩa tiếng Anh lạc đề) thì **không dịch**, ghi roadmap Đề xuất.
- **Tra từ của bản ghi nghĩa (vocab override):** `form` + `reading` trùng một từ trong danh sách JLPT (cách viết của danh sách hoặc cách viết trên thẻ) → gắn vào đúng mục danh sách đã chọn (từ kana như はい, động từ する ghi kèm する); còn lại tra nghiêm ngặt, không ra đúng một mục là lỗi build.
- **Bot cấp 3** (mặc định agent chọn 2026-12-07): `/ask <câu hỏi>` – AI trả lời tiếng Việt, ngắn; câu hỏi chạy `redact()` (email, số điện thoại, URL, dãy số, từ trong `settings.redactTerms`) **tự động** trước khi gửi và bot báo số chỗ đã che (không có bước xem trước như "Giải thích câu" vì Long tự gõ câu hỏi); AI tắt/hết lượt/lỗi → báo một dòng, không gửi gì. `/roleplay` – bài nhập vai tiếp theo của hàng Luyện viết (cùng service, cùng thẻ FSRS, cùng quota đề mới với web); AI bật: bot đóng vai, hết hội thoại → nhận xét + rating; AI tắt: sau mỗi câu gửi câu mẫu + gợi ý câu tiếp, cuối cùng nút Tốt/Tạm/Chưa. `/end` kết thúc sớm, `/stop` bỏ. Nhập vai không tính là ngày học streak (như Luyện viết trên web).
- **Nghĩa tiếng Việt:** `scripts/draft-vi-meanings.ts` dịch **theo đợt** (`--level`, `--limit` mặc định 100, in ước tính token trước khi gửi, bỏ qua từ đã có nháp/đã duyệt), bắt đầu N5. Duyệt trên **màn Duyệt nghĩa** trong app: Enter chấp nhận / sửa rồi Enter → app ghi `content/overrides/meanings-vi/*.yaml` với `reviewed: true` (Long commit file, build lại).

---

## S17. Giáo trình theo bài (M6.5)

Long chốt 2026-12-05: **business không đổi** – Lesson vẫn chia lô theo mẹo (S5.2), mở khóa/SRS/quota giữ nguyên – nhưng nội dung mỗi cấp được **tách thành bài theo giáo trình** (khung brse-competency §4.2) để chọn bài mà học. Ưu tiên: **dữ liệu N5, N4, N3**.

**Khung bài**
- N5 = **Bài 1–25**, N4 = **Bài 26–50** (thứ tự điểm ngữ pháp theo Minna no Nihongo I/II), N3 = **30 bài** (điểm ngữ pháp N3, tham chiếu Shinkanzen). App chỉ lấy **thứ tự và tên điểm ngữ pháp**; không chép giải thích, ví dụ, bài tập hay danh sách từ của sách (business §13).
- File `content/curriculum/<cấp>.yaml`: mỗi bài có `number`, `title` (tiếng Việt), `grammar` (ID điểm ngữ pháp + tên mẫu), `rules` (mẹo của bài), `kanji`, `vocab`. Bản đầu do agent soạn (`source: ai-draft`, `reviewed: false`); Long đối chiếu sách rồi sửa/duyệt.
- **Kanji và từ vựng chia vào bài bằng thuật toán** (lệnh `generate-curriculum`), từ dữ liệu đã nhập (danh sách tanos + JMdict): kanji của cấp chia đều theo thứ tự danh sách; một từ vào bài sớm nhất mà mọi kanji của nó (thuộc cấp đó hoặc cấp dưới) đã xuất hiện; từ chỉ có kana chia đều. Không chép danh sách từ theo bài của sách. Sau đó Long sửa tay được.
- **Mẹo của bài – thành viên lọc từ dữ liệu:** rule YAML có thể khai báo `match` (bộ lọc); build tìm thành viên trong item đã import thay vì liệt kê tay: kanji theo Hán Việt + âm On (`hanVietFinal` + `onFinal` – chữ có mọi âm Hán Việt khớp mà không có âm On khớp thành **ngoại lệ**) hoặc thành phần KRADFILE (`component`); từ theo từ loại JMdict (`pos`), nhãn JMdict (`tag`: gikun/ateji), chỉ katakana, chỉ kanji (`kango`), cách đọc chứa (`readingHas`). Ví dụ/ngoại lệ ghi tay vẫn được giữ (thắng thành viên lọc); ví dụ từ vựng ghi `form` + `reading`. Mẹo vào bài sớm nhất có thành viên (agent đề xuất, Long sửa được).
- **Cổng duyệt:** cách chia bài (thứ tự) **không** cần duyệt để dùng – nó chỉ sắp thứ tự item import. Điểm ngữ pháp, mẹo trong bài vẫn theo S8.2 (`reviewed: false` → hiện "nháp – chờ duyệt", không vào Lesson). Điểm ngữ pháp chưa có nội dung vẫn hiện tên trong bài và đếm là "chưa học" trong độ phủ (S9).

**Học theo bài**
- Thứ tự hàng đợi Lesson trong một cấp (thay bước 2 của S5.2): **số bài trước**, trong bài: mẹo → kanji → từ → ngữ pháp, rồi các tiêu chí cũ của S5.2. Item không thuộc bài nào xếp sau bài cuối của cấp.
- Màn **Giáo trình**: chọn cấp N5/N4/N3/N2 → danh sách bài (số bài, tên, tiến độ: đã học / tổng mục, đang học) → vào bài: mẹo, kanji, từ, ngữ pháp với trạng thái từng mục → **"Học bài này"** mở Lesson với lô lấy từ chính bài đó (vẫn chia lô theo mẹo, vẫn tính quota thẻ mới). Mục còn khóa vì item nền chưa vững hiện 🔒; học được khi mở khóa hoặc "học vượt" (S1.3).
- **Từ IT theo giai đoạn** (M9, mặc định agent chọn 2026-12-24): trang `/curriculum/brse`, mở từ cuối màn Giáo trình – 7 nhóm theo giai đoạn dự án (tag `stage-*`, S19), mỗi nhóm có tiến độ, danh sách từ với trạng thái và nút **"Học nhóm này"** (lô tối đa 10 từ đang `available` của nhóm, theo thứ tự bài; vẫn tính quota thẻ mới). Từ còn khóa vì kanji chưa vững: nút **"Mở khóa cả nhóm"** = "học vượt" (S1.3) cho mọi từ còn khóa của nhóm.
- Chọn bài bất kỳ, không bắt học tuần tự; "Học mới" trên Dashboard vẫn lấy đầu hàng đợi (= bài đang dở sớm nhất).
- Từ Mining (S8.3) không thuộc bài nào, vẫn ở đầu hàng đợi.

---

## S18. Lấp khoảng trống BrSE (M6b)

Long chốt 2026-12-07 (brse-competency mục 6):
- **G1 – Ngữ pháp N4:** agent soạn nháp nội dung **đủ 86 điểm** của checklist N4 (`content/syllabus/n4.yaml`, khung Minna II bài 26–50) vào `content/grammar/n4.yaml`: giải thích, ví dụ, câu hỏi điền chỗ trống – `source: ai-draft`, `reviewed: false`, như N5 (S17). Soạn theo nhóm bài, mỗi nhóm một commit để Long duyệt dần. N3 để M7.
- **G2 – Đọc hiểu:** đoạn văn `passage` (kind `reading`: email, spec, thông báo…) với câu hỏi trắc nghiệm. Mỗi bài có **lịch FSRS riêng** như Luyện viết (S16 phần 2): đúng hết → `Good`, sai câu nào → `Again`; bài quay lại khi đến hạn; có quota bài mới/ngày. Đồng hồ đếm lên, có thời gian gợi ý theo độ dài; hiện **tốc độ đọc** (chữ/phút) và xu hướng.
- **G3 – Dịch Nhật → Việt:** loại đề mới trong màn Luyện viết. AI chấm **đủ ý chính + đúng thuật ngữ**; AI tắt → bản dịch mẫu + tự chấm Tốt/Tạm/Chưa. Nguồn: câu ngắn = cặp Tatoeba jpn–vie đổi chiều (dữ liệu import); đoạn dài = trích spec/email/ticket do agent soạn nháp (`reviewed: false`, tên người/công ty hư cấu).
- G8 (nói), G4–G6 (nghe họp, 議事録, template): hỏi Long khi tới lượt.
- **G4–G6 – Long chốt 2026-12-20:** hoãn tới khi Long vào N3 (cùng Nói với AI, Read-aloud – PR sau); PR M6b này đóng với G1, G2, G3, G8a, G8c. Khi làm G4: mỗi nhân vật dùng **giọng có sẵn của macOS** (Web Speech, không VOICEVOX).
- **G8 – Long chốt 2026-12-20:** M6b làm **Shadowing + Real-talk log** (không cần micro/AI). **Nói với AI** và **Read-aloud** tách sang PR sau; trình duyệt luyện nói là **Chrome trên Mac** (localhost – micro dùng được không cần HTTPS; điện thoại/HTTPS LAN R9 chưa làm).

**Chi tiết G2 – Đọc hiểu** (mặc định agent chọn 2026-12-07, Long đổi được):
- Màn **Đọc hiểu** chỉ phục vụ passage `kind: reading` có `reviewed: true` (passage `dialogue` để dành cho nghe, G4). Passage không sinh thẻ Review/Lesson; lịch nằm ở `reading_cards` (FSRS riêng, như `exercise_cards`).
- Thứ tự: bài đến hạn trước (hạn sớm nhất), rồi bài mới theo thứ tự cấp (`sort_key`). Bài mới tối đa **2/ngày** (`settings.readingNewPerDay`, 1–10), đếm theo thẻ `reading_cards` tạo trong ngày học. Thẻ chỉ được tạo khi nộp bài lần đầu.
- Làm bài: đọc + trả lời trắc nghiệm trên cùng màn, nộp một lần. Server chấm (FE không nhận đáp án trước khi nộp). Đúng hết → `Good`; sai ≥ 1 câu → `Again`. Sau khi nộp hiện đáp án đúng, câu đã chọn, tóm tắt tiếng Việt.
- **Đồng hồ** đếm lên từ lúc mở bài tới lúc nộp (gồm cả thời gian trả lời); FE gửi số giây (1–7200). **Thời gian gợi ý** = số chữ (bỏ khoảng trắng) ÷ tốc độ gợi ý theo cấp × 60 + 30 giây mỗi câu hỏi, làm tròn lên bội số 30 giây. Tốc độ gợi ý (chữ/phút): N5 100, N4 150, N3 200, N2 300, N1 400; passage không có cấp dùng mức N3.
- **Tốc độ đọc** = số chữ ÷ số phút làm bài (làm tròn số nguyên). **Xu hướng** = 10 lần làm gần nhất (ngày học, chữ/phút, đúng/tổng) + trung bình chữ/phút của 5 lần gần nhất.
- Đọc hiểu **không** tính là ngày học streak (như Luyện viết); mọi lần làm được lưu ở `reading_attempts`.

**Chi tiết G3 – Dịch Nhật → Việt** (mặc định agent chọn 2026-12-20, Long đổi được):
- Loại đề `translate-ja` trong màn Luyện viết (tab riêng "Dịch Nhật → Việt"). Dùng chung lịch FSRS (`exercise_cards`), quota đề mới/ngày và cách chấm/rating của S16 phần 2.
- **Câu ngắn:** cùng các cặp Tatoeba jpn–vie như đề Việt → Nhật (cùng bộ lọc độ dài, cấp, văn phong), ID `x:tatoeba-ja:<id câu Nhật>`. Đề = câu Nhật; bản dịch mẫu = **mọi** bản dịch Việt của câu. Dữ liệu import → phục vụ được ngay (S8.2).
- **Đoạn dài:** `content/exercises/*.yaml`, `kind: translate-ja`: `sourceJa` (được nhiều dòng), `modelAnswers` ≥ 1 (tiếng Việt), `terms` tùy chọn (`{ ja, vi }` – thuật ngữ phải dịch đúng, AI dùng khi chấm và hiện sau khi chấm). Agent soạn nháp `reviewed: false`.
- **Ô trả lời** tiếng Việt: một dòng (Enter) cho câu ngắn; nhiều dòng (Ctrl+Enter) khi đề có xuống dòng hoặc dài hơn 40 chữ.
- **AI chấm** (JSON S7.1, giữ nguyên các trường): `correct` = đủ ý chính, đúng thuật ngữ, tiếng Việt tự nhiên (diễn đạt khác bản mẫu vẫn đúng); `near` = một lỗi nhỏ sửa được (một ý hơi lệch, một thuật ngữ sai); `wrong` = thiếu/sai ý chính hoặc nhiều lỗi. Loại lỗi thêm `terminology`. "Câu sửa" = bản dịch tiếng Việt đã sửa, gần lời Long. `register_ok` = giọng văn tiếng Việt hợp loại văn bản (email khách hàng không viết như chat bạn bè).
- **AI tắt / hết lượt / lỗi:** hiện bản dịch mẫu (+ thuật ngữ) → tự chấm Tốt/Tạm/Chưa.

**Chi tiết G8a – Shadowing** (mặc định agent chọn 2026-12-20, Long đổi được):
- Màn **Nói** (`/speaking`, phím `g n`, một mục trên thanh điều hướng – design.md §5.1 "Nói") có tab **Shadowing** và **Buổi nói thật**; Nói với AI (S19 c) và Đọc to (S21) thêm tab sau.
- **Câu luyện:** (1) câu ví dụ Tatoeba của từ đã học (`status ∈ {learning, learned}`); (2) item cá nhân `u:` đã có câu đúng (S13). Không cần micro, không chấm tự động, không AI.
- **Phiên:** 10 câu (`settings.shadowingPerSession`, 5–30), mỗi câu một lần. Thứ tự: câu có lần tự chấm gần nhất là **Chưa** → câu chưa luyện bao giờ (theo thứ tự học của từ) → **Tạm** → **Tốt** (luyện lâu nhất trước).
- **Một câu:** câu tiếng Nhật giữa màn (furigana khi có, `H`), nghĩa tiếng Việt nếu có. Tự phát giọng đọc khi hiện câu; `R` nghe lại; `S` đổi tốc độ 0.75 → 1.0 → 1.25 (cùng phím, cùng lựa chọn tốc độ với Review/Settings); `1`/`2`/`3` = Tốt/Tạm/Chưa → ghi `shadowing_logs` (`item_id` = ID câu `s:…` hoặc `u:…`) → câu tiếp; `Esc` thoát. Không có giọng ja-JP → hiện hướng dẫn, vẫn tự chấm được.
- Shadowing **không** tính ngày học streak (S3.1: chỉ Review/Lesson).

**Chi tiết G8c – Real-talk log** (mặc định agent chọn 2026-12-20, Long đổi được):
- Tab **Buổi nói thật**: ghi một buổi = ngày (mặc định hôm nay), bối cảnh (bắt buộc, vd. "Họp với khách"), các câu: loại (**không nghe kịp** / **không nói được**), câu Long ghi lại (tiếng Nhật nhớ được hoặc ý tiếng Việt muốn nói), câu đúng tiếng Nhật (tùy chọn), ghi chú chung. Lưu vào `real_talk_logs`.
- Lưu xong → danh sách đề xuất = từng câu; Long sửa rồi bấm **thêm từng câu** → `user_items` (`origin = 'real-talk'`, `u:<uuid>`, data: bối cảnh, câu ghi, loại, câu đúng). Không có gì tự vào hàng ôn (S13).
- Item chưa có câu đúng nằm ở mục **Chờ bổ sung câu đúng** (sửa được); có câu đúng mới vào Shadowing và sinh thẻ `phrase-recall` (S13).
- Dữ liệu nhạy cảm (S11): không gửi AI, Telegram, log; không hiện trong bot.

---

## S19. Nội dung N4, N3, BrSE + thi thử (M7)

Long chốt 2026-12-20:
- **Thứ tự:** (1) **màn Duyệt nội dung** trong app, (2) **track BrSE** (từ IT theo giai đoạn, email mẫu, câu họp, 報連相, kính ngữ), rồi mẹo N4/N3, ngân hàng câu hỏi dạng JLPT, thi thử, Culture. ~~Mỗi phần một PR.~~ **Long đổi 2026-12-23:** phần còn lại của M7 (sau PR `m7-grammar-usage`) làm trên **một branch `m7-content`, một PR**, mỗi mục một commit (hoặc vài commit) – không tách PR nhỏ.
- **Culture:** agent soạn nháp tình huống chung (tên hư cấu, `ai-draft`, `reviewed: false`); Long thêm chuyện thật (đã ẩn danh) sau.
- **Học để giao tiếp (business.md nguyên tắc 8, Long đồng ý 2026-12-20):** trước ngân hàng câu hỏi/thi thử làm ba việc: (a) mỗi điểm ngữ pháp có thêm bài **dùng trong tình huống** (đọc tình huống tiếng Việt → gõ cả câu dùng mẫu đó, chấm như `phrase-recall` S4.4), (b) **gắn mẫu câu vào bài giáo trình** để học xong ngữ pháp của bài có ngay câu giao tiếp dùng nó, (c) **Nói với AI** (G8b) đưa lên trước thi thử – thay quyết định hoãn tới N3 (S18) cho riêng phần này; Read-aloud và G4–G6 vẫn hoãn. Chi tiết từng việc chốt khi làm tới.

**Chi tiết màn Duyệt nội dung** (mặc định agent chọn 2026-12-20, Long đổi được):
- Mở từ **Cài đặt → Duyệt nội dung** (như Duyệt nghĩa), route `/content-review`. Liệt kê mục **nháp** (`reviewed: false`, không `deprecated`) trong `content/` theo loại: Mẹo (`rules/`), Ngữ pháp (`grammar/`, theo thứ tự `syllabusOrder`), Bài đọc (`passages/`), Đề viết (`exercises/`); loại mới (câu hỏi JLPT, culture, phrase) thêm vào khi có. Trừ Ngữ pháp, mỗi loại xếp **cấp dễ trước** (N5 → N1, mục không có cấp ở cuối), trong một cấp theo thứ tự file. Duyệt xong hiện ngay mục kế, không chờ tải lại danh sách (Duyệt nghĩa cũng vậy).
- Từng mục một: xem trước nội dung (giải thích, ví dụ, câu hỏi + đáp án). Phím: `Enter` **duyệt** · `E` sửa YAML của mục · `→` bỏ qua (để sau) · `Esc` thoát. Trong ô sửa: `Ctrl+Enter` lưu và duyệt, `Esc` huỷ.
- **Duyệt** = ghi `reviewed: true` cho mục **và mọi câu hỏi con có cờ `reviewed`** vào đúng file YAML (giữ comment, giữ thứ tự). Bản sửa được kiểm tra bằng schema của loại đó; ID không được đổi; sai → báo lỗi, không ghi gì. Mục đã `reviewed: true` không bao giờ bị màn này sửa (CLAUDE.md).
- Duyệt xong app nhắc: **commit file** + `pnpm content:build` (mục có ID mới, vd. bài đọc `rd:` → `--accept-ids`; lần bấm duyệt chính là Long đồng ý ghi ID đó). Màn này chỉ ghi file trong `content/` của máy đang chạy (Mac dev); trên máy ảo (ADR 011) không dùng để duyệt.

**Chi tiết (a) – dùng ngữ pháp trong tình huống** (mặc định agent chọn 2026-12-23; Long bảo "tự làm tiếp, không cần confirm", đổi được):
- Mỗi điểm ngữ pháp N5/N4 có **một mẫu câu tình huống** (item `phrase`, ID `p:use-<slug ngữ pháp>`) trong `content/phrases/usage-n5.yaml`, `usage-n4.yaml`: `situation` (tình huống tiếng Việt, gợi ý dùng mẫu nào), `vi` (ý cần nói), `ja` + `accepted` (các cách nói đúng), `altRegisters` khi hay nhầm văn phong, `requires: [g:<slug>]`, tag `usage`, `tracks` như điểm ngữ pháp. Câu chỉ dùng từ/ngữ pháp tới cấp đó. Agent soạn nháp (`ai-draft`, `reviewed: false`) → Long duyệt ở màn Duyệt nội dung (tab Mẫu câu). Thêm câu thứ hai cho một điểm = thêm mục `p:use-<slug>-2`.
- **Thẻ:** `phrase-recall` như S4.4 (gõ cả câu qua IME, chỉ server chấm, luôn hiện câu mẫu).
- **Mở khóa:** `requires` điểm ngữ pháp → theo S1.3 (học xong ngữ pháp mới mở; muốn sớm dùng "Học vượt"). Điểm ngữ pháp chưa duyệt thì mẫu câu cũng chưa học được.
- **Vị trí trong giáo trình** (cũng là việc (b) cho mẫu câu có `requires` ngữ pháp): mẫu câu tự vào **bài của điểm ngữ pháp nó cần** (cần nhiều điểm → bài muộn nhất), xếp **sau ngữ pháp** trong bài (mẹo → kanji → từ → ngữ pháp → mẫu câu); màn bài học có nhóm **Mẫu câu**. Mẫu câu không `requires` ngữ pháp nào trong giáo trình (vd. BrSE) vẫn như cũ (cuối cấp) – gắn tay bằng `phrases:` trong file giáo trình là việc (b).
- **(b) Gắn tay** (2026-12-23, agent chọn): mỗi bài có `phrases: [p:…]` tùy chọn; mẫu câu liệt kê vào bài đó, xếp sau mẫu câu tự xếp theo ngữ pháp; liệt kê tay **thắng** `requires` (một mẫu câu chỉ ở một bài); ID không có trong build → lỗi build. Không đổi mở khóa (`requires` vẫn theo S1.3). 37 mẫu câu BrSE gắn vào bài có **điểm ngữ pháp khó nhất** của câu (vd. ～いたします/申します → bài 50 khiêm nhường ngữ, いらっしゃる → bài 49, ～ので → bài 39); câu N5 (お先に失礼します, 承知しました…) vào bài N5 có mẫu tương ứng. Long đổi bài bằng cách sửa `phrases:`.

**Chi tiết (c) – Nói với AI (G8b)** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- Tab **"Nói với AI"** thứ ba ở màn Nói. **Kịch bản = đề nhập vai** `content/exercises/roleplay.yaml` (`reviewed: true`): Long **chọn** kịch bản trong danh sách (vai AI, vai mình, mục tiêu). Thêm kịch bản = thêm đề nhập vai.
- **Một buổi** dùng chung máy nhập vai bằng gõ (S16 phần 2): tối đa 8 lượt của Long, AI đáp, hết buổi AI nhận xét → rating cho thẻ của đề đó (nói hay gõ đều là một lần làm đề). Không tính ngày học streak.
- **Giọng nói:** câu AI được đọc bằng TTS (phím `R` đọc lại). Long bấm **micro** (phím `Space` khi không gõ) → nhận dạng giọng nói `ja-JP` của trình duyệt (`SpeechRecognition`, Chrome) → chữ hiện trong ô, **sửa được trước khi gửi** (Enter). Không có nhận dạng giọng nói (trình duyệt khác, không phải `localhost`/HTTPS – R9) → báo một dòng và vẫn gõ được.
- **Cần AI:** AI tắt / hết lượt / lỗi → tab báo "cần bật AI" và chỉ sang nhập vai bằng gõ ở Luyện viết (có câu mẫu để tự chấm); không gọi AI giữa chừng được thì buổi chuyển sang tự chấm như S16.
- **Cuối buổi** (S13): mỗi "câu tự nhiên hơn" AI đề xuất hiện thành một dòng (câu Long nói → câu sửa, sửa được) với nút **"Thêm vào hàng ôn"**; bấm = thêm item `u:` `origin: 'speaking'` (`situation` = kịch bản, `recorded` = câu đã nói, `correct` = câu sửa, nhãn "AI gợi ý") → thẻ `phrase-recall` ở đầu hàng Lesson. Mỗi dòng thêm được một lần.

**Chi tiết (d) – rule + checklist N4, rồi N3** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- **Danh sách** (`content/lists/`, tanos) và **checklist** (`content/syllabus/n4|n3.yaml`: kanji, từ, ngữ pháp) đã có từ M6.5 – không sinh lại.
- **Mẹo N4, N3** (`content/rules/n4.yaml`, `n3.yaml`): mẹo Hán Việt → On của N5 đã tự áp cho kanji mọi cấp (`match` lọc trên toàn bộ kanji đã build), nên không lặp lại. N4/N3 thêm: **bộ thủ chỉ nghĩa** mới (`match.kanji.component` theo KRADFILE; chữ chỉ trùng nét mà không mang nghĩa bộ → `exceptions`), **thành phần chỉ âm** (ví dụ liệt kê bằng ID, ghi chú âm On chép từ content.db), **ngữ pháp dễ nhầm** (`grammar-confusable`, ví dụ là ID ngữ pháp có trong checklist). Nháp `ai-draft`, `reviewed: false`. Mỗi mẹo vào bài (`rules:` của file giáo trình) **sớm nhất có thành viên** của cấp đó; mẹo ngữ pháp dễ nhầm vào bài có điểm ngữ pháp **muộn nhất** trong nhóm so sánh.
- **Ngữ pháp N3** (`content/grammar/n3.yaml`): nháp đủ các điểm trong checklist N3, cùng dạng N4 (giải thích, ví dụ, câu hỏi điền chỗ trống), soạn theo nhóm bài, mỗi nhóm một commit. Sau đó **mẫu câu tình huống N3** (`content/phrases/usage-n3.yaml`) như (a).
- **`complete: true`** do **Long** đặt khi đã duyệt khung ngữ pháp của checklist (danh sách ngữ pháp hiện là `ai-draft`); agent để `false` – thi thử đầy đủ vẫn bấm làm thủ công được (S9).

**Chi tiết (e) – track BrSE còn lại** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- Từ IT theo giai đoạn đã xong (phần 2 bên dưới). Phần còn lại là **nội dung**, không thêm tính năng: **40 mẫu câu** mới (`content/phrases/brse-2.yaml`, cùng quy ước `brse.yaml`) cho 報連相 (báo rủi ro sớm, phạm vi ảnh hưởng, xin chỉ thị), họp (mở/kết họp, họp online, hỏi lại ý), email (mở đầu trả lời, đề xuất lịch, cuối mail), kính ngữ (伺う, ご存じ, 召し上がる, おっしゃる, 参る, 申し伝える…); câu dùng một mẫu ngữ pháp rõ thì gắn tay vào bài của mẫu đó như (b). **6 đề email** mới (`content/exercises/email.yaml`: báo sự cố lần đầu, xin lịch họp, gửi báo giá, trả lời câu hỏi, đổi người phụ trách, xin quyền truy cập).
- **Template tài liệu (G6: QA表, 障害報告書…) và nghe họp, 議事録 (G4, G5)** vẫn hoãn như S18 – không làm ở M7.

**Chi tiết (f) – Culture** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- **Nội dung:** `content/culture/*.yaml` (schema `culture`, business 7.1): agent soạn **19 câu chuyện nháp** theo chủ đề ưu tiên của business 7.1 – nhân vật hư cấu, không lấy từ tài liệu thật, `anonymized: true`, `source: ai-draft`, `reviewed: false`. Long thêm chuyện thật (đã ẩn danh) sau. Duyệt ở màn Duyệt nội dung, tab **Văn hóa** (xem truyện, bài học, câu mẫu, nên/không nên, quiz).
- **Màn Culture** `/culture` (mở từ màn Đọc): danh sách câu chuyện **đã duyệt** theo chủ đề; bấm mở trang truyện: truyện → chuyện gì xảy ra → **bài học** (khối Sora nhạt) → câu nói mẫu (nút nghe TTS, văn phong) → nên / không nên → **quiz** (chọn một cách xử lý, hiện đúng/sai và giải thích; làm lại được). Quiz ở màn này là đọc tự do – không ghi điểm, không tính streak. Chưa có truyện đã duyệt → một dòng hướng dẫn duyệt.
- **Thẻ `culture-quiz`** (S5.3): truyện đã duyệt là item như mọi item tự soạn (vào Lesson theo S8.2, cuối cấp – không thuộc bài nào); câu hỏi = tình huống của quiz, chọn 1 trong các lựa chọn (thứ tự xáo theo thẻ), chấm như trắc nghiệm. Màn bài học hiện tiêu đề + bài học + câu nói mẫu.
- **Chưa đọc / đọc đã lâu** (business mục 8, 10; M9, mặc định agent chọn 2026-12-24): mở một chuyện = đã đọc (`culture_reads`, lưu lần đọc gần nhất). Dashboard có một dòng trong khối "Luyện thêm": chuyện **chưa đọc** đầu tiên theo thứ tự nội dung; đọc hết rồi → chuyện đọc **lâu nhất**, nếu đã ≥ 30 ngày; không có thì ẩn dòng. Danh sách Văn hóa gắn nhãn "chưa đọc". Telegram: ngày không có Mẹo hôm nay → gửi tiêu đề chuyện chưa đọc thay cho mẹo (cùng công tắc "tip").

**Chi tiết (g) – ngân hàng câu hỏi JLPT cần duyệt (S10)** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- **Nơi lưu:** `content/questions/<cấp>-<phần>.yaml` (schema `questions`), ID `q:<slug>`. Câu hỏi **không phải item** (không có thẻ, không vào `ids.snapshot.txt`) – như câu Tatoeba (S10.2); bài thi lưu bản chụp câu hỏi trong `test_answers.question`, nên đổi/xóa câu hỏi không làm hỏng bài đã làm. Build ghi bảng `jlpt_questions` của content.db; **chỉ câu `reviewed: true` vào bài thi** (S10). Duyệt ở màn Duyệt nội dung, tab **Câu hỏi JLPT** (xem câu, lựa chọn, đáp án, giải thích; câu nghe xem kịch bản).
- **Mọi câu** có `type`, `jlptLevel`, `register`, `tracks`, `explanationVi` (vì sao đáp án đúng, nhiễu sai ở đâu – nhắc lựa chọn bằng **chữ của nó**, không ghi "câu 2", vì bài thi xáo thứ tự; build báo lỗi), `answer` (số thứ tự lựa chọn, từ 1), `source: ai-draft`, `reviewed: false`. Tùy chọn `word: { form, reading }` (từ vựng đích – build tra JMdict như từ trong giáo trình; không tìm thấy → cảnh báo, câu vẫn dùng được) hoặc `grammar: g:<slug>` (ID phải có trong build) → dùng cho S10.1 (câu sai thì thẻ của từ/ngữ pháp đó đến hạn).
- **Dạng và cách soạn** – khác bảng S10 ở chỗ: ở M7 mọi dạng "cần duyệt" đều **soạn sẵn đủ 4 lựa chọn** trong YAML (agent nháp, Long duyệt từng câu) thay cho sinh nhiễu tự động/AI kiểm tra; sinh tự động (nhiễu cùng loại từ, ★ tách cụm bằng kuromoji) để sau (Đề xuất). Cùng điều kiện "chỉ câu đã duyệt mới vào bài":
  - **文脈規定**, **語形成** (N2), **文法形式の判断:** `sentenceJa` có đúng một chỗ trống `（　）`; 4 lựa chọn.
  - **言い換え類義:** `sentenceJa` có đúng một đoạn gạch chân viết `[[…]]`; 4 lựa chọn là cách nói gần nghĩa nhất.
  - **用法:** `targetJa` (từ đích); 4 lựa chọn là 4 câu dùng từ đó, đúng một câu dùng đúng.
  - **文の組み立て (★):** `sentenceJa` có 4 ô `[_]`, đúng một ô là `[★]` (ô thứ 3 như đề thật, không bắt buộc); 4 lựa chọn là 4 cụm; `order` = thứ tự đúng của các lựa chọn trong 4 ô → đáp án là cụm ở ô ★ (không ghi `answer`).
  - **文章の文法:** `passageJa` có các chỗ trống `（1）`…`（n）`; `blanks` = n câu (mỗi câu 4 lựa chọn + `answer`).
  - **聴解:** `section` ∈ 課題理解 · ポイント理解 · 概要理解 · 発話表現 · 即時応答 · 統合理解 (N2); `speakers` + `lines` (như passage hội thoại, có người dẫn `narrator`), `questionJa` (câu hỏi đọc lên). 課題理解/ポイント理解/概要理解/統合理解: 4 lựa chọn **in ra**; 発話表現/即時応答: **3 lựa chọn chỉ đọc lên** (như đề thật). Mỗi người một giọng TTS (S10).
  - **読解:** dùng **bài đọc `content/passages/` đã duyệt** (`reading`, có câu hỏi) – không soạn lại trong `questions/`.
- **漢字読み, 表記** sinh tự động như S10.2, không cần duyệt.
- **Lượng nháp M7:** đủ cho **một đề N4 đầy đủ** + dư vài câu mỗi dạng (để thi thử rút gọn không lặp ngay). N5, N3 thêm sau (Đề xuất).

**Chi tiết (h) – thi thử rút gọn + đầy đủ (S9, business 8.1b)** (mặc định agent chọn 2026-12-23; Long cho làm liên tục, đổi được):
- **Màn Thi thử** `/mock` (mở từ Thống kê): mỗi cấp N5/N4/N3/N2 một khối – nút **Thi thử rút gọn** và **Thi thử đầy đủ**, kết quả gần nhất (điểm ước tính, đỗ/trượt). Đề làm ở màn test sẵn có (`/tests/:id`), cùng phím 1–4 / ← → / M / N / Esc; câu nghe có nút **nghe** (phím `R`) – mỗi câu nghe được **một lần** như thi thật (đọc bằng TTS, mỗi người một giọng); 発話表現/即時応答 không in lựa chọn, chỉ đọc lên rồi chọn 1–3. Câu của cùng một đoạn (読解, 文章の文法) hiện kèm đoạn văn.
- **Cấu trúc đề đầy đủ** (số câu, thời gian theo jlpt.jp từ 2020 – Long kiểm lại với đề mẫu; mỗi phần một đồng hồ riêng – "Chi tiết (h2)"):
  | Cấp | 文字・語彙 | 文法・読解 | 聴解 |
  |---|---|---|---|
  | N5 | 20 phút: 漢字読み 7, 表記 5, 文脈規定 6, 言い換え類義 3 | 40 phút: 文法形式 9, ★ 4, 文章の文法 4, 読解 5 | 30 phút: 課題理解 7, ポイント理解 6, 発話表現 5, 即時応答 6 |
  | N4 | 25 phút: 漢字読み 7, 表記 5, 文脈規定 8, 言い換え類義 4, 用法 4 | 55 phút: 文法形式 13, ★ 4, 文章の文法 4, 読解 8 | 35 phút: 課題理解 8, ポイント理解 7, 発話表現 5, 即時応答 8 |
  | N3 | 30 phút: 漢字読み 8, 表記 6, 文脈規定 11, 言い換え類義 5, 用法 5 | 70 phút: 文法形式 13, ★ 5, 文章の文法 5, 読解 16 | 40 phút: 課題理解 6, ポイント理解 6, 概要理解 3, 発話表現 4, 即時応答 9 |
- **Đề rút gọn** (~35 phút, mặc định): 漢字読み 3, 表記 2, 文脈規定 3, 言い換え類義 2, 用法 1 (N5 không có 用法) · 文法形式 5, ★ 2, 読解 ≥ 2 (một bài đọc) · 課題理解 2, ポイント理解 2, 発話表現 1, 即時応答 2. Không có 文章の文法 / 概要理解.
- **Lấy câu:** 漢字読み/表記 sinh như S10.2 từ **từ vựng của cấp đó** (không cần đã học; ưu tiên từ có câu Tatoeba, chọn ngẫu nhiên). Các dạng khác lấy **câu `reviewed: true`** của cấp đó trong ngân hàng (S19 "Chi tiết (g)"), câu **ít được dùng ở các lần thi thử trước** đi trước, rồi ngẫu nhiên. 文章の文法 lấy cả bài (mọi chỗ trống); 読解 lấy cả bài đọc đã duyệt (mọi câu hỏi) tới khi đủ số câu (có thể dư ≤ 3 câu của bài cuối). Thiếu câu ở dạng nào → **không tạo đề**, báo "cần duyệt thêm: 文脈規定 cần 8, có 3…" (cả rút gọn lẫn đầy đủ) – không lấy câu nháp cho đủ.
- **Mở đề (S9):** đầy đủ được bấm làm **bất cứ lúc nào** khi ngân hàng đủ câu; màn Thi thử ghi "đủ điều kiện" khi độ phủ ≥ 80% cả 3 phần và checklist `complete: true` (`fullMockReady`), không thì ghi độ phủ còn thiếu. Rút gọn: **đến hạn** khi 14 ngày chưa nộp bài rút gọn của cấp đó (hoặc chưa làm lần nào) – màn Thi thử ghi "đến hạn". Mỗi lúc chỉ một bài thi thử mở cho mỗi loại + cấp (mở lại bài dở). "6 tuần trước ngày thi": xem "Chi tiết (h2)".
- **Chấm:** câu đúng/sai như S10.1 (câu sai → thẻ của từ/ngữ pháp đến hạn; 読解, 聴解 không có thẻ). **Điểm ước tính** theo phần chấm điểm của JLPT, quy tỉ lệ thẳng số câu đúng (JLPT thật dùng thang điểm cân bằng – ghi rõ "ước tính"): N4/N5: 言語知識（文字・語彙・文法）・読解 0–120, 聴解 0–60; N3: 言語知識 0–60, 読解 0–60, 聴解 0–60. **Điểm đỗ** N5 80, N4 90, N3 95 / 180; **điểm sàn** mỗi phần N4/N5 38 (phần 120) và 19 (聴解), N3 19 mỗi phần. Màn kết quả: điểm từng phần so với sàn, tổng so với điểm đỗ, đỗ/trượt (ước tính); số đúng theo từng dạng câu; danh sách câu sai/đánh dấu kèm giải thích (câu nghe hiện kịch bản). Đề rút gọn cũng tính điểm ước tính, ghi "rút gọn – chỉ để tham khảo".

**Chi tiết (h2) – ngày thi, nhắc thi thử, đồng hồ từng phần, đề N2** (M9, mặc định agent chọn 2026-12-24; Long đổi được):
- **Ngày thi** (Cài đặt → "Kỳ thi JLPT"): chọn cấp + ngày, xóa được. Chỉ nhận ngày từ hôm nay trở đi. Ngày thi đã qua → coi như chưa khai báo.
- **6 tuần trước ngày thi** (còn ≤ 42 ngày, tính cả ngày thi): đề đầy đủ của **cấp đăng ký** đến hạn khi 7 ngày chưa nộp bài đầy đủ nào của cấp đó, bất kể độ phủ.
- **Nhắc trên Dashboard:** một dòng dưới dòng test kanji, **tối đa một** dòng thi thử: đề đầy đủ (6 tuần cuối) đi trước, không thì đề rút gọn đến hạn (14 ngày). Đề rút gọn chỉ nhắc **một cấp**: cấp đăng ký thi; chưa khai báo → cấp cao nhất đã học ≥ 30% checklist (kanji + từ + ngữ pháp gộp lại); chưa cấp nào tới 30% → không nhắc. Có bài thi thử đang làm dở → dòng này thành "Làm tiếp". Ngân hàng chưa đủ câu cho đề đó → không nhắc. "Để mai" dời sang ngày học kế tiếp như test kanji (dời chung cho mọi đề thi thử).
- **Đồng hồ từng phần (đề đầy đủ):** mỗi phần có giờ riêng như phòng thi. Hết giờ một phần (hoặc bấm nộp phần) → phần đó **khóa**, không quay lại được; giờ thừa không cộng sang phần sau. Giữa hai phần là màn nghỉ, đồng hồ dừng, bấm "Bắt đầu phần này" mới chạy tiếp – thoát ra rồi quay lại được. Chỉ thấy câu của phần đang làm. Nộp phần cuối = nộp bài. Đề rút gọn vẫn một đồng hồ chung 35 phút, đi lại tự do.
- **Đề N2:** dạng câu, thời gian, phần chấm điểm theo trang "試験科目と問題の構成" và "N2 大問のねらい" của jlpt.jp: 言語知識・読解 **105 phút một phần**, 聴解 **50 phút**; điểm 言語知識 / 読解 / 聴解 mỗi phần 0–60, sàn 19, đỗ 90/180. So với N3: thêm **語形成** (điền tiền tố/hậu tố/từ ghép vào chỗ trống, soạn như 文脈規定) và **聴解 統合理解** (nghe đoạn dài nhiều ý kiến, 4 lựa chọn in ra), bỏ 発話表現. Trang chính thức **không ghi số câu**; số câu dưới đây là ước lượng của agent theo các đề đã công bố, Long đối chiếu lại với đề mẫu:
  | Phần | Số câu |
  |---|---|
  | 言語知識・読解 105 phút | 漢字読み 5, 表記 5, 語形成 3, 文脈規定 7, 言い換え類義 5, 用法 5, 文法形式 12, ★ 5, 文章の文法 4, 読解 20 |
  | 聴解 50 phút | 課題理解 5, ポイント理解 5, 概要理解 5, 即時応答 11, 統合理解 4 |
  Đề rút gọn N2 như N3 nhưng thêm 語形成 1 và thay 発話表現 bằng 概要理解 1.

**Chi tiết track BrSE – phần 1** (mặc định agent chọn 2026-12-20; Long bảo "cứ làm", đổi được):
- **Mẫu câu (`phrase`) học được:** thẻ `phrase-recall` cho mẫu câu trong `content/phrases/*.yaml` – đề = tình huống (tiếng Việt) + nghĩa; gõ câu tiếng Nhật qua IME; chấm theo S4.4 (đúng `ja`/`accepted`; cùng cách đọc → đúng; trùng một bản `altRegisters` → gần đúng `wrong-register`; CER ≤ 10% → gần đúng). Chỉ server chấm (S4.7). Sau khi chấm luôn hiện câu mẫu.
- **Nội dung:** mẫu câu BrSE theo chủ đề (tag `horenso`, `meeting`, `email`, `chat-phone`, `apology`, `keigo`), `jlptLevel` = cấp ngữ pháp khó nhất trong câu, `register` đúng tình huống, có `altRegisters` khi hay nhầm văn phong. Agent soạn nháp `ai-draft`, `reviewed: false` → duyệt ở màn Duyệt nội dung (tab **Mẫu câu**).
- **Thứ tự học:** như item không thuộc bài nào của cấp (S17): sau bài cuối của cấp đó; muốn học sớm dùng "Học vượt" ở trang mục. Đưa mẫu câu vào từng bài giáo trình → mục Đề xuất (roadmap).
- **Từ IT theo giai đoạn** (brse-competency 5.1; mặc định agent chọn 2026-12-20): `content/brse/terms.yaml` chỉ ghi **chữ viết** theo giai đoạn (tag `stage-proposal`, `stage-requirements`, `stage-design`, `stage-development`, `stage-test`, `stage-release`, `stage-management`). Build tra JMdict theo chữ viết: một mục duy nhất (hoặc thu hẹp được theo độ phổ biến) → dùng; không có / nhiều mục không phân định được → **báo trong build**, không tạo item (muốn thêm thì viết vocab override có cách đọc, chờ duyệt). Từ đã có trong danh sách JLPT → thêm track `brse` + tag `it` + tag giai đoạn; từ ngoài danh sách → item vocab mới nhóm 2 (S8.1), cấp = cấp trong danh sách N1–N5 nếu có, không thì không có cấp; dữ liệu import nên học được ngay (S8.2). Thứ tự: như item không thuộc bài (S17) – cuối hàng, học sớm bằng "Học vượt". Lần build 2026-12-20: 34 từ mới, 11 từ không có trong JMdict (要件定義書, 非機能要件, 外部設計, 内部設計, 画面設計, コードレビュー, 総合テスト, テスト仕様書, 障害対応, 課題管理表, 仕様変更).

---

## S20. Thẻ học dễ đọc hơn + Dashboard (làm mới giao diện, 2026-12-23)

Long đồng ý 5 ý 2026-12-23 ("5 ý oke, triển khai đi"). Chỉ hiển thị dữ liệu **đã có** (import hoặc `reviewed: true`); không sinh dữ liệu mới. Chi tiết là mặc định agent chọn, Long đổi được.

- **(1) Hán Việt từng chữ trên thẻ từ vựng:** dưới cách đọc, mỗi kanji của `form` hiện một chip `暑 THỬ`: lấy từ item kanji (Unihan / override đã duyệt), chữ ngoài bộ học thì lấy ở bảng kanji thông dụng `kanji_ref` (cùng luật Unihan → biến thể → KANJIDIC2, không override); chữ có nhiều âm → nối bằng `/` (không đoán âm nào dùng trong từ này). Không bảng nào có Hán Việt → bỏ qua chữ đó, không điền. Từ không có kanji → không có dòng này. Từ cá nhân (Mining) cũng hiện theo cùng luật.
- **(2) Câu ví dụ trên thẻ từ vựng:** tối đa **2** câu Tatoeba của từ (`sentence_words`), ưu tiên câu **có bản dịch tiếng Việt**, rồi theo `rank`. Từ được gạch chân theo `start`/`length`; có nút nghe (TTS). Câu không có bản dịch tiếng Việt → chỉ hiện tiếng Nhật. Không có câu → ẩn khối. Câu ví dụ chỉ để đọc, không phải item (S10.2).
- **(3) Thứ tự trên thẻ** (Lesson, trang mục): chữ học (to nhất) → cách đọc → Hán Việt → nghĩa → câu ví dụ → phần phụ. Nghĩa tiếng Anh (khi chưa có nghĩa Việt đã duyệt, S8.2) hiện **3 nghĩa đầu** + nút "xem thêm"; chú thích dài thay bằng chip `EN` (rê chuột / đọc màn hình: "tiếng Anh – chưa có nghĩa tiếng Việt đã duyệt"). "Cách viết khác" thu gọn, bấm mới mở.
- **(4) Số "mục mới" trên Dashboard:** số nêu ra là **cỡ lô tiếp theo** (S5.2), kèm số mục đang mở chờ học (`available`): "10 mục ở lô tiếp theo, còn 1589 mục". Hết quota / hết mục → ghi lý do như cũ. Còn thẻ cần ôn thì đây là một hàng trong "Sau đó"; hết thẻ thì nó thành con số lớn của ngày (Long chọn mockup B 2026-12-31).
- **(5) Nhắc duyệt nội dung trên Dashboard:** máy có `content/` (Mac dev, S19) và còn nháp → một dòng "Chờ duyệt: 124 ngữ pháp · 18 mẹo · …" (chỉ loại có nháp, đếm như màn Duyệt nội dung), bấm mở `/content-review`. Không có `content/` (máy ảo) hoặc hết nháp → ẩn dòng.
- **(6) Số đã xong + dải tuần trên Dashboard (M8, 2026-12-24; bỏ vòng tròn 2026-12-31):** cạnh số thẻ cần ôn ghi "đã xong `doneToday`"; `doneToday` = số **thẻ khác nhau** đã trả lời trong ngày học (Review + quiz của Lesson) mà không đến hạn lại – thẻ sai đang chờ hỏi lại chưa tính là xong. Dải tuần thứ Hai → Chủ nhật dùng dữ liệu thẻ tem (S3): 龍 đã học, 休 dùng vé, 暇 kỳ nghỉ, ô viền = hôm nay chưa học.

---

## S21. Đọc to & trình bày (Read-aloud, M9)

Business 9.2. Tab **Đọc to** ở màn Nói (`/speaking`), 3 cấp. Chi tiết là mặc định agent chọn 2026-12-24 (Long: "cứ auto chủ động làm"), Long đổi được. Không có thẻ FSRS, không tính vào chuỗi ngày học (như Shadowing).

**Cấp 1 – Đọc to theo bản (音読)**
- **Bài:** bài đọc `content/passages/` (`reading`) và đoạn Nhật của đề dịch Nhật → Việt tự soạn (`content/exercises/translate-ja.yaml`: spec, email, ticket, biên bản) – chỉ mục `reviewed: true`. Câu Tatoeba không dùng ở đây (đã có Shadowing).
- **Furigana** (tùy chọn, `H`): cách đọc do kuromoji tách trên máy chủ, ghi rõ "máy tách – tên riêng có thể sai". Số và chữ đếm đứng sau số **không** hiện cách đọc (máy hay đọc sai: 3日, 四時).
- **Đọc:** bài chia theo câu (xuống dòng, 。！？). `Space` bắt đầu ghi → đọc câu đang sáng → `Space` sang câu sau → câu cuối `Space` là xong. Nhờ vậy bản ghi tách theo câu, nghe lại xen kẽ được. `R` nghe giọng mẫu cả bài, bấm một câu để nghe câu đó.
- **% khớp** (máy chủ chấm): so **âm đọc** của chữ nhận dạng với âm đọc của bản gốc (kuromoji, theo cách phát âm: は trợ từ = わ, おう = おお), nên 下さい/ください, 二時/2時 không bị tính sai. Một từ đúng khi mọi âm của nó khớp liền nhau; % = số âm của các từ đúng / tổng số âm. Dấu câu, ký hiệu, chữ Latin **không chấm**. Từ không khớp tô nền Kihada + gạch chân, kèm "máy nghe thành …" theo câu.
- **Tốc độ** = thời gian giọng mẫu 1.0x / thời gian Long đọc (không tính im lặng đầu và cuối). Giọng mẫu đã nghe → lấy thời gian đo thật; chưa nghe → ước lượng 300 chữ/phút.
- **Ngắt lâu:** số lần im lặng ≥ 2 giây giữa bài.
- **Nghe lại:** từng câu – bản của mình, giọng mẫu, hoặc xen kẽ cả bài (mẫu → mình).
- Câu khớp < 80% → đề xuất thêm vào hàng ôn.

**Cấp 2 – Đọc rồi trình bày lại**
- Cùng các bài của cấp 1. Đọc thầm có giờ (200 chữ/phút, từ 1 đến 5 phút; xong sớm bấm `Enter`) → ẩn bài → nói lại cho **khách hàng** (tiếng Nhật) hoặc cho **team** (tiếng Việt); chọn trước khi đọc.
- 3 ý kiểm tra cố định: đủ ý chính · không sai số liệu/ngày/tên · đúng văn phong với người nghe.
- Đáp án mẫu: cho khách → chính bài gốc; cho team → bản dịch/tóm tắt tiếng Việt đã duyệt.

**Cấp 3 – Trình bày theo tình huống**
- Đề ở `content/exercises/present.yaml` (`kind: present`): tình huống, dữ kiện (`facts`), checklist, bài nói mẫu. Đề do agent soạn → chưa duyệt thì không hiện (S8.2).
- 1 phút chuẩn bị (xong sớm bấm `Enter`) → nói 1–2 phút. Độ dài hợp lý = 45–150 giây, chỉ nhắc, không trừ điểm.

**Chung cấp 2–3**
- Nói xong hiện chữ đã nhận dạng để **sửa trước khi gửi** (R13). Tự dừng sau 3 phút.
- AI bật và còn lượt: AI đánh dấu từng ý trong checklist, nhận xét, câu tự nhiên hơn (cho team bằng tiếng Việt thì không có câu Nhật để thêm). AI tắt/hết lượt/lỗi, hoặc không có chữ: hiện đáp án mẫu + checklist, Long tự tích ý đã nói được. Điểm = số ý đạt / tổng số ý. Tự chấm bằng checklist thay cho nút Tốt/Tạm/Chưa của S7.1 (đủ ý = Tốt, từ một nửa = Tạm, ít hơn = Chưa).
- Bài làm lưu trước khi gọi AI (S7.1). AI chỉ nhận chữ + nội dung đã duyệt trong `content/` (S11).

**Bản ghi âm:** lưu ở `data/recordings/<id lần làm>/` trên máy chủ của Long, không gửi đi đâu (S11), không nằm trong backup. Giữ **3 lần gần nhất mỗi bài** (Cài đặt: 0–10, 0 = không lưu); Cài đặt có nút xóa hết. Lần cũ hơn bị xóa file, điểm vẫn giữ.

**Thiếu micro/nhận dạng (S7.2):** không có nhận dạng → vẫn ghi âm, nghe lại, tốc độ, ngắt; không có % khớp. Không có micro (http qua IP LAN, từ chối quyền) → cấp 1 chỉ còn nghe mẫu và tự đọc, cấp 2–3 gõ. Không nghe thấy gì trong 8 giây đầu → dừng ghi, nhắc nói lại (im lặng giữa chừng để suy nghĩ thì không dừng). Chrome Android không cho ghi âm và nhận dạng cùng lúc: nhận dạng rỗng → coi như không có nhận dạng.

**Lịch sử:** mỗi cấp một đường xu hướng 10 lần gần nhất; trong bài có các lần trước (ngày, điểm, tốc độ, nghe lại nếu còn bản ghi).

**Đề xuất vào hàng ôn (S13):** origin `read-aloud`, Long bấm từng câu, sửa được; tình huống trên thẻ = "Đọc to: <tên bài>" (cấp 1) hoặc tên đề; câu do AI sửa mang nhãn "AI gợi ý".
