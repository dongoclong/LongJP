# Kiến trúc kỹ thuật

> Đọc `docs/business.md` trước. File này trả lời "làm bằng gì, đặt ở đâu, vì sao".
> Thay đổi quyết định lớn → thêm mục vào phần ADR ở cuối file, không sửa im lặng.

Cập nhật lần cuối: 2026-12-03

---

## 1. Ràng buộc

- **Một người dùng** (Long). Phát triển **local** trên macOS (code phải chạy được cả trên Windows). Bản dùng hằng ngày chạy trên **một máy ảo Linux riêng** (Azure for Students – ADR 011, Long chốt 2026-12-20) để dùng được khi Mac tắt; không dịch vụ trả phí nào khác.
- CI/build chạy trên **GitHub Actions** (lint, test, build, đóng gói nội dung).
- Dùng được trên điện thoại khi cùng mạng Wi-Fi với máy tính.
- Code phải đủ rõ để một session/account khác đọc docs là code tiếp được.

---

## 2. Tech stack

| Lớp | Chọn | Lý do |
|---|---|---|
| Ngôn ngữ | **TypeScript** (toàn bộ FE + BE) | Dùng chung type/schema giữa FE và BE; hệ sinh thái xử lý tiếng Nhật mạnh nhất nằm ở JS |
| Monorepo | **pnpm workspaces** | Nhẹ, nhanh, không cần thêm Turborepo/Nx ở quy mô này |
| Frontend | **React + Vite** | Dev server nhanh, build tĩnh đơn giản |
| Routing FE | **React Router** (library mode) | Phổ biến, đủ dùng |
| Data fetching FE | **TanStack Query** | Cache, loading/error state, invalidate sau khi trả lời review |
| State UI | **Zustand** (chỉ khi cần) | Trạng thái phiên review/lesson; không dùng cho dữ liệu server |
| UI | **Tailwind CSS + shadcn/ui** | Component copy vào repo, tự sửa được, miễn phí |
| Nhập kana | **wanakana** | Đổi romaji → kana trong ô âm đọc, so sánh hiragana/katakana |
| Backend | **Node.js + Hono** (`@hono/node-server`) | Nhẹ, type-safe, cú pháp gần với minimal API của .NET |
| Validate | **zod** (+ `@hono/zod-validator`) | Một schema dùng cho validate request, content YAML và type |
| ORM | **Drizzle ORM** + **better-sqlite3** | Schema bằng TS, migration rõ ràng, query gần SQL |
| Database | **SQLite** (2 file) | Xem mục 4 |
| SRS | **ts-fsrs** | Bản triển khai FSRS chính thức của cộng đồng Open Spaced Repetition |
| Tách từ | **kuromoji** (server) | Tách câu, lấy âm đọc cho furigana và mining |
| Đọc tiếng Nhật | **Web Speech API** (trình duyệt) | Miễn phí, macOS có sẵn giọng tiếng Nhật (Kyoko, Otoya); Windows/Edge cũng có. Có thể nâng cấp sau (mục 7) |
| AI | **Anthropic API** (`@anthropic-ai/sdk`), sau interface | Tùy chọn, tắt được, giới hạn lượt/ngày |
| Telegram bot | **grammY** (chạy trong tiến trình `apps/api`, long polling) | Thư viện bot Telegram cho TypeScript; long polling không cần URL công khai hay mở port |
| Lịch thông báo | Bộ hẹn giờ trong `apps/api` (kiểm tra mỗi phút theo giờ ngày học) | Không cần thêm dịch vụ; chạy cùng server |
| Lint/format | **Biome** | Một công cụ thay ESLint + Prettier, chạy nhanh |
| Test | **Vitest**; **Playwright** cho e2e (từ M4) | |
| CI | **GitHub Actions** | |

Phiên bản: dùng Node.js bản LTS hiện hành, ghim trong `.nvmrc` và trường `engines` của `package.json` khi scaffold. Các package ghim qua `pnpm-lock.yaml`.

---

## 3. Cấu trúc thư mục

```
nihongo-app/
├─ CLAUDE.md                  # Điểm vào cho mọi session/account – đọc đầu tiên
├─ HANDOFF.md                 # Trạng thái làm việc hiện tại – bàn giao giữa session/account
├─ docs/
│  ├─ business.md             # Nghiệp vụ (nguồn sự thật)
│  ├─ brse-competency.md      # Vì sao có từng tính năng (G1–G10)
│  ├─ specs.md                # Hành vi chi tiết S1–S15
│  ├─ test-cases/             # Đáp án chuẩn (golden)
│  ├─ architecture.md         # File này
│  ├─ design.md               # Giao diện
│  ├─ roadmap.md              # Milestone + trạng thái hiện tại
│  └─ research/               # Khảo sát app khác (chỉ tham khảo)
├─ design/stickers/           # Sticker Ryū-chan (thiết kế của Long – không sửa)
├─ .claude/
│  ├─ settings.json           # Hook SessionStart in HANDOFF + git status
│  ├─ hooks/                  # Script hook (Node, chạy được macOS + Windows)
│  └─ skills/
│     ├─ frontend-dev/SKILL.md   # Quy ước code FE
│     └─ backend-dev/SKILL.md    # Quy ước code BE, DB, content pipeline
├─ apps/
│  ├─ web/                    # React + Vite
│  └─ api/                    # Hono server + Telegram bot (src/bot); ở production phục vụ luôn file build của web
├─ packages/
│  ├─ shared/                 # Type, zod schema, hằng số, answer-checker (hàm thuần)
│  └─ db/                     # Drizzle schema, migration user.db, content-sql/schema.sql
├─ content/                   # Nội dung tự soạn (YAML) – có version qua git
│  ├─ _examples/              # Mẫu định dạng (build bỏ qua thư mục `_*`)
│  ├─ rules/                  # Mẹo, mỗi file một nhóm rule
│  ├─ grammar/                # Ngữ pháp theo cấp (nội dung + câu hỏi điền chỗ trống)
│  ├─ syllabus/               # Checklist bắt buộc từng cấp = mẫu số độ phủ (specs S9)
│  ├─ questions/              # Câu hỏi test cần duyệt (specs S10)
│  ├─ phrases/                # Câu BrSE / đời sống
│  ├─ culture/                # Câu chuyện văn hóa công sở (đã ẩn danh)
│  ├─ passages/               # Đọc hiểu / hội thoại nghe
│  ├─ templates/              # Mẫu tài liệu BrSE
│  ├─ lists/                  # Danh sách kanji/từ theo cấp JLPT
│  ├─ overrides/              # kanji/, meanings-vi/, han-viet.yaml – sửa tay dữ liệu import
│  ├─ migrations/             # Đổi/gộp ID có lịch sử ôn (specs S6)
│  ├─ ids.snapshot.txt        # Danh sách ID lần build trước (chỉ cập nhật bằng --accept-ids)
│  └─ sources.lock.json       # Version nguồn đã tải
├─ scripts/
│  ├─ download-sources.ts     # Tải JMdict/KANJIDIC2… về .cache/sources
│  ├─ validate-content.ts     # Kiểm tra YAML bằng zod
│  ├─ build-content.ts        # Sinh data/content.db
│  └─ backup-user-db.ts
├─ data/                      # (gitignore) content.db, user.db
├─ .cache/                    # (gitignore) file nguồn đã tải
└─ .github/workflows/
   ├─ ci.yml
   └─ release.yml
```

