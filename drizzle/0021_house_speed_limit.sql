ALTER TABLE "house_usage" ADD COLUMN "minute_start" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "house_usage" ADD COLUMN "minute_turns" integer DEFAULT 0 NOT NULL;