CREATE TABLE `ai_usage` (
	`date` text PRIMARY KEY NOT NULL,
	`requests` integer DEFAULT 0 NOT NULL,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `bot_sessions` (
	`chat_id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`queue` text NOT NULL,
	`current` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`card_type` text NOT NULL,
	`due` text NOT NULL,
	`stability` real NOT NULL,
	`difficulty` real NOT NULL,
	`elapsed_days` integer NOT NULL,
	`scheduled_days` integer NOT NULL,
	`learning_steps` integer NOT NULL,
	`reps` integer NOT NULL,
	`lapses` integer NOT NULL,
	`state` integer NOT NULL,
	`last_review` text,
	`suspended` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `cards_due` ON `cards` (`suspended`,`due`);--> statement-breakpoint
CREATE INDEX `cards_item` ON `cards` (`item_id`);--> statement-breakpoint
CREATE TABLE `item_progress` (
	`item_id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`unlocked_at` text,
	`unlocked_reason` text,
	`learned_at` text
);
--> statement-breakpoint
CREATE INDEX `item_progress_status` ON `item_progress` (`status`);--> statement-breakpoint
CREATE TABLE `mining_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source_label` text,
	`source_text` text,
	`surface` text NOT NULL,
	`lemma` text,
	`sentence` text,
	`status` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`study_day` text NOT NULL,
	`sent_at` text,
	`channel` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `notifications_day` ON `notifications` (`study_day`,`kind`);--> statement-breakpoint
CREATE TABLE `read_aloud_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`passage_id` text NOT NULL,
	`level` integer NOT NULL,
	`transcript` text,
	`match_ratio` real,
	`speed_ratio` real,
	`ai_review_json` text,
	`recording_file` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `real_talk_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`context` text NOT NULL,
	`missed_phrases` text NOT NULL,
	`notes` text
);
--> statement-breakpoint
CREATE TABLE `review_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`card_id` text NOT NULL,
	`mode` text NOT NULL,
	`answer_text` text NOT NULL,
	`result` text NOT NULL,
	`error_type` text,
	`rule_ids` text NOT NULL,
	`rating` integer,
	`overridden` integer DEFAULT false NOT NULL,
	`duration_ms` integer,
	`reviewed_at` text NOT NULL,
	`study_day` text NOT NULL,
	`card_before` text
);
--> statement-breakpoint
CREATE INDEX `review_logs_card` ON `review_logs` (`card_id`,`reviewed_at`);--> statement-breakpoint
CREATE INDEX `review_logs_day` ON `review_logs` (`study_day`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shadowing_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` text NOT NULL,
	`self_rating` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `speaking_sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario` text NOT NULL,
	`transcript` text NOT NULL,
	`review_json` text,
	`started_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `streak` (
	`study_day` text PRIMARY KEY NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`used_leave_ticket` integer DEFAULT false NOT NULL,
	`vacation` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `test_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`test_id` integer NOT NULL,
	`item_id` text,
	`question_type` text NOT NULL,
	`choice` text,
	`is_correct` integer,
	`flagged` integer DEFAULT false NOT NULL,
	`rule_ids` text NOT NULL,
	`duration_ms` integer
);
--> statement-breakpoint
CREATE INDEX `test_answers_test` ON `test_answers` (`test_id`);--> statement-breakpoint
CREATE TABLE `tests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`jlpt_level` text,
	`started_at` text NOT NULL,
	`finished_at` text,
	`postponed_to` text,
	`score_json` text
);
--> statement-breakpoint
CREATE TABLE `user_items` (
	`item_id` text PRIMARY KEY NOT NULL,
	`origin` text NOT NULL,
	`data` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