Quy tắc phụ thuộc: `apps/*` được import `packages/*`; `packages/shared` không import gì trong repo; `apps/web` **không** import `packages/db`.

---

## 4. Database

### 4.1 Vì sao SQLite

- Một người dùng, chạy local → không cần server DB, không tốn tiền, không cần Docker.
- Toàn bộ dữ liệu là một file → sao lưu = copy file (bỏ vào iCloud Drive/Google Drive là xong).
- Đủ nhanh cho từ điển hàng trăm nghìn dòng, có FTS5 để tìm kiếm.
- Drizzle hỗ trợ cả Postgres/libSQL → nếu sau này cần đồng bộ nhiều thiết bị hoặc nhiều người dùng thì chuyển được mà không viết lại tầng truy vấn.

Đã cân nhắc và **không chọn**:
- **IndexedDB trong trình duyệt** (kiểu Forgua): mất dữ liệu khi xóa dữ liệu trình duyệt, khó xử lý từ điển lớn, khó backup.
- **Postgres/MongoDB**: phải chạy server/Docker, thừa cho một người dùng.

### 4.2 Hai file DB

| File | Chứa | Tính chất |
|---|---|---|
| `data/content.db` | Kanji, từ, ngữ pháp, câu, phrase, rule, quan hệ, từ điển đầy đủ | **Chỉ đọc**, sinh lại được bất cứ lúc nào bằng `pnpm content:build` hoặc tải từ GitHub Release. Không có migration – build lại từ đầu |
| `data/user.db` | Tiến độ học, lịch FSRS, lịch sử trả lời, mining, cài đặt | **Quý giá**, phải sao lưu. Có migration (drizzle-kit), migration được commit vào git |

Tách như vậy để sửa/bổ sung nội dung thoải mái mà không đụng tới tiến độ học.

### 4.3 ID ổn định (bắt buộc)

`user.db` tham chiếu tới item trong `content.db` bằng ID dạng chuỗi **không đổi giữa các lần build**:

| Loại | Định dạng ID | Ví dụ |
|---|---|---|
| radical | `rad:<ký tự>` | `rad:氵` |
| kanji | `k:<ký tự>` | `k:晴` |
| vocab | `v:<JMdict ent_seq>` (từ tự thêm: `v:x-<slug>`) | `v:1584440` |
| grammar | `g:<slug>` | `g:te-iru` |
| sentence | `s:<nguồn>:<id>` | `s:tatoeba:12345`, `s:own:meeting-001` |
| phrase | `p:<slug>` | `p:otesuu-desu-ga` |
| rule | `r:<slug>` | `r:han-viet-nh-to-ei` |
| culture | `c:<slug>` | `c:bad-news-early` |
| passage | `rd:<slug>` | `rd:n4-spec-change-mail` |
| template | `t:<slug>` | `t:gijiroku` |
| item cá nhân (`user.db`, specs S13) | `u:<uuid>` | `u:3f2a…` |
| câu hỏi trong YAML | `<itemId>#q<n>` | `g:te-iru#q1` |
| card | `<itemId>#<cardType>` (card type đầy đủ – specs S5) | `k:晴#kanji-reading` |

Không bao giờ dùng ID tự tăng của SQLite cho nội dung. Đổi slug = phải viết script chuyển đổi cho `user.db`.

### 4.4 Schema `content.db` (phác thảo)

- `items` – cột chung: `id`, `type`, `jlpt_level`, `tracks` (JSON), `register`, `skills` (JSON), `tags` (JSON), `sort_key`
- `radicals` – `item_id`, `char`, `name_vi`, `meaning_vi`, `variants`
- `kanji` – `item_id`, `char`, `on_readings`, `kun_readings`, `han_viet`, `meanings_vi`, `meanings_en`, `stroke_count`, `components`
- `vocab` – `item_id`, `forms` (cách viết), `readings`, `meanings_vi`, `meanings_en`, `pos`, `frequency_rank`
- `grammar` – `item_id`, `pattern`, `structure`, `explanation_vi`, `notes`, `syllabus_order`
- `passages` – `item_id`, `kind` (`reading` | `dialogue`), `ja`, `vi`, `speakers` (JSON, cho hội thoại nhiều giọng), `lines` (JSON `{speaker, ja}` từng câu của hội thoại), `questions` (JSON), `char_count`, `audio_key`
- `templates` – `item_id`, `doc_type`, `structure` (JSON: các phần bắt buộc), `phrase_ids` (JSON), `example_ja`, `checklist` (JSON: tiêu chí AI chấm)
- `syllabus` – `jlpt_level`, `item_id`, `order` – checklist bắt buộc từng cấp, dùng tính độ phủ
- `sentences` – `item_id`, `ja`, `reading`, `vi`, `en`, `audio_key`. Câu Tatoeba (`s:tatoeba:<id>`) không phải item học, không có dòng trong `items` (specs S10.2)
- `kanji_ref` – `char`, `on_readings`, `kun_readings`, `components` (KRADFILE), `stroke_count`, `frequency`: ~2500 kanji thông dụng + mọi kanji học được, nguồn nhiễu 表記 (specs S10.2)
- `sentence_words` – `sentence_id`, `item_id` (từ vựng), `start`, `length` (vị trí từ đích trong câu để gạch chân), `checked` (dấu `~` của chỉ mục Tatoeba), `rank` (thứ tự ưu tiên trong các câu của từ)
- `phrases` – `item_id`, `ja`, `vi`, `situation`, `alt_registers` (JSON: các bản ở văn phong khác)
- `rules` – `item_id`, `rule_type`, `title`, `explanation_vi`, `examples` (JSON), `exceptions` (JSON)
- `culture_stories` – `item_id`, `topic`, `title`, `story_vi`, `dialogue` (JSON: câu thoại ja + vi), `lesson_vi`, `dos` (JSON), `donts` (JSON), `phrase_ids` (JSON), `quiz` (JSON: tình huống, lựa chọn, đáp án, giải thích)
- `item_links` – `from_id`, `to_id`, `kind` (`requires` | `confusable` | `example_of` | `related`)
- `rule_items` – `rule_id`, `item_id`, `note`
- `grammar_questions` – `id`, `grammar_id`, `sentence_with_blank`, `accepted` (JSON), `vi`, `register`
- `dict_entries` – toàn bộ JMdict, dùng cho tra cứu và mining (không phải item học)
- `dict_forms` – `entry_id`, `text` (mỗi cách viết/đọc một dòng, có index) – để tra chính xác và theo tiền tố

