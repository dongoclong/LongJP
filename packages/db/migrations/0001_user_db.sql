ALTER TABLE `test_answers` ADD `position` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `test_answers` ADD `question` text;--> statement-breakpoint
ALTER TABLE `tests` ADD `deadline` text;