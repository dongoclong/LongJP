# Business – App học tiếng Nhật cá nhân

> Tài liệu nghiệp vụ gốc. Mọi thiết kế UI, DB, API đều phải bám theo file này.
> Khi business thay đổi, sửa file này trước rồi mới sửa code.

Cập nhật lần cuối: 2026-12-03 (thêm học theo bài – mục 12)

---

## 1. Bối cảnh và mục tiêu

**Người dùng chính:** Long – backend developer (.NET/Go), đang làm dự án với khách hàng Nhật. Trình độ hiện tại khoảng N5–N4.

**Mục tiêu nghề nghiệp:** sang Nhật làm việc, hướng lên BrSE. Tiếng Nhật phải dùng được trong công việc (email, họp, spec, báo lỗi) và nói chuyện tự nhiên ngoài đời. Đậu JLPT là cần nhưng chưa đủ.

**Mốc trình độ:**

| Chặng | Mốc | Ý nghĩa |
|---|---|---|
| 1 | N5 → N4 | Gốc, học nhanh |
| 1 | **N3 cứng** | Sống được ở Nhật, làm dev, hiểu họp đơn giản |
| 2 | **N2 (≈ CEFR B2)** | Mốc tối thiểu để làm BrSE. Hầu hết tin tuyển BrSE ghi N2 trở lên |

Lưu ý visa: từ 15/4/2026, hồ sơ visa 技人国 ở công ty nhóm 3–4 mà công việc dùng ngôn ngữ để giao tiếp (対人業務) phải chứng minh trình độ B2. Vị trí BrSE nhiều khả năng thuộc diện này. Cần xác nhận lại khi làm hồ sơ thật.

**Hành vi chi tiết** (ngưỡng mở khóa, vé 有給, quy tắc chấm từng dạng, AI tắt…): `docs/specs.md`.

**Khung năng lực BrSE và phân tích khoảng trống:** xem `docs/brse-competency.md`. Mọi tính năng mới nên trả lời được "lấp khoảng trống G nào".

**Phạm vi phát triển:** xây N5 → N4 → N3 trước. Thiết kế dữ liệu để thêm N2 sau mà không phải làm lại (cấp JLPT là dữ liệu, không hardcode).

---

## 2. Nguyên tắc sản phẩm

1. **Học theo mẹo (Rule), không học vẹt.** Mỗi kanji, từ, ngữ pháp được gắn với các mẹo/nguyên tắc giải thích *tại sao*. Lesson dạy mẹo trước, rồi mới đến nhóm item áp dụng mẹo.
   - **Mẹo là lớp phủ, giáo trình là xương sống.** Mỗi cấp có checklist ngữ pháp/từ vựng bắt buộc; app đo độ phủ để không có lỗ hổng (brse-competency.md mục 4).
2. **Bài luyện: gõ phím là mặc định.** Không có bài viết tay. JLPT không có phần viết tay, BrSE cũng chỉ gõ. Gõ qua IME tiếng Nhật chính là luyện kỹ năng chọn đúng kanji (表記). Ngoại lệ có chủ ý (danh sách đầy đủ: `docs/specs.md` S5.3):
   - **Bài kiểm tra định kỳ** (8.1b) và Telegram `/quiz` dùng trắc nghiệm 4 lựa chọn, chọn bằng phím 1–4, để giống phòng thi.
   - **Câu hỏi đọc hiểu / nghe hiểu theo đoạn** và Listening "chọn ý chính": chọn đáp án, đúng dạng đề 読解 / 聴解.
   - **Quiz câu chuyện văn hóa**: chọn cách xử lý tình huống (bật AI thì gõ câu trả lời được).
   - **Thẻ nghĩa khi chưa có nghĩa tiếng Việt đã duyệt**: tạm chọn nghĩa tiếng Anh.
   - **Tự đánh giá** Tốt / Tạm / Chưa: Shadowing và bài cần AI khi AI tắt.
   - **Shadowing, Nói với AI, Read-aloud** dùng giọng nói.
3. **Ưu tiên kỹ năng: Nghe > Đọc/Viết > Nói.** Nghe là rủi ro lớn nhất của BrSE (nghe sai → làm sai spec). Đọc/viết là việc dùng nhiều nhất hằng ngày.
4. **Mọi câu đều có văn phong.** Văn nói và văn viết khác nhau; app luôn cho biết một câu dùng ở đâu.
5. **Ra câu hỏi đúng dạng đề JLPT.** Ôn bằng chính dạng câu hỏi sẽ gặp khi thi.
6. **Đo điểm yếu theo mẹo.** Không chỉ "sai từ X", mà "sai 60% câu biến âm" để biết cần ôn mẹo nào.
7. **Dùng tài liệu thật.** Email/ticket/spec thật từ công việc có thể đưa vào app để đào từ mới.

---

## 3. Phạm vi

**Trong phạm vi (giai đoạn 1):**
- Nội dung N5, N4, N3: kanji, từ vựng, ngữ pháp, câu ví dụ.
- Nhánh BrSE/IT cơ bản và nhánh đời sống cơ bản.
- SRS (FSRS), lesson theo mẹo, review, luyện nghe chép chính tả, thống kê.
- Chấm bài tự do bằng AI (tùy chọn, có thể tắt).

**Ngoài phạm vi (giai đoạn 1):**
- Viết tay, nhận diện nét chữ.
- Nhiều người dùng, đăng nhập, thanh toán.
- App mobile native (dùng web trên điện thoại qua mạng LAN, hoặc Telegram bot khi ra ngoài – xem 8.1c).
- Nội dung N2/N1 (để chặng 2). Ranh giới chính xác: `docs/specs.md` S8. Ngoại lệ: ngữ pháp văn bản spec (tag `spec`, ở dạng nhận biết) và cụm câu/template BrSE được học sớm (brse-competency.md mục 4.3, 5.2).
- Chấm phát âm/trọng âm chi tiết (chỉ dùng nhận dạng giọng nói để chuyển lời nói thành chữ cho phần Nói với AI).

---

## 4. Mô hình nội dung

### 4.1 Loại item

