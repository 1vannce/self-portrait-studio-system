-- Custom SQL migration file, put your code below! --
-- Set the people included in the package price for the seeded packages.
-- 0004 added included_pax with a default of 1 in the same release, so no
-- admin has set it yet. This matches the seeded package ids, or the seeded
-- names for a database whose packages were entered by hand.
UPDATE "packages" SET "included_pax" = 2 WHERE ("id" = '00000003-0000-4000-8000-000000000001' OR "name" = 'Solo/Duo') AND "included_pax" = 1 AND "max_pax" >= 2;--> statement-breakpoint
UPDATE "packages" SET "included_pax" = 4 WHERE ("id" = '00000003-0000-4000-8000-000000000002' OR "name" = 'Squad') AND "included_pax" = 1 AND "max_pax" >= 4;