**Tìm kiếm tiếng Nhật:** tokenizer mặc định của FTS5 (`unicode61`) không tách được tiếng Nhật (không có dấu cách) → tìm sẽ không ra. Dùng FTS5 với tokenizer `trigram` cho truy vấn ≥ 3 ký tự; truy vấn 1–2 ký tự (rất hay gặp: tra một kanji, từ 2 chữ) tra trên `dict_forms` bằng so sánh bằng / `LIKE 'x%'` có index. Truy vấn romaji → đổi sang kana trước khi tra.

### 4.5 Schema `user.db` (phác thảo)

- `item_progress` – `item_id`, `status` (`locked` | `available` | `learning` | `learned` – nghĩa ở specs S1.4), `unlocked_at`, `unlocked_reason` (`auto` | `manual`), `learned_at`
  → đây là chỗ trả lời "đã học / chưa học".
- `user_items` – `item_id`, `origin` (`mining` | `speaking` | `read-aloud` | `real-talk` | `manual`), `data` (JSON: câu, câu sửa, tình huống, nhãn "AI gợi ý"), `created_at` – item chỉ của Long, không nằm trong `content/` (specs S8.3, S13)
- `cards` – `id`, `item_id`, `card_type`, các trường FSRS (`due`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `learning_steps`, `reps`, `lapses`, `state`, `last_review`), `suspended`, `created_at`
- `review_logs` – `id`, `card_id`, `mode` (`lesson` | `review` | `practice`), `answer_text`, `result` (`correct` | `near` | `wrong`; `other` không ghi log), `error_type` (specs S4.6), `rule_ids` (JSON – chỉ rule của item; rule theo `error_type` suy ra lúc thống kê), `rating`, `overridden` (bấm "Tôi đúng"), `duration_ms`, `reviewed_at`, ảnh chụp trạng thái FSRS trước khi ôn
  → nguồn cho mọi thống kê; không bao giờ xóa.
- `tests` – `id`, `kind` (`session_quiz` | `kanji` | `mini_mock` | `full_mock`), `jlpt_level`, `started_at`, `finished_at`, `score_json` (điểm từng phần, điểm ước tính)
- `test_answers` – `test_id`, `item_id`, `question_type` (漢字読み, 表記, 文脈規定…), `choice`, `is_correct`, `flagged`, `rule_ids` (JSON), `duration_ms`
- `streak` – `study_day`, `completed` (bool), `used_leave_ticket` (bool), `vacation` (bool); ngoài ra `settings` giữ `current_streak`, `best_streak`, `leave_tickets`, `last_settled_day`, `vacation_range`, `titles` (specs.md S3)
- `speaking_sessions` – `id`, `scenario`, `transcript` (JSON lượt nói), `review_json` (nhận xét AI), `started_at`
- `read_aloud_attempts` – `id`, `passage_id`, `level` (1–3), `transcript`, `match_ratio`, `speed_ratio`, `ai_review_json`, `recording_file`, `created_at`
- `shadowing_logs` – `item_id`, `self_rating`, `created_at`
- `real_talk_logs` – `id`, `date`, `context`, `missed_phrases` (JSON), `notes`
- `mining_entries` – `id`, `source_label`, `source_text`, `surface`, `lemma`, `sentence`, `status`, `created_at`
- `notifications` – `id`, `kind` (`morning` | `streak_warning` | `streak_settled` | `tip` | `milestone` | `test_result`), `study_day`, `sent_at`, `channel` (`telegram`) – chống gửi trùng
- `bot_sessions` – `chat_id`, `mode` (`review` | `quiz` | `chat`), `queue` (JSON card id), `current`, `updated_at`
- `settings` – `key`, `value` (JSON)
- `ai_usage` – `date`, `requests`, `input_tokens`, `output_tokens`
- `exercise_cards` – `exercise_id`, các trường FSRS, `created_at` – lịch riêng của đề luyện viết/nhập vai (specs S16 phần 2), không nằm trong `cards`
- `exercise_attempts` – `id`, `exercise_id`, `kind`, `mode` (`ai` | `self`), `status` (`open` | `retry` | `done`), `answer`, `retry_answer`, `turns` (JSON hội thoại nhập vai), `verdict`, `ai_result` (JSON), `self_rating`, `rating`, `created_at`, `graded_at`
- `reading_cards` – `passage_id`, các trường FSRS, `created_at` – lịch riêng của bài Đọc hiểu (specs S18 G2)
- `reading_attempts` – `id`, `passage_id`, `answers` (JSON chỉ số đã chọn), `correct`, `total`, `seconds`, `char_count`, `cpm`, `rating`, `created_at`

Ảnh hưởng tới lịch FSRS:
- `lesson`, `review` → cập nhật FSRS.
- `practice` → không cập nhật (vẫn ghi `review_logs`).
- Bài kiểm tra (`tests`) → câu **đúng không đổi** lịch; câu **sai** đặt `due = now` cho **thẻ tương ứng dạng câu** (bảng ở specs S10.1), không chấm rating, để FSRS chấm ở lần ôn tiếp theo.

