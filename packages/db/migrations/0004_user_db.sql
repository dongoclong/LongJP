CREATE TABLE `reading_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`passage_id` text NOT NULL,
	`answers` text NOT NULL,
	`correct` integer NOT NULL,
	`total` integer NOT NULL,
	`seconds` integer NOT NULL,
	`char_count` integer NOT NULL,
	`cpm` integer NOT NULL,
	`rating` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reading_attempts_created` ON `reading_attempts` (`created_at`);--> statement-breakpoint
CREATE TABLE `reading_cards` (
	`passage_id` text PRIMARY KEY NOT NULL,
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
CREATE INDEX `reading_cards_due` ON `reading_cards` (`due`);