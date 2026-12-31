import {
  claimableTiers,
  type CombatElement,
  combatElement,
  elementMatchup,
  stackName,
  computeRunRewards,
  furnaceById,
  GAME_DATA,
  PETS,
  REALMS,
  type RunOutcome,
  makeCatalog,
  Rng,
  towerRewarded,
  rewardSeed,
  type RunResult,
  playSecOf,
  type ModeRules,
  shardsToForge,
  validateRunResult,
  legendaryById,
  characterRow,
  elementInfo,
  rootSourceElement,
  spiritRootInfo,
  phantomById,
} from "@tt/shared";
import { Link, useNavigate } from "react-router";
import { usePlayer } from "../api/game.tsx";
import { useStartRun } from "../api/start-run.ts";
import { useInventory } from "../api/inventory.ts";
import { todosFor } from "../app/nen-lam.tsx";
import { shortNumber } from "../app/short-number.ts";
import { backTo } from "../app/back.ts";
import { nextRun } from "../app/last-run.ts";
import { selectCharacter } from "../app/selected-character.ts";
import { combatElementOf } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { Foot, Ribbon, Section } from "../components/ui/Kit.tsx";
import {
  ItemIcon,
  AlchemyIcon,
  OutfitIcon,
  PetIcon,
  SkillIcon,
  SmallIcon,
  TechniqueIcon,
} from "../components/ui/SheetIcon.tsx";
import { GearLoot, RareFinds, StackLoot } from "./DoRoi.tsx";
import { modeName, times } from "./mode-text.ts";
import { LevelBadge, SkillCell } from "./OwnedSkills.tsx";
import { fmtClock } from "./TranHud.tsx";

const TITLE = { victory: "Phá đảo", dead: "Bại trận", retreat: "Rút lui" } as const;
const pet = (id: string) => PETS.find((p) => p.id === id);
const book = (id: string) => GAME_DATA.techniques.find((t) => t.id === id);
const cat = makeCatalog(GAME_DATA);

const vn = (n: number) => n.toLocaleString("vi-VN");

/** Trận qua server: đang gửi, đã nhận thưởng, hoặc gửi lỗi. */
export type ServerSubmit =
  { kind: "sending" } | { kind: "done"; outcome: RunOutcome } | { kind: "error"; message: string };

/**
 * Màn tổng kết. Trận qua server hiện phần thưởng server trả ở POST /runs/:id/finish; chơi thử thì
 * tính thử bằng đúng hàm server dùng, giả định Tam linh căn, không lưu gì.
 */