### 4.6 Sao lưu

- `pnpm db:backup` dùng API backup của SQLite (an toàn khi app đang chạy), ghi file có timestamp vào `BACKUP_DIR` (đặt vào thư mục iCloud Drive/Google Drive).
- Settings có nút "Sao lưu ngay" và "Khôi phục".
- `user.db` **không bao giờ** commit vào git.

---

## 5. Content pipeline

```
.cache/sources/ (JMdict, KANJIDIC2, KRADFILE, Unihan, Tatoeba)   content/*.yaml (tự soạn)
                 │                                                        │
                 └──────────────► scripts/build-content.ts ◄──────────────┘
                                         │  (validate bằng zod, gắn ID ổn định,
                                         │   lọc theo lists/, áp overrides/)
                                         ▼
                                  data/content.db
```

- `pnpm content:download` – tải nguồn về `.cache/sources` (gitignore). Ghi version nguồn vào `content/sources.lock.json`. Nguồn Tatoeba (`jpn_indices`, `jpn_sentences`) là **rolling** (xuất bản lại hằng tuần, URL không đổi): có file trong cache thì dùng file đó; `--refresh-rolling` (hoặc `--update`) tải lại; sha256 + ngày tải ghi vào lock chỉ để biết đang build từ bản nào (ADR 010).
- `pnpm content:validate` – kiểm tra toàn bộ YAML; lỗi thì CI đỏ.
- `pnpm content:build` – sinh `data/content.db` từ đầu. Bỏ qua mọi thư mục bắt đầu bằng `_` (ví dụ `content/_examples/`). Cổng `reviewed` theo specs S8.2: nội dung tự soạn chưa duyệt không vào hàng học; item import vẫn học được, override chưa duyệt bị bỏ qua.
- Build lưu cấp JLPT cho mọi từ có trong danh sách N5–N1 (không chỉ N5–N3), để từ thêm từ Mining (specs S8.3) hiển thị đúng cấp.
- Đổi/xóa ID có lịch sử ôn: `content/migrations/*.yaml` hoặc `deprecated: true` (specs.md S6).
- Nghĩa tiếng Việt: JMdict không có tiếng Việt → lấy từ `content/overrides/meanings-vi/*.yaml` (AI dịch nháp từ nghĩa tiếng Anh bằng `scripts/draft-vi-meanings.ts` – Gemini hoặc Anthropic, ADR 012 – Long duyệt, đánh `reviewed: true`). Thiếu thì hiển thị nghĩa tiếng Anh và card "gõ nghĩa" chuyển sang dạng chọn đáp án.
- Hán Việt: import từ Unihan `kVietnamese`. Kanji không có giá trị trực tiếp → tra biến thể phồn thể qua `kTraditionalVariant` / `kSemanticVariant` / `kZVariant` rồi lấy âm của chữ đó (tra cả hai chiều). Vẫn thiếu → trường `vietnam` của KANJIDIC2, xếp **cuối** vì có lẫn âm Nôm. Nguồn của từng kanji ghi trong báo cáo build. Sửa tay trong `content/overrides/han-viet.yaml`. Build in báo cáo số kanji còn thiếu Hán Việt.
- Tạo bảng cho `content.db`: dùng drizzle-kit **generate** từ `content-schema.ts` ra một file SQL (`packages/db/content-sql/schema.sql`, commit), script build chạy file đó trên DB trống. Không dùng migration tăng dần cho content.
- JMdict thỉnh thoảng gộp/xóa entry → `ent_seq` cũ có thể biến mất. Build so với danh sách ID của lần build trước (`content/ids.snapshot.txt`, commit) và **báo lỗi** nếu có ID biến mất; card ở `user.db` trỏ tới ID không còn → tự `suspended`, không làm vỡ app.
- Build kiểm tra đồ thị `requires`: không có vòng, không trỏ tới item ngoài bộ nội dung.
- Từ vựng trong `content/lists/` tra JMdict theo `form` + `reading`; nhiều entry khớp → chọn entry common có `ent_seq` nhỏ nhất và ghi vào báo cáo (override thì phải khớp đúng một entry, không thì build lỗi – trừ override trùng `form` + `reading` của một từ trong danh sách: gắn vào entry đã chọn cho từ đó). Thẻ hiện cách viết common của JMdict khi danh sách dùng cách viết hiếm (明い → 明るい, 終る → 終わる) và bỏ する thừa của tanos (散歩【さんぽする】 → 散歩【さんぽ】); ID vẫn là `v:<ent_seq>`. Báo cáo đầy đủ: `data/content-build-report.json`.
- `content/syllabus/<cấp>.yaml` sinh lần đầu từ `content/lists/` bằng `pnpm --filter @nihongo/scripts run generate-syllabus <cấp>` (kanji + từ, ngữ pháp trống, `complete: false`), sau đó sửa tay.

---

## 6. Backend API (phác thảo)

REST + JSON, prefix `/api`. Server là nguồn chấm điểm cuối cùng (FE có thể chấm trước để phản hồi nhanh, dùng chung hàm trong `packages/shared`).

