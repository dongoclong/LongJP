CREATE TABLE `culture_reads` (
	`story_id` text PRIMARY KEY NOT NULL,
	`read_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `tests` ADD `sections_json` text;