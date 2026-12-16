-- Custom SQL migration file, put your code below! --
-- Two reservations that still hold their time slot (any status except
-- cancelled and no_show) cannot overlap. Each holds one hour from
-- scheduled_at (STUDIO_SCHEDULE_CONFIG.bookingIntervalMinutes), so 10:00 and
-- 10:30 conflict but 10:00 and 11:00 do not. Drizzle cannot express an
-- exclusion constraint, so it lives here. A conflicting insert fails with
-- SQLSTATE 23P01 (exclusion_violation).
--
-- Adding a fixed number of hours to a timestamptz does not depend on the
-- session time zone, so this function is safe to mark IMMUTABLE, which an
-- index expression needs.
CREATE FUNCTION "reservation_hold_range"("starts_at" timestamptz)
RETURNS tstzrange
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
RETURN pg_catalog.tstzrange("starts_at", "starts_at" + interval '1 hour', '[)');--> statement-breakpoint
-- Stop with a clear message if existing held reservations already overlap.
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM "reservations" a
		JOIN "reservations" b ON a."id" < b."id"
		WHERE a."status" NOT IN ('cancelled', 'no_show')
			AND b."status" NOT IN ('cancelled', 'no_show')
			AND "reservation_hold_range"(a."scheduled_at") && "reservation_hold_range"(b."scheduled_at")
	) THEN
		RAISE EXCEPTION 'Held reservations overlap. Cancel or move them before running this migration.';
	END IF;
END $$;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlapping_holds" EXCLUDE USING gist ("reservation_hold_range"("scheduled_at") WITH &&) WHERE ("status" NOT IN ('cancelled', 'no_show'));