| Method | Path | Việc |
|---|---|---|
| GET | `/api/dashboard` | Số lesson, số review đến hạn, tiến độ theo cấp, rule yếu, mẹo hôm nay |
| GET | `/api/culture`, `/api/culture/:id` | Danh sách / chi tiết câu chuyện văn hóa |
| POST | `/api/culture/:id/read` | Ghi đã đọc |
| GET | `/api/lessons/next?limit=` | Lô lesson tiếp theo (nhóm theo rule) |
| POST | `/api/lessons/complete` | Đánh dấu item đã học, tạo card |
| GET | `/api/reviews/due?limit=` | Card đến hạn |
| GET | `/api/health` | Kiểm tra server sống + ngày học hiện tại (công khai) |
| POST | `/api/auth/pin` | Nhập PIN khi mở qua LAN → cookie phiên (httpOnly, ký bằng khóa suy ra từ PIN – đổi PIN là mọi phiên hết hạn). Sai 5 lần liên tiếp → khóa 1 phút |
| GET | `/api/auth/session` | `{ required, authenticated }` – web dùng để biết có cần hiện màn PIN (công khai) |
| POST | `/api/reviews/:cardId/answer` | Nhận câu trả lời → chấm → cập nhật FSRS → trả kết quả + rule liên quan |
| POST | `/api/reviews/:logId/override` | "Tôi đúng": hoàn tác lần chấm sai, chấm lại thành đúng, lưu đáp án để bổ sung đồng nghĩa |
| GET | `/api/items/:id`, `/api/rules/:id` | Chi tiết |
| POST | `/api/items/:id/unlock` | "Học vượt" (specs S1.3): `locked → available`, `unlocked_reason = manual` |
| GET | `/api/curriculum?level=`, `/api/curriculum/lessons/:id` | Giáo trình theo bài (specs S17) |
| GET/POST | `/api/curriculum/brse` · `/api/curriculum/brse/:tag/unlock` | Từ IT theo giai đoạn, "Mở khóa cả nhóm" |
| GET | `/api/search?q=` | Tra từ điển (FTS5) |
| POST | `/api/mining/parse` | Tách từ văn bản dán vào, đánh dấu từ đã biết |
| POST | `/api/mining/add` | Thêm từ vào hàng đợi lesson |
| GET | `/api/stats/*` | Thống kê theo rule/kỹ năng/cấp, độ phủ giáo trình |
| GET | `/api/tests/due` | Bài kiểm tra đến hạn (quiz cuối buổi, test kanji, thi thử) |
| POST | `/api/tests` · `/api/tests/:id/answers` · `/api/tests/:id/finish` | Tạo đề, nộp từng câu, chấm + tính điểm ước tính |
| POST | `/api/tests/postpone` | "Để mai" (test kanji hoặc thi thử, hoãn 1 ngày) |
| POST | `/api/tests/:id/section` | Thi thử đầy đủ: khóa phần đang làm / bắt đầu phần sau |
| GET | `/api/tests/history` | 10 lần gần nhất mỗi loại bài (xu hướng) |
| GET/PUT | `/api/settings/tests` | Ngày thi, tham số test (specs S12) |
| GET | `/api/streak` | Streak, vé 有給, cấp bậc, giai đoạn Ryū-chan |
| POST | `/api/speaking/sessions` · `/api/speaking/sessions/:id/turn` · `/api/speaking/sessions/:id/finish` | Nói với AI |
| GET | `/api/read-aloud` · `/api/read-aloud/text?id=&level=` | Đọc to (specs S21): danh sách bài + xu hướng; một bài chia câu, có cách đọc |
| POST | `/api/read-aloud/attempts` · `/api/read-aloud/attempts/:id/self-grade` · `/api/read-aloud/attempts/:id/phrases` | Nộp transcript + thời gian, nhận điểm/nhận xét; tự chấm checklist; thêm một câu vào hàng ôn |
| PUT/GET | `/api/read-aloud/attempts/:id/recording/:part` | Lưu / nghe lại bản ghi (mỗi câu một file ở `data/recordings/<id>/`) |
| GET/PUT/DELETE | `/api/read-aloud/recordings` | Dung lượng, số lần giữ mỗi bài, xóa hết |
| POST | `/api/shadowing/logs`, `/api/real-talk` | Ghi tự đánh giá shadowing, ghi buổi nói thật |
| POST | `/api/ai/grade`, `/api/ai/roleplay` | Chấm câu tự do, nhập vai (stream) |
| GET/PUT | `/api/settings` | Cài đặt |
| POST | `/api/backup` | Sao lưu ngay |

Ánh xạ kết quả → rating FSRS (chi tiết: specs S4.2):
- `correct` → `Good`. Người dùng có thể bấm phím để nâng thành `Easy`.
- `wrong` → `Again`.
- `near` (thiếu âm đục, thiếu っ, gõ nhầm kana…) → chưa chấm, cho nhập lại một lần, hiện gợi ý loại lỗi. Nhập lại đúng → `Hard`; vẫn sai → `Again`.
- `other` (âm/cách viết hợp lệ nhưng không phải cái đang hỏi) → chưa chấm, không ghi lỗi, nhập lại chấm như lần đầu.

Chi tiết đã làm ở M3 (schema request/response: `packages/shared/src/schemas/learning.ts`):
- Thiếu `data/content.db` → server vẫn chạy (health, auth), các route học trả **503** `CONTENT_DB_MISSING`. Khởi động có content.db: card của item `deprecated`/mất → `suspended`, cập nhật `item_progress`, mở thẻ phụ.
- `GET /api/reviews/due` trả câu hỏi kèm `check` (đầu vào của `checkAnswer`, trừ `given`) để FE chấm trước (S4.7). Thẻ nghĩa chưa có nghĩa tiếng Việt đã duyệt → `inputMode: 'choice'` với 4 lựa chọn tiếng Anh (S5.3).
- `POST /api/reviews/:cardId/answer` (`cardId` phải `encodeURIComponent`): body `{ answer, mode, firstAttempt?, easy?, durationMs? }`. Server không giữ trạng thái giữa hai lần nhập: lần nhập lại sau `near` gửi kèm `firstAttempt`, server chấm lại để xác nhận. Một lần chấm xong = **một** dòng `review_logs` (near rồi nhập lại → `result: near` + `error_type`, rating Hard/Again).
- `POST /api/reviews/:logId/override`: chỉ log mới nhất của card, kết quả chưa đúng; card xếp lịch lại từ `card_before` bằng Good, log được đánh `overridden = true` (cột duy nhất của `review_logs` được sửa).
- `GET /api/stats/coverage`: độ phủ theo checklist `syllabus` (S9).
- `GET /api/stats?days=7` (M5): tỉ lệ đúng theo rule (kèm rule suy ra từ `error_type`), loại lỗi gần đúng, dạng câu, cấp JLPT, lỗi lặp lại (item sai ≥ 2 lần). `GET /api/dashboard` thêm `tipOfDay`, `weakRules` (S14; mẹo hôm nay lưu ở `settings.tipOfDay`, lịch sử ở `settings.tipHistory`).
- Bài test (M5, specs S10.2; schema `packages/shared/src/schemas/tests.ts`): `GET /api/tests/due` (test kanji đến hạn? quiz cuối buổi có không? bài đang dở), `POST /api/tests {kind}` (tạo đề hoặc trả bài đang dở; 409 `TEST_NOT_ENOUGH_ITEMS` / `TEST_ALREADY_DONE`), `GET /api/tests/:id` (đề – **không** kèm đáp án – hoặc kết quả nếu đã nộp), `POST /api/tests/:id/answers {position, choice?, flagged?, durationMs?}` (204; quá hạn chót + 10 s → tự nộp, 409 `TEST_TIME_UP`), `POST /api/tests/:id/finish`, `POST /api/tests/postpone {kind: 'kanji'}` ("Để mai" – `settings.kanjiTestPostponedTo`). Đề lưu trong `test_answers.question` (migration `0001`); tham số test kanji đổi được qua `settings.kanjiTest` (chưa có UI).

