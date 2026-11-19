PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_incomes` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "incomes_amount_positive" CHECK("__new_incomes"."amount_paise" > 0),
	CONSTRAINT "incomes_date_format" CHECK("__new_incomes"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
--> statement-breakpoint
INSERT INTO `__new_incomes`("id", "ledger_id", "amount_paise", "date", "note", "created_by", "created_at", "updated_at", "deleted_at") SELECT "id", "ledger_id", "amount_paise", "date", "note", "created_by", "created_at", "updated_at", "deleted_at" FROM `incomes`;--> statement-breakpoint
DROP TABLE `incomes`;--> statement-breakpoint
ALTER TABLE `__new_incomes` RENAME TO `incomes`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `incomes_ledger_date_idx` ON `incomes` (`ledger_id`,`date`) WHERE "incomes"."deleted_at" IS NULL;