| Loại | Mô tả | Ví dụ |
|---|---|---|
| `radical` | Bộ thủ / thành phần cấu tạo kanji (chỉ những bộ có rule hoặc có ích khi nhớ) | 氵, 扌, 言, 青 (làm phần chỉ âm) |
| `kanji` | Một chữ Hán | 晴 |
| `vocab` | Từ vựng (có thể nhiều cách viết/đọc) | 晴れ (はれ) |
| `grammar` | Mẫu ngữ pháp | ～ている |
| `sentence` | Câu ví dụ, gắn với vocab/grammar | 今日は晴れています。 |
| `phrase` | Cụm câu công việc/đời sống dùng nguyên khối | お手数ですが、ご確認お願いいたします。 |
| `rule` | Mẹo/nguyên tắc (xem mục 5) | Hán Việt "-nh" → On đọc イ |
| `culture` | Câu chuyện văn hóa công sở: tình huống → bài học → câu nói mẫu (xem mục 7.1) | 悪い報告ほど早く (tin xấu càng phải báo sớm) |
| `passage` | Đoạn văn đọc hiểu / hội thoại nghe (nhiều người nói) kèm câu hỏi | Mail khách hàng báo đổi spec; đoạn họp 3 người |
| `template` | Mẫu tài liệu BrSE: cấu trúc + cụm câu + ví dụ | 議事録, QA表, 障害報告書 |

Mỗi điểm ngữ pháp có `syllabusOrder` (thứ tự trong khung giáo trình của cấp đó) và tag `spec` nếu hay gặp trong tài liệu thiết kế.

### 4.2 Thuộc tính chung của mọi item

- `jlptLevel`: N5 | N4 | N3 | N2 | N1 | null (null = ngoài JLPT, ví dụ từ IT)
- `tracks`: một hoặc nhiều nhánh – `jlpt`, `brse`, `life`
- `register`: văn phong (xem mục 6)
- `skills`: kỹ năng mà item được luyện – `reading`, `listening`, `writing`, `speaking`
- `tags`: tự do (ví dụ `it`, `email`, `meeting`, `counter`)

### 4.3 Quan hệ giữa các item

- **Phụ thuộc (mở khóa):** bộ thủ/thành phần → kanji → từ vựng chứa kanji đó; ngữ pháp nền → ngữ pháp nâng cao. Item chỉ mở khi các item nền đã đạt ngưỡng nhớ (xem mục 8.2).
- **Rule ↔ Item:** nhiều-nhiều. Một kanji có thể thuộc nhiều mẹo (晴: "phần chỉ âm 青" và "Hán Việt -nh → イ").
- **Dễ nhầm:** nhóm các item hay bị nhầm với nhau (待/持/特, ～ている/～てある). Dùng để sinh đáp án nhiễu.
- **Câu ví dụ:** sentence gắn với vocab/grammar mà nó minh họa.

---

## 5. Hệ thống mẹo (Rule)

Mỗi rule gồm: loại, tiêu đề ngắn, giải thích (tiếng Việt), ví dụ, ngoại lệ, cấp JLPT xuất hiện sớm nhất.

### 5.1 Kanji

| Loại rule | Nội dung | Ví dụ |
|---|---|---|
| `han-viet-on` | Hán Việt → âm On (lợi thế riêng người Việt) | -ng/-nh → ウ/イ (東 đông → トウ, 生 sinh → セイ); -n/-m → ン (安 an → アン, 三 tam → サン); -c/-ch → ク/キ (学 học → ガク, 石 thạch → セキ); -t → ツ/チ (一 nhất → イチ) |
| `semantic-radical` | Bộ thủ chỉ nghĩa | 氵 nước: 海 泳 洗; 扌 tay: 持 打 押; 言 lời: 話 語 読 |
| `phonetic-component` | Phần chỉ âm (hình thanh) | 青 セイ → 晴 清 静; 反 ハン → 飯 坂 板 販 |
| `on-kun` | Khi nào đọc On, khi nào đọc Kun | Từ ghép 2 kanji thường đọc On (学生); kanji + okurigana thường đọc Kun (生きる) |
| `sound-change` | Biến âm | 連濁: 手紙 てがみ; 促音化: 学校 がっこう, 一回 いっかい; 半濁音: 一本 いっぽん |
| `confusable` | Kanji dễ nhầm hình | 待/持/特, 未/末, 間/問/聞 |
| `special-reading` | Cách đọc đặc biệt (熟字訓), phải thuộc | 今日, 明日, 大人, 上手, 時計 |
| `kana-orthography` | Chính tả kana: âm đục/bán đục, âm dài, âm nhỏ ゃゅょ, okurigana. Là đích thống kê cho lỗi "gần đúng" (specs S4.6) | 病院 びょういん ≠ 美容院 びよういん; 少ない (không phải 少い) |

### 5.2 Từ vựng

| Loại rule | Nội dung | Ví dụ |
|---|---|---|
| `wago-kango` | Từ thuần Nhật vs từ Hán: từ Hán trang trọng hơn, hợp văn bản | 確かめる (nói) / 確認する (email, họp) |
| `katakana-it` | Quy tắc chuyển từ tiếng Anh sang katakana, từ IT hay dùng | サーバー, デプロイ, リリース |
| `suru-verb` | Danh từ Hán + する | 確認する, 修正する, 対応する |
| `counter` | Trợ từ đếm và biến âm đi kèm | 本, 枚, 回, 件 |

### 5.3 Ngữ pháp

| Loại rule | Nội dung | Ví dụ |
|---|---|---|
| `grammar-confusable` | Cặp ngữ pháp dễ nhầm | ～ている / ～てある; は / が; ～たら / ～ば / ～と |
| `keigo-transform` | Quy tắc chuyển kính ngữ | する → いたします / なさる; 見る → 拝見する / ご覧になる |
| `cushion-words` | Câu đệm khi nhờ vả, từ chối | お手数ですが, 恐れ入りますが |
| `register-transform` | Chuyển văn nói ↔ văn viết | ～じゃない ↔ ～ではない; ～なきゃ ↔ ～なければならない |

### 5.4 Nghe (đặc thù BrSE)

| Loại rule | Nội dung | Ví dụ |
|---|---|---|
| `vague-expression` | Cách nói vòng, thường mang nghĩa từ chối | 検討します, ちょっと難しいかもしれません |
| `numbers-time` | Số, ngày giờ, deadline – nguồn nghe sai hay gặp | 四日 (よっか) vs 八日 (ようか) |
| `casual-contraction` | Rút gọn khẩu ngữ | ～ている → ～てる, ～てしまう → ～ちゃう |

Rule do Long tự viết hoặc nhờ AI soạn nháp rồi duyệt lại. Rule là nội dung trong repo (file YAML), có version qua git.

---

## 6. Văn phong (register)