Bổ sung ở M4 (cho giao diện):
- `POST /api/lessons/complete` trả thêm `questions` – quiz xác nhận, mỗi thẻ mới một câu, thẻ anh em không liền nhau; FE trả lời bằng `mode: 'lesson'` (cập nhật FSRS như review).
- `GET /api/items/:id`, `/api/rules/:id` trả thêm `status`, `confusable`, `labels` (chữ hiển thị của mọi ID được nhắc tới), `cards` (trạng thái FSRS), `history` (30 lần trả lời gần nhất); rule có `rule.members` (item + trạng thái) và `accuracy` (lần trả lời tính vào rule, "Tôi đúng" tính là đúng).
- `GET/PUT /api/settings`: `newCardsPerDay`, `unlockStabilityDays` trong giới hạn S12 (sai giới hạn → 400). Lưu xong chạy lại mở khóa + mở thẻ phụ. Theme sáng/tối là tùy chọn của trình duyệt (localStorage), không lưu server.

Bổ sung ở M5c (Telegram, specs S15.1): bot ở `apps/api/src/bot/` (`createBot`/`startBot`; polling tự thử lại mỗi phút khi mất mạng, dừng hẳn khi token sai), phiên ở `bot_sessions` (migration `0002` thêm cột `data`), lịch thông báo `bot/scheduler.ts` (`tick()` mỗi phút). `GET/PUT /api/settings/telegram`: giờ tin sáng, số tin/ngày, bật/tắt từng loại, số thẻ/phiên `/review`; `enabled` chỉ đọc (từ `.env`). `GET/PUT/DELETE /api/streak…` có từ M5b.

Bổ sung ở M6 phần 2: `/api/writing` – `GET /summary`, `GET /next?kind=`, `POST /answer`, `GET /attempts/:id`, `POST /attempts/:id/retry`, `POST /attempts/:id/self-grade`, `POST /roleplay/start`, `POST /roleplay/:id/turn`, `POST /roleplay/:id/finish`, (M7, Nói với AI – S19 c) `GET /roleplay/scenarios`, `POST /roleplay/:id/phrases` (thay cho `/api/ai/grade`, `/api/ai/roleplay` dự kiến; không stream – mỗi lượt là một lời đáp ngắn). `/api/meanings` – `GET /drafts?level=`, `POST /review`, `POST /reject`: đọc/sửa tại chỗ `content/overrides/meanings-vi/*.yaml` của repo (giữ comment, chỉ mục `reviewed: false`); `scripts/draft-vi-meanings.ts` tạo nháp.

`/api/mining/add` tạo `user_items` (`origin = 'mining'`) hoặc đưa item đã có lên đầu hàng đợi (specs S8.3).

---

## 7. Dịch vụ phụ (đặt sau interface để thay được)

| Interface | Bản đầu | Nâng cấp sau |
|---|---|---|
| `TtsProvider` (FE) | Web Speech API, giọng ja-JP của hệ điều hành (macOS: Kyoko/Otoya) | Sinh trước file audio bằng engine TTS chạy local, cache theo `audio_key` |
| `NotificationChannel` (BE) | Telegram (grammY) – gửi tin, nhận lệnh, nút bấm inline | Kênh khác nếu cần (email, Discord) |
| `PronunciationProvider` (BE, tùy chọn) | Không có – Read-aloud cấp 1 chỉ dùng so khớp chữ + tốc độ | Azure Speech Pronunciation Assessment (có hỗ trợ tiếng Nhật; tính phí như speech-to-text). Bật bằng `PRONUNCIATION_PROVIDER=azure` + key |
| `Recorder` (FE) | `MediaRecorder` ghi âm bài đọc, gửi lên server lưu ở `data/recordings/<id lần làm>/` (mỗi câu một file; giữ N lần gần nhất mỗi bài, cấu hình được – specs S21) | – |
| `SttProvider` (FE) | Nhận dạng giọng nói của trình duyệt (Web Speech `SpeechRecognition`, `lang=ja-JP`) – chạy tốt trên Chrome/Edge; âm thanh được gửi lên dịch vụ của trình duyệt | Engine nhận dạng chạy local, hoặc API nhận dạng có trả phí nếu cần chính xác hơn |
| `AiProvider` (BE) | Anthropic API, model cấu hình qua env | Đổi model/nhà cung cấp; tắt hẳn khi `AI_ENABLED=false` |
| `Tokenizer` (BE) | kuromoji | Engine tách từ khác nếu kuromoji không đủ chính xác |

Biến môi trường (`.env`, có `.env.example` commit kèm):

```
PORT=3000
HOST=127.0.0.1          # mặc định chỉ máy này; đổi 0.0.0.0 khi muốn dùng trên điện thoại
ACCESS_PIN=             # bắt buộc khi HOST=0.0.0.0 (server từ chối khởi động nếu thiếu)
TZ_STUDY=Asia/Ho_Chi_Minh
DAY_START_HOUR=4
DATA_DIR=./data
BACKUP_DIR=             # ví dụ ~/Library/Mobile Documents/com~apple~CloudDocs/nihongo-backup (iCloud)
AI_ENABLED=false
ANTHROPIC_API_KEY=
AI_MODEL=                # mặc định claude-haiku-5-5 (specs S16)
AI_DAILY_LIMIT=50
AI_TIMEOUT_MS=20000
TELEGRAM_ENABLED=false
TELEGRAM_BOT_TOKEN=     # lấy từ @BotFather
TELEGRAM_ALLOWED_CHAT_ID= # chat id của Long; bot bỏ qua mọi chat khác
PRONUNCIATION_PROVIDER= # để trống = tắt; "azure" = bật chấm phát âm
AZURE_SPEECH_KEY=
AZURE_SPEECH_REGION=
```

