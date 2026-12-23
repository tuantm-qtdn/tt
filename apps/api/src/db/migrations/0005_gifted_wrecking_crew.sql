CREATE TABLE "techniques" (
	"player_id" uuid NOT NULL,
	"technique_id" text NOT NULL,
	"quality" text NOT NULL,
	"layer" integer DEFAULT 1 NOT NULL,
	"equipped" boolean DEFAULT false NOT NULL,
	"learned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "techniques_player_id_technique_id_pk" PRIMARY KEY("player_id","technique_id")
);
--> statement-breakpoint
ALTER TABLE "techniques" ADD CONSTRAINT "techniques_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;