export function RunSummary({
  result,
  zoneId,
  characterId,
  seed,
  rules,
  onRestart,
  server,
  onRetry,
}: {
  result: RunResult;
  rules?: ModeRules | undefined;
  zoneId: string;
  characterId: string;
  seed: string;
  onRestart: () => void;
  server?: ServerSubmit | null;
  onRetry?: () => void;
}) {
  // Leo tháp thưởng theo trọng cao nhất đã phá, giống server.
  const climbed = rules?.tower ? towerRewarded(GAME_DATA.zones, result) : null;
  const zone = climbed?.zone ?? GAME_DATA.zones.find((z) => z.id === zoneId);
  const check = validateRunResult(result, { zoneId, characterId, rules }, cat);
  const rewards =
    !server && zone && check.ok
      ? computeRunRewards(Rng.fromSeed(rewardSeed(seed)), climbed?.result ?? result, {
          zone,
          spiritRootElements: 3,
          cultivationBonus: 0,
        })
      : null;
  const levels = new Map(result.finalSkills.map((s) => [s.id, s.level]));
  const top = Object.entries(result.damageBySkill).sort((a, b) => b[1] - a[1]);
  const total = top.reduce((sum, [, v]) => sum + v, 0) || 1;
  const nameOf = (id: string) => {
    const root = rootSourceElement(id);
    if (root) return `Linh căn ${elementInfo(root)?.name}`;
    const found =
      cat.actives.get(id) ?? cat.passives.get(id) ?? pet(id) ?? book(id) ?? legendaryById(id);
    return found?.name ?? id;
  };
  /** Món không gây sát thương, chủ yếu là bị động, nên không có dòng trong bảng. */
  const others = result.finalSkills.filter((s) => !(s.id in result.damageBySkill));

  const won = result.status === "victory";
  const floor =
    result.floorsCleared === undefined
      ? null
      : result.floorsCleared > 0
        ? `vượt ${result.floorsCleared} tầng`
        : "chưa qua tầng nào";
  const real = playSecOf(result);
  const metrics: readonly (readonly [string, string])[] = [
    ["Thời gian", fmtClock(result.survivedSec)],
    ["Yêu thú", vn(result.kills)],
    ["Tinh anh", vn(result.elitesKilled)],
    ["Cấp", String(result.level)],
  ];

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[#080b12e0]">
      {won ? (
        <span className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center">
          <Fx name="confetti" zoom={2} />
        </span>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3.5 pad:px-[max(14px,calc(50%-320px))] pb-3 pt-[calc(24px+var(--mep-tren))]">
        <Ribbon
          color={won ? "var(--color-gold)" : "#ff8f85"}
          sub={[
            rules?.tower ? "Thông Thiên Tháp" : zone?.name,
            floor ?? (result.bossKilled ? "đã hạ boss" : null),
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {!rules?.tower
            ? TITLE[result.status]
            : won
              ? "Lên đỉnh tháp"
              : `Dừng ở tầng ${(result.floorsCleared ?? 0) + 1}`}
        </Ribbon>
        <div>
          <dl className="m-0 grid grid-cols-4 gap-1 text-center leading-none">
            {metrics.map(([name, v]) => (
              <div key={name}>
                <dt className="text-base leading-none text-muted">{name}</dt>
                <dd className="m-0 mt-1 text-2xl leading-none">{v}</dd>
              </div>
            ))}
          </dl>
          {result.chestsOpened > 0 || result.survivedSec - real >= 1 ? (
            <p className="m-0 mt-2 text-center text-base leading-none text-muted">
              {[
                result.chestsOpened > 0 ? `${result.chestsOpened} rương` : null,
                result.survivedSec - real >= 1 ? `giờ thật ${fmtClock(real)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>

        {server ? (
          <ServerRewards server={server} characterId={characterId} onRetry={onRetry} />
        ) : null}
        {rewards ? (
          <>
            <RewardTiles {...rewards} />
            <p className="m-0 text-center text-base text-muted">Chơi thử nên không lưu thưởng</p>
          </>
        ) : null}
        {!check.ok ? (
          <p className="m-0 text-lg text-[#ff8f85]">
            Kết quả không hợp lệ: {check.issues.join("; ")}
          </p>
        ) : null}
        {!won && server && zone ? (
          <Advice zoneElement={combatElement(zone)} characterId={characterId} />
        ) : null}

        {top.length > 0 ? (
          <Section title="Sát thương">
            <span className="text-base text-muted">{shortNumber(total)}</span>
          </Section>
        ) : null}
        <div className="flex flex-col gap-1.5">
          {top.map(([id, v]) => {
            const level = levels.get(id);
            return (
              <div key={id} className="flex items-center gap-2 text-lg leading-none">
                <span className="relative flex shrink-0">
                  {rootSourceElement(id) ? (
                    <SmallIcon icon={`he-${rootSourceElement(id)}`} zoom={2} />
                  ) : legendaryById(id) ? (
                    <OutfitIcon item={id} />
                  ) : pet(id) ? (
                    <PetIcon pet={id} />
                  ) : book(id) ? (
                    <TechniqueIcon technique={id} />
                  ) : (
                    <SkillIcon skill={id} />
                  )}
                  {level ? <LevelBadge level={level} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1 flex justify-between gap-2">
                    <span className="truncate leading-tight">{nameOf(id)}</span>
                    <span className="text-gold">{Math.round((v / total) * 100)}%</span>
                  </span>
                  <span aria-hidden className="block h-2 bg-ink">
                    <span
                      className="block h-full bg-gold"
                      style={{ width: `${(v / (top[0]?.[1] || 1)) * 100}%` }}
                    />
                  </span>
                </span>
              </div>
            );
          })}
        </div>
        {others.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {others.map((s) => (
              <SkillCell key={s.id} id={s.id} level={s.level} small />
            ))}
          </div>
        ) : null}
      </div>
      <Foot center>
        {server ? (
          <NextSteps server={server} characterId={characterId} won={won} onChoose={onRestart} />
        ) : (
          <>
            <Button variant="battle" className="min-h-14 text-2xl!" onClick={onRestart}>
              Đánh lại
            </Button>
            <Link to="/" className="contents">
              <Button className="w-full">Về động phủ</Button>
            </Link>
          </>
        )}
      </Foot>
    </div>
  );
}

/** Linh căn đã cộng hay bớt bao nhiêu tu vi của trận này. */
function RootShare({ characterId, exp }: { characterId: string; exp: number }) {
  const player = usePlayer();
  const root = player ? characterRow(player, characterId).spiritRoot : null;
  if (!root || exp <= 0) return null;
  const { name, cultivationMultiplier: mult } = spiritRootInfo(root);
  const gain = Math.round(exp - exp / mult);
  return (
    <p className="m-0 text-center text-base leading-tight text-muted">
      {name}: tu vi {times(mult)}
      {gain === 0 ? null : (
        <span className={gain > 0 ? "text-jade" : "text-[#ff8f85]"}>
          {" "}
          ({gain > 0 ? "+" : "−"}
          {shortNumber(Math.abs(gain))})
        </span>
      )}
    </p>
  );
}

/** Ba ô thưởng chính của trận. */
function RewardTiles(r: { cultivationExp: number; spiritStones: number; insight: number }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(
        [
          ["tu-vi", "Tu vi", r.cultivationExp],
          ["linh-thach", "Linh thạch", r.spiritStones],
          ["ngo-dao", "Ngộ đạo", r.insight],
        ] as const
      ).map(([icon, name, n]) => (
        <div
          key={icon}
          className="px-frame grid justify-items-center gap-1 bg-panel px-0.5 py-2 leading-none"
        >
          <SmallIcon icon={icon} zoom={2} />
          <span className="text-2xl leading-none text-gold">+{shortNumber(n)}</span>
          <span className="text-base leading-none text-muted">{name}</span>
        </div>
      ))}
    </div>
  );
}

/** Thua thì chỉ ra tối đa ba việc làm được ngay để mạnh hơn trước khi thử lại. */
function Advice({ zoneElement, characterId }: { zoneElement: CombatElement; characterId: string }) {
  const player = usePlayer();
  const { items } = useInventory();
  const own = combatElementOf(characterId);
  const countered =
    own !== null && own !== undefined && elementMatchup(own, zoneElement) === "countered";
  const todos = player
    ? todosFor(player, characterId, items ?? [])
        .filter((t) => t.key !== "huong-dan" && t.key !== "thanh-tuu")
        .slice(0, countered ? 2 : 3)
    : [];
  if (todos.length === 0 && !countered) return null;
  const row = "flex min-h-12 items-center gap-2.5 text-lg leading-tight text-text no-underline";
  const go = (
    <span className="px-btn shrink-0 bg-jade px-3 pb-2 pt-1.5 text-lg leading-none text-jade-ink">
      Tới
    </span>
  );
  return (
    <section
      className="px-frame flex flex-col gap-2 bg-panel p-2.5"
      aria-label="Nên làm trước khi thử lại"
    >
      <Section title="Nên làm trước khi thử lại" />
      {todos.map((t) => (
        <Link key={t.key} to={t.to} onClick={() => selectCharacter(characterId)} className={row}>
          <span className="grid w-9 shrink-0 place-items-center">{t.icon}</span>
          <span className="min-w-0 flex-1">
            {t.name}
            <span className="block text-base leading-tight text-muted">{t.note}</span>
          </span>
          {go}
        </Link>
      ))}
      {countered ? (
        <Link to="/vao-tran" className={row}>
          <span className="grid w-9 shrink-0 place-items-center">
            <SmallIcon icon={`he-${zoneElement}`} zoom={2} />
          </span>
          <span className="min-w-0 flex-1">
            Thử tu sĩ hệ khác
            <span className="block text-base leading-tight text-muted">
              giới này đang khắc tu sĩ của bạn
            </span>
          </span>
          {go}
        </Link>
      ) : null}
    </section>
  );
}

/** Việc kế tiếp sau trận: đột phá nếu tu vi đã đầy, vào lại đúng trận vừa rồi, hoặc chọn trận khác. */
function NextSteps({
  server,
  characterId,
  won,
  onChoose,
}: {
  server: ServerSubmit;
  characterId: string;
  won: boolean;
  onChoose: () => void;
}) {
  const player = usePlayer();
  const navigate = useNavigate();
  const { start, busy, error } = useStartRun();
  // Chưa ghi xong thì server còn giữ trận cũ, chưa cho vào trận mới.
  if (server.kind !== "done")
    return (
      <Link to="/" className="contents">
        <Button disabled={server.kind === "sending"}>
          {server.kind === "sending" ? "Đang ghi kết quả…" : "Về động phủ"}
        </Button>
      </Link>
    );
  const again = player ? nextRun(player) : null;
  const ready = server.outcome.atBottleneck;
  const zone = GAME_DATA.zones.find((z) => z.id === again?.zoneId);
  return (
    <>
      {error ? (
        <p role="alert" className="m-0 text-lg leading-tight text-[#ff8f85]">
          {error}
        </p>
      ) : null}
      {ready || again ? (
        <div className={ready && again ? "grid grid-cols-[1fr_1.5fr] gap-2" : "grid"}>
          {ready ? (
            <Button
              variant="gold"
              className="min-h-15 px-1! text-2xl!"
              disabled={busy}
              sub="đã đủ tu vi"
              onClick={() => {
                selectCharacter(characterId);
                void navigate("/#do-kiep");
              }}
            >
              Độ kiếp
            </Button>
          ) : null}
          {again ? (
            <Button
              variant="battle"
              className="min-h-15 px-1! text-2xl!"
              disabled={busy}
              sub={
                again.mode === "leo-thap"
                  ? "Leo tháp từ tầng 1"
                  : `${zone?.name} · ${modeName(again.mode)}`
              }
              onClick={() => void start(again)}
            >
              {won ? "Đánh tiếp" : "Thử lại"}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button className="px-1!" disabled={busy} onClick={onChoose}>
          Chọn trận khác
        </Button>
        <Link to="/" className="contents">
          <Button className="px-1!">Về động phủ</Button>
        </Link>
      </div>
    </>
  );
}

function ServerRewards({
  server,
  characterId,
  onRetry,
}: {
  server: ServerSubmit;
  characterId: string;
  onRetry?: (() => void) | undefined;
}) {
  // RunPage tải lại /state sau khi ghi trận, nên số này gồm cả mốc vừa đạt.
  const ready = claimableTiers(usePlayer()?.achievements ?? []);
  if (server.kind === "sending")
    return <p className="m-0 text-center text-xl text-muted">Đang ghi kết quả lên động phủ…</p>;
  if (server.kind === "error")
    return (
      <section className="flex flex-col gap-2">
        <p className="m-0 text-lg text-[#f87171]">Chưa ghi được kết quả: {server.message}</p>
        {onRetry ? <Button onClick={onRetry}>Gửi lại</Button> : null}
      </section>
    );
  const o = server.outcome;
  return (
    <section className="flex flex-col gap-2">
      <Section title="Phần thưởng đã lưu">
        <Fx name="xp-orb" loop />
      </Section>
      <RareFinds stacks={o.stacks} />
      <RewardTiles {...o.rewards} />
      <RootShare characterId={characterId} exp={o.rewards.cultivationExp} />
      {o.items.length > 0 ? <GearLoot items={o.items} characterId={characterId} /> : null}
      {o.stacks.length > 0 ? <StackLoot stacks={o.stacks} /> : null}
      {o.furnace ? (
        <p className="m-0 flex items-center gap-2 text-lg leading-tight text-gold">
          <AlchemyIcon code={o.furnace} />
          Boss rơi đan lô mới: {furnaceById(o.furnace)?.name}. Chọn dùng ở Luyện đan.
        </p>
      ) : null}
      {o.recipe ? (
        <p className="m-0 flex items-center gap-2 text-lg leading-tight text-gold">
          <ItemIcon item="dan-phuong" />
          Học được đan phương {stackName(o.recipe)}!
        </p>
      ) : null}
      {o.shards ? (
        <p className="m-0 flex items-center gap-2 text-lg leading-tight text-gold">
          <OutfitIcon item={o.shards.weaponId} />
          <span>
            {o.shards.qty} mảnh {legendaryById(o.shards.weaponId)?.name} ({o.shards.total}/
            {shardsToForge(o.shards.weaponId)})
          </span>
        </p>
      ) : null}
      {o.phantoms.map((d) => (
        <p key={d.id} className="m-0 text-lg leading-tight text-gold">
          Pháp tướng {phantomById(d.id)?.name}: {d.have}/{d.need} boss
        </p>
      ))}
      {o.firstClear ? (
        <p className="m-0 text-lg leading-tight text-gold">
          Lần đầu phá đảo độ khó này: +{o.firstClear.spiritStones} linh thạch, +
          {o.firstClear.insight} Ngộ đạo (đã cộng)
        </p>
      ) : null}
      {o.tower && o.tower.seals > 0 ? (
        <p className="m-0 flex items-center gap-2 text-lg leading-tight text-gold">
          <SmallIcon icon="thap-an" zoom={2} />
          <span>
            +{vn(o.tower.seals)} Tháp ấn.{" "}
            <Link to="/them/thap-do" state={backTo("/")} className="text-gold">
              Nâng Tháp đồ ›
            </Link>
          </span>
        </p>
      ) : null}
      {o.tower && o.tower.newFloors > 0 ? (
        <p className="m-0 text-lg leading-tight text-gold">
          Vượt {o.tower.newFloors} tầng mới: +{o.tower.spiritStones} linh thạch
          {o.tower.insight > 0 ? `, +${o.tower.insight} Ngộ đạo` : ""} (đã cộng)
        </p>
      ) : null}
      {o.daoTam.map((d) => (
        <p key={d.id} className="m-0 text-lg leading-tight text-gold">
          Đạo tâm hoàn thành: {d.name} (+{d.insight} Ngộ đạo)
        </p>
      ))}
      {o.techniques.length > 0 ? (
        <p className="m-0 text-xl">
          Thuần thục công pháp <span className="text-jade">+{o.masteryGain}</span>
          {o.techniques
            .filter((t) => t.layerAfter > t.layerBefore)
            .map((t) => (
              <span key={t.techniqueId} className="block text-gold">
                {GAME_DATA.techniques.find((x) => x.id === t.techniqueId)?.name} lên tầng{" "}
                {t.layerAfter}
              </span>
            ))}
          {o.techniques
            .filter((t) => t.full)
            .map((t) => (
              <span key={t.techniqueId} className="block text-gold">
                {GAME_DATA.techniques.find((x) => x.id === t.techniqueId)?.name} đã đầy thuần thục,
                xem điều kiện đột phá ở màn Công pháp
              </span>
            ))}
        </p>
      ) : null}
      {ready > 0 ? (
        <Link to="/them/thanh-tuu" className="text-lg leading-tight text-gold">
          {ready} thưởng thành tựu chờ nhận ›
        </Link>
      ) : null}
      {o.levelsGained > 0 ? (
        <p className="m-0 text-lg leading-tight text-gold">Lên {REALMS[o.realmAfter]?.name}</p>
      ) : null}
      {o.atBottleneck ? (
        <p className="m-0 text-lg text-muted">
          Tu vi đã đầy, cần độ kiếp ở động phủ
          {o.wastedExp > 0 ? ` (tràn ${o.wastedExp} tu vi)` : ""}.
        </p>
      ) : null}
    </section>
  );
}
