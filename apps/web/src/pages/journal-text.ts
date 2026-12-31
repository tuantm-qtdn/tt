import {
  ACHIEVEMENTS,
  achievementTitle,
  CHESTS,
  ELEMENTS,
  COSMETIC_NAMES,
  cosmeticById,
  furnaceById,
  legendaryById,
  phantomById,
  OUTFITS,
  GAME_DATA,
  TECHNIQUE_BREAKS,
  TECHNIQUE_PATHS,
  type JournalEntry,
  PETS,
  QUALITIES,
  REALMS,
  stackName,
  TOWER_NODES,
} from "@tt/shared";
import { fmtDuration } from "./KyLucPage.tsx";
import { rewardText } from "./achievement-text.ts";
import { modeName } from "./mode-text.ts";

export type Tone = "gold" | "jade" | "red" | "text";

export interface JournalLine {
  readonly text: string;
  readonly tone: Tone;
  /** Dòng phụ nhỏ hơn, ví dụ đồ hiếm rơi. */
  readonly detail?: string;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const vn = (n: number) => n.toLocaleString("vi-VN");

const realm = (l: unknown) => REALMS[num(l)]?.name ?? `bậc ${num(l)}`;
const elems = (v: unknown) =>
  arr(v)
    .map((e) => ELEMENTS.find((x) => x.id === e)?.name ?? str(e))
    .join(", ");
const zoneName = (id: unknown) => GAME_DATA.zones.find((z) => z.id === id)?.name ?? str(id);
const charName = (id: unknown) => GAME_DATA.characters.find((c) => c.id === id)?.name ?? str(id);
/** Nhật ký từ trước khi mỗi tu sĩ tu luyện riêng không ghi tên tu sĩ. */
const withName = (id: unknown, text: string) => (id ? `${charName(id)}: ${text}` : text);
const quality = (id: unknown) => QUALITIES.find((q) => q.id === id);
const petName = (id: unknown) => PETS.find((x) => x.id === id)?.name ?? str(id);
/** Từ Địa phẩm trở lên tính là đồ hiếm. */
const RARE_TIER = 4;

const STATUS: Record<string, string> = {
  victory: "Thắng trận",
  dead: "Tử trận",
  retreat: "Rút lui",
  abandoned: "Bỏ trận",
};

/** Viết một sự kiện thành chữ; null là không hiện. */
export function journalLine(e: JournalEntry): JournalLine | null {
  const p = obj(e.payload);
  switch (e.type) {
    case "player.created":
      return {
        text: `Nhập đạo với đạo hiệu ${str(p.name)}${p.spiritRoot ? `, linh căn ${elems(obj(p.spiritRoot).elements)}` : ""}.`,
        tone: "gold",
      };
    case "player.spirit_root_rerolled":
      return {
        text: withName(p.characterId, `Tẩy linh căn: ${elems(p.from)} thành ${elems(p.to)}.`),
        tone: "text",
      };
    case "cultivation.breakthrough":
      return {
        text: withName(p.characterId, `Độ kiếp thành công, lên ${realm(p.realmAfter)}!`),
        tone: "gold",
      };
    case "cultivation.breakthrough_failed":
      return {
        text: withName(
          p.characterId,
          `Độ kiếp thất bại, mất ${vn(num(p.lostExp))} tu vi${p.heartDemon === false ? "" : ", bị Tâm ma quấy nhiễu"}.`,
        ),
        tone: "red",
      };
    case "cultivation.dao_seed": {
      const s = GAME_DATA.daoSeeds.find((x) => x.id === p.seedId);
      return {
        text: withName(p.characterId, `Ngưng tụ Đạo chủng ${s?.name ?? str(p.seedId)}.`),
        tone: "gold",
      };
    }
    case "run.finished":
    case "run.abandoned": {
      const r = obj(p.rewards);
      const rare = arr(p.items)
        .map(obj)
        .filter((it) => (quality(it.quality)?.tier ?? 0) >= RARE_TIER)
        .map((it) => {
          const name = GAME_DATA.gearTemplates.find((t) => t.id === it.templateId)?.name;
          return `${name ?? str(it.templateId)} (${quality(it.quality)?.name ?? ""})`;
        });
      const dao = arr(p.daoTam).map((d) => str(obj(d).name));
      const extra = [
        rare.length > 0 ? `Đồ hiếm: ${rare.join(", ")}` : "",
        p.furnace ? `Đan lô mới: ${furnaceById(str(p.furnace))?.name ?? ""}` : "",
        p.shards
          ? `${num(obj(p.shards).qty)} mảnh ${legendaryById(str(obj(p.shards).weaponId))?.name ?? ""}`
          : "",
        p.recipe ? `Đan phương mới: ${stackName(str(p.recipe))}` : "",
        dao.length > 0 ? `Đạo tâm: ${dao.join(", ")}` : "",
        num(p.levelsGained) > 0 ? `Lên ${realm(p.realmAfter)}` : "",
      ].filter(Boolean);
      return {
        text: `${STATUS[str(p.status)] ?? "Kết thúc trận"}: tu vi +${vn(num(r.cultivationExp))}, linh thạch +${vn(num(r.spiritStones))}.`,
        tone: p.status === "victory" ? "jade" : "text",
        ...(extra.length > 0 ? { detail: extra.join(" · ") } : {}),
      };
    }
    case "record.new": {
      const mode = modeName(str(p.mode));
      const where = `${zoneName(p.zoneId)} (${mode}) bằng ${charName(p.characterId)}`;
      // Leo tháp chỉ ghi khi lên tầng cao hơn.
      if (p.mode === "leo-thap" && p.higher)
        return {
          text: `${charName(p.characterId)} leo tới tầng ${num(p.floor)} Thông Thiên Tháp!`,
          tone: "gold",
        };
      if (p.firstClear) return { text: `Lần đầu phá đảo ${where}!`, tone: "gold" };
      const label = p.mode === "vo-tan" ? "sống lâu nhất" : "nhanh nhất";
      return {
        text: `Kỷ lục mới ở ${where}: ${label} ${fmtDuration(num(p.timeSec))} (trước ${fmtDuration(num(p.previousSec))}).`,
        tone: "gold",
      };
    }
    case "item.enhanced":
      return { text: `Cường hóa thành công lên +${num(p.to)}.`, tone: "jade" };
    case "item.enhance_failed":
      return { text: `Cường hóa thất bại, còn +${num(p.to)}.`, tone: "red" };
    case "item.salvaged":
      return {
        text: `Phân giải ${num(p.count)} món, nhận ${vn(num(p.tinhThiet))} tinh thiết.`,
        tone: "text",
      };
    case "technique.learned": {
      const t = GAME_DATA.techniques.find((x) => x.id === p.techniqueId);
      const q = quality(p.quality)?.name ?? "";
      return {
        text: p.from
          ? `Nâng ${t?.name ?? ""} lên ${q}.`
          : `Học được công pháp ${t?.name ?? ""} (${q}).`,
        tone: "jade",
      };
    }
    case "technique.upgraded": {
      const t = GAME_DATA.techniques.find((x) => x.id === p.techniqueId);
      return { text: `${t?.name ?? ""} lên tầng ${num(p.to)}.`, tone: "text" };
    }
    case "technique.breakthrough": {
      const t = GAME_DATA.techniques.find((x) => x.id === p.techniqueId);
      const name = TECHNIQUE_BREAKS[num(p.rank) - 1]?.name ?? "";
      return { text: `${t?.name ?? ""} đột phá tới ${name}.`, tone: "gold" };
    }
    case "technique.path": {
      const t = GAME_DATA.techniques.find((x) => x.id === p.techniqueId);
      const path = t && TECHNIQUE_PATHS[t.kind].find((x) => x.id === p.path);
      return { text: `${t?.name ?? ""} đổi sang nhánh ${path?.name ?? ""}.`, tone: "text" };
    }
    case "alchemy.crafted": {
      const req = obj(p.req);
      const res = obj(p.result);
      const recipe = GAME_DATA.recipes.find((r) => r.id === req.recipeId);
      const ok = num(res.succeeded);
      const total = ok + num(res.failed);
      const patterned = arr(res.pills)
        .map(obj)
        .reduce((sum, x) => sum + (x.pattern ? num(x.qty) : 0), 0);
      return {
        text: `Luyện ${total} lò ${recipe?.name ?? str(req.recipeId)}: thành ${ok}${patterned > 0 ? `, có ${patterned} viên đan văn` : ""}.`,
        tone: patterned > 0 ? "gold" : ok > 0 ? "jade" : "red",
      };
    }
    case "herb.fused":
      return {
        text: `Ghép ${num(p.used)} ${stackName(str(p.code))} thành ${num(p.qty)} cây ${quality(p.quality)?.name ?? ""}.`,
        tone: "text",
      };
    case "furnace.upgraded":
      return {
        text: `Nâng ${furnaceById(str(p.id))?.name ?? ""} lên cấp ${num(p.to)}.`,
        tone: "text",
      };
    case "pill.used": {
      const req = obj(p.req);
      const res = obj(p.result);
      const name = stackName(str(req.code));
      const gain = num(res.cultivationExp);
      return {
        text: `Dùng ${num(res.used)} viên ${name}${gain > 0 ? `, tu vi +${vn(gain)}` : ""}.`,
        tone: "text",
      };
    }
    case "pet.claimed":
      return { text: `Kết khế ước với ${petName(p.petId)}.`, tone: "gold" };
    case "pet.hatched": {
      const list = arr(p.hatched).map(obj);
      return {
        text: `Ấp ${list.length} trứng linh thú.`,
        tone: "jade",
        detail: list
          .map(
            (h) =>
              `${petName(h.petId)} (${quality(h.quality)?.name ?? ""})${h.isNew ? " mới" : ""}`,
          )
          .join(", "),
      };
    }
    case "pet.fused":
      return {
        text: `Dung hợp ${petName(p.petId)} lên ${quality(p.to)?.name ?? ""}.`,
        tone: "gold",
      };
    case "pet.levelled":
      return { text: `${petName(p.petId)} lên cấp ${num(p.to)}.`, tone: "text" };
    case "shop.opened": {
      const chest = CHESTS.find((c) => c.id === p.chestId);
      const rare = [...arr(p.items), ...arr(p.stacks)]
        .map(obj)
        .filter((it) => (quality(it.quality)?.tier ?? 0) >= RARE_TIER)
        .map((it) => {
          const gear = GAME_DATA.gearTemplates.find((t) => t.id === it.templateId)?.name;
          return `${gear ?? stackName(str(it.code))} (${quality(it.quality)?.name ?? ""})`;
        });
      const recipes = arr(p.recipes).map((id) => stackName(str(id)));
      const notes = [
        rare.length > 0 ? `Đồ hiếm: ${rare.join(", ")}` : "",
        recipes.length > 0 ? `Đan phương mới: ${recipes.join(", ")}` : "",
      ].filter(Boolean);
      return {
        text: `Mở ${num(p.times)} ${(chest?.name ?? "rương").toLowerCase()}, tốn ${vn(num(p.cost))} linh thạch.`,
        tone: "text",
        ...(notes.length > 0 ? { detail: notes.join(" · ") } : {}),
      };
    }
    case "meta.upgraded": {
      const n = GAME_DATA.metaNodes.find((m) => m.id === p.nodeId);
      return { text: `Nâng Linh mạch: ${n?.name ?? ""} cấp ${num(p.to)}.`, tone: "text" };
    }
    case "meta.reset":
      return { text: `Tẩy tủy Linh mạch, hoàn ${vn(num(p.refunded))} linh thạch.`, tone: "text" };
    case "tower.upgraded": {
      const n = TOWER_NODES.find((m) => m.id === p.nodeId);
      return { text: `Nâng Tháp đồ: ${n?.name ?? ""} cấp ${num(p.to)}.`, tone: "text" };
    }
    case "tower.reset":
      return { text: `Tẩy Tháp đồ, hoàn ${vn(num(p.refunded))} Tháp ấn.`, tone: "text" };
    case "meridian.opened": {
      const tree = GAME_DATA.meridianTrees.find((t) => t.characterId === p.characterId);
      const n = tree?.nodes.find((x) => x.id === p.nodeId);
      return { text: `${charName(p.characterId)} đả thông huyệt ${n?.name ?? ""}.`, tone: "text" };
    }
    case "achievement.claimed": {
      const names = arr(p.claimed).map((c) => {
        const a = ACHIEVEMENTS.find((x) => x.id === obj(c).id);
        return a ? achievementTitle(a, num(obj(c).to)) : str(obj(c).id);
      });
      const reward = rewardText(obj(p.reward));
      return {
        text: `Nhận thưởng thành tựu${reward ? `: ${reward}` : ""}.`,
        tone: "gold",
        detail: names.join(", "),
      };
    }
    case "outfit.claimed": {
      const robe = OUTFITS.find((o) => o.robe.id === p.itemId)?.robe;
      return {
        text: withName(p.characterId, `Nhận pháp y ${robe?.name ?? str(p.itemId)}.`),
        tone: "gold",
      };
    }
    case "phantom.claimed":
      return {
        text: withName(
          p.characterId,
          `Nhận pháp tướng ${phantomById(str(p.itemId))?.name ?? str(p.itemId)}.`,
        ),
        tone: "gold",
      };
    case "legendary.forged":
      return {
        text: withName(
          p.characterId,
          `Đúc thành vũ khí truyền thuyết ${legendaryById(str(p.itemId))?.name ?? str(p.itemId)}!`,
        ),
        tone: "gold",
      };
    case "aura.claimed": {
      const item = cosmeticById(str(p.id));
      return {
        text: `Nhận ${COSMETIC_NAMES[item?.kind ?? "aura"]} ${item?.name ?? str(p.id)}.`,
        tone: "gold",
      };
    }
    case "save.restored":
      return { text: "Khôi phục dữ liệu từ bản sao lưu.", tone: "gold" };
    case "save.imported":
      return { text: "Đã nhập file save.", tone: "gold" };
    case "character.unlocked":
      return {
        text: `${charName(p.characterId)} nhập môn${p.spiritRoot ? `, linh căn ${elems(p.spiritRoot)}` : ""}.`,
        tone: "gold",
      };
    default:
      return null;
  }
}

export const JOURNAL_GROUPS = [
  { id: "tran", name: "Trận" },
  { id: "tu-luyen", name: "Tu luyện" },
  { id: "vat-pham", name: "Vật phẩm" },
] as const;
type JournalGroup = (typeof JOURNAL_GROUPS)[number]["id"];

/** Phần đầu của mã sự kiện; loại không có ở đây thuộc nhóm Vật phẩm. */
const GROUP_OF: Readonly<Record<string, JournalGroup>> = {
  run: "tran",
  record: "tran",
  player: "tu-luyen",
  character: "tu-luyen",
  cultivation: "tu-luyen",
  technique: "tu-luyen",
  meta: "tu-luyen",
  tower: "tu-luyen",
  meridian: "tu-luyen",
};

export interface JournalRow {
  readonly id: JournalEntry["id"];
  readonly at: string;
  readonly group: JournalGroup;
  readonly line: JournalLine;
}

/**
 * Các dòng hiện ở màn Nhật ký, mới trước. Nâng liền một nút Linh mạch, Tháp đồ nhiều cấp (giữ nút) chỉ hiện
 * cấp cuối, khỏi lấp hết các sự kiện khác.
 */
export function journalRows(list: readonly JournalEntry[]): JournalRow[] {
  return list.flatMap((e, i) => {
    const newer = list[i - 1];
    if (
      (e.type === "meta.upgraded" || e.type === "tower.upgraded") &&
      newer?.type === e.type &&
      obj(newer.payload).nodeId === obj(e.payload).nodeId
    )
      return [];
    const line = journalLine(e);
    const group = GROUP_OF[e.type.split(".")[0] ?? ""] ?? "vat-pham";
    return line ? [{ id: e.id, at: e.createdAt, group, line }] : [];
  });
}
