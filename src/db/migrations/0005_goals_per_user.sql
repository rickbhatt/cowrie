-- Goals and their entries leave the ledger (they belong to their user). The migrator runs
-- in one transaction, where foreign_keys=OFF does nothing, so no table is dropped while
-- another still points at it: the new entries point at the new goals, both old tables go
-- (entries first), and renaming `__new_goals` carries the foreign key over.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_goals` (
	`id` text PRIMARY KEY NOT NULL,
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
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "goals_target_positive" CHECK("__new_goals"."target_paise" > 0),
	CONSTRAINT "goals_starting_not_negative" CHECK("__new_goals"."starting_paise" >= 0),
	CONSTRAINT "goals_target_date_format" CHECK("__new_goals"."target_date" IS NULL OR "__new_goals"."target_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "goals_counts_from_format" CHECK("__new_goals"."counts_from" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);--> statement-breakpoint
INSERT INTO `__new_goals`("id", "name", "icon", "color", "target_paise", "target_date", "starting_paise", "counts_from", "achieved_at", "target_reached_at", "sort_order", "created_by", "created_at", "updated_at", "deleted_at") SELECT "id", "name", "icon", "color", "target_paise", "target_date", "starting_paise", "counts_from", "achieved_at", "target_reached_at", "sort_order", "created_by", "created_at", "updated_at", "deleted_at" FROM `goals`;--> statement-breakpoint
CREATE TABLE `__new_goal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`goal_id` text NOT NULL,
	`kind` text NOT NULL,
	`date` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`goal_id`) REFERENCES `__new_goals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "goal_entries_kind" CHECK("__new_goal_entries"."kind" IN ('cycle', 'manual')),
	CONSTRAINT "goal_entries_date_format" CHECK("__new_goal_entries"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
	CONSTRAINT "goal_entries_manual_not_zero" CHECK("__new_goal_entries"."kind" <> 'manual' OR "__new_goal_entries"."amount_paise" <> 0)
);--> statement-breakpoint
INSERT INTO `__new_goal_entries`("id", "goal_id", "kind", "date", "amount_paise", "note", "created_by", "created_at", "updated_at", "deleted_at") SELECT "id", "goal_id", "kind", "date", "amount_paise", "note", "created_by", "created_at", "updated_at", "deleted_at" FROM `goal_entries`;--> statement-breakpoint
DROP TABLE `goal_entries`;--> statement-breakpoint
DROP TABLE `goals`;--> statement-breakpoint
ALTER TABLE `__new_goals` RENAME TO `goals`;--> statement-breakpoint
ALTER TABLE `__new_goal_entries` RENAME TO `goal_entries`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `goals_owner_order_idx` ON `goals` (`created_by`,`sort_order`) WHERE "goals"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX `goal_entries_goal_date_idx` ON `goal_entries` (`goal_id`,`date`) WHERE "goal_entries"."deleted_at" IS NULL;--> statement-breakpoint
ALTER TABLE `ledgers` ADD `is_personal` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `ledgers_personal_owner_idx` ON `ledgers` (`owner_id`) WHERE "ledgers"."is_personal" = 1;--> statement-breakpoint
-- Phase 1 has one ledger, the seeded one: it's the Personal ledger.
UPDATE `ledgers` SET `is_personal` = 1 WHERE `id` = (SELECT `value` FROM `settings` WHERE `key` = 'active_ledger_id');--> statement-breakpoint
-- The pinned goal was one per ledger; it's one per user now.
INSERT OR IGNORE INTO `settings` (`key`, `value`) SELECT 'pinned_goal_id', `value` FROM `settings` WHERE `key` = 'pinned_goal_id:' || (SELECT `value` FROM `settings` WHERE `key` = 'active_ledger_id');--> statement-breakpoint
DELETE FROM `settings` WHERE `key` LIKE 'pinned_goal_id:%';
