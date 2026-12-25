-- Mọi cảnh giới từ 4 giai sang 9 tầng. Mỗi dòng là một tầng mới: bậc cũ nó thuộc về, tu vi cả bậc cũ,
-- tu vi các tầng mới thay cho bậc đó, bậc mới, khoảng tu vi mới của tầng [low, high).
-- Phải khớp STAGE_PARTS trong ../nine-stages.ts.
CREATE TEMPORARY TABLE "chin_tang" ON COMMIT DROP AS
  SELECT * FROM (VALUES
    (0, 300, 450, 0, 0, NULL),
    (1, 370, 510, 1, 0, NULL),
    (2, 450, 570, 2, 0, NULL),
    (3, 540, 640, 3, 0, NULL),
    (4, 660, 720, 4, 0, NULL),
    (5, 810, 810, 5, 0, NULL),
    (6, 990, 910, 6, 0, NULL),
    (7, 1210, 1030, 7, 0, NULL),
    (8, 1470, 1150, 8, 0, NULL),
    (9, 1800, 2390, 9, 0, 1170),
    (9, 1800, 2390, 10, 1170, NULL),
    (10, 2190, 2610, 11, 0, 1280),
    (10, 2190, 2610, 12, 1280, NULL),
    (11, 2670, 2840, 13, 0, 1390),
    (11, 2670, 2840, 14, 1390, NULL),
    (12, 3260, 4740, 15, 0, 1510),
    (12, 3260, 4740, 16, 1510, 3090),
    (12, 3260, 4740, 17, 3090, NULL),
    (13, 3980, 3500, 18, 0, 1670),
    (13, 3980, 3500, 19, 1670, NULL),
    (14, 4850, 4180, 20, 0, 2000),
    (14, 4850, 4180, 21, 2000, NULL),
    (15, 5920, 4980, 22, 0, 2380),
    (15, 5920, 4980, 23, 2380, NULL),
    (16, 7230, 9340, 24, 0, 2840),
    (16, 7230, 9340, 25, 2840, 5950),
    (16, 7230, 9340, 26, 5950, NULL),
    (17, 8820, 7760, 27, 0, 3710),
    (17, 8820, 7760, 28, 3710, NULL),
    (18, 10750, 9250, 29, 0, 4420),
    (18, 10750, 9250, 30, 4420, NULL),
    (19, 13120, 11050, 31, 0, 5280),
    (19, 13120, 11050, 32, 5280, NULL),
    (20, 16010, 20700, 33, 0, 6300),
    (20, 16010, 20700, 34, 6300, 13180),
    (20, 16010, 20700, 35, 13180, NULL),
    (21, 19530, 17180, 36, 0, 8210),
    (21, 19530, 17180, 37, 8210, NULL),
    (22, 23830, 20500, 38, 0, 9800),
    (22, 23830, 20500, 39, 9800, NULL),
    (23, 29070, 24460, 40, 0, 11690),
    (23, 29070, 24460, 41, 11690, NULL),
    (24, 35460, 45840, 42, 0, 13950),
    (24, 35460, 45840, 43, 13950, 29190),
    (24, 35460, 45840, 44, 29190, NULL),
    (25, 43260, 38060, 45, 0, 18190),
    (25, 43260, 38060, 46, 18190, NULL),
    (26, 52780, 45420, 47, 0, 21710),
    (26, 52780, 45420, 48, 21710, NULL),
    (27, 64390, 54200, 49, 0, 25900),
    (27, 64390, 54200, 50, 25900, NULL),
    (28, 78560, 101570, 51, 0, 30910),
    (28, 78560, 101570, 52, 30910, 64680),
    (28, 78560, 101570, 53, 64680, NULL),
    (29, 95840, 84320, 54, 0, 40300),
    (29, 95840, 84320, 55, 40300, NULL),
    (30, 116930, 100620, 56, 0, 48090),
    (30, 116930, 100620, 57, 48090, NULL),
    (31, 142650, 120070, 58, 0, 57380),
    (31, 142650, 120070, 59, 57380, NULL),
    (32, 174030, 225000, 60, 0, 68480),
    (32, 174030, 225000, 61, 68480, 143280),
    (32, 174030, 225000, 62, 143280, NULL),
    (33, 233550, 205460, 63, 0, 98190),
    (33, 233550, 205460, 64, 98190, NULL),
    (34, 284940, 245190, 65, 0, 117180),
    (34, 284940, 245190, 66, 117180, NULL),
    (35, 347620, 292590, 67, 0, 139830),
    (35, 347620, 292590, 68, 139830, NULL),
    (36, 424100, 548290, 69, 0, 166870),
    (36, 424100, 548290, 70, 166870, 349160),
    (36, 424100, 548290, 71, 349160, NULL),
    (37, 587960, 679340, 72, 0, 210900),
    (37, 587960, 679340, 73, 210900, 436980),
    (37, 587960, 679340, 74, 436980, NULL),
    (38, 717310, 836900, 75, 0, 259810),
    (38, 717310, 836900, 76, 259810, 538330),
    (38, 717310, 836900, 77, 538330, NULL),
    (39, 875110, 663190, 78, 0, 320070),
    (39, 875110, 663190, 79, 320070, NULL),
    (40, 1, 0, 80, 0, NULL)
  ) AS v("old", "old_exp", "new_exp", "level", "low", "high");--> statement-breakpoint
UPDATE "characters" c SET
  "realm_level" = m.level,
  "cultivation_exp" = floor(c."cultivation_exp" * m.new_exp / m.old_exp) - m.low
FROM "chin_tang" m
WHERE m.old = c."realm_level"
  AND floor(c."cultivation_exp" * m.new_exp / m.old_exp) >= m.low
  AND (m.high IS NULL OR floor(c."cultivation_exp" * m.new_exp / m.old_exp) < m.high);--> statement-breakpoint
UPDATE "players" c SET
  "realm_level" = m.level,
  "cultivation_exp" = floor(c."cultivation_exp" * m.new_exp / m.old_exp) - m.low
FROM "chin_tang" m
WHERE m.old = c."realm_level"
  AND floor(c."cultivation_exp" * m.new_exp / m.old_exp) >= m.low
  AND (m.high IS NULL OR floor(c."cultivation_exp" * m.new_exp / m.old_exp) < m.high);--> statement-breakpoint
UPDATE "runs" t SET "outcome" = t."outcome"
  || CASE WHEN a.level IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmAfter', a.level) END
  || CASE WHEN b.level IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmBefore', b.level) END
FROM "runs" s
LEFT JOIN "chin_tang" a ON a.low = 0 AND to_jsonb(a.old) = s."outcome"->'realmAfter'
LEFT JOIN "chin_tang" b ON b.low = 0 AND to_jsonb(b.old) = s."outcome"->'realmBefore'
WHERE s."id" = t."id" AND (a.level IS NOT NULL OR b.level IS NOT NULL);--> statement-breakpoint
UPDATE "event_log" t SET "payload" = t."payload"
  || CASE WHEN a.level IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmAfter', a.level) END
  || CASE WHEN b.level IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('realmBefore', b.level) END
FROM "event_log" s
LEFT JOIN "chin_tang" a ON a.low = 0 AND to_jsonb(a.old) = s."payload"->'realmAfter'
LEFT JOIN "chin_tang" b ON b.low = 0 AND to_jsonb(b.old) = s."payload"->'realmBefore'
WHERE s."id" = t."id" AND (a.level IS NOT NULL OR b.level IS NOT NULL);
