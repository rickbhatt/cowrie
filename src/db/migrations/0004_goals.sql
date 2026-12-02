CREATE TABLE `goal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`goal_id` text NOT NULL,
	`kind` text NOT NULL,
	`date` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "goal_entries_kind" CHECK("goal_entries"."kind" IN ('cycle', 'manual')),
	CONSTRAINT "goal_entries_date_format" CHECK("goal_entries"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "goal_entries_manual_not_zero" CHECK("goal_entries"."kind" <> 'manual' OR "goal_entries"."amount_paise" <> 0)
);
--> statement-breakpoint
CREATE INDEX `goal_entries_goal_date_idx` ON `goal_entries` (`goal_id`,`date`) WHERE "goal_entries"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `goal_entries_ledger_idx` ON `goal_entries` (`ledger_id`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`target_paise` integer NOT NULL,
	`target_date` text,
	`starting_paise` integer DEFAULT 0 NOT NULL,
	`counts_from` text NOT NULL,
	`achieved_at` integer,
	`target_reached_at` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "goals_target_positive" CHECK("goals"."target_paise" > 0),
	CONSTRAINT "goals_starting_not_negative" CHECK("goals"."starting_paise" >= 0),
	CONSTRAINT "goals_target_date_format" CHECK("goals"."target_date" IS NULL OR "goals"."target_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "goals_counts_from_format" CHECK("goals"."counts_from" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
CREATE INDEX `goals_ledger_order_idx` ON `goals` (`ledger_id`,`sort_order`) WHERE "goals"."deleted_at" IS NULL;