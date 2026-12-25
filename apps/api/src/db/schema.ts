import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Số lớn (tu vi, linh thạch) lưu numeric, đọc ra dạng chuỗi để không mất chính xác (mục 2.5). */
const bigAmount = (name: string) => numeric(name, { precision: 40, scale: 0 });

/** Tài khoản đăng nhập bằng Google. Mỗi tài khoản có tối đa một hồ sơ (players.account_id). */
export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Mã cố định của tài khoản Google; email có thể đổi nên chỉ để hiện cho chính chủ. */
  googleSub: text("google_sub").notNull().unique(),
  email: text("email"),
  /** Khóa ký file save của tài khoản này, không bao giờ gửi ra ngoài. */
  saveKey: uuid("save_key").notNull().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Phiên đăng nhập của tài khoản. Chỉ lưu mã băm của token trong cookie. */
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_account_idx").on(t.accountId)],
);

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  /**
   * Chủ hồ sơ. Null là hồ sơ gốc từ thời một mật khẩu, chưa nối Gmail; chỉ có tối đa một.
   * Không nằm trong bản sao lưu và không đổi khi khôi phục hay chơi lại.
   */
  accountId: uuid("account_id")
    .unique()
    .references(() => accounts.id),
  name: text("name").notNull(),
  /** Linh căn chung kiểu cũ; nay nằm ở characters. Tu sĩ chưa có linh căn riêng thì suy từ đây. */
  spiritRoot: jsonb("spirit_root").notNull(),
  /**
   * realm_level, cultivation_exp, dao_seeds ở đây và techniques.equipped là cách lưu cũ, khi mọi tu sĩ
   * dùng chung. Nay nằm ở bảng characters; giữ cột để đọc bản sao lưu cũ (db/split-cultivation.ts).
   */
  realmLevel: integer("realm_level").notNull().default(0),
  cultivationExp: bigAmount("cultivation_exp").notNull().default("0"),
  /** Mã Đạo chủng đã chọn khi lên đại cảnh giới. */
  daoSeeds: jsonb("dao_seeds")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  pillToxicity: integer("pill_toxicity").notNull().default(0),
  alchemyExp: integer("alchemy_exp").notNull().default(0),
  /** Đan phương đã tìm được; loại mở sẵn không ghi ở đây. */
  recipes: jsonb("recipes")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /** Đan lô đang dùng (data/alchemy.ts). */
  furnaceId: text("furnace_id").notNull().default("lo-dat-nung"),
  /** Hào quang, cánh và vệt chân đã nhận (COSMETICS), dùng chung cho mọi tu sĩ. */
  auras: jsonb("auras")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  version: integer("version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const currencies = pgTable(
  "currencies",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    amount: bigAmount("amount").notNull().default("0"),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.code] })],
);

export const eventLog = pgTable(
  "event_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    payload: jsonb("payload")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("event_log_player_created_idx").on(t.playerId, t.createdAt.desc())],
);

/** Tu sĩ của người chơi (mục 1.8b). Mỗi tu sĩ tu luyện riêng: cảnh giới, tu vi, Đạo chủng, công pháp lắp. */
export const characters = pgTable(
  "characters",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    characterId: text("character_id").notNull(),
    unlocked: boolean("unlocked").notNull().default(false),
    realmLevel: integer("realm_level").notNull().default(0),
    cultivationExp: bigAmount("cultivation_exp").notNull().default("0"),
    daoSeeds: jsonb("dao_seeds")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    /** Mã công pháp đang lắp, theo thứ tự lắp; công kích đứng đầu là chủ tu. */
    techniques: jsonb("techniques")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    masteryExp: bigAmount("mastery_exp").notNull().default("0"),
    /** Null: chưa mở khóa, hoặc mở từ thời dùng chung linh căn (services/spirit-root.ts). */
    spiritRoot: jsonb("spirit_root"),
    meridians: jsonb("meridians")
      .notNull()
      .default(sql`'[]'::jsonb`),
    daoHeart: jsonb("dao_heart")
      .notNull()
      .default(sql`'{}'::jsonb`),
    /** Ngoại trang đang mặc, đã nhận và mảnh vũ khí truyền thuyết (contracts/wardrobe.ts). */
    wardrobe: jsonb("wardrobe")
      .notNull()
      .default(sql`'{}'::jsonb`),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.characterId] })],
);

/** Tiến độ và kỷ lục từng giới, theo chế độ chơi. */
export const zoneProgress = pgTable(
  "zone_progress",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    zoneId: text("zone_id").notNull(),
    mode: text("mode").notNull(),
    cleared: boolean("cleared").notNull().default(false),
    bestTimeSec: integer("best_time_sec"),
    bestKills: integer("best_kills").notNull().default(0),
    /** Leo tháp: số tầng cao nhất đã vượt trong trọng ứng với giới này. */
    bestFloor: integer("best_floor"),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.zoneId, t.mode] })],
);

