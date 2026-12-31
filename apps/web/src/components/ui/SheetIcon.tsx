import { PETS } from "@tt/shared";
import {
  ALCHEMY_SHEET,
  BOSS_SHEET,
  cellAt,
  CHARACTER_SHEET,
  type IconSheet,
  ITEM_SHEET,
  OUTFIT_SHEET,
  PET_SHEET,
  sheetRows,
  SKILL_SHEET,
  SMALL_SHEET,
  TECHNIQUE_SHEET,
} from "../../game/icon-sheets.ts";
import { characterSprite } from "../../game/sprite-manifest.ts";
import { assetUrl } from "../../asset.ts";

/** Bội số nguyên để pixel đều; 1.5 vẫn đều trên màn 2x, chỉ dùng cho ô lớn. */
type Zoom = 1 | 1.5 | 2 | 3 | 4;

interface IconProps {
  /** Tên đọc cho trình đọc màn hình; bỏ trống khi ngay cạnh đã có chữ. */
  label?: string;
  zoom?: Zoom;
}

function SheetIcon({ sheet, id, label, zoom = 1 }: IconProps & { sheet: IconSheet; id: string }) {
  const i = sheet.keys.indexOf(id);
  if (i < 0) return label ? <span>{label}</span> : null;
  const { x, y } = cellAt(sheet, i);
  const size = sheet.cell * zoom;
  return (
    <span
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className="inline-block shrink-0"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${assetUrl(`sprites/${sheet.file}`)})`,
        backgroundPosition: `-${x * zoom}px -${y * zoom}px`,
        backgroundSize: `${sheet.columns * size}px ${sheetRows(sheet) * size}px`,
        imageRendering: "pixelated",
      }}
    />
  );
}

/** Vật phẩm 32×32; với trang bị, `item` là mã mẫu. Khung phẩm chất do nơi dùng tự bọc ngoài. */
export const ItemIcon = ({ item, ...rest }: IconProps & { item: string }) => (
  <SheetIcon sheet={ITEM_SHEET} id={item} {...rest} />
);

/** Thần thông và bị động 32×32, theo mã trong dữ liệu. */
export const SkillIcon = ({ skill, ...rest }: IconProps & { skill: string }) => (
  <SheetIcon sheet={SKILL_SHEET} id={skill} {...rest} />
);

/** Bí tịch 32×32 của một công pháp, theo mã trong dữ liệu. Khung phẩm chất do nơi dùng tự bọc. */
export const TechniqueIcon = ({ technique, ...rest }: IconProps & { technique: string }) => (
  <SheetIcon sheet={TECHNIQUE_SHEET} id={technique} {...rest} />
);

/** Thảo dược, đan và lò đan 32×32, theo mã trong dữ liệu luyện đan. */
export const AlchemyIcon = ({ code, ...rest }: IconProps & { code: string }) => (
  <SheetIcon sheet={ALCHEMY_SHEET} id={code} {...rest} />
);

/** Thân trên của tu sĩ 32×32, theo mã tu sĩ. Cần cả người thì dùng WornCharacter. */
export const CharacterIcon = ({ character, ...rest }: IconProps & { character: string }) => (
  <SheetIcon sheet={CHARACTER_SHEET} id={characterSprite(character)} {...rest} />
);

/** Boss 34×34, theo mã yêu thú. */
export const BossIcon = ({ boss, ...rest }: IconProps & { boss: string }) => (
  <SheetIcon sheet={BOSS_SHEET} id={boss} {...rest} />
);

/** Linh sủng theo mã, hoặc trứng (PET_EGG), 34×34. */
export const PetIcon = ({ pet, ...rest }: IconProps & { pet: string }) => (
  <SheetIcon sheet={PET_SHEET} id={PETS.find((p) => p.id === pet)?.sprite ?? pet} {...rest} />
);

/** Pháp y hoặc vũ khí truyền thuyết 32×32, theo mã trong OUTFITS. */
export const OutfitIcon = ({ item, ...rest }: IconProps & { item: string }) => (
  <SheetIcon sheet={OUTFIT_SHEET} id={item} {...rest} />
);

/** Icon 16×16: tài nguyên, `he-<mã hệ>`, `stat-<mã chỉ số>`. */
export const SmallIcon = ({ icon, ...rest }: IconProps & { icon: string }) => (
  <SheetIcon sheet={SMALL_SHEET} id={icon} {...rest} />
);
