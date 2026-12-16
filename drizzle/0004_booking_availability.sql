CREATE TABLE "blocked_dates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" date NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocked_dates_date_unique" UNIQUE("date")
);
--> statement-breakpoint
ALTER TABLE "blocked_dates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "included_pax" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_held_scheduled_at_key" ON "reservations" USING btree ("scheduled_at") WHERE "status" NOT IN ('cancelled', 'no_show');--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_included_pax_check" CHECK ("packages"."included_pax" >= 1 AND "packages"."included_pax" <= "packages"."max_pax");