-- T44: category icon set changed. Removed icons move to their replacements, any other
-- unknown icon (incl. the old "tag" default) becomes "misc", and every ledger gets a
-- "Miscellaneous" category once, unless it already has a live one with that name.
UPDATE `categories`
SET `icon` = 'cart', `updated_at` = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
WHERE `icon` = 'bag';
--> statement-breakpoint
UPDATE `categories`
SET `icon` = 'medkit', `updated_at` = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
WHERE `icon` = 'heart';
--> statement-breakpoint
UPDATE `categories`
SET `icon` = 'misc', `updated_at` = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
WHERE `icon` NOT IN (
  'basket', 'cutlery', 'car', 'home', 'bolt', 'cart', 'medkit', 'play', 'repeat', 'book',
  'gift', 'plane', 'phone', 'paw', 'cup', 'burger', 'drinks', 'veggies', 'bike', 'fitness',
  'school', 'wifi', 'water', 'game', 'film', 'ticket', 'card', 'invest', 'work', 'laptop',
  'tools', 'misc'
);
--> statement-breakpoint
INSERT INTO `categories` (`id`, `ledger_id`, `name`, `icon`, `color`, `sort_order`, `is_hidden`, `created_at`, `updated_at`)
SELECT
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4'
    || substr(lower(hex(randomblob(2))), 2) || '-'
    || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-'
    || lower(hex(randomblob(6))),
  `l`.`id`,
  'Miscellaneous',
  'misc',
  'indigo',
  COALESCE((SELECT max(`c`.`sort_order`) + 1 FROM `categories` `c` WHERE `c`.`ledger_id` = `l`.`id`), 0),
  0,
  CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
  CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
FROM `ledgers` `l`
WHERE `l`.`deleted_at` IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM `categories` `c`
    WHERE `c`.`ledger_id` = `l`.`id`
      AND `c`.`deleted_at` IS NULL
      AND lower(`c`.`name`) = 'miscellaneous'
  );