| Mã | Tên | Dùng khi | Ví dụ |
|---|---|---|---|
| `formal-written` | Văn viết trang trọng | Email, spec, báo cáo | 申し訳ございません / ～ではありません / しかし |
| `business-spoken` | Văn nói công việc | Họp, gọi điện | すみません、少々お待ちください |
| `business-chat` | Chat công việc | Slack, Teams | 確認します！ / 了解です |
| `casual` | Văn nói đời thường | Đồng nghiệp thân, bạn bè | ～じゃない / ～なきゃ / ～てる / でも |
| `neutral` | Trung tính (です/ます chuẩn) | Mặc định của giáo trình JLPT | 今日は晴れです。 |

---

## 7. Nhánh nội dung (track)

| Track | Nội dung | Ghi chú |
|---|---|---|
| `jlpt` | Kanji, từ, ngữ pháp N5 → N3 theo cấp | Ra câu hỏi đúng dạng đề |
| `brse` | Từ IT/dự án (仕様書, 要件定義, 不具合, 改修, 納期, 見積もり), mẫu email, câu họp, 報連相 | Bắt đầu mạnh từ chặng N3 |
| `life` | Hội thoại đời sống, văn nói tự nhiên | Học song song từ N5 |

Một item có thể thuộc nhiều track.

### 7.1 Câu chuyện văn hóa công sở (`culture`)

Mục đích: học văn phong **trong đúng hoàn cảnh văn hóa**. Một câu kính ngữ chỉ có ích khi biết lúc nào phải dùng và vì sao. Thuộc track `brse` (một số chủ đề thuộc `life`).

**Cấu trúc một câu chuyện:**

| Phần | Nội dung |
|---|---|
| Tình huống | Truyện ngắn 5–10 câu (tiếng Việt), có vài câu thoại tiếng Nhật thật |
| Chuyện gì xảy ra | Nhân vật làm sai/đúng và hậu quả |
| Bài học văn hóa | Giải thích ngắn: người Nhật nghĩ gì, vì sao |
| Câu nói mẫu | 2–4 câu tiếng Nhật dùng được ngay, gắn văn phong + link tới `phrase` |
| Nên / Không nên | Gạch đầu dòng ngắn |
| Quiz tình huống | Cho một tình huống mới → chọn cách xử lý đúng (và vì sao các cách khác sai), hoặc gõ câu trả lời để AI chấm |

**Chủ đề ưu tiên (BrSE):**
- 報連相 – báo cáo, liên lạc, trao đổi; tin xấu phải báo sớm
- 障害報告 – báo cáo sự cố phải có nguyên nhân + 再発防止策 (biện pháp chống tái diễn)
- ウチ・ソト – nói về sếp mình với khách hàng: bỏ さん, dùng khiêm nhường ngữ (「田中は席を外しております」)
- 本音と建前, 空気を読む, cách từ chối vòng (検討します)
- 根回し – thống nhất trước cuộc họp; im lặng trong họp không có nghĩa là đồng ý
- Thay đổi spec, ước lượng (見積もり), deadline – nói "khó" mà không làm mất lòng
- Email: cấu trúc, câu mở/đóng (いつもお世話になっております / よろしくお願いいたします)
- Đời sống công sở: 名刺交換, 飲み会 (無礼講 không có nghĩa là bỏ hết phép lịch sự), お土産, giờ giấc, xin nghỉ phép

**Nguồn câu chuyện:**
- AI soạn nháp dựa trên chuẩn mực phổ biến → Long duyệt (`reviewed: true`).
- **Chuyện thật của Long** khi làm với khách hàng Nhật: đây là loại có giá trị nhất. Bắt buộc **ẩn danh** (không tên khách hàng, tên người, tên dự án, chi tiết kỹ thuật nội bộ) trước khi đưa vào `content/`.

**Ví dụ (rút gọn):**

> **Tình huống:** Thứ Tư, Minh (BrSE) phát hiện một bug khiến bản giao thứ Sáu có thể trễ. Minh muốn tự sửa cho xong rồi mới báo. Chiều thứ Sáu vẫn chưa xong, Minh mới gửi mail báo trễ.
> **Hậu quả:** Khách hàng không giận vì trễ, mà vì **biết quá muộn**, không kịp điều chỉnh kế hoạch phía họ.
> **Bài học:** Ở Nhật, tin xấu càng phải báo sớm (悪い報告ほど早く). Báo sớm kèm phương án được coi là có trách nhiệm.
> **Câu nói mẫu (văn viết trang trọng):**
> - 至急ご報告したいことがございます。
> - 〇〇の不具合により、金曜日の納期に間に合わない可能性がございます。
> - 現在の状況と対応案について、ご説明させていただけますでしょうか。
>
> **Quiz:** Thứ Ba bạn thấy có rủi ro trễ deadline thứ Năm. Bạn làm gì?
> A. Cố làm thêm giờ, thứ Năm không kịp thì báo · **B. Báo ngay hôm nay: nguyên nhân, ảnh hưởng, phương án** · C. Chỉ báo team Việt Nam · D. Đợi họp tuần

### 7.2 Mẹo hôm nay

Trên Dashboard có một ô "Mẹo hôm nay", đổi mỗi ngày học:
- Luôn là một **rule**, ưu tiên rule Long đang sai nhiều nhất (theo thống kê 7 ngày), có ghi tỉ lệ sai.
- Ngay dưới là danh sách **3 mẹo đang yếu** và một dòng **câu chuyện văn hóa** chưa đọc hoặc đọc đã lâu (hai khối riêng, không thay phiên trong cùng một ô).
- Bấm vào → mở chi tiết rule/câu chuyện; có nút "Thêm vào hàng ôn".
- Không dùng trivia chung chung, không dùng nội dung không kiểm chứng được.

---

## 8. Luồng học

### 8.1 Các chế độ

