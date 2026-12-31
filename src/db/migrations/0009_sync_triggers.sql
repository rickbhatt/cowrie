-- Every write to a shared ledger's rows is noted in sync_outbox (see sync.models.ts). A ledger's
-- own row and its members are queued only when changed: the server adds those itself.
CREATE TRIGGER `sync_ledgers_update` AFTER UPDATE ON `ledgers`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('ledgers', NEW.`id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_ledger_members_update` AFTER UPDATE ON `ledger_members`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('ledger_members', NEW.`ledger_id`, NEW.`user_id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_categories_insert` AFTER INSERT ON `categories`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('categories', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_categories_update` AFTER UPDATE ON `categories`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('categories', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_cycles_insert` AFTER INSERT ON `cycles`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('cycles', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_cycles_update` AFTER UPDATE ON `cycles`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('cycles', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_incomes_insert` AFTER INSERT ON `incomes`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('incomes', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_incomes_update` AFTER UPDATE ON `incomes`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('incomes', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_expenses_insert` AFTER INSERT ON `expenses`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('expenses', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_expenses_update` AFTER UPDATE ON `expenses`
WHEN EXISTS (SELECT 1 FROM `sync_ledgers` WHERE `ledger_id` = NEW.`ledger_id`)
BEGIN
  INSERT INTO `sync_outbox` (`table_name`, `ledger_id`, `row_id`, `changed_at`)
  VALUES ('expenses', NEW.`ledger_id`, NEW.`id`, NEW.`updated_at`)
  ON CONFLICT (`table_name`, `ledger_id`, `row_id`) DO UPDATE SET `changed_at` = excluded.`changed_at`;
END;
