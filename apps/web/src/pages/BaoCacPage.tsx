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
import { shortNumber } from "../app/short-number.ts";
import { audio } from "../audio/audio.ts";
import { Arrow } from "../components/ui/Arrow.tsx";
import { Button } from "../components/ui/Button.tsx";
import { CHEST_FX, ChestOpening } from "../components/ui/ChestOpening.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { SetTag } from "../components/ui/GearSets.tsx";
import { Price, Ribbon, SubScreen } from "../components/ui/Kit.tsx";
import { FullModal, Modal } from "../components/ui/Modal.tsx";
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
            className="min-h-13 whitespace-nowrap px-1!"
            sub={
              stones < price ? (
                `thiếu ${shortNumber(price - stones)}`
              ) : (
                <Price cost={{ "linh-thach": price }} />
              )
            }
          >
            Mở {times}
          </Button>
        );
      })}
    </div>
  );

  const openedChest = CHESTS.find((c) => c.id === opened?.result.chestId);
  return (
    <SubScreen>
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
      <div className="contents pad:grid pad:min-h-0 pad:flex-1 pad:grid-cols-2 pad:content-center pad:gap-4">
        {CHESTS.map((c) => (
          <section
            key={c.id}
            aria-label={c.name}
            className="px-frame flex min-h-[132px] flex-1 items-center gap-3 bg-panel p-3 pad:max-h-[420px] pad:flex-col pad:justify-center pad:gap-6 pad:p-5"
          >
            <span className="grid w-[84px] shrink-0 place-items-center pad:my-6 pad:scale-[1.75]">
              <ItemIcon item={`ruong-${c.id}`} zoom={2} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 pad:w-full pad:flex-none pad:gap-4">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="m-0 text-2xl font-normal leading-none text-gold">{c.name}</h2>
                  <p className="m-0 mt-1 text-base leading-none text-muted">
                    {c.rolls} {UNIT[c.id]} mỗi rương
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Tỉ lệ ra đồ của ${c.name}`}
                  aria-haspopup="dialog"
                  onClick={() => setOddsOf(c)}
                  className="px-btn h-11 shrink-0 bg-panel-2 px-2.5 pb-1 text-lg leading-none"
                >
                  Tỉ lệ
                </button>
              </div>
              {buttons(c, "grid-cols-2 gap-2")}
            </div>
          </section>
        ))}
      </div>

      {oddsOf ? (
        <Modal open title={oddsOf.name} onClose={() => setOddsOf(null)}>
          <ChestOddsTable chest={oddsOf} zone={zone} recipes={player.recipes} />
        </Modal>
      ) : null}

      {opened && openedChest ? (
        <FullModal
          open
          title={openedChest.name}
          onClose={() => setOpened(null)}
          footer={
            <>
              {error ? <p className="m-0 text-lg text-[#ff8f85]">{error}</p> : null}
              {buttons(openedChest, "grid-cols-2 gap-2")}
              <div className="grid grid-cols-2 gap-2">
                <Link to={WHERE[openedChest.id].to} className="contents">
                  <Button className="min-h-13 px-1!">{WHERE[openedChest.id].text}</Button>
                </Link>
                <Button variant="primary" className="min-h-13" onClick={() => setOpened(null)}>
                  Nhận
                </Button>
              </div>
            </>
          }
        >
          <Ribbon>{openedChest.name}</Ribbon>
          <Reveal key={opened.no} result={opened.result} />
        </FullModal>
      ) : null}
    </SubScreen>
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
const PER_PAGE = 8;

/** Rương bật mở, món tốt nhất đứng riêng ở trên, phần còn lại thành ô nhỏ; chạm rương để bỏ qua. */
function Reveal({ result }: { result: OpenChestResult }) {
  const [skip, setSkip] = useState(false);
  const [shown, setShown] = useState(false);
  const [page, setPage] = useState(0);
  const [best, ...rest] = lootOf(result);
  const pages = Math.ceil(rest.length / PER_PAGE);
  if (!shown)
    return (
      <button
        type="button"
        aria-label="Bỏ qua hiệu ứng"
        onClick={() => setSkip(true)}
        className="my-auto block w-full overflow-hidden border-0 bg-transparent p-0"
      >
        <ChestOpening
          skip={skip}
          onDone={() => {
            setShown(true);
            audio.play("nhat-do");
          }}
        />
      </button>
    );
  const color = (l: Loot) => quality(l.quality)?.color;
  const tint = (l: Loot) => ({
    ["--px-c" as string]: color(l),
    backgroundColor: `color-mix(in srgb, ${color(l)} 16%, var(--color-panel-2))`,
  });
  return (
    <div role="status" aria-label="Đồ nhận được" className="flex flex-1 flex-col gap-3">
      {best ? (
        <div
          className="relative flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center"
          style={{
            backgroundImage: `radial-gradient(color-mix(in srgb, ${color(best)} 45%, transparent), transparent 64%)`,
          }}
        >
          {(quality(best.quality)?.tier ?? 0) >= RARE_TIER ? (
            <span className="absolute inset-x-0 top-0 flex justify-center">
              <Fx name="gem-spin" loop />
            </span>
          ) : null}
          <span
            className="px-frame relative grid size-[104px] place-items-center"
            style={tint(best)}
          >
            <span className="relative grid size-13 scale-[2] place-items-center">{best.icon}</span>
            <Shine quality={best.quality} seed={best.key} />
          </span>
          <span>
            <span className="block text-[28px] leading-tight" style={{ color: color(best) }}>
              {best.name}
              {best.qty > 1 ? ` ×${best.qty}` : ""}
            </span>
            <span className="text-lg leading-none text-muted">{quality(best.quality)?.name}</span>
          </span>
        </div>
      ) : null}
      {result.recipes.map((id) => (
        <p key={id} className="m-0 flex items-center justify-center gap-2 text-lg text-gold">
          <ItemIcon item="dan-phuong" />
          Học được đan phương {stackName(id)}!
        </p>
      ))}
      <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
        {rest.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((l) => (
          <li
            key={l.key}
            className="px-frame relative flex min-h-[92px] min-w-0 flex-col items-center gap-1 px-0.5 py-1.5 text-center text-base leading-none"
            style={tint(l)}
          >
            {l.icon}
            <Shine quality={l.quality} seed={l.key} />
            <span className="line-clamp-2 tracking-[-0.3px]" style={{ color: color(l) }}>
              {l.name}
            </span>
            {l.qty > 1 ? (
              <span className="absolute right-0 top-0 bg-ink/85 px-0.5 text-lg leading-none text-gold">
                ×{l.qty}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {pages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-lg">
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
    </div>
  );
}