| Chế độ | Mục đích | Quy tắc |
|---|---|---|
| **Lesson** | Học mới | Đi theo **bài** của lộ trình (mục 12). Trong bài, theo mẹo: hiện rule → 5–10 item áp dụng rule (rule có ít item hơn thì học hết nhóm, không độn thêm item ngoài rule) → quiz ngắn xác nhận. Giới hạn số **thẻ** mới/ngày (cấu hình được – specs S5.1) |
| **Review** | Ôn theo lịch | Lấy các thẻ đến hạn theo FSRS. Xong một thẻ thì hiện rule liên quan |
| **Practice** | Ôn thêm ngoài lịch | Chọn theo rule, track, cấp, dạng câu hỏi. Không ảnh hưởng lịch FSRS |
| **Listening** | Luyện nghe | Chép chính tả, nghe chọn ý chính, chỉnh tốc độ 0.75x–1.25x |
| **Mock test** | Kiểm tra định kỳ | Quiz cuối buổi, test kanji 2–3 ngày, thi thử rút gọn 2 tuần, thi thử đầy đủ theo mốc – xem 8.1b |
| **Mining** | Đào từ từ tài liệu thật | Dán email/ticket → tách từ → chọn từ chưa biết → thêm vào hàng đợi lesson (từ ở bất kỳ cấp nào – specs S8.3) |
| **Reading** | Đọc hiểu (読解) | Đoạn văn theo cấp, có đồng hồ, đo tốc độ đọc, câu hỏi theo dạng đề |
| **Workplace** | Thực hành BrSE (từ N3) | Dịch Nhật → Việt, nghe họp → viết 議事録, viết theo template, viết email theo tình huống |
| **Shadowing** | Luyện nhịp, phát âm | Nghe câu (chỉnh tốc độ) → nói theo → tự đánh giá Tốt/Tạm/Chưa; không chấm tự động, không cần micro. Câu lấy từ item đã học |
| **Speaking (Nói với AI)** | Phản xạ nói | Chọn kịch bản (đời sống / họp / báo bug / xin dời deadline / phỏng vấn) → nói qua micro → nhận dạng giọng nói thành chữ → AI trả lời bằng giọng đọc → hết buổi AI nhận xét từ bản ghi: lỗi ngữ pháp, kính ngữ, câu tự nhiên hơn. Câu sai được đề xuất đưa vào hàng ôn, Long xác nhận từng câu (specs S13). Cần bật AI |
| **Read-aloud (Đọc & trình bày BrSE)** | Nói trôi chảy nội dung công việc | 3 cấp – xem mục 9.2. Cần micro |
| **Real-talk log** | Ghi buổi nói với người thật | Sau buổi họp/nói chuyện thật: ghi nhanh câu không nghe kịp, câu không nói được → app tạo bài luyện từ đó (không dùng AI, dữ liệu nhạy cảm – specs S11, S13) |

### 8.1b Nhịp học và kiểm tra định kỳ

Học (Lesson + Review theo SRS) là để **nhớ**. Kiểm tra là để **đo** xem nhớ đó đã thành điểm thi chưa. Hai việc tách riêng.

| Nhịp | Bài | Nội dung | Thời lượng | Khi nào |
|---|---|---|---|---|
| **Mỗi buổi** | Quiz cuối buổi | 8–10 câu **từ vựng + ngữ pháp** dạng đề JLPT, lấy từ item học trong 3 ngày gần nhất | 3–5 phút | Tự chạy sau phiên Review/Lesson (bỏ qua được) |
| **2–3 ngày** | Test kanji | 20–30 câu: 漢字読み (chọn cách đọc từ gạch chân trong câu) + 表記 (chọn kanji đúng). 60% kanji mới học từ lần test trước, 40% kanji cũ đang yếu | 10–15 phút, có giờ | Hiện trên Dashboard khi đến hạn; hoãn được 1 ngày |
| **2 tuần** | Thi thử rút gọn | Đủ các phần nhưng ít câu: 文字・語彙, 文法, 読解 ngắn, 聴解 ngắn | ~30–40 phút | Cuối tuần |
| **Mỗi mốc** | **Thi thử đầy đủ** | Đúng cấu trúc, số câu, thời gian từng phần của cấp đang luyện | Như thi thật | Khi độ phủ giáo trình cấp đó ≥ 80%; và **mỗi tuần trong 6 tuần trước kỳ thi** |

Khoảng cách test kanji, số câu quiz, lịch thi thử đều chỉnh được trong Settings.

**Dạng câu hỏi:** bài kiểm tra **mô phỏng đề thật**, nên dùng **trắc nghiệm 4 lựa chọn** (chọn bằng phím 1–4), khác với bài luyện hằng ngày là gõ phím. Đây là ngoại lệ có chủ ý: luyện thì gõ để nhớ sâu, kiểm tra thì chọn để giống phòng thi.

| Phần | Dạng câu (theo đề JLPT) |
|---|---|
| Kanji | 漢字読み, 表記 |
| Từ vựng | 文脈規定 (chọn từ hợp ngữ cảnh), 言い換え類義 (chọn câu đồng nghĩa), 用法 (chọn câu dùng đúng từ) |
| Ngữ pháp | 文法形式の判断 (chọn mẫu đúng), 文の組み立て (sắp xếp, tìm vị trí ★), 文章の文法 (ngữ pháp trong đoạn văn) |
| Đọc hiểu | Đoạn ngắn / trung bình / tìm thông tin |
| Nghe | Theo các dạng bài nghe của cấp đó |

**Sau khi làm bài:**
- Điểm theo từng phần, so với **điểm sàn** và **điểm đỗ** của cấp đó. Ví dụ N4: tổng ≥ 90/180, phần ngôn ngữ + đọc ≥ 38/120, nghe ≥ 19/60.
- App ghi rõ điểm này chỉ là **ước tính**. JLPT thật dùng điểm quy đổi theo thống kê, không phải tỉ lệ câu đúng.
- Câu sai → thẻ tương ứng với dạng câu **đến hạn ôn ngay** (specs S10.1) + ghi lỗi theo rule. Câu đúng → **không đổi** lịch FSRS (tránh tính hai lần).
- Màn kết quả: điểm từng phần, biểu đồ xu hướng qua các lần thi, 5 rule sai nhiều nhất, danh sách câu sai kèm giải thích, nút "Ôn ngay các câu sai".
- Không cho xem đáp án giữa chừng; có thể đánh dấu câu để xem lại sau.

**Ngân hàng câu hỏi:** sinh từ nội dung trong app (item, câu ví dụ, nhóm dễ nhầm làm đáp án nhiễu) + câu tự soạn (AI nháp, Long duyệt). Không chép đề JLPT chính thức hay đề sách. Đề mẫu chính thức dùng **bên ngoài app** để đối chiếu.

### 8.1c Telegram bot

Học và nhận nhắc nhở qua Telegram, không cần mở app và không cần cùng Wi-Fi. Dùng chung `user.db`, chung hàm chấm bài và lịch FSRS với app: học ở đâu cũng được tính.

