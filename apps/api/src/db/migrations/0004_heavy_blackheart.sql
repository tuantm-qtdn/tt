CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"template_id" text NOT NULL,
	"slot" text NOT NULL,
	"quality" text NOT NULL,
	"item_level" integer NOT NULL,
	"enhance_level" integer DEFAULT 0 NOT NULL,
	"main" jsonb NOT NULL,
	"affixes" jsonb NOT NULL,
	"talent" text,
	"equipped_by" text,
	"locked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "items_player_idx" ON "items" USING btree ("player_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "items_equipped_slot_idx" ON "items" USING btree ("player_id","equipped_by","slot") WHERE "items"."equipped_by" is not null;