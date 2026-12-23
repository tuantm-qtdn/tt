CREATE TABLE "characters" (
	"player_id" uuid NOT NULL,
	"character_id" text NOT NULL,
	"unlocked" boolean DEFAULT false NOT NULL,
	"mastery_exp" numeric(40, 0) DEFAULT '0' NOT NULL,
	"meridians" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dao_heart" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "characters_player_id_character_id_pk" PRIMARY KEY("player_id","character_id")
);
--> statement-breakpoint
CREATE TABLE "zone_progress" (
	"player_id" uuid NOT NULL,
	"zone_id" text NOT NULL,
	"mode" text NOT NULL,
	"cleared" boolean DEFAULT false NOT NULL,
	"best_time_sec" integer,
	"best_kills" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "zone_progress_player_id_zone_id_mode_pk" PRIMARY KEY("player_id","zone_id","mode")
);
--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zone_progress" ADD CONSTRAINT "zone_progress_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;