CREATE TABLE `exercise_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`answer` text,
	`retry_answer` text,
	`turns` text,
	`verdict` text,
	`ai_result` text,
	`self_rating` text,
	`rating` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`graded_at` text
);
--> statement-breakpoint
CREATE INDEX `exercise_attempts_exercise` ON `exercise_attempts` (`exercise_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `exercise_cards` (
	`exercise_id` text PRIMARY KEY NOT NULL,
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
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exercise_cards_due` ON `exercise_cards` (`due`);