| Cấp | Tính năng | Milestone |
|---|---|---|
| **1 – Thông báo** | Sáng: số thẻ cần ôn + test đến hạn · 21:00: nhắc giữ streak nếu hôm nay chưa học · Mẹo hôm nay hoặc câu chuyện văn hóa · Lên chức / Ryū-chan lớn lên · Kết quả thi thử | M5c |
| **2 – Ôn trong chat** | `/review`: bot gửi câu hỏi, Long gõ trả lời (bàn phím tiếng Nhật của điện thoại), bot chấm ○ △ × + mẹo · `/quiz`: trắc nghiệm bằng nút bấm 1–4 · `/tip`, `/streak`, `/today` · `/stop` dừng phiên | M5c |
| **3 – Trò chuyện với AI** | Hỏi tự do ("giải thích ～ている và ～てある"), nhập vai bằng tin nhắn chữ; tin nhắn thoại để sau | M6 |

Quy tắc:
- Giờ gửi thông báo, loại thông báo, bật/tắt từng loại: chỉnh trong Settings. Không gửi quá 3 tin chủ động/ngày.
- Bot chỉ trả lời **đúng tài khoản Telegram của Long**; tin từ người khác bị bỏ qua, không trả lời.
- **Không gửi qua Telegram** nội dung từ Mining (email/ticket/spec khách hàng) – Telegram là máy chủ bên thứ ba.
- Bot chỉ hoạt động khi máy chạy app đang bật. Tin nhắc giữ streak không gửi được khi máy tắt → không trừ gì, chỉ là không nhắc.
- Phiên ôn trong Telegram ngắn: tối đa 20 thẻ/lần, ưu tiên thẻ đến hạn lâu nhất.

### 8.2 Mở khóa

Chi tiết và ngưỡng: `docs/specs.md` S1–S2 (mở khóa một chiều, không khóa lại khi quên).


- Item mới chỉ vào hàng đợi lesson khi các item nền của nó đã "vững" (độ nhớ FSRS đạt ngưỡng, ví dụ stability ≥ N ngày – cấu hình được).
- Thứ tự mặc định trong một cấp: theo rule (rule cơ bản trước), sau đó theo tần suất sử dụng.
- Long có thể "học vượt" thủ công bất kỳ item nào (không bị khóa cứng như WaniKani).
- **Chống kẹt khóa:** quan hệ `requires` chỉ được tạo tới item **có trong bộ nội dung học**. Từ vựng chứa kanji ngoài bộ (hoặc ở cấp cao hơn) vẫn mở bình thường, kanji đó hiển thị kèm furigana. Build nội dung phải báo lỗi nếu có vòng phụ thuộc hoặc item không bao giờ mở được.
- Bộ thủ không bắt buộc phải học trước mọi kanji: chỉ kanji gắn rule `semantic-radical` / `phonetic-component` mới `requires` bộ thủ tương ứng.

### 8.3 Thẻ (card)

Một item sinh ra nhiều thẻ, mỗi thẻ là một kỹ năng riêng và có lịch FSRS riêng:

| Item | Thẻ |
|---|---|
| radical | bộ thủ → nghĩa |
| kanji | kanji → âm đọc; kanji → nghĩa |
| vocab | từ → âm đọc; âm đọc → kanji (表記); nghĩa → từ (gõ); nghe → gõ lại |
| grammar | điền vào chỗ trống; gõ đúng mẫu trong cặp dễ nhầm |
| phrase | tình huống → gõ câu; chuyển văn phong |
| rule | câu hỏi trực tiếp về mẹo (ví dụ: "Hán Việt -nh → On đọc thế nào?") |
| culture | tình huống → chọn cách xử lý đúng; tình huống → gõ câu nói phù hợp (AI chấm) |

**Thẻ anh em (cùng một item):** trong một phiên, hai thẻ của cùng một item không được xuất hiện liền nhau. Thẻ nào lộ đáp án của thẻ kia (ví dụ thẻ "từ → âm đọc" lộ đáp án của thẻ "âm đọc → kanji") thì lùi sang phiên sau hoặc cách nhau ít nhất 10 câu.

**Ngày học:** một ngày học bắt đầu lúc **04:00 giờ Việt Nam** (giống Anki), để học khuya qua 0h vẫn tính là hôm trước. Giới hạn "thẻ mới/ngày", streak, giới hạn AI/ngày đều tính theo ngày học này.

---

## 9. Dạng bài tập (luyện: gõ phím · kiểm tra: trắc nghiệm · nói: giọng nói)

| Dạng | Kỹ năng | Ánh xạ đề JLPT | Chấm |
|---|---|---|---|
| Gõ âm đọc của kanji/từ | Đọc | 漢字読み | Tự động |
| Chọn/gõ kanji đúng từ âm đọc (nhiễu từ nhóm dễ nhầm) | Đọc/Viết | 表記 | Tự động |
| Gõ nghĩa tiếng Việt | Đọc | – | Tự động, chấp nhận nhiều nghĩa |
| Điền ngữ pháp vào chỗ trống | Ngữ pháp | 文法形式の判断 | Tự động |
| Chọn từ hợp ngữ cảnh | Từ vựng | 文脈規定 | Tự động |
| Nghe → gõ lại câu | Nghe | – | Tự động (so sánh có chuẩn hóa) |
| Nghe → chọn ý chính | Nghe | 聴解 | Tự động |
| Dịch Việt → Nhật | Viết | – | AI |
| **Dịch Nhật → Việt** (spec, email cho team) | Đọc/Dịch | – | AI: đủ ý chính + đúng thuật ngữ |
| Đọc đoạn văn → trả lời câu hỏi, có giờ | Đọc | 読解 | Tự động |
| **Nghe họp → viết 議事録** | Nghe/Viết | – | AI so với biên bản mẫu |
| Viết tài liệu theo template (QA表, 障害報告書…) | Viết | – | AI theo checklist của template |
| Chuyển văn phong (nói ↔ viết, thường ↔ kính ngữ) | Viết | – | AI hoặc đáp án mẫu |
| Viết email theo tình huống | Viết | – | AI |
| Nhập vai (họp, báo bug, xin dời deadline, đi nhậu) | Nói qua gõ | – | AI |

### 9.1 Quy tắc chấm tự động

Đặc tả đầy đủ từng dạng và test case chuẩn: `docs/specs.md` S4, `docs/test-cases/answer-checker.yaml`.


