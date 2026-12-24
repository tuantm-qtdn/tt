CREATE TABLE "furnaces" (
	"player_id" uuid NOT NULL,
	"furnace_id" text NOT NULL,
	"level" integer NOT NULL,
	CONSTRAINT "furnaces_player_id_furnace_id_pk" PRIMARY KEY("player_id","furnace_id")
);
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "furnace_id" text DEFAULT 'lo-dat-nung' NOT NULL;--> statement-breakpoint
ALTER TABLE "furnaces" ADD CONSTRAINT "furnaces_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;