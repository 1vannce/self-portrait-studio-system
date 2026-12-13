CREATE TYPE "public"."backdrop_color" AS ENUM('brown', 'white', 'black', 'gray');--> statement-breakpoint
CREATE TABLE "reservation_time_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_id" uuid NOT NULL,
	"time_slot_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reservation_time_slots_time_slot_id_unique" UNIQUE("time_slot_id")
);
--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "duration_minutes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "price_cents" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "free_kids_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "backdrop_colors" "backdrop_color"[] DEFAULT '{}'::backdrop_color[] NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "checked_in_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "cancellation_notice_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "requires_advance_payment" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "requires_quote" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "full_layout_prints" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "grid_layout_prints" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "max_backdrops" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "selection_minutes" integer;--> statement-breakpoint
ALTER TABLE "reservation_time_slots" ADD CONSTRAINT "reservation_time_slots_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservation_time_slots" ADD CONSTRAINT "reservation_time_slots_time_slot_id_time_slots_id_fk" FOREIGN KEY ("time_slot_id") REFERENCES "public"."time_slots"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_fixed_price_check" CHECK ("services"."requires_quote" OR ("services"."price_cents" IS NOT NULL AND "services"."duration_minutes" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "time_slots" ADD CONSTRAINT "time_slots_order_check" CHECK ("time_slots"."end_time" > "time_slots"."start_time") NOT VALID;