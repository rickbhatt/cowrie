PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_cycles` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text,
	`budget_paise` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cycles_start_date_format" CHECK("__new_cycles"."start_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "cycles_end_date_format" CHECK("__new_cycles"."end_date" IS NULL OR "__new_cycles"."end_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "cycles_dates_order" CHECK("__new_cycles"."end_date" IS NULL OR "__new_cycles"."end_date" >= "__new_cycles"."start_date"),
	CONSTRAINT "cycles_budget_positive" CHECK("__new_cycles"."budget_paise" IS NULL OR "__new_cycles"."budget_paise" > 0)
);
--> statement-breakpoint
INSERT INTO `__new_cycles`("id", "ledger_id", "start_date", "end_date", "budget_paise", "created_at", "updated_at", "deleted_at") SELECT "id", "ledger_id", "start_date", "end_date", "budget_paise", "created_at", "updated_at", "deleted_at" FROM `cycles`;--> statement-breakpoint
DROP TABLE `cycles`;--> statement-breakpoint
ALTER TABLE `__new_cycles` RENAME TO `cycles`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `cycles_ledger_start_idx` ON `cycles` (`ledger_id`,`start_date`) WHERE "cycles"."deleted_at" IS NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `uses_cycles` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `tracks_income` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `tracks_budget` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `icon` text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `color` text DEFAULT 'indigo' NOT NULL;