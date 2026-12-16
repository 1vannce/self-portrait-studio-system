-- Custom SQL migration file, put your code below! --
-- Set the people included in the package price for the seeded packages.
-- 0004 added included_pax with a default of 1. Rows an admin has already
-- changed are left alone.
UPDATE "packages" SET "included_pax" = 2 WHERE "name" = 'Solo/Duo' AND "included_pax" = 1 AND "max_pax" >= 2;--> statement-breakpoint
UPDATE "packages" SET "included_pax" = 4 WHERE "name" = 'Squad' AND "included_pax" = 1 AND "max_pax" >= 4;
