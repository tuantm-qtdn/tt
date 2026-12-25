import {
  type Chest,
  CHEST_TIMES,
  chestPrice,
  CHESTS,
  chestZone,
  GAME_DATA,
  PET_EGG,
  type OpenChestResult,
  QUALITIES,
  type QualityId,
  scrollTechnique,
  stackName,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { audio } from "../audio/audio.ts";
import { Arrow } from "../components/ui/Arrow.tsx";
import { Button } from "../components/ui/Button.tsx";
import { CHEST_FX, ChestOpening } from "../components/ui/ChestOpening.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { SetTag } from "../components/ui/GearSets.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { InfoButton, Screen } from "../components/ui/Screen.tsx";
import {
  AlchemyIcon,
  ItemIcon,
  PetIcon,
  SmallIcon,
  TechniqueIcon,
} from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { ChestOddsTable, UNIT } from "./ChestOddsTable.tsx";

const vn = (n: number) => n.toLocaleString("vi-VN");
const quality = (id: QualityId) => QUALITIES.find((q) => q.id === id);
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

  const [oddsOf, setOddsOf] = useState<Chest | null>(null);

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

  const buttons = (chest: Chest, layout: string) => (
    <div className={`grid ${layout}`}>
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
    <Screen>
      {error && !opened ? (
        <p role="alert" className="m-0 shrink-0 text-center text-lg leading-none text-[#f87171]">
          {error}
        </p>
      ) : (
        <p className="m-0 flex h-8 shrink-0 items-center justify-center gap-2 text-lg leading-none text-muted">
          <Fx name="coin-spin" loop />
          <span>
            Kho rương theo giới <span className="text-gold">{zone.name}</span>
          </span>
        </p>
      )}
      <div className="grid min-h-[380px] flex-1 grid-cols-2 grid-rows-2 gap-2">
        {CHESTS.map((c) => (
          <section
            key={c.id}
            aria-label={c.name}
            className="px-frame relative flex min-h-0 min-w-0 flex-col items-center bg-panel p-2 text-center"
          >
            <InfoButton
              label={`Tỉ lệ ra đồ của ${c.name}`}
              className="absolute right-1 top-1 z-10"
              onClick={() => setOddsOf(c)}
            />
            <span className="grid min-h-0 flex-1 place-items-center">
              <ItemIcon item={`ruong-${c.id}`} zoom={2} />
            </span>
            <h2 className="m-0 text-xl font-normal leading-none text-gold">{c.name}</h2>
            <p className="m-0 mb-1.5 mt-1 text-base leading-none text-muted">
              {c.rolls} {UNIT[c.id]} mỗi rương
            </p>
            {buttons(c, "w-full gap-1")}
          </section>
        ))}
      </div>

      {oddsOf ? (
        <Modal open title={oddsOf.name} onClose={() => setOddsOf(null)}>
          <ChestOddsTable chest={oddsOf} zone={zone} recipes={player.recipes} />
        </Modal>
      ) : null}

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
            {buttons(openedChest, "grid-cols-2 gap-2")}
            <Link to={WHERE[openedChest.id].to} className="text-center text-lg text-muted">
              {WHERE[openedChest.id].text}
            </Link>
          </div>
        </Modal>
      ) : null}
    </Screen>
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

/** Số ô đồ mỗi trang trong bảng kết quả. */
const PER_PAGE = 10;

/** Rương bật mở rồi đồ hiện ra; chạm vào rương để bỏ qua hiệu ứng. */
function Reveal({ result }: { result: OpenChestResult }) {
  const [skip, setSkip] = useState(false);
  const [shown, setShown] = useState(false);
  const loot = lootOf(result);
  // Mở nhiều thì cất rương đi khi đồ hiện ra và chia trang, để đồ với nút mua vừa một màn.
  const many = loot.length > 4;
  const pages = Math.ceil(loot.length / PER_PAGE);
  const [page, setPage] = useState(0);
  return (
    <>
      <button
        type="button"
        aria-label="Bỏ qua hiệu ứng"
        disabled={shown}
        onClick={() => setSkip(true)}
        className={`block w-full overflow-hidden border-0 bg-transparent p-0 ${
          shown && many ? "hidden" : ""
        }`}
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
        <Fx name="gem-spin" loop className={`mx-auto -mt-8 ${many ? "hidden" : ""}`} />
      ) : null}
      <ul
        role="status"
        aria-label="Đồ nhận được"
        className={`m-0 mt-2 flex list-none flex-wrap justify-center gap-2 p-0 ${many ? "[@media(max-height:760px)]:gap-1" : ""} ${shown ? "" : many ? "hidden" : "invisible"}`}
      >
        {loot.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((l) => (
          <li
            key={l.key}
            className={`px-frame relative !m-0 flex w-[82px] flex-col items-center gap-1 p-1.5 text-center text-base leading-none ${
              many ? "[@media(max-height:760px)]:w-[65px] [@media(max-height:760px)]:p-1" : ""
            }`}
            style={{
              ["--px-c" as string]: quality(l.quality)?.color,
              backgroundColor: `color-mix(in srgb, ${quality(l.quality)?.color} 16%, var(--color-panel-2))`,
            }}
          >
            {l.icon}
            <Shine quality={l.quality} seed={l.key} />
            {l.name}
            {l.qty > 1 ? <span className="text-lg leading-none text-gold">×{l.qty}</span> : null}
            <span
              className={`mt-auto ${many ? "[@media(max-height:760px)]:sr-only" : ""}`}
              style={{ color: quality(l.quality)?.color }}
            >
              {quality(l.quality)?.name}
            </span>
          </li>
        ))}
      </ul>
      {shown && pages > 1 ? (
        <div className="mt-2 flex items-center justify-center gap-2 text-lg">
          <Arrow
            dir={-1}
            label="Trang trước"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          />
          {page + 1}/{pages}
          <Arrow
            dir={1}
            label="Trang sau"
            disabled={page === pages - 1}
            onClick={() => setPage(page + 1)}
          />
        </div>
      ) : null}
    </>
  );
}
