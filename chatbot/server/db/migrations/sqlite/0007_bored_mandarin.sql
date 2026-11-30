CREATE TABLE `code_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`chat_id` text,
	`task_id` text DEFAULT 'phonebook' NOT NULL,
	`trigger` text NOT NULL,
	`code` text NOT NULL,
	`code_length` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `code_snapshots_user_id_idx` ON `code_snapshots` (`user_id`);--> statement-breakpoint
CREATE INDEX `code_snapshots_created_at_idx` ON `code_snapshots` (`created_at`);