# Phân tích learn4aim.com: bài học cho app tự học ngoại ngữ

> Khảo sát ngày 03/12/2026, tài khoản mới (tiến độ 0), xem trên trình duyệt.
> Mục đích: ghi lại cách một app tự học IELTS khá tốt tổ chức tính năng, để dùng cho **nihongo-app** và cho app tiếng Anh sau này mà không phải khảo sát lại.
> Chỉ ghi những gì nhìn thấy trên giao diện. Những chỗ suy đoán cách họ làm bên trong được đánh dấu *(đoán)*.

---

## 1. Tóm tắt trong 30 giây

learn4aim không mạnh nhờ nhiều nội dung. Họ mạnh vì **app quyết định hôm nay bạn học gì và nói rõ vì sao**:

- Bạn nhập mục tiêu (band 6.5) và ngày thi. App hiện điểm từng kỹ năng và số ngày còn lại.
- Mỗi ngày app lập một **kế hoạch theo số phút bạn có**. Mỗi mục trong kế hoạch có **một dòng lý do** dựa trên mức nắm vững của bạn.
- Bài luyện tiếp theo thay đổi theo kết quả bài trước. Họ gọi đây là lộ trình thích ứng.

Phần còn lại (chép chính tả, shadowing, từ vựng lặp ngắt quãng, đề thi) là nguyên liệu để cái kế hoạch đó chọn ra. Áp dụng được cho bất kỳ ngôn ngữ nào.

---

## 2. Sơ đồ trang

| Đường dẫn | Nội dung |
|---|---|
| `/learn` | Trang chủ: lời chào, mục tiêu, ngày thi, chuỗi ngày học, kế hoạch hôm nay, lịch sử buổi học |
| `/listen` | Dictation (chép chính tả), đề IELTS Listening |
| `/listen/lesson?id=…&sentence=s1` | Màn luyện nghe theo từng câu |
| `/speak` | Forecast (đề nói dự đoán), IPA, Shadowing, kiểm tra mic |
| `/read` | Passage 1/2/3, Full Reading, lọc theo band |
| `/write` | Task 1/2, "Câu bạn thêm", Full Writing, bài mẫu đã chấm theo band |
| `/exams` | Kho đề, lịch sử làm bài, lưu nháp |
| `/vocabulary` | "Từ vựng bạn thêm", "Kho từ vựng" |
| `/vocabulary/bank` | 40 chủ đề, 1.673 từ, trạng thái thuộc từng chủ đề |
| `/grammar` | Chủ đề ngữ pháp, mỗi chủ đề có bài giảng và bài tập |
| `/account/learning` | Mục tiêu và điểm hiện tại từng kỹ năng, ngày thi, biểu đồ thời gian học |
| Toàn trang | Chat cộng đồng, bạn bè, thông báo, nút cài app |

---

## 3. Chi tiết từng màn

### 3.1 Trang chủ `/learn`

- Lời chào theo giờ kèm tên: "Chào buổi sáng, Đỗ Ngọc Long!"
- Mục tiêu IELTS 6.5, ngày thi 30/06/2027 (sửa được), chuỗi ngày học.
- **Kế hoạch học hôm nay**, hiện "Đã xong 0/3":
  - **Thời lượng buổi học** chỉnh theo bước ±5 phút. Kế hoạch co giãn theo con số này.
  - Mỗi mục có số phút và lý do. Ví dụ thấy được:
    - *Listening Part 2: Matching · 10 câu*: "Mục tiêu 6.5, band lập kế hoạch 5.5 (tạm theo khảo sát). Dạng Multiple Choice có mức nắm vững 50%; độ khó 4.75"
    - *Xem bài giảng: Âm cuối*: "bạn chưa xem video này"
    - *Luyện vocab (nhớ sâu) · 1 từ mới*: "1 từ Chưa thuộc"
  - Nút: Bắt đầu buổi học · Tạo buổi học mới · Xem lại các buổi học cũ.
