CREATE TABLE "users" (
	"clerk_id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"father_name" text,
	"phone" text,
	"birth_date" text,
	"gender" text,
	"role" text DEFAULT 'user' NOT NULL,
	"governorate" text,
	"city" text,
	"address" text,
	"profile_photo" text,
	"login_provider" text DEFAULT 'email',
	"latitude" real,
	"longitude" real,
	"last_seen_at" timestamp,
	"is_banned" boolean DEFAULT false NOT NULL,
	"banned_reason" text,
	"banned_until" timestamp,
	"deleted_at" timestamp,
	"profile_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"clerk_id" text NOT NULL,
	"code" text NOT NULL,
	"name_ar" text,
	"type" text NOT NULL,
	"target_price" real NOT NULL,
	"is_triggered" boolean DEFAULT false NOT NULL,
	"triggered_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_profiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"clerk_id" text NOT NULL,
	"business_name" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"governorate" text NOT NULL,
	"city" text NOT NULL,
	"address" text NOT NULL,
	"logo_url" text,
	"description" text,
	"category" text NOT NULL,
	"trust_score" real DEFAULT 50 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"total_price_entries" serial NOT NULL,
	"view_count" serial NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_profiles_clerk_id_unique" UNIQUE("clerk_id")
);
--> statement-breakpoint
CREATE TABLE "vendor_prices" (
	"id" serial PRIMARY KEY NOT NULL,
	"vendor_id" text NOT NULL,
	"category_id" text NOT NULL,
	"item_name" text NOT NULL,
	"item_name_en" text,
	"unit" text DEFAULT 'وحدة' NOT NULL,
	"buy_price" real,
	"sell_price" real,
	"notes" text,
	"governorate" text,
	"city" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"update_frequency" text DEFAULT 'daily' NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"business_name" text NOT NULL,
	"owner_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"governorate" text,
	"city" text,
	"address" text,
	"category" text,
	"description" text,
	"document_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_overrides" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"type" text NOT NULL,
	"price_syp" real NOT NULL,
	"is_manual" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rate_overrides_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "override_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"price_type" text NOT NULL,
	"key" text NOT NULL,
	"action" text NOT NULL,
	"price_syp" real,
	"changed_by" text,
	"changed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "user_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"ip" text DEFAULT '' NOT NULL,
	"user_agent" text DEFAULT '' NOT NULL,
	"device_name" text DEFAULT '' NOT NULL,
	"device_type" text DEFAULT 'desktop' NOT NULL,
	"os" text DEFAULT '' NOT NULL,
	"browser" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_log" (
	"log_id" serial PRIMARY KEY NOT NULL,
	"notif_id" bigint NOT NULL,
	"title" varchar(255) NOT NULL,
	"body" text NOT NULL,
	"type" varchar(50) DEFAULT 'info' NOT NULL,
	"icon" varchar(50) DEFAULT 'bell' NOT NULL,
	"recipient_type" varchar(20) DEFAULT 'all' NOT NULL,
	"target_user_id" varchar(255),
	"user_id" varchar(255),
	"action_url" varchar(500) DEFAULT '/app/home',
	"status" varchar(20) DEFAULT 'queued' NOT NULL,
	"dedup_hash" varchar(64) NOT NULL,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_prefs" (
	"user_id" text PRIMARY KEY NOT NULL,
	"notification_read_ids" text DEFAULT '[]' NOT NULL,
	"notification_dismissed_ids" text DEFAULT '[]' NOT NULL,
	"vendor_ratings" text DEFAULT '{}' NOT NULL,
	"notification_prefs" text DEFAULT '{}' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"symbol" text NOT NULL,
	"price_syp" real NOT NULL,
	"price_usd" real,
	"captured_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "rate_snapshots_symbol_captured_at_idx" ON "rate_snapshots" USING btree ("symbol","captured_at");