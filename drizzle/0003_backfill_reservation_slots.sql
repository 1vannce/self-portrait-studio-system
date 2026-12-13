-- Custom migration: slot integrity and backfill for the OH MEDIA service
-- guide fixes.

-- Keep each reservation's first slot in reservation_time_slots, so the unique
-- time_slot_id there blocks a slot from being held by two reservations, as a
-- first slot or as an extension slot.
CREATE OR REPLACE FUNCTION sync_reservation_first_slot()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.time_slot_id IS DISTINCT FROM OLD.time_slot_id THEN
    DELETE FROM reservation_time_slots
    WHERE reservation_id = OLD.id AND time_slot_id = OLD.time_slot_id;
  END IF;
  INSERT INTO reservation_time_slots (reservation_id, time_slot_id)
  VALUES (NEW.id, NEW.time_slot_id)
  ON CONFLICT (time_slot_id) DO NOTHING;
  IF NOT EXISTS (
    SELECT 1 FROM reservation_time_slots
    WHERE reservation_id = NEW.id AND time_slot_id = NEW.time_slot_id
  ) THEN
    RAISE EXCEPTION 'Time slot % is already held by another reservation', NEW.time_slot_id
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint

CREATE TRIGGER sync_reservations_first_slot
  AFTER INSERT OR UPDATE OF time_slot_id ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION sync_reservation_first_slot();
--> statement-breakpoint

-- Deny direct Supabase API access until ownership-aware policies are written.
-- Server code connects as the table owner and is not affected.
ALTER TABLE reservation_time_slots ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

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
--> statement-breakpoint

-- Check existing time slots against the new order rule. Added NOT VALID in
-- 0002 so the migration cannot fail on old rows; fix any rows this rejects,
-- then run: ALTER TABLE time_slots VALIDATE CONSTRAINT time_slots_order_check;
