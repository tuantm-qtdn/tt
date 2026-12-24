ALTER TABLE "buffs" ADD COLUMN "character_id" text;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "realm_level" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "cultivation_exp" numeric(40, 0) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "dao_seeds" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "techniques" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "characters" c SET
	"realm_level" = p."realm_level",
	"cultivation_exp" = p."cultivation_exp",
	"dao_seeds" = p."dao_seeds",
	"techniques" = coalesce(
		(SELECT jsonb_agg(t."technique_id" ORDER BY t."technique_id") FROM "techniques" t WHERE t."player_id" = p."id" AND t."equipped"),
		'[]'::jsonb
	)
FROM "players" p
WHERE p."id" = c."player_id" AND c."unlocked";