- "Band lập kế hoạch 5.5 (tạm theo khảo sát)" cho thấy họ có **khảo sát đầu vào** để ước lượng trình độ trước khi có dữ liệu làm bài.
- Mẹo cố định: bôi đen từ hoặc cụm từ ở bất kỳ đâu để tra nghĩa và lưu.

### 3.2 Luyện nghe `/listen`

**Danh mục Dictation**
- Lọc theo khoảng band (1.0–2.5 … 8.5–9.0).
- Mỗi nhóm hiện khoảng band, số bài và % tiến độ.
- Nhóm theo nguồn và theo tình huống: Cam IELTS, BBC/VOA Learning English, Du lịch & khách sạn, Kinh doanh & đàm phán, Nhân sự & tuyển dụng, Điện thoại & lời nhắn, Giao tiếp hằng ngày, Short Stories (300), Conversations (300)…
- Nhóm luyện kỹ năng hẹp: **Spelling Names, Phone Numbers, Number**. Đây đúng là những chỗ người học hay mất điểm.
- "Thêm video của tôi" / "Bài của tôi": người dùng tự thêm nguồn nghe.
- Mỗi bài hiện số câu, lượt xem và trạng thái "Chưa học".

**Màn luyện một bài (player)**
- Chia bài thành câu: "Câu 1/24 · 0%". URL có `sentence=s1` nên mở thẳng được một câu.
- **Một audio, ba chế độ:** Điền từ · Nghe chép · Shadowing.
- Nút Nghe thêm, Phát lại. Tốc độ 0.5× / 0.75× / 1× / 1.25× / 1.5× / 2×. Có chế độ tự động lặp.
- Phím tắt: Ctrl phát lại · Tab gợi ý một từ · Enter kiểm tra · ← → câu trước/sau.
- Đếm từ đã gõ ("0 / 1 từ"), nút Nộp bài.
- **Đạt từ 80% mới tính là hoàn thành câu.**
- Che video (chỉ nghe), Thêm ghi chú, Báo cáo lỗi, Hiện danh sách câu, Script đầy đủ.

### 3.3 Nói `/speak`
Forecast (đề hay ra), IPA (phát âm), Shadowing, kiểm tra mic trước khi luyện.

### 3.4 Đọc `/read`
Luyện từng Passage hoặc cả bài Full Reading, lọc theo band. Bôi đen để tra từ ngay trong bài đọc.

### 3.5 Viết `/write`
Task 1/2. Mục **"Câu bạn thêm"** cho người dùng tự thêm đề. Có bài mẫu đã chấm, xếp theo band. Lọc theo trạng thái làm bài.

### 3.6 Đề thi `/exams`
- Lịch sử, lọc theo: đã làm / lưu nháp / chưa làm.
- Hai cách làm: **chọn từng kỹ năng** hoặc **làm full đề**.
- **Lưu nháp** để làm tiếp sau.

### 3.7 Từ vựng `/vocabulary`
- Hai nguồn: **Từ vựng bạn thêm** (lưu từ khi bôi đen) và **Kho từ vựng** (40 chủ đề, 1.673 từ cho Writing & Speaking).
- Bảng chủ đề có 3 cột trạng thái: **Đã thuộc · Nhớ sơ sơ · Chưa thuộc**.
- Nút "Luyện vocab (nhớ sâu)". Người dùng trong chat mô tả đây là chế độ lặp lại ngắt quãng (spaced repetition).
- Có chủ đề theo kỹ năng thi (Writing Task 1 · Xu hướng số liệu, Speaking Part 3 · Nêu & bảo vệ quan điểm…), chứ không chỉ theo đề tài.

### 3.8 Ngữ pháp `/grammar`
Mỗi chủ đề có bài giảng và bài tập, mức band, tiến độ "Hoàn thành 0/40 câu" và cờ "Chưa xem bài giảng".