Nguồn sự thật cho biến môi trường là `.env.example` ở gốc repo; `config.ts` phải khớp với file đó.

---

## 8. Chạy local (macOS)

```bash
brew install fnm && fnm install --lts && fnm default lts-latest
corepack enable                 # bật pnpm đi kèm Node
pnpm install
pnpm content:download
pnpm content:build              # hoặc tải content.db từ GitHub Release
pnpm db:migrate                 # tạo/cập nhật user.db
pnpm dev                        # web :5173 (proxy /api → :3000) + api :3000
```

Dùng hằng ngày: `pnpm build` rồi `pnpm start` → một tiến trình ở `http://localhost:3000`. Trên điện thoại: đặt `HOST=0.0.0.0` + `ACCESS_PIN`, mở `http://<IP-máy-tính>:3000`, nhập PIN (xem IP bằng `ipconfig getifaddr en0`; lần đầu macOS hỏi cho phép kết nối đến `node` → chọn Allow).

Đọc tiếng Nhật: macOS có sẵn giọng tiếng Nhật; nếu thiếu, tải thêm trong System Settings → Accessibility → Spoken Content → System Voice → Manage Voices. Windows: cài gói giọng nói tiếng Nhật hoặc dùng Edge.

Windows: cài Node bằng `winget install OpenJS.NodeJS.LTS`, các lệnh `pnpm` giữ nguyên.

---

## 9. CI/CD – GitHub Actions

**`ci.yml`** – chạy khi push/PR vào `main`:
1. checkout → setup pnpm → setup Node (cache pnpm store)
2. `pnpm install --frozen-lockfile`
3. `pnpm lint` (Biome) → `pnpm typecheck` → `pnpm test` → `pnpm build`
4. `pnpm content:validate`
5. Chạy trên `ubuntu-latest` (gần với macOS, rẻ nhất). Không chạy runner macOS/Windows mặc định vì với repo private chúng tốn phút gấp nhiều lần; khi nào thật sự dùng app trên Windows thì thêm job `windows-latest` (R1)

**`release.yml`** – chạy khi push tag `v*`:
1. Như trên, thêm `pnpm content:download` (cache `.cache/sources` bằng `actions/cache`, key theo `content/sources.lock.json`)
2. `pnpm content:build`
3. Đóng gói `content.db` + bản build app → đính kèm vào GitHub Release

Tiết kiệm phút chạy: `concurrency` với `cancel-in-progress: true`; `paths-ignore` cho thay đổi chỉ ở `docs/**`; chỉ build content trong `release.yml` hoặc khi `content/**` thay đổi. Repo public thì GitHub Actions miễn phí; repo private dùng hạn mức phút miễn phí của tài khoản.

Không có bước deploy: app chạy trên máy của Long.

---

## 10. Rủi ro kỹ thuật đã biết và cách xử lý

