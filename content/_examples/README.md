# Mẫu nội dung

Mỗi file trong thư mục này là **mẫu định dạng** cho một loại nội dung. Script build **bỏ qua mọi thư mục bắt đầu bằng `_`**, nên mẫu không lẫn vào dữ liệu học.

Khi viết zod schema ở `packages/shared/schemas/content`, mọi file ở đây phải **validate được**. Đây cũng là fixture cho test của `validate-content` và `build-content`.

| File | Loại | Đặt thật ở |
|---|---|---|
| `rules.yaml` | rule (mẹo) | `content/rules/*.yaml` |
| `kanji-overrides.yaml` | bổ sung cho kanji import (Hán Việt, nghĩa tiếng Việt, âm đã dạy) | `content/overrides/kanji/*.yaml` |
| `vocab-overrides.yaml` | nghĩa tiếng Việt cho từ JMdict | `content/overrides/meanings-vi/*.yaml` |
| `grammar.yaml` | ngữ pháp + câu hỏi điền chỗ trống | `content/grammar/<cấp>.yaml` |
| `phrases.yaml` | cụm câu BrSE / đời sống | `content/phrases/*.yaml` |
| `culture.yaml` | câu chuyện văn hóa công sở | `content/culture/*.yaml` |
| `templates.yaml` | mẫu tài liệu BrSE | `content/templates/*.yaml` |
| `passages.yaml` | đọc hiểu / hội thoại nghe | `content/passages/*.yaml` |
| `exercises.yaml` | đề luyện viết: chuyển văn phong, email, nhập vai | `content/exercises/*.yaml` |
| `questions.yaml` | câu hỏi dạng JLPT cần duyệt (文脈規定, 言い換え, 用法, 文法, ★, 文章の文法, 聴解) | `content/questions/<cấp>-<phần>.yaml` |
| `syllabus-n5.yaml` | checklist giáo trình một cấp | `content/syllabus/n5.yaml` |
| `migration.yaml` | đổi ID có lịch sử ôn | `content/migrations/YYYYMMDD-<tên>.yaml` |

Quy tắc chung (chi tiết: `docs/specs.md` S6, `CLAUDE.md` mục "Dữ liệu tiếng Nhật"):
- Trường `reviewed`: `true` = Long đã duyệt. Nội dung tự soạn `reviewed: false` không vào Lesson/Review/Test. Override cho item import (`kanji-overrides`, `vocab-overrides`) `reviewed: false` thì **bị bỏ qua**, item vẫn học được bằng dữ liệu import (specs.md S8.2).
- Rule có thể có `match` (bộ lọc thành viên từ dữ liệu import – specs.md S17) và ví dụ từ vựng dạng `{ form, reading, note }`.
- Câu hỏi ngữ pháp có thể có `contrastWith: "g:<slug>"` → dùng cho thẻ `grammar-contrast` (specs.md S4.4, S5). Phrase có thể có `accepted: [...]` (biến thể tự nhiên cùng văn phong) cho `phrase-recall`.
- Trường `source`: `own` (Long tự viết), `ai-draft` (AI nháp), `tatoeba:<id>`, `import` (sinh từ JMdict/KANJIDIC2).
- **Từ vựng không tham chiếu bằng `ent_seq` viết tay.** Override từ vựng dùng cặp `form` + `reading`; build tự tra ra `ent_seq`. Tra ra 0 hoặc > 1 entry → build lỗi – trừ khi `form` + `reading` trùng một từ trong `content/lists/` (theo cách viết của danh sách hoặc cách viết trên thẻ): khi đó override gắn vào đúng entry mà từ đó đã được chọn (từ kana như はい, もう khớp nhiều entry).
- Kanji tham chiếu bằng chính ký tự (`k:晴`).
- Mẫu có thể trỏ tới ID không có trong thư mục mẫu (ví dụ `r:cushion-words`). Với mẫu chỉ kiểm tra **schema**; kiểm tra tham chiếu chéo chỉ chạy trên nội dung thật.
