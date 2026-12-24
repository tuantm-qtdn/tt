ALTER TABLE "players" ADD COLUMN "recipes" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- Trước đây mọi đan phương đều mở. Ai đã luyện đan nào thì giữ đan phương đó.
UPDATE "players" p SET "recipes" = s.ids FROM (
  SELECT "player_id", jsonb_agg(DISTINCT "payload"->'req'->>'recipeId') AS ids
  FROM "event_log" WHERE "type" = 'alchemy.crafted' AND "payload"->'req'->>'recipeId' IS NOT NULL
  GROUP BY "player_id"
) s WHERE s."player_id" = p."id";