/** Trận survivors (mục 2.8). status: active, victory, dead, retreat, abandoned. */
export const runs = pgTable(
  "runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    zoneId: text("zone_id").notNull(),
    mode: text("mode").notNull(),
    characterId: text("character_id").notNull(),
    seed: text("seed").notNull(),
    /** Seed rút phần thưởng. Không gửi cho client, kể cả sau trận. */
    rewardSeed: uuid("reward_seed").notNull().defaultRandom(),
    loadout: jsonb("loadout")
      .notNull()
      .default(sql`'{}'::jsonb`),
    status: text("status").notNull().default("active"),
    result: jsonb("result"),
    /** RunOutcome đã trả cho client; gửi finish lại thì trả đúng cái này. */
    outcome: jsonb("outcome"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [
    // Tối đa một trận đang chơi cho mỗi người chơi.
    uniqueIndex("runs_one_active_idx")
      .on(t.playerId)
      .where(sql`${t.status} = 'active'`),
    index("runs_player_started_idx").on(t.playerId, t.startedAt.desc()),
  ],
);

/** Buff đan hết theo số trận (mục 2.5); Tâm ma hết theo giờ thật, ghi ở `expiresAt`. */
export const buffs = pgTable(
  "buffs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** Tu sĩ chịu buff; null là dùng chung. */
    characterId: text("character_id"),
    code: text("code").notNull(),
    value: numeric("value", { precision: 12, scale: 4 }).notNull(),
    runsLeft: integer("runs_left").notNull(),
    /** Có giá trị thì buff không trừ theo trận mà hết lúc này. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("buffs_player_idx").on(t.playerId)],
);

/** Đồ xếp chồng: thảo dược, đan dược, bí tịch, nguyên liệu. */
export const stacks = pgTable(
  "stacks",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    quality: text("quality").notNull(),
    qty: integer("qty").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.code, t.quality] })],
);

/** Trang bị, mỗi món một dòng (mục 2.5). equipped_by là character_id đang mặc. */
export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    templateId: text("template_id").notNull(),
    slot: text("slot").notNull(),
    quality: text("quality").notNull(),
    itemLevel: integer("item_level").notNull(),
    enhanceLevel: integer("enhance_level").notNull().default(0),
    main: jsonb("main").notNull(),
    affixes: jsonb("affixes").notNull(),
    talent: text("talent"),
    /** Hệ ngũ hành, null là không có hệ. */
    element: text("element"),
    equippedBy: text("equipped_by"),
    locked: boolean("locked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("items_player_idx").on(t.playerId, t.createdAt.desc()),
    // Mỗi tu sĩ chỉ mặc một món mỗi nhóm.
    uniqueIndex("items_equipped_slot_idx")
      .on(t.playerId, t.equippedBy, t.slot)
      .where(sql`${t.equippedBy} is not null`),
  ],
);

/** Công pháp đã học (mục 1.6), mỗi công pháp một dòng. Số ô mỗi loại do service kiểm. */
export const techniques = pgTable(
  "techniques",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    techniqueId: text("technique_id").notNull(),
    quality: text("quality").notNull(),
    layer: integer("layer").notNull().default(1),
    /** Điểm thành thục đã tích trong tầng này. */
    mastery: integer("mastery").notNull().default(0),
    /** Số lần đột phá sau tầng 9 và nhánh đã chọn ("a" hoặc "b"). */
    rank: integer("rank").notNull().default(0),
    path: text("path"),
    equipped: boolean("equipped").notNull().default(false),
    learnedAt: timestamp("learned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.techniqueId] })],
);

/** Nút Linh mạch đã mua (mục 1.8b), dùng chung cho mọi tu sĩ. */
export const metaUpgrades = pgTable(
  "meta_upgrades",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
    level: integer("level").notNull(),
    /** Linh thạch đã trả; null là mua hết theo giá cũ, trước khi tăng giá. */
    spent: integer("spent"),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.nodeId] })],
);

/** Thưởng thành tựu đã nhận: `tier` là số bậc đã nhận. Tiến độ tính lại từ các bảng khác. */
export const achievementClaims = pgTable(
  "achievement_claims",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    tier: integer("tier").notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.achievementId] })],
);

/**
 * Linh sủng đang nuôi, mỗi loại một dòng; con trùng và trứng nằm trong stacks. slot 1 là linh sủng
 * chính, 2 chỉ theo Ngự thú sư. Con tặng sẵn chưa có dòng thì vẫn tính là có.
 */
export const spiritPets = pgTable(
  "spirit_pets",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    petId: text("pet_id").notNull(),
    quality: text("quality").notNull(),
    exp: integer("exp").notNull().default(0),
    slot: integer("slot"),
  },
  (t) => [
    primaryKey({ columns: [t.playerId, t.petId] }),
    uniqueIndex("spirit_pets_slot_idx")
      .on(t.playerId, t.slot)
      .where(sql`${t.slot} is not null`),
  ],
);

/** Cấp của đan lô đã nâng. Có lô nào thì suy từ giới đã phá đảo, không ghi ở đây. */
export const furnaces = pgTable(
  "furnaces",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    furnaceId: text("furnace_id").notNull(),
    level: integer("level").notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.furnaceId] })],
);

/** Bản sao lưu toàn bộ dữ liệu người chơi (T31): tự tạo mỗi ngày, giữ 14 bản. */
export const snapshots = pgTable(
  "snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** auto, manual, before-restore, before-import, before-reset. */
    reason: text("reason").notNull(),
    data: jsonb("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("snapshots_player_created_idx").on(t.playerId, t.createdAt.desc())],
);
