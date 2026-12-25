import {
  claimableTiers,
  stackName,
  computeRunRewards,
  furnaceById,
  GAME_DATA,
  PETS,
  QUALITIES,
  REALMS,
  type RunOutcome,
  makeCatalog,
  Rng,
  towerFloorNo,
  towerStage,
  rewardSeed,
  type RunResult,
  playSecOf,
  type ModeRules,
  shardsToForge,
  validateRunResult,
  setOf,
  legendaryById,
  phantomById,
} from "@tt/shared";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { Link, useNavigate } from "react-router";
import { usePlayer } from "../api/game.tsx";
import { useStartRun } from "../api/start-run.ts";
import { nextRun } from "../app/last-run.ts";
import { selectCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import {
  ItemIcon,
  AlchemyIcon,
  OutfitIcon,
  PetIcon,
  SkillIcon,
  SmallIcon,
  TechniqueIcon,
} from "../components/ui/SheetIcon.tsx";

const TITLE = { victory: "Phá đảo", dead: "Tử trận", retreat: "Rút lui" } as const;
const pet = (id: string) => PETS.find((p) => p.id === id);
const book = (id: string) => GAME_DATA.techniques.find((t) => t.id === id);
const cat = makeCatalog(GAME_DATA);

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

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
  const zone = GAME_DATA.zones.find((z) => z.id === zoneId);
  const check = validateRunResult(result, { zoneId, characterId, rules }, cat);
  const rewards =
    !server && zone && check.ok
      ? computeRunRewards(Rng.fromSeed(rewardSeed(seed)), result, {
          zone,
          spiritRootElements: 3,
          cultivationBonus: 0,
        })
      : null;
  const skills = result.finalSkills.map((s) => {
    const def = cat.actives.get(s.id) ?? cat.passives.get(s.id);
    return { ...s, name: def?.name ?? s.id, dmg: result.damageBySkill[s.id] ?? null };
  });
  const top = Object.entries(result.damageBySkill).sort((a, b) => b[1] - a[1]);
  const total = top.reduce((sum, [, v]) => sum + v, 0) || 1;

  return (
    <div className="absolute inset-0 overflow-y-auto bg-black/80 p-4 pt-[calc(1rem+var(--mep-tren))]">
      {result.status === "victory" ? (
        <span className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center">
          <Fx name="confetti" zoom={2} />
        </span>
      ) : null}
      <div className="px-frame flex flex-col gap-3 bg-panel p-4">
        <h2 className={`m-0 text-4xl ${result.status === "victory" ? "text-gold" : "text-text"}`}>
          {rules?.tower && result.status === "victory" ? "Phá trọng tháp" : TITLE[result.status]}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-x-3 text-xl">
          {result.floorsCleared !== undefined ? (
            <>
              <dt className="text-muted">Đã vượt</dt>
              <dd className="m-0 text-right text-gold">
                {result.floorsCleared > 0
                  ? `Tầng ${towerFloorNo(towerStage(GAME_DATA.zones, zoneId), result.floorsCleared)}`
                  : "Chưa tầng nào"}
              </dd>
            </>
          ) : null}
          <dt className="text-muted">Thời gian</dt>
          <dd className="m-0 text-right">{fmtTime(result.survivedSec)}</dd>
          {result.survivedSec - playSecOf(result) >= 1 ? (
            <>
              <dt className="text-muted">Giờ thật</dt>
              <dd className="m-0 text-right">{fmtTime(playSecOf(result))}</dd>
            </>
          ) : null}
          <dt className="text-muted">Yêu thú</dt>
          <dd className="m-0 text-right">{result.kills}</dd>
          <dt className="text-muted">Tinh anh</dt>
          <dd className="m-0 text-right">{result.elitesKilled}</dd>
          <dt className="text-muted">Boss</dt>
          <dd className="m-0 text-right">{result.bossKilled ? "Đã hạ" : "Chưa"}</dd>
          <dt className="text-muted">Rương</dt>
          <dd className="m-0 text-right">{result.chestsOpened}</dd>
          <dt className="text-muted">Cấp trong trận</dt>
          <dd className="m-0 text-right">{result.level}</dd>
        </dl>

        {server ? <ServerRewards server={server} onRetry={onRetry} /> : null}
        {rewards ? (
          <section>
            <h3 className="m-0 text-xl text-muted">Phần thưởng (chơi thử, không lưu)</h3>
            <p className="m-0 text-xl">
              <SmallIcon icon="tu-vi" /> Tu vi{" "}
              <span className="text-jade">+{rewards.cultivationExp}</span> ·{" "}
              <SmallIcon icon="linh-thach" /> Linh thạch{" "}
              <span className="text-gold">+{rewards.spiritStones}</span> ·{" "}
              <SmallIcon icon="ngo-dao" /> Ngộ đạo +{rewards.insight}
            </p>
          </section>
        ) : null}
        {!check.ok ? (
          <p className="m-0 text-lg text-[#f87171]">
            Kết quả không hợp lệ: {check.issues.join("; ")}
          </p>
        ) : null}

        <section>
          <h3 className="m-0 text-xl text-muted">Sát thương</h3>
          {top.map(([id, v]) => (
            <div key={id} className="flex items-center gap-2 text-lg">
              {legendaryById(id) ? (
                <OutfitIcon item={id} />
              ) : pet(id) ? (
                <PetIcon pet={id} />
              ) : book(id) ? (
                <TechniqueIcon technique={id} />
              ) : (
                <SkillIcon skill={id} />
              )}
              <span className="flex-1">
                {cat.actives.get(id)?.name ??
                  pet(id)?.name ??
                  book(id)?.name ??
                  legendaryById(id)?.name ??
                  id}
              </span>
              <span className="text-muted">{Math.round((v / total) * 100)}%</span>
            </div>
          ))}
        </section>
        <p className="m-0 text-lg text-muted">
          {skills.map((s) => `${s.name} ${s.level}`).join(" · ")}
        </p>

        {server ? (
          <NextSteps server={server} characterId={characterId} onChoose={onRestart} />
        ) : (
          <Button variant="primary" onClick={onRestart}>
            Đánh lại
          </Button>
        )}
        <Link to="/" className="contents">
          <Button className="w-full">Về động phủ</Button>
        </Link>
      </div>
    </div>
  );
}

