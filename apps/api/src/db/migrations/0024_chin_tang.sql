-- Mọi cảnh giới từ 4 giai sang 9 tầng: bậc cũ, bậc mới đầu tiên, số tầng của giai, tu vi một tầng.
-- Phải khớp OLD_STAGES trong ../nine-stages.ts.
CREATE TEMPORARY TABLE "chin_tang" ON COMMIT DROP AS
  SELECT * FROM (VALUES
    (9, 9, 2, 900),
    (10, 11, 2, 1100),
    (11, 13, 2, 1340),
    (12, 15, 3, 1090),
    (13, 18, 2, 1990),
    (14, 20, 2, 2430),
    (15, 22, 2, 2960),
    (16, 24, 3, 2410),
    (17, 27, 2, 4410),
    (18, 29, 2, 5380),
    (19, 31, 2, 6560),
    (20, 33, 3, 5340),
    (21, 36, 2, 9770),
    (22, 38, 2, 11920),
    (23, 40, 2, 14540),
    (24, 42, 3, 11820),
    (25, 45, 2, 21630),
    (26, 47, 2, 26390),
    (27, 49, 2, 32200),
    (28, 51, 3, 26190),
    (29, 54, 2, 47920),
    (30, 56, 2, 58470),
    (31, 58, 2, 71330),
    (32, 60, 3, 58010),
    (33, 63, 2, 116780),
    (34, 65, 2, 142470),
    (35, 67, 2, 173810),
    (36, 69, 3, 141370),
    (37, 72, 3, 195990),
    (38, 75, 3, 239100),
    (39, 78, 2, 437560),
    (40, 80, 1, 1)
  ) AS v("old", "start", "parts", "part");--> statement-breakpoint
UPDATE "characters" c SET
  "realm_level" = m.start + least(m.parts - 1, floor(c."cultivation_exp" / m.part))::int,
  "cultivation_exp" = c."cultivation_exp" - m.part * least(m.parts - 1, floor(c."cultivation_exp" / m.part))
FROM "chin_tang" m WHERE m.old = c."realm_level";--> statement-breakpoint
UPDATE "players" c SET
  "realm_level" = m.start + least(m.parts - 1, floor(c."cultivation_exp" / m.part))::int,
  "cultivation_exp" = c."cultivation_exp" - m.part * least(m.parts - 1, floor(c."cultivation_exp" / m.part))
FROM "chin_tang" m WHERE m.old = c."realm_level";--> statement-breakpoint
UPDATE "runs" t SET "outcome" = t."outcome"
  || CASE WHEN a.start IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmAfter', a.start) END
  || CASE WHEN b.start IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmBefore', b.start) END
FROM "runs" s
LEFT JOIN "chin_tang" a ON to_jsonb(a.old) = s."outcome"->'realmAfter'
LEFT JOIN "chin_tang" b ON to_jsonb(b.old) = s."outcome"->'realmBefore'
WHERE s."id" = t."id" AND (a.start IS NOT NULL OR b.start IS NOT NULL);--> statement-breakpoint
UPDATE "event_log" t SET "payload" = t."payload"
  || CASE WHEN a.start IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmAfter', a.start) END
  || CASE WHEN b.start IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmBefore', b.start) END
FROM "event_log" s
LEFT JOIN "chin_tang" a ON to_jsonb(a.old) = s."payload"->'realmAfter'
LEFT JOIN "chin_tang" b ON to_jsonb(b.old) = s."payload"->'realmBefore'
WHERE s."id" = t."id" AND (a.start IS NOT NULL OR b.start IS NOT NULL);
