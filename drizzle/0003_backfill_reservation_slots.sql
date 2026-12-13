-- Custom migration: backfill data for the OH MEDIA service guide fixes.

-- Every reservation's first slot is also listed in reservation_time_slots.
INSERT INTO "reservation_time_slots" ("reservation_id", "time_slot_id")
SELECT "id", "time_slot_id" FROM "reservations"
ON CONFLICT ("time_slot_id") DO NOTHING;
--> statement-breakpoint

-- Copy an existing single backdrop choice into backdrop_colors when it names
-- one of the studio's colors. backdrop_choice itself is kept for now.
UPDATE "reservations"
SET "backdrop_colors" = ARRAY[lower(trim("backdrop_choice"))::backdrop_color]
WHERE cardinality("backdrop_colors") = 0
  AND lower(trim("backdrop_choice")) IN ('brown', 'white', 'black', 'gray');
