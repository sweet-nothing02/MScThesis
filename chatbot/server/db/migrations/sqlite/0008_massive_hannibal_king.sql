ALTER TABLE `users` ADD `assessment_task_id` text DEFAULT 'phonebook' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `exam_started_at` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `exam_submitted_at` integer;