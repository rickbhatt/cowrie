CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_hidden` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `categories_ledger_order_idx` ON `categories` (`ledger_id`,`sort_order`) WHERE "categories"."deleted_at" IS NULL;--> statement-breakpoint
CREATE TABLE `cycles` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`budget_paise` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cycles_start_date_format" CHECK("cycles"."start_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "cycles_end_date_format" CHECK("cycles"."end_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "cycles_dates_order" CHECK("cycles"."end_date" >= "cycles"."start_date"),
	CONSTRAINT "cycles_budget_positive" CHECK("cycles"."budget_paise" IS NULL OR "cycles"."budget_paise" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cycles_ledger_start_idx` ON `cycles` (`ledger_id`,`start_date`) WHERE "cycles"."deleted_at" IS NULL;--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`category_id` text NOT NULL,
	`payment_method` text NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "expenses_amount_positive" CHECK("expenses"."amount_paise" > 0),
	CONSTRAINT "expenses_date_format" CHECK("expenses"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "expenses_payment_method" CHECK("expenses"."payment_method" IN ('upi', 'cash', 'card', 'bank'))
);
--> statement-breakpoint
CREATE INDEX `expenses_ledger_date_idx` ON `expenses` (`ledger_id`,`date`) WHERE "expenses"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `expenses_category_idx` ON `expenses` (`category_id`);--> statement-breakpoint
CREATE TABLE `incomes` (
	`id` text PRIMARY KEY NOT NULL,
	`ledger_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`date` text NOT NULL,
	`type` text NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "incomes_amount_positive" CHECK("incomes"."amount_paise" > 0),
	CONSTRAINT "incomes_date_format" CHECK("incomes"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "incomes_type" CHECK("incomes"."type" IN ('salary', 'additional'))
);
--> statement-breakpoint
CREATE INDEX `incomes_ledger_date_idx` ON `incomes` (`ledger_id`,`date`) WHERE "incomes"."deleted_at" IS NULL;--> statement-breakpoint
CREATE TABLE `ledger_members` (
	`ledger_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`joined_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	PRIMARY KEY(`ledger_id`, `user_id`),
	FOREIGN KEY (`ledger_id`) REFERENCES `ledgers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ledger_members_role" CHECK("ledger_members"."role" IN ('owner', 'member'))
);
--> statement-breakpoint
CREATE TABLE `ledgers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`owner_id` text NOT NULL,
	`cycle_start_day` integer DEFAULT 1 NOT NULL,
	`currency` text DEFAULT 'INR' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ledgers_cycle_start_day" CHECK("ledgers"."cycle_start_day" BETWEEN 1 AND 31)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
