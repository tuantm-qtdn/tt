import {
  AlchemyIcon,
  ItemIcon,
  SkillIcon,
  SmallIcon,
  TechniqueIcon,
} from "../components/ui/SheetIcon.tsx";
import { ALCHEMY_SHEET, SKILL_SHEET, SMALL_SHEET, TECHNIQUE_SHEET } from "../game/icon-sheets.ts";
import { ITEM_GROUPS } from "../game/item-manifest.ts";
import { GROUNDS, groundTexture, SPRITES } from "../game/sprite-manifest.ts";
import { useEffect, useState } from "react";

interface Atlas {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
}

const ZOOM = 2;

/** Trang xem mọi hình màn trận trên nền thật của giới, cùng mọi icon: /dev/sprites. */
export function DevSpritesPage() {
  const [atlas, setAtlas] = useState<Atlas | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/sprites/atlas.json")
      .then((r) => r.json() as Promise<Atlas>)
      .then((a) => {
        if (!cancelled) setAtlas(a);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const ground = GROUNDS[0] ? `url(/sprites/${groundTexture(GROUNDS[0].zoneId)}.webp)` : undefined;

  return (
    <div className="flex flex-col gap-3 p-5">
      <h1 className="m-0 text-3xl text-gold">Hình màn trận</h1>
      <p className="m-0 text-muted">{atlas ? `${SPRITES.length} hình` : "Đang tải…"}</p>
      <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
        {SPRITES.map((e) => {
          const f = atlas?.frames[e.key]?.frame;
          return (
            <li key={e.key} className="flex flex-col items-center gap-1 text-center leading-none">
              <div
                className="grid h-24 w-full place-items-center"
                style={{ backgroundImage: ground, imageRendering: "pixelated" }}
              >
                {f ? (
                  <div
                    role="img"
                    aria-label={e.name}
                    style={{
                      width: f.w,
                      height: f.h,
                      transform: `scale(${ZOOM})`,
                      background: `url(/sprites/atlas.webp) -${f.x}px -${f.y}px`,
                      imageRendering: "pixelated",
                    }}
                  />
                ) : null}
              </div>
              <span>{e.name}</span>
              <span className="text-sm text-muted">{e.key}</span>
            </li>
          );
        })}
      </ul>
      <h2 className="m-0 text-2xl text-gold">Thần thông</h2>
      <div className="flex flex-wrap gap-2">
        {SKILL_SHEET.keys.map((k) => (
          <SkillIcon key={k} skill={k} label={k} zoom={2} />
        ))}
      </div>
      <h2 className="m-0 text-2xl text-gold">Công pháp</h2>
      <div className="flex flex-wrap gap-2">
        {TECHNIQUE_SHEET.keys.map((k) => (
          <TechniqueIcon key={k} technique={k} label={k} zoom={2} />
        ))}
      </div>
      <h2 className="m-0 text-2xl text-gold">Luyện đan</h2>
      <div className="flex flex-wrap gap-2">
        {ALCHEMY_SHEET.keys.map((k) => (
          <AlchemyIcon key={k} code={k} label={k} zoom={2} />
        ))}
      </div>
      <h2 className="m-0 text-2xl text-gold">Icon nhỏ</h2>
      <div className="flex flex-wrap gap-2">
        {SMALL_SHEET.keys.map((k) => (
          <SmallIcon key={k} icon={k} label={k} zoom={2} />
        ))}
      </div>
      {ITEM_GROUPS.map((g) => (
        <section key={g.id} className="flex flex-col gap-2">
          <h2 className="m-0 text-2xl text-gold">{g.name}</h2>
          <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
            {g.items.map((a) => (
              <li key={a.key} className="flex flex-col items-center gap-1 text-center leading-none">
                <ItemIcon item={a.key} label={a.name} zoom={2} />
                <span>{a.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