### 3.9 Thống kê `/account/learning`
Mục tiêu và điểm hiện tại theo từng kỹ năng, ngày thi kèm "Còn lại 209 ngày", biểu đồ thời gian học và số câu đã làm theo ngày/tuần/tháng/năm.

### 3.10 Khác
Chat cộng đồng (~900 người online), bạn bè, lớp học, thông báo, cài app (PWA). Admin trả lời và báo thay đổi ngay trong chat.

---

## 4. Các cơ chế đáng học (dùng được cho mọi ngôn ngữ)

Mỗi mục gồm: là gì → dữ liệu cần có *(gợi ý, không phải của họ)* → áp vào tiếng Nhật → áp vào tiếng Anh.

### P1. Kế hoạch hôm nay có lý do ⭐
- **Là gì:** người dùng chọn số phút, app chọn 3–5 việc vừa đủ thời gian. Mỗi việc có một câu giải thích.
- **Dữ liệu:** thời lượng mỗi buổi, ước tính số phút mỗi loại bài, mức nắm vững theo dạng câu hỏi, thẻ đến hạn, bài giảng chưa xem, ngày thi.
- **Cách chọn** *(đoán)*: ưu tiên thẻ đến hạn → dạng câu yếu nhất so với mục tiêu → bài giảng chưa xem của chủ đề đang học → nội dung mới. Lấp cho đủ số phút.
- **Tiếng Nhật:** "Ngữ pháp mondai 2 mới đúng 45%", "12 thẻ kanji đến hạn", "chưa đọc bài ~ために".
- **Tiếng Anh:** giống họ: "Listening Part 2 mới đúng 50%", "Writing Task 1 chưa làm tuần này".

### P2. Mục tiêu, ngày thi, điểm từng kỹ năng ⭐
- **Là gì:** mục tiêu tổng và mục tiêu từng kỹ năng, điểm hiện tại ước tính, đếm ngược ngày thi.
- **Dữ liệu:** `goal(level, exam_date, per_skill_target)`, điểm lấy từ bài test gần nhất.
- **Tiếng Nhật:** N4/N3, ba phần 言語知識 / 読解 / 聴解, so với điểm sàn (N4: tổng ≥90, ngôn ngữ+đọc ≥38/120, nghe ≥19/60). Chỉ là điểm ước tính.
- **Tiếng Anh:** band tổng và 4 kỹ năng L/R/W/S.

### P3. Khảo sát đầu vào
- **Là gì:** ước lượng trình độ ban đầu ("tạm theo khảo sát") để kế hoạch có điểm xuất phát trước khi có dữ liệu thật.
- **Tiếng Nhật:** bài kiểm tra ngắn 10–15 phút: kana, kanji N5, từ vựng, nghe.
- **Tiếng Anh:** mini test hoặc người dùng tự khai band gần nhất.

### P4. Mức nắm vững theo dạng câu hỏi ⭐
- **Là gì:** không chỉ đúng/sai tổng, mà % đúng theo từng dạng (Multiple Choice, Matching…) kèm độ khó.
- **Dữ liệu:** mỗi câu trả lời lưu `question_type`, `difficulty`, `correct`. Tính trung bình trượt trên N lần gần nhất.
- **Tiếng Nhật:** dạng = các mondai của JLPT (漢字読み, 表記, 文脈規定, 文法形式, 並べ替え, 課題理解, ポイント理解…).
- **Tiếng Anh:** các dạng IELTS hoặc TOEIC Part 1–7.

