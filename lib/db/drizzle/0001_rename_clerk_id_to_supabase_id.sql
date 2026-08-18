-- Rename legacy clerk_id columns to supabase_id across all tables.
-- Non-destructive: all existing data is preserved, only the column name changes.

ALTER TABLE "users" RENAME COLUMN "clerk_id" TO "supabase_id";
--> statement-breakpoint
ALTER TABLE "price_alerts" RENAME COLUMN "clerk_id" TO "supabase_id";
--> statement-breakpoint
ALTER TABLE "vendor_profiles" RENAME COLUMN "clerk_id" TO "supabase_id";
--> statement-breakpoint
ALTER TABLE "vendor_profiles" RENAME CONSTRAINT "vendor_profiles_clerk_id_unique" TO "vendor_profiles_supabase_id_unique";