/** Việc kế tiếp sau trận: đột phá nếu tu vi đã đầy, vào lại đúng trận vừa rồi, hoặc chọn trận khác. */
function NextSteps({
  server,
  characterId,
  onChoose,
}: {
  server: ServerSubmit;
  characterId: string;
  onChoose: () => void;
}) {
  const player = usePlayer();
  const navigate = useNavigate();
  const { start, busy, error } = useStartRun();
  // Chưa ghi xong thì server còn giữ trận cũ, chưa cho vào trận mới.
  if (server.kind !== "done") return null;
  const again = player ? nextRun(player) : null;
  const ready = server.outcome.atBottleneck;
  return (
    <>
      {ready ? (
        <Button
          variant="gold"
          disabled={busy}
          onClick={() => {
            selectCharacter(characterId);
            void navigate("/#do-kiep");
          }}
        >
          Đột phá ngay
        </Button>
      ) : null}
      {again ? (
        <Button
          variant={ready ? "secondary" : "primary"}
          disabled={busy}
          onClick={() => void start(again)}
        >
          Chơi lại ngay
        </Button>
      ) : null}
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#f87171]">
          {error}
        </p>
      ) : null}
      <Button disabled={busy} onClick={onChoose}>
        Chọn trận khác
      </Button>
    </>
  );
}

