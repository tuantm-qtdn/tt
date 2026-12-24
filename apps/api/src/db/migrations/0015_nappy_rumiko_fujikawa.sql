CREATE TABLE "spirit_pets" (
	"player_id" uuid NOT NULL,
	"pet_id" text NOT NULL,
	"quality" text NOT NULL,
	"exp" integer DEFAULT 0 NOT NULL,
	"slot" integer,
	CONSTRAINT "spirit_pets_player_id_pet_id_pk" PRIMARY KEY("player_id","pet_id")
);
--> statement-breakpoint
ALTER TABLE "spirit_pets" ADD CONSTRAINT "spirit_pets_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "spirit_pets_slot_idx" ON "spirit_pets" USING btree ("player_id","slot") WHERE "spirit_pets"."slot" is not null;