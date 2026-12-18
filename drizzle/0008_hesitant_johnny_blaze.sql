CREATE TABLE "messenger_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"psid" text NOT NULL,
	"display_name" text,
	"customer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messenger_contacts_psid_unique" UNIQUE("psid")
);
--> statement-breakpoint
ALTER TABLE "messenger_contacts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "booking_links" ALTER COLUMN "customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "mobile" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_links" ADD COLUMN "messenger_contact_id" uuid;--> statement-breakpoint
ALTER TABLE "messenger_contacts" ADD CONSTRAINT "messenger_contacts_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messenger_contacts_customer_id_idx" ON "messenger_contacts" USING btree ("customer_id");--> statement-breakpoint
ALTER TABLE "booking_links" ADD CONSTRAINT "booking_links_messenger_contact_id_messenger_contacts_id_fk" FOREIGN KEY ("messenger_contact_id") REFERENCES "public"."messenger_contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_links_messenger_contact_id_idx" ON "booking_links" USING btree ("messenger_contact_id");--> statement-breakpoint
ALTER TABLE "booking_links" ADD CONSTRAINT "booking_links_owner_check" CHECK (("booking_links"."customer_id" IS NOT NULL) <> ("booking_links"."messenger_contact_id" IS NOT NULL));