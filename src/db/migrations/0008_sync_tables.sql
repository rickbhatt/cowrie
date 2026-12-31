CREATE TABLE `sync_ledgers` (
	`ledger_id` text PRIMARY KEY NOT NULL,
	`cursor` text
);
--> statement-breakpoint
CREATE TABLE `sync_outbox` (
	`table_name` text NOT NULL,
	`ledger_id` text NOT NULL,
	`row_id` text NOT NULL,
	`changed_at` integer NOT NULL,
	PRIMARY KEY(`table_name`, `ledger_id`, `row_id`)
);