- Chuẩn hóa trước khi so: hiragana ↔ katakana, khoảng trắng, dấu câu toàn/nửa độ rộng.
- Gõ romaji trong ô âm đọc được tự đổi sang kana.
- Chấp nhận mọi âm đọc/cách viết hợp lệ của item.
- **Kanji → âm đọc:** mỗi kanji có các âm "đã dạy" (khai báo trong lesson). Gõ âm đã dạy → đúng. Gõ một âm hợp lệ khác của kanji nhưng chưa dạy → không tính sai, báo "đúng nhưng đang hỏi âm khác" và cho nhập lại. Gõ âm không thuộc kanji → sai.
- **Ngữ pháp điền chỗ trống:** mỗi câu hỏi có danh sách đáp án chấp nhận (`accepted`) khai báo sẵn. Đúng mẫu nhưng chia sai thể → "sai gần đúng".
- **Sai gần đúng** được nhận diện và gắn loại lỗi, ví dụ: thiếu âm đục, thiếu っ, sai trường âm, nhầm kanji dễ nhầm. Loại lỗi được ánh xạ về rule → dùng cho thống kê điểm yếu.
- Nghĩa tiếng Việt: so sánh sau khi chuẩn hóa (chữ thường, bỏ dấu câu); chấp nhận gõ không dấu, sai chính tả nhẹ và các nghĩa đồng nghĩa đã khai báo.
- **Tự sửa kết quả:** sau khi chấm, có phím "Tôi đúng" để ghi đè khi chấm tự động sai (chủ yếu với nghĩa tiếng Việt). Lần ghi đè được lưu lại để bổ sung đồng nghĩa vào nội dung.

### 9.2 Đọc & trình bày BrSE (Read-aloud)

Mô phỏng những lúc BrSE phải **nói một đoạn dài có chuẩn bị**: báo cáo tiến độ trong họp định kỳ, giải thích nguyên nhân bug, tự giới thiệu buổi kickoff, giải thích thay đổi spec.

| Cấp | Bài | Đánh giá |
|---|---|---|
| **1. Đọc to theo bản (音読)** | Hiện đoạn văn BrSE (có furigana tùy chọn) + giọng mẫu → Long đọc to | **Tự động:** so chữ nhận dạng được với bản gốc → % khớp, tô màu chỗ máy nghe sai (thường là chỗ phát âm chưa rõ); **tốc độ** so với giọng mẫu 1.0x; thời gian ngắt quá lâu. **Nghe lại:** phát bản ghi của Long xen kẽ giọng mẫu để tự so. **Nâng cao (tùy chọn):** điểm phát âm/độ trôi chảy/ngữ điệu từng từ qua dịch vụ chấm phát âm |
| **2. Đọc rồi trình bày lại** | Đọc thầm một tài liệu (mail đổi spec, báo cáo bug) trong thời gian giới hạn → ẩn tài liệu → (a) giải thích lại cho **khách hàng** bằng tiếng Nhật, hoặc (b) giải thích cho **team** bằng tiếng Việt | **AI** đọc bản nhận dạng: đủ ý chính chưa, có sai số liệu/ngày/tên chức năng không, văn phong đúng đối tượng chưa (kính ngữ với khách hàng) |
| **3. Trình bày theo tình huống** | Đề bài + dữ liệu (ví dụ: tiến độ 80%, 2 bug tồn, 1 rủi ro) → 1 phút chuẩn bị → nói 1–2 phút | **AI** chấm theo checklist: nói kết luận trước (結論から), có số liệu, có rủi ro + đề xuất, kính ngữ đúng, độ dài hợp lý |

Sau mỗi bài: câu đọc sai/nói lủng củng → đề xuất thêm vào hàng ôn (Shadowing hoặc thẻ phrase), Long xác nhận từng câu (specs S13). Lưu lịch sử điểm để thấy tiến bộ.

Giới hạn cần biết:
- Nhận dạng giọng nói có xu hướng "tự sửa" về câu hợp lý nhất, nên có thể bỏ sót lỗi phát âm nhẹ (trường âm, âm ngắt). Cấp 1 vì vậy luôn có bước **nghe lại bản ghi của mình**.
- Trọng âm (pitch accent) chỉ đánh giá được ở chế độ nâng cao, và kết quả với tiếng Nhật vẫn nên coi là tham khảo.

### 9.3 AI

- Dùng cho chấm câu tự do, nhập vai, giải thích lỗi, soạn nháp rule/câu ví dụ.
- Là tính năng tùy chọn, tắt được, có giới hạn số lượt/ngày để kiểm soát chi phí.
- Nội dung AI soạn phải được duyệt trước khi vào bộ nội dung chính.

---

## 10. Thống kê

- Tỉ lệ đúng theo **rule** (quan trọng nhất), theo kỹ năng, theo dạng câu hỏi, theo văn phong, theo track.
- **Độ phủ giáo trình** theo cấp: đã học / đã vững / tổng điểm ngữ pháp, kanji, từ vựng.
- Các chỉ số năng lực BrSE ở `docs/brse-competency.md` mục 8 (điểm thi thử, tốc độ đọc, nghe 1.0x…).
- Số thẻ đến hạn hôm nay/tuần tới, số item đã học theo cấp JLPT (ví dụ: N4 kanji 180/300).
- Danh sách "lỗi lặp lại": item/rule sai nhiều nhất 7 ngày qua.
- Chuỗi ngày học (streak) – có phần thưởng dễ thương, xem 10.1.

### 10.1 Phần thưởng streak (dễ thương nhưng vẫn là học)

Cách tính streak, nhận/dùng vé, kỳ nghỉ dài: `docs/specs.md` S3.


Chủ đề: **Long = 龍 (rồng)**. Mọi phần thưởng đều kèm một chút tiếng Nhật.

| Thành phần | Mô tả |
|---|---|
| **Ryū-chan** (りゅうちゃん) | Rồng con do Long thiết kế (nhân vật gốc; file ở `design/stickers/`). Lớn dần theo streak: trứng → nở (3) → mọc sừng (7) → mọc cánh (14) → biết bay (30) → rồng trưởng thành (100). Mất streak thì rồng ngủ, không chết, không "quay về trứng" |
| **Con dấu hanko 龍** | Mỗi ngày học xong được đóng một dấu vào thẻ tem tháng (kiểu thẻ tem ラジオ体操 của trẻ em Nhật) |
| **Thăng chức** | Cấp bậc theo streak cao nhất: 新入社員 (3) → 主任 (7) → 係長 (14) → 課長 (30) → 部長 (60) → 本部長 (80) → 社長 (100) → 会長 (365). Học luôn từ vựng chức danh công ty – BrSE cần biết |
| **Vé 有給休暇** | Cứ 7 ngày liên tục được 1 vé nghỉ phép (tối đa 3). Bỏ 1 ngày thì tự dùng vé, streak không mất. Chơi chữ văn hóa: xin nghỉ phép có lương ở Nhật |
| **Lời chúc theo văn phong** | Mỗi mốc Ryū-chan nói một câu có furigana + nghĩa + nhãn văn phong. Mốc thấp dùng văn nói đời thường; mốc cao chuyển dần sang kính ngữ, đôi khi kính ngữ "quá đà" để gây cười (「LongDN様、本日も誠にお疲れ様でございました」) |
| **Danh hiệu ẩn** | Mốc 100 ngày: danh hiệu 「イケメンBrSE」 (イケメン: tiếng lóng "trai đẹp" – văn phong `casual`), dành riêng cho LongDN đẹp trai 2k2 |