### P5. Player nghe theo câu, 3 chế độ ⭐
- **Là gì:** cắt audio theo câu. Cùng một câu luyện được 3 kiểu, từ dễ đến khó: Điền từ → Nghe chép → Shadowing.
- **Chi tiết đáng chép:** tốc độ 0.5–2×, tự lặp, gợi ý từng từ, đạt ≥80% mới qua câu, script hiện sau cùng, ghi chú theo câu, báo lỗi nội dung, link sâu tới từng câu.
- **Dữ liệu:** `segments(audio_id, idx, start_ms, end_ms, text)`, `segment_attempts(mode, score, hints_used)`.
- **Tiếng Nhật:** Điền từ rất hợp trình độ N5–N4. Chấm theo CER (≤15% ≈ đạt 80%). Hiện furigana sau khi nộp. Gõ bằng IME kana.
- **Tiếng Anh:** chấm theo từ (WER). Bỏ qua dấu câu và hoa/thường, chấp nhận dạng viết tắt (don't = do not), số viết bằng chữ hay chữ số đều được.
- **Lưu ý phím tắt:** Ctrl/Tab dễ đụng bộ gõ và trình duyệt. Trên Mac, Ctrl+Space thường dùng để đổi bộ gõ. Nên làm phím tắt hai pha (thoát ô nhập rồi mới bấm phím).

### P6. Luyện kỹ năng hẹp
- **Là gì:** bộ bài riêng cho những chỗ hay mất điểm: đánh vần tên, số điện thoại, con số.
- **Tiếng Nhật:** số đếm và trợ từ đếm (〜本/〜枚/〜人), ngày tháng (ついたち, はつか), giờ, giá tiền, số điện thoại, phân biệt âm dài/ngắn, âm ngắt っ.
- **Tiếng Anh:** spelling names, số điện thoại, ngày tháng, 13 và 30.

### P7. Từ vựng 3 trạng thái
- **Là gì:** giấu thuật toán SRS, chỉ hiện 3 nhãn dễ hiểu: Đã thuộc / Nhớ sơ sơ / Chưa thuộc, theo từng chủ đề.
- **Cách quy đổi** *(gợi ý, dùng FSRS)*: New/Learning → Chưa thuộc · Review với stability < 7 ngày → Nhớ sơ sơ · stability ≥ 7 ngày → Đã thuộc.
- **Áp dụng:** giống nhau cho mọi ngôn ngữ. Chủ đề nên có cả loại "theo kỹ năng thi" (ví dụ tiếng Nhật: từ vựng viết email công việc, họp, báo cáo lỗi).

### P8. Nội dung người dùng tự thêm
- **Là gì:** "Từ vựng bạn thêm", "Câu bạn thêm", "Thêm video của tôi".
- **Áp dụng:** lưu từ khi bôi đen là dễ làm nhất, nên làm đầu tiên. Nguồn audio/video tự thêm làm sau, và chỉ dùng nội dung bạn có quyền dùng.

### P9. Bôi đen để tra và lưu
- **Là gì:** ở bất kỳ màn nào, bôi đen sẽ hiện nghĩa và nút lưu vào kho từ.
- **Tiếng Nhật:** cần bộ tách từ (kuromoji) để đưa từ về dạng gốc (食べた → 食べる) rồi tra từ điển.
- **Tiếng Anh:** cần lemmatize (went → go) và tra cụm từ (phrasal verb).

### P10. Đề thi: theo phần hoặc full đề, có lưu nháp
- **Là gì:** làm riêng một phần hoặc cả đề, lưu nháp để làm tiếp sau, có lịch sử và bộ lọc trạng thái.
- **Áp dụng:** mọi kỳ thi. Lưu nháp cần lưu cả thời gian còn lại.

### P11. Ngữ pháp = bài giảng + bài tập + tiến độ
- **Là gì:** mỗi chủ đề ghi tiến độ "x/N câu" và có cờ "chưa xem bài giảng". Kế hoạch hôm nay dựa vào cờ này để nhắc.

### P12. Thống kê và giữ chân người học
- Biểu đồ thời gian học và số câu đã làm theo ngày/tuần/tháng/năm.
- Lời chào theo giờ, chuỗi ngày học, cài app PWA, lịch sử buổi học (có thể đổi tên hoặc xóa tên buổi mà vẫn giữ kết quả).

---

## 5. Không nên lấy

| Tính năng | Lý do |
|---|---|
| Chat cộng đồng, bạn bè, lớp học | App dùng một mình. Tốn công kiểm duyệt và cần server chạy liên tục |
| Video bài giảng tự quay | Tốn công sản xuất. Bài giảng dạng chữ kèm mẹo là đủ |
| Nguồn nghe từ phim, show truyền hình (Friends, Disney, The Office…) | Có bản quyền. Chỉ dùng nguồn có giấy phép rõ ràng (CC BY…) hoặc TTS tự tạo |
| Lọc theo band quá nhiều mức | Với JLPT chỉ cần lọc theo N5…N1 cộng thêm tag |

---

## 6. Áp dụng vào nihongo-app *(đề xuất, chưa đưa vào specs)*

| Mã | Tính năng | Gắn vào tài liệu | Milestone gợi ý |
|---|---|---|---|
| P1 | Kế hoạch hôm nay theo phút, có lý do | business §10, design Dashboard | M4–M5 |
| P2 | Mục tiêu, ngày thi, điểm ước tính 3 phần | business §8.1b, §10 | M5 |
| P4 | Mức nắm vững theo mondai | architecture `test_answers` (+`question_type`, `difficulty`) | M5 |
| P5 | Player nghe theo câu, 3 chế độ | business §8.1 Listening, specs answer-checker (dictation) | M6 |
| P7 | Nhãn 3 trạng thái từ vựng | specs S1 (dùng lại ngưỡng 7 ngày) | M3 |
| P6 | Bộ luyện số đếm, ngày tháng, âm dài/ngắn | content `_examples` | M6 |
| P9 | Bôi đen tra và lưu vào Mining | business §8.1 Mining | M4 |
| P10 | Lưu nháp bài test, làm theo phần | business §8.1b | M5 |
| P3 | Khảo sát đầu vào | business §10 | M5 |
| P11, P12 | Tiến độ ngữ pháp, biểu đồ, PWA, lời chào | design.md | M7 |

---

## 7. Checklist khi làm app tiếng Anh

Những gì lấy lại được từ nihongo-app, và những gì phải đổi:

**Giữ nguyên**
- Kiến trúc: monorepo TS, Hono, SQLite (content.db dựng lại được, user.db cần migration), FSRS, chạy local và GitHub Actions.
- Kế hoạch hôm nay (P1), mục tiêu/ngày thi (P2), mức nắm vững theo dạng câu (P4), player nghe (P5), từ vựng 3 trạng thái (P7), streak và sticker, bot Telegram.
- Luật không bịa dữ liệu (nghĩa, phát âm, cấp độ) và luật dữ liệu nhạy cảm không gửi AI.

**Phải đổi**
| nihongo-app | App tiếng Anh |
|---|---|
| Cấp độ JLPT N5–N1 | Band IELTS hoặc điểm TOEIC, CEFR A1–C2 |
| Chấm theo ký tự (CER), lỗi gần đúng kiểu dakuten, っ, âm dài | Chấm theo từ (WER), lỗi gần đúng kiểu chính tả, s/es, quá khứ, viết tắt, số |
| Kana, furigana, kanji, Hán Việt | IPA, trọng âm, từ đồng âm |
| kuromoji tách từ | Lemmatizer và tra cụm động từ |
| Chưa có Writing/Speaking chấm tự do | Cần chấm Writing theo tiêu chí band (AI, chỉ là ước tính) và Speaking (STT + tiêu chí) |
| Nguồn: JMdict, KANJIDIC, Tatoeba, tanos | Nguồn: Wiktionary/WordNet, Tatoeba, danh sách từ CEFR có giấy phép rõ ràng, TTS |

**Nguồn tham khảo cùng loại (chỉ xem cách làm, không chép nội dung)**
- learn4aim.com: IELTS, tiếng Việt, xem ở trên.
- Nhóm dictation (chép chính tả từ audio/video) và nhóm SRS (Anki, các app flashcard) là hai mảng nên khảo sát thêm khi bắt đầu app tiếng Anh.
