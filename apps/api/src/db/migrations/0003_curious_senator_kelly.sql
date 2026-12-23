CREATE TABLE "buffs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"code" text NOT NULL,
	"value" numeric(12, 4) NOT NULL,
	"runs_left" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stacks" (
	"player_id" uuid NOT NULL,
	"code" text NOT NULL,
	"quality" text NOT NULL,
	"qty" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "stacks_player_id_code_quality_pk" PRIMARY KEY("player_id","code","quality")
);
--> statement-breakpoint
ALTER TABLE "buffs" ADD CONSTRAINT "buffs_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stacks" ADD CONSTRAINT "stacks_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "buffs_player_idx" ON "buffs" USING btree ("player_id");