Quy tắc UX:
- Màn chúc mừng hiện **khi kết thúc phiên** hoặc trên Dashboard, **không chen giữa lúc đang ôn**.
- Hiệu ứng ≤ 2 giây, bấm bất kỳ phím nào để bỏ qua.
- Streak tính theo ngày học (04:00 giờ VN). "Học" = hoàn thành ít nhất một phiên review hoặc lesson (không tính chỉ mở app).
- Sticker dùng bộ ảnh của Long trong `design/stickers/` (WebP/PNG nền trong suốt). Vé, cấp bậc, danh hiệu là component vẽ bằng code theo style của bộ ảnh (xem README trong thư mục đó).

---

## 11. Màn hình chính (đầu vào cho thiết kế UI)

| Màn hình | Nội dung chính |
|---|---|
| Dashboard | Số review đến hạn, số lesson mới, nút bắt đầu, **bài test đến hạn** (nếu có), ô "Mẹo hôm nay", 3 mẹo yếu nhất, tiến độ theo cấp (vững/đã học/tổng), câu chuyện văn hóa, streak |
| Test (kiểm tra định kỳ) | Một câu/màn, 4 lựa chọn (phím 1–4), đồng hồ, đánh dấu xem lại; màn kết quả: điểm từng phần so với điểm sàn/điểm đỗ, xu hướng, câu sai + giải thích |
| Speaking | Chọn kịch bản → nút giữ để nói (hoặc phím Space) → hiện chữ đã nhận dạng (sửa được) → AI trả lời có giọng đọc → kết thúc buổi: bảng nhận xét + nút "Thêm câu sai vào hàng ôn" |
| Shadowing | Câu tiếng Nhật + furigana, nút nghe (chỉnh tốc độ), 3 nút tự đánh giá |
| Read-aloud | Đoạn văn / đề bài, đồng hồ chuẩn bị & nói, nút ghi âm; màn kết quả: văn bản tô màu chỗ sai, tốc độ, điểm/nhận xét, nút nghe lại bản ghi xen kẽ giọng mẫu, biểu đồ tiến bộ |
| Culture (Văn hóa công sở) | Danh sách câu chuyện theo chủ đề; màn đọc truyện → bài học → câu nói mẫu (có nút nghe) → quiz |
| Lesson | Thẻ rule → lần lượt item (chữ to, âm đọc, nghĩa, ví dụ, audio) → quiz xác nhận |
| Review | Một câu hỏi/màn hình, ô gõ lớn ở giữa, phản hồi đúng/sai ngay, hiện rule liên quan |
| Item detail | Kanji/từ/ngữ pháp: âm đọc, nghĩa, rule liên quan, item dễ nhầm, câu ví dụ, lịch sử ôn |
| Rule detail | Giải thích, ví dụ, ngoại lệ, danh sách item thuộc rule, tỉ lệ đúng |
| Listening | Trình phát (tốc độ), ô gõ chép chính tả, so sánh khác biệt |
| Mining | Ô dán văn bản → danh sách từ đã tách, đánh dấu biết/chưa biết → thêm vào hàng đợi |
| Practice | Bộ lọc (rule, cấp, track, dạng câu), ôn thêm ngoài lịch |
| Stats | Biểu đồ theo rule/kỹ năng/cấp |
| Settings | Số thẻ mới/ngày, ngưỡng mở khóa, bật/tắt AI, giọng đọc, sao lưu/khôi phục dữ liệu |

Giao diện chi tiết (màu, font, wireframe, chuyển động, hiệu năng): `docs/design.md`.

UX bắt buộc:
- Dùng hoàn toàn bằng bàn phím (Enter để nộp, phím tắt để nghe lại, bỏ qua, xem rule).
- Ô trả lời tự nhận chế độ: ô âm đọc → đổi romaji sang kana; ô kanji → dùng IME của hệ điều hành.
- Giao diện tối giản, chữ Nhật to, rõ; có dark mode.
- Dùng được trên màn hình điện thoại (responsive).

---

## 12. Lộ trình học (dự kiến)

| Chặng | Nội dung | Track |
|---|---|---|
| 1a – N5 | Bảng quy tắc Hán Việt → On, bộ thủ cơ bản, đọc đặc biệt (số đếm, ngày tháng), ngữ pháp nền | jlpt + life |
| 1b – N4 | Phần chỉ âm, biến âm, okurigana, thể động từ, cặp ngữ pháp dễ nhầm đầu tiên | jlpt + life |
| 1c – N3 | Kanji dễ nhầm, đồng âm, từ ghép; bắt đầu email mẫu, 報連相, kính ngữ cơ bản, từ IT; câu chuyện văn hóa công sở (đọc bằng tiếng Việt được ngay từ N5, câu nói mẫu khó dần theo cấp) | jlpt + brse + life |
| 2 – N2 | Đọc spec, họp, tình huống khó với khách hàng, nghe tốc độ thật | brse + jlpt |

**Học theo bài (chốt 2026-12-03).** Mỗi cấp chia thành các **bài** theo thứ tự ngữ pháp – tham khảo thứ tự bài của Minna no Nihongo (N5–N4) và Shinkanzen (N3–N2), **nội dung tự soạn** (không chép giáo trình – mục 13). Một bài gồm: 2–4 mẫu ngữ pháp + từ vựng và kanji dùng trong bài + các mẹo liên quan (mẹo dạy trước, item áp dụng sau). Từ/câu BrSE và câu chuyện văn hóa được xếp xen vào bài phù hợp với cấp. Dashboard luôn cho biết đang ở bài nào / tổng số bài và nhịp học so với kế hoạch tuần.

Lịch thi JLPT: tháng 7 và tháng 12 hằng năm.

**Mục tiêu đã chốt (2026-12-03): thi N3 tháng 12/2027**, học 1–2 tiếng/ngày; kế hoạch tính theo **60 phút/ngày** để ngày bận vẫn theo kịp, ngày có 2 tiếng thì đi trước. Mốc dự kiến (app tự so tiến độ thật với các mốc này và chỉnh lịch tuần):