function ServerRewards({
  server,
  onRetry,
}: {
  server: ServerSubmit;
  onRetry?: (() => void) | undefined;
}) {
  // RunPage tải lại /state sau khi ghi trận, nên số này gồm cả mốc vừa đạt.
  const ready = claimableTiers(usePlayer()?.achievements ?? []);
  if (server.kind === "sending")
    return <p className="m-0 text-xl text-muted">Đang ghi kết quả lên động phủ…</p>;
  if (server.kind === "error")
    return (
      <section className="flex flex-col gap-2">
        <p className="m-0 text-lg text-[#f87171]">Chưa ghi được kết quả: {server.message}</p>
        {onRetry ? <Button onClick={onRetry}>Gửi lại</Button> : null}
      </section>
    );
  const o = server.outcome;
  const pills = o.stacks.map((s) => {
    const name = stackName(s.code);
    const q = QUALITIES.find((x) => x.id === s.quality)?.name ?? s.quality;
    return `${name} (${q}) ×${s.qty}`;
  });
  return (
    <section className="flex flex-col gap-1">
      <h3 className="m-0 flex items-center text-xl font-normal text-muted">
        Phần thưởng đã lưu <Fx name="xp-orb" loop />
      </h3>
      <p className="m-0 text-xl">
        <SmallIcon icon="tu-vi" /> Tu vi{" "}
        <span className="text-jade">+{o.rewards.cultivationExp}</span> ·{" "}
        <SmallIcon icon="linh-thach" /> Linh thạch{" "}
        <span className="text-gold">+{o.rewards.spiritStones}</span> · <SmallIcon icon="ngo-dao" />{" "}
        Ngộ đạo +{o.rewards.insight}
      </p>
      {pills.length > 0 ? <p className="m-0 text-xl text-gold">Nhận {pills.join(", ")}</p> : null}
      {o.furnace ? (
        <p className="m-0 flex items-center gap-2 text-xl text-gold">
          <AlchemyIcon code={o.furnace} />
          Boss rơi đan lô mới: {furnaceById(o.furnace)?.name}. Chọn dùng ở Luyện đan.
        </p>
      ) : null}
      {o.recipe ? (
        <p className="m-0 flex items-center gap-2 text-xl text-gold">
          <ItemIcon item="dan-phuong" />
          Học được đan phương {stackName(o.recipe)}!
        </p>
      ) : null}
      {o.shards ? (
        <p className="m-0 flex items-center gap-2 text-xl text-gold">
          <OutfitIcon item={o.shards.weaponId} />
          <span>
            {o.shards.qty} mảnh {legendaryById(o.shards.weaponId)?.name} ({o.shards.total}/
            {shardsToForge(o.shards.weaponId)})
          </span>
        </p>
      ) : null}
      {o.phantoms.map((d) => (
        <p key={d.id} className="m-0 text-xl text-gold">
          Pháp tướng {phantomById(d.id)?.name}: {d.have}/{d.need} boss
        </p>
      ))}
      {o.firstClear ? (
        <p className="m-0 text-xl text-gold">
          Lần đầu phá đảo độ khó này: +{o.firstClear.spiritStones} linh thạch, +
          {o.firstClear.insight} Ngộ đạo (đã cộng)
        </p>
      ) : null}
      {o.tower && o.tower.newFloors > 0 ? (
        <p className="m-0 text-xl text-gold">
          Vượt {o.tower.newFloors} tầng mới: +{o.tower.spiritStones} linh thạch
          {o.tower.insight > 0 ? `, +${o.tower.insight} Ngộ đạo` : ""} (đã cộng)
        </p>
      ) : null}
      {o.daoTam.map((d) => (
        <p key={d.id} className="m-0 text-xl text-gold">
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
        <Link to="/them/thanh-tuu" className="text-xl text-gold">
          {ready} thưởng thành tựu chờ nhận ›
        </Link>
      ) : null}
      {o.items.length > 0 ? (
        <p className="m-0 text-xl">
          Trang bị:{" "}
          {o.items.map((it, i) => {
            const q = QUALITIES.find((x) => x.id === it.quality);
            const name = GAME_DATA.gearTemplates.find((t) => t.id === it.templateId)?.name;
            const set = setOf(it.templateId, GAME_DATA);
            return (
              <span key={it.id} style={{ color: q?.color }}>
                {i > 0 ? ", " : ""}
                {name}
                {set ? ` (bộ ${set.name})` : ""}
                {it.element ? (
                  <>
                    {" "}
                    <ElementTag id={it.element} />
                  </>
                ) : null}
              </span>
            );
          })}
        </p>
      ) : null}
      {o.levelsGained > 0 ? (
        <p className="m-0 text-xl text-gold">Lên {REALMS[o.realmAfter]?.name}</p>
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
