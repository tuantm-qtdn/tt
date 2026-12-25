ALTER TABLE "characters" ADD COLUMN "wardrobe" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "auras" jsonb DEFAULT '[]'::jsonb NOT NULL;