| Đến hết | Xong | Ghi chú |
|---|---|---|
| 02/2027 | N5 (ôn lại có hệ thống – Long đã ở mức N5–N4) | |
| 06/2027 | N4 | Tùy chọn: thi N4 tháng 7/2027 làm mốc kiểm tra |
| 10/2027 | N3 + từ/câu BrSE cơ bản | |
| 11–12/2027 | Thi thử N3 đầy đủ mỗi tuần (mục 8.1b), ôn chỗ yếu | |

Ước lượng tải: N5 → N3 cộng dồn khoảng 600+ kanji và 3.000+ từ → trung bình ~10 item mới/ngày (~20–25 thẻ mới) – vừa với giới hạn thẻ mới/ngày mặc định và 60 phút/ngày. Con số chính xác tính lại khi có danh sách bài của từng cấp.

---

## 13. Nguồn dữ liệu

| Dữ liệu | Nguồn | License (kiểm tra lại trước khi dùng) |
|---|---|---|
| Từ điển | JMdict (qua bản JSON jmdict-simplified) | CC BY-SA – phải ghi nguồn EDRDG |
| Kanji | KANJIDIC2 | CC BY-SA – EDRDG |
| Thành phần kanji | KRADFILE/RADKFILE | EDRDG |
| Hán Việt | Unihan (trường kVietnamese) + tự rà soát. **Lưu ý:** Unihan ghi âm Việt theo chữ phồn thể, nhiều kanji Nhật là chữ giản lược kiểu Nhật (学/學, 読/讀, 気/氣, 会/會, 国/國) → phải tra qua bảng biến thể (Unihan variants) mới ra âm Hán Việt | Unicode License |
| Nghĩa tiếng Việt | **JMdict không có tiếng Việt.** Phải tự tạo: AI dịch hàng loạt từ nghĩa tiếng Anh → Long duyệt → lưu vào `content/overrides/` | Của Long |
| Câu ví dụ | Tatoeba (lọc lại, corpus có câu sai/không tự nhiên) + tự soạn | CC BY 2.0 FR (một phần CC0); audio có license riêng từng người thu |
| Danh sách JLPT | **Đề xuất:** danh sách của Jonathan Waller (tanos.co.uk), dùng bản đã chuyển sang JSON/CSV: `github.com/Bluskyo/JLPT_Vocabulary` (có cả kanji theo cấp). Bản dự phòng: `github.com/jamsinclair/open-anki-jlpt-decks` (CSV từng cấp). Lưu ý danh sách tanos **không cộng dồn** (N3 không chứa từ N4/N5) | CC BY – ghi nguồn Jonathan Waller |
| Trọng âm (pitch accent) | Kanjium (`github.com/mifunetoshiro/kanjium`) – tùy chọn, dùng khi làm bài nghe | CC BY-SA 4.0 |
| Danh sách ngữ pháp | Wikibooks "JLPT Guide" làm khung danh sách điểm ngữ pháp; giải thích + câu ví dụ tự soạn (AI nháp) | CC BY-SA |
| Audio câu ví dụ | Web Speech API; về sau sinh file bằng VOICEVOX chạy local | VOICEVOX: miễn phí, phải ghi `VOICEVOX:<tên giọng>`, xem thêm điều khoản từng giọng |
| Rule, phrase BrSE | Tự soạn (có AI hỗ trợ) | Của Long |

App phải có trang "Nguồn dữ liệu" ghi rõ các nguồn trên.

**Chỉ dùng để tham khảo, KHÔNG import vào `content/` hay `content.db`** (có bản quyền):
- Đề mẫu JLPT chính thức (jlpt.jp – có PDF đề, MP3 nghe, script): dùng để luyện thi thử và để thiết kế đúng dạng câu hỏi.
- NHK NEWS WEB EASY (có audio): đọc/nghe hằng ngày, dán vào màn Mining.
- Danh sách/giải thích ngữ pháp của JLPT Sensei, Bunpro; dữ liệu từ điển Mazii, JDict…; giáo trình (Minna no Nihongo, Shinkanzen…).
- **Email, ticket, spec của khách hàng:** chỉ được nằm trong `user.db` (màn Mining). Tuyệt đối không đưa vào `content/`, file YAML hay commit lên GitHub – đây là tài liệu bảo mật của dự án.

Repo GitHub nên để **private**.

---

## 14. Câu hỏi còn mở

Đã chốt:
- [x] Shadowing: có · Khung giáo trình: Minna (N5–N4), Shinkanzen (N3–N2) · Luyện nói: AI chính + người thật định kỳ (2026-12-01)
- [x] Nghĩa tiếng Việt: AI dịch nháp rồi duyệt dần; chưa duyệt thì từ **vẫn học được**, hiển thị nghĩa tiếng Anh, thẻ nghĩa chọn đáp án tiếng Anh (2026-12-03, specs S8.2)
- [x] Giới hạn học mới tính theo **thẻ**/ngày (2026-12-03, specs S5.1) · Test sai → chỉ thẻ tương ứng dạng câu đến hạn (2026-12-03, specs S10.1)
- [x] Mục tiêu thi: **N3 tháng 12/2027**. Thời gian học: **1–2 tiếng/ngày**; lộ trình tính theo **60 phút/ngày** (ngày học được 2 tiếng thì đi trước kế hoạch) – mục 12 (2026-12-03)
- [x] Lộ trình **theo bài** (ngữ pháp là xương sống, mẹo là lớp phủ) – mục 12 (2026-12-03)
- [x] **Giữ nguyên toàn bộ phạm vi** của file này, gồm mọi tính năng BrSE (議事録, template, Mining, văn hóa công sở), AI, Telegram và streak đầy đủ. App chưa đủ thì sắp lại **thứ tự** làm, không cắt tính năng (2026-12-03)

Còn mở – không câu nào chặn M1 (scaffold). Câu có **mặc định** thì cứ làm theo mặc định cho tới khi Long đổi.

- [ ] Ngân sách AI hằng tháng? **Mặc định:** `AI_ENABLED=false` khi dev, bật khi cần; `AI_DAILY_LIMIT=50`.
- [ ] Đồng bộ dữ liệu khi ra ngoài (không cùng Wi-Fi)? **Mặc định:** chưa làm.
- [ ] Danh sách JLPT. **Mặc định:** tanos (bản JSON Bluskyo/JLPT_Vocabulary, CC BY) – xem mục 13. Cần trước M2.
- [ ] Màn "duyệt nội dung" trong app thay vì sửa YAML tay? **Mặc định:** sửa YAML ở M2, cân nhắc lại sau khi soạn được ~50 rule.
