CREATE TABLE "meta_upgrades" (
	"player_id" uuid NOT NULL,
	"node_id" text NOT NULL,
	"level" integer NOT NULL,
	CONSTRAINT "meta_upgrades_player_id_node_id_pk" PRIMARY KEY("player_id","node_id")
);
--> statement-breakpoint
ALTER TABLE "meta_upgrades" ADD CONSTRAINT "meta_upgrades_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;