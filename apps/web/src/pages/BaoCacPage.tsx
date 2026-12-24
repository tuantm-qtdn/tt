import {
  type Chest,
  CHEST_TIMES,
  chestItemLevel,
  chestOdds,
  chestPrice,
  CHESTS,
  chestZone,
  GAME_DATA,
  PET_EGG,
  type OpenChestResult,
  QUALITIES,
  type QualityId,
  scrollQuality,
  scrollTechnique,
  stackName,
  setOfZone,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { audio } from "../audio/audio.ts";
import { Button } from "../components/ui/Button.tsx";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { Card } from "../components/ui/Card.tsx";
import { CHEST_FX, ChestOpening } from "../components/ui/ChestOpening.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { SetTag } from "../components/ui/GearSets.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import {
  AlchemyIcon,
  ItemIcon,
  PetIcon,
  SmallIcon,
  TechniqueIcon,
} from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";

const vn = (n: number) => n.toLocaleString("vi-VN");
const quality = (id: QualityId) => QUALITIES.find((q) => q.id === id);
/** Phẩm cao nhất chỉ 0,1% nên cần hai số lẻ. */
export const oddsText = (chance: number): string =>
  `${(chance * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

const WHERE: Record<Chest["id"], { to: string; text: string }> = {
  duoc: { to: "/them/luyen-dan", text: "Đi luyện đan" },
  "bi-tich": { to: "/cong-phap", text: "Tới Công pháp" },
  "trang-bi": { to: "/hanh-trang", text: "Tới Hành trang" },
  "linh-thu": { to: "/them/linh-sung", text: "Đi ấp trứng" },
};

/** Bảo Các: mua rương bằng linh thạch. Server rút đồ (POST /shop/open), màn này chỉ hiện kết quả. */
export function BaoCacPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** `no` đổi mỗi lần mở để hiệu ứng chạy lại từ đầu. */
  const [opened, setOpened] = useState<{ no: number; result: OpenChestResult } | null>(null);

  // Tải sẵn hiệu ứng để bấm mở là chạy ngay.
  useEffect(() => {
    new Image().src = CHEST_FX;
  }, []);

  if (!player) return null;
  const zone = chestZone(player.zones, GAME_DATA.zones);
  const stones = player.currencies["linh-thach"] ?? 0;

  const buy = (chest: Chest, times: number) => {
    setBusy(true);
    setError(null);
    act<OpenChestResult>("/shop/open", { chestId: chest.id, times }, { items: true })
      .then((result) => {
        setOpened((o) => ({ no: (o?.no ?? 0) + 1, result }));
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  const buttons = (chest: Chest) => (
    <div className="grid grid-cols-2 gap-2">
      {CHEST_TIMES.map((times) => {
        const price = chestPrice(chest, zone, times);
        return (
          <Button
            key={times}
            variant={times === 1 ? "secondary" : "gold"}
            disabled={busy || stones < price}
            aria-label={`Mở ${times} ${chest.name}, giá ${vn(price)} linh thạch`}
            onClick={() => buy(chest, times)}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap !px-1"
          >
            Mở {times}
            <SmallIcon icon="linh-thach" />
            {vn(price)}
          </Button>
        );
      })}
    </div>
  );

  const openedChest = CHESTS.find((c) => c.id === opened?.result.chestId);
  return (
    <div className="flex flex-col gap-3 p-4">
      <PageHeader title="Bảo Các" />
      <p className="m-0 text-lg text-muted">
        <Fx name="coin-spin" loop className="float-left mr-2" />
        Kho rương theo giới cao nhất đã phá đảo: <span className="text-text">{zone.name}</span>. Phá
        đảo giới cao hơn thì đồ tốt hơn, giá cũng tăng.
      </p>
      {error ? (
        <Card className="text-lg text-[#f87171]">
          <span role="alert">{error}</span>
        </Card>
      ) : null}

      {CHESTS.map((c) => (
        <Card key={c.id} className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <ItemIcon item={`ruong-${c.id}`} zoom={2} />
            <div className="min-w-0 flex-1 text-lg">
              <h2 className="m-0 text-2xl font-normal text-gold">{c.name}</h2>
              <p className="m-0">{c.desc}</p>
              <p className="m-0 text-muted">
                Mỗi rương ra {c.rolls}{" "}
                {c.id === "duoc"
                  ? "cây"
                  : c.id === "bi-tich"
                    ? "cuốn"
                    : c.id === "linh-thu"
                      ? "trứng"
                      : "món"}
                {c.id === "trang-bi"
                  ? `, cấp đồ ${chestItemLevel(zone)}, có thể ra món bộ ${setOfZone(zone.id, GAME_DATA)?.name}`
                  : ""}
              </p>
            </div>
          </div>
          {buttons(c)}
        </Card>
      ))}

      <Card className="flex flex-col gap-1 text-lg">
        <h2 className="m-0 text-2xl font-normal text-gold">Tỉ lệ ra phẩm</h2>
        <ul className="m-0 flex list-none flex-col p-0">
          {chestOdds(zone).map((o) => (
            <li key={o.quality} className="flex justify-between">
              <span style={{ color: quality(o.quality)?.color }}>{quality(o.quality)?.name}</span>
              <span>{oddsText(o.chance)}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 text-muted">
          Tính riêng cho từng thứ trong rương, bằng tỉ lệ đồ rơi ở Lịch luyện {zone.name}. Cơ duyên
          không ảnh hưởng. Bí tịch ở giới này cao nhất là{" "}
          {quality(scrollQuality(zone, "than"))?.name}, phẩm cao hơn tính về phẩm này; quyển mạnh
          khó ra hơn quyển yếu.
        </p>
      </Card>

      {opened && openedChest ? (
        <Modal open title={openedChest.name} onClose={() => setOpened(null)}>
          <Reveal key={opened.no} result={opened.result} />
          {opened.result.recipes.map((id) => (
            <p
              key={id}
              className="m-0 mt-2 flex items-center justify-center gap-2 text-lg text-gold"
            >
              <ItemIcon item="dan-phuong" />
              Học được đan phương {stackName(id)}!
            </p>
          ))}
          <div className="mt-3 flex flex-col gap-2">
            {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
            {buttons(openedChest)}
            <Link to={WHERE[openedChest.id].to} className="text-center text-lg text-muted">
              {WHERE[openedChest.id].text}
            </Link>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

interface Loot {
  key: string;
  name: string;
  quality: QualityId;
  qty: number;
  icon: React.ReactNode;
}

/** Đồ mở được, phẩm cao xếp trước. */
function lootOf(r: OpenChestResult): Loot[] {
  const tier = (q: QualityId) => quality(q)?.tier ?? 0;
  return [
    ...r.items.map((i) => ({
      key: i.id,
      name: GAME_DATA.gearTemplates.find((t) => t.id === i.templateId)?.name ?? i.templateId,
      quality: i.quality,
      qty: 1,
      icon: (
        <>
          <SetTag templateId={i.templateId} />
          {i.element ? (
            <span className="absolute right-0.5 top-0.5">
              <SmallIcon icon={`he-${i.element}`} />
            </span>
          ) : null}
          <ItemIcon item={i.templateId} />
        </>
      ),
    })),
    ...r.stacks.map((s) => {
      const technique = scrollTechnique(s.code);
      return {
        key: `${s.code}-${s.quality}`,
        name: technique
          ? (GAME_DATA.techniques.find((t) => t.id === technique)?.name ?? s.code)
          : stackName(s.code),
        quality: s.quality,
        qty: s.qty,
        icon: technique ? (
          <TechniqueIcon technique={technique} />
        ) : s.code === PET_EGG ? (
          <PetIcon pet={PET_EGG} />
        ) : (
          <AlchemyIcon code={s.code} />
        ),
      };
    }),
  ].sort((a, b) => tier(b.quality) - tier(a.quality));
}

/** Từ Địa phẩm trở lên thì có viên ngọc xoay mừng trên đồ. */
const RARE_TIER = 4;

/** Rương bật mở rồi đồ hiện ra; chạm vào rương để bỏ qua hiệu ứng. */
function Reveal({ result }: { result: OpenChestResult }) {
  const [skip, setSkip] = useState(false);
  const [shown, setShown] = useState(false);
  const loot = lootOf(result);
  return (
    <>
      <button
        type="button"
        aria-label="Bỏ qua hiệu ứng"
        disabled={shown}
        onClick={() => setSkip(true)}
        className="block w-full overflow-hidden border-0 bg-transparent p-0"
      >
        <ChestOpening
          skip={skip}
          onDone={() => {
            setShown(true);
            audio.play("nhat-do");
          }}
        />
      </button>
      {shown && (quality(loot[0]?.quality ?? "pham")?.tier ?? 0) >= RARE_TIER ? (
        <Fx name="gem-spin" loop className="mx-auto -mt-8" />
      ) : null}
      <ul
        role="status"
        aria-label="Đồ nhận được"
        className={`m-0 mt-2 flex list-none flex-wrap justify-center gap-2 p-0 ${shown ? "" : "invisible"}`}
      >
        {loot.map((l) => (
          <li
            key={l.key}
            className="px-frame relative !m-0 flex w-[82px] flex-col items-center gap-1 p-1.5 text-center text-base leading-none"
            style={{
              ["--px-c" as string]: quality(l.quality)?.color,
              backgroundColor: `color-mix(in srgb, ${quality(l.quality)?.color} 16%, var(--color-panel-2))`,
            }}
          >
            {l.icon}
            <Shine quality={l.quality} seed={l.key} />
            {l.name}
            {l.qty > 1 ? <span className="text-lg leading-none text-gold">×{l.qty}</span> : null}
            <span className="mt-auto" style={{ color: quality(l.quality)?.color }}>
              {quality(l.quality)?.name}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
