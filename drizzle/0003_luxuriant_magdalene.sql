ALTER TABLE "packages" ALTER COLUMN "price" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ALTER COLUMN "session_min" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD COLUMN "is_quote_only" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_quote_only_terms_check" CHECK (("packages"."is_quote_only" = true AND "packages"."price" IS NULL AND "packages"."session_min" IS NULL) OR ("packages"."is_quote_only" = false AND "packages"."price" IS NOT NULL AND "packages"."session_min" IS NOT NULL));