| # | Rủi ro | Hậu quả nếu bỏ qua | Cách xử lý |
|---|---|---|---|
| R1 | `better-sqlite3` là native module. Nếu bản Node chưa có prebuild cho máy thì phải tự build: macOS cần Xcode Command Line Tools (`xcode-select --install`), Windows cần Visual Studio Build Tools | `pnpm install` lỗi, không chạy được app | Ghim Node LTS đã có prebuild (`.nvmrc`, `engines`). Ghi trong README cách cài công cụ build nếu vẫn lỗi |
| R2 | Server mở `0.0.0.0` không có xác thực | Ai cùng Wi-Fi (công ty, quán cà phê) cũng xem/sửa/xóa được dữ liệu và dùng API key AI | Mặc định `127.0.0.1`; mở LAN bắt buộc `ACCESS_PIN` (cookie phiên, httpOnly) |
| R3 | Lưu UTC nhưng "hôm nay" phải theo giờ Việt Nam và mốc 04:00 | Giới hạn thẻ mới/ngày, streak, giới hạn AI tính sai | Một hàm duy nhất `getStudyDay(date)` trong `packages/shared`, mọi chỗ dùng chung, có test cho mốc 03:59/04:00 |
| R4 | FTS5 mặc định không tách tiếng Nhật | Tra từ, mining không ra kết quả | Mục 4.4: trigram + bảng `dict_forms` |
| R5 | Kanji kiểu Nhật không có âm Việt trực tiếp trong Unihan | Rule Hán Việt không dùng được cho nhiều kanji N5 cơ bản | Mục 5: tra qua biến thể + override |
| R6 | Thiếu nghĩa tiếng Việt | Thẻ "gõ nghĩa" không có đáp án | Mục 5: AI dịch nháp + duyệt; tạm dùng tiếng Anh + trắc nghiệm |
| R7 | Điện thoại có thể không có giọng ja-JP cho Web Speech | Bài nghe không phát được trên điện thoại | `isAvailable()` kiểm tra, ẩn bài nghe kèm hướng dẫn; về lâu dài sinh sẵn file audio trên máy tính (phục vụ qua API) |
| R8 | Gõ kana khi bộ gõ tiếng Nhật của hệ điều hành đang bật (macOS: 日本語 – ローマ字入力) | wanakana nhận chữ đã chuyển kanji, chấm sai | Ô `kana` chấp nhận cả kana do IME sinh ra; nếu nhận được kanji → báo "hãy tắt IME / gõ romaji" thay vì chấm sai |
| R9 | Trang qua LAN là `http` (không phải secure context) | Micro (cần cho Nói với AI) không dùng được trên điện thoại; trên máy tính qua `localhost` thì vẫn được | Bản đầu: Nói với AI chỉ chạy trên máy tính (`localhost`). Muốn dùng trên điện thoại → thêm HTTPS cho LAN (chứng chỉ tự tạo bằng công cụ như mkcert, cài CA lên điện thoại). Shadowing không cần micro nên chạy mọi nơi |
| R10 | Thẻ anh em lộ đáp án nhau | Ôn "ăn gian", FSRS học sai độ nhớ | Bộ xếp hàng phiên review tách thẻ cùng `item_id` (business mục 8.3) |
| R11 | Khôi phục `user.db` khi server đang mở kết nối | Hỏng file hoặc dữ liệu cũ vẫn được dùng | Endpoint restore: đóng kết nối → thay file → mở lại; tự backup bản hiện tại trước khi thay |
| R12 | Hội thoại giọng nói tốn token AI (mỗi lượt gửi lại lịch sử) | Chi phí tăng nhanh | Giới hạn số lượt/buổi và số buổi/ngày trong settings; tóm tắt lịch sử khi buổi dài; nhận xét cuối buổi gọi một lần |
| R13 | Nhận dạng giọng nói tiếng Nhật sai (nhất là khi phát âm chưa chuẩn) | AI trả lời lệch ý, người học nản | Hiện chữ đã nhận dạng trước khi gửi, cho sửa bằng gõ; thống kê tỉ lệ nhận dạng đúng như chỉ số độ rõ phát âm |
| R14 | File ghi âm phình to; ghi âm là dữ liệu cá nhân | Đầy ổ đĩa, lộ giọng nói nếu lỡ commit | Lưu trong `data/recordings/` (đã gitignore), giới hạn số bản/bài, nút xóa toàn bộ trong Settings |
| R15 | Bot và thông báo chỉ chạy khi máy bật | Ra ngoài mà máy ở nhà tắt → không ôn được qua Telegram, không có nhắc | ADR 011: chạy trên máy ảo luôn bật. **Chỉ một nơi chạy bot**: khi máy ảo bật bot thì `.env` trên Mac để `TELEGRAM_ENABLED=false` (hai tiến trình cùng long polling → Telegram báo lỗi 409) |
| R16 | Lộ dữ liệu qua Telegram (server bên thứ ba) / người lạ nhắn bot | Lộ tài liệu khách hàng; người lạ đọc tiến độ, dùng AI tốn tiền | Kiểm tra `TELEGRAM_ALLOWED_CHAT_ID` ở middleware đầu tiên; nội dung nguồn Mining bị chặn ở tầng `NotificationChannel` (không có hàm nào gửi được `mining_entries`); token chỉ ở `.env` |
| R17 | Bot và web cùng ôn một thẻ cùng lúc | Chấm hai lần, lịch FSRS sai | Cập nhật card trong transaction có kiểm tra `last_review` chưa đổi; xung đột → bỏ câu đó ở bên chậm hơn |
| R18 | App mở ra internet (ADR 011) | Người lạ dò PIN, đọc dữ liệu Mining/real-talk, dùng API key AI | `PUBLIC_URL` đặt → bắt buộc `ACCESS_PIN` ≥ 8 ký tự, cookie `Secure`; chỉ HTTPS qua Caddy (Let's Encrypt), API chỉ nghe `127.0.0.1`; khóa 1 phút sau 5 lần sai; tường lửa chỉ mở 22/80/443, SSH bằng key; backup `user.db` hằng ngày + kéo về Mac |

---

## 11. ADR (quyết định kiến trúc)

| # | Quyết định | Lý do | Đánh đổi |
|---|---|---|---|
| 001 | TypeScript toàn bộ, không dùng .NET | Dùng chung type FE/BE; ts-fsrs, wanakana, kuromoji đều là JS | Long mạnh C# hơn; bù lại logic BE đơn giản |
| 002 | SQLite thay vì Postgres/Mongo/IndexedDB | Một người dùng, local, không tốn tiền, backup bằng copy file | Đồng bộ nhiều máy phải làm thêm sau |
| 003 | Tách `content.db` / `user.db` | Build lại nội dung không ảnh hưởng tiến độ | Join giữa 2 DB làm ở tầng app |
| 004 | ID dạng chuỗi ổn định | Tiến độ học không gãy khi build lại nội dung | Phải giữ kỷ luật đặt slug |
| 005 | Chạy local, CI/Release trên GitHub Actions | Không tốn hosting | Ra ngoài không cùng Wi-Fi thì chưa dùng được |
| 006 | FSRS qua ts-fsrs | Thuật toán hiện đại, có thư viện chuẩn | – |
| 007 | AI tùy chọn, sau interface | Kiểm soát chi phí, app vẫn chạy khi không có key | Bài tự do không chấm được khi tắt AI |
| 008 | Nội dung tự soạn là YAML trong repo | Có version, review được, CI validate được | Phải chạy build để thấy thay đổi |
| 009 | Telegram bot chạy trong cùng tiến trình API, long polling | Dùng chung service SRS/chấm bài, không cần URL công khai, không tốn tiền | Máy tắt thì bot tắt (R15) |
| 010 | Câu ví dụ từ Tatoeba qua `jpn_indices` (liên kết câu ↔ từ JMdict có sẵn), nguồn rolling; giải nén bz2 bằng `seek-bzip` (MIT, JS thuần), tar đọc bằng code tự viết | Không cần tách từ (kuromoji) lúc build; Node không có bz2 sẵn, lệnh `bunzip2` không có trên Windows | Không ghim được phiên bản Tatoeba → tập câu có thể đổi giữa các lần build (câu không phải item học nên không ảnh hưởng lịch ôn) |
| 011 | Chạy 24/7 trên **một máy ảo Linux riêng** (Azure for Students, Ubuntu) – Long chốt 2026-12-20; thay ADR 005 | Dùng được khi Mac tắt (web + bot Telegram + nhắc); SQLite giữ nguyên, code gần như không đổi | Dùng credit sinh viên (hết credit phải trả phí hoặc chuyển máy); dữ liệu nhạy cảm nằm trên máy ảo → bắt buộc HTTPS + PIN mạnh (R18), backup về Mac; xem `docs/deploy.md` |
| 012 | **Dịch nháp nghĩa tiếng Việt** (`pnpm content:draft-vi`) dùng **Gemini** (Google AI Studio, `GEMINI_API_KEY`, gọi REST bằng `fetch`, không thêm thư viện) – Long chốt 2026-12-23. Mọi tính năng AI trong app (Nói với AI, chấm viết, giải thích câu, bot) vẫn dùng **Anthropic** qua `AiProvider` (ADR 007) | Gemini có gói miễn phí → dịch được ~3000 từ không tốn tiền; script chỉ gửi dữ liệu từ điển công khai (chữ, cách đọc, từ loại, nghĩa tiếng Anh JMdict – S11) | Gói miễn phí: Google có thể dùng dữ liệu gửi đi để cải thiện sản phẩm → **chỉ** dùng cho dữ liệu công khai, không bao giờ cho Mining/real-talk/câu Long gõ; hai nhà cung cấp, hai key. Kết quả vẫn `ai-draft`, `reviewed: false`, Long duyệt |
