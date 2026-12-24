import {
  activeFurnace,
  ALCHEMY_RULES,
  alchemyExpFor,
  alchemyLevel,
  basePillQuality,
  canPattern,
  type CraftResult,
  craftChance,
  furnaceBonus,
  furnaceById,
  GAME_DATA,
  QUALITIES,
  type QualityId,
  qualityUpChance,
  type Recipe,
} from "@tt/shared";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { audio } from "../audio/audio.ts";
import { Button } from "../components/ui/Button.tsx";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Fx, preloadFx } from "../components/ui/Fx.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { DanLoList, FurnaceElement, furnaceColor, furnaceText, pctFine } from "./DanLoList.tsx";
import { herbName, pillEffectText, recipeSource } from "./pill-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const q = (id: string) => QUALITIES.find((x) => x.id === id);
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Chạy trên lò khi mẻ vừa mở có viên đan văn. */
const PATTERN_FX = "sunburst";
const GROUPS: readonly { kind: Recipe["effect"]["kind"]; name: string }[] = [
  { kind: "cultivation", name: "Tu vi đan" },
  { kind: "breakthrough", name: "Đan độ kiếp" },
  { kind: "tribulation", name: "Đan hỗ trợ độ kiếp" },
  { kind: "cleanse", name: "Đan xóa Tâm ma" },
  { kind: "buff", name: "Buff đan" },
  { kind: "reroot", name: "Tẩy tủy đan" },
];

/** Màn Luyện đan (mục 1.7): chọn đan phương, chọn phẩm thảo dược, xem tỉ lệ rồi luyện. */
export function LuyenDanPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [params] = useSearchParams();
  const [recipeId, setRecipeId] = useState(
    // Các màn khác mở thẳng một đan phương bằng ?dan=<mã>.
    (GAME_DATA.recipes.find((r) => r.id === params.get("dan")) ?? GAME_DATA.recipes[0])?.id ?? "",
  );
  const [picked, setPicked] = useState<Record<string, QualityId>>({});
  const [pickFurnace, setPickFurnace] = useState(false);
  const [times, setTimes] = useState(1);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CraftResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => preloadFx(PATTERN_FX), []);

  const have = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of player?.stacks ?? []) m.set(`${s.code}|${s.quality}`, s.qty);
    return m;
  }, [player]);
  if (!player) return null;

  const recipe = GAME_DATA.recipes.find((r) => r.id === recipeId);
  const level = alchemyLevel(player.alchemyExp);
  const nextAt = alchemyExpFor(level + 1);
  const own = activeFurnace(player.furnaces);
  const furnace = furnaceById(own.id);
  const bonus = furnaceBonus(own.id, own.level, recipe);

  /** Phẩm đã chọn cho một thảo dược; mặc định là phẩm cao nhất đang có. */
  const chosen = (herb: string): QualityId | null => {
    const p = picked[herb];
    if (p) return p;
    const owned = [...QUALITIES].reverse().find((x) => (have.get(`${herb}|${x.id}`) ?? 0) > 0);
    return owned?.id ?? null;
  };
  const herbs = recipe?.herbs.map((h) => {
    const quality = chosen(h.herb);
    const owned = quality ? (have.get(`${h.herb}|${quality}`) ?? 0) : 0;
    return { ...h, quality, owned, batches: Math.floor(owned / h.qty) };
  });
  const maxTimes = Math.min(ALCHEMY_RULES.maxBatch, ...(herbs ?? []).map((h) => h.batches));
  const ready = recipe && herbs?.every((h) => h.quality) && maxTimes > 0;
  const n = Math.max(1, Math.min(times, maxTimes));
  const chance = recipe ? craftChance(recipe, level, bonus) : 0;
  const patterned = result?.pills.reduce((sum, p) => sum + (p.pattern ? p.qty : 0), 0) ?? 0;
  const pillQ =
    herbs && herbs.every((h) => h.quality)
      ? basePillQuality(herbs.map((h) => h.quality as QualityId))
      : null;

  const brew = () => {
    if (!recipe || !herbs) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const body = {
      recipeId: recipe.id,
      herbs: Object.fromEntries(herbs.map((h) => [h.herb, h.quality])),
      times: n,
    };
    // Lò cháy ít nhất 900ms cho có cảm giác luyện, kể cả khi server trả nhanh.
    act<CraftResult>("/alchemy/craft", body, { after: new Promise((r) => setTimeout(r, 900)) })
      .then((r) => {
        setResult(r);
        if (r.pills.some((p) => p.pattern)) audio.play("len-cap");
      })
      .catch((e: unknown) => setError(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <PageHeader title="Luyện đan" />
      <Card className="flex flex-col gap-1 text-lg">
        <span>
          Đan thuật cấp <span className="text-gold">{level}</span>
          {level < ALCHEMY_RULES.maxLevel ? (
            <span className="text-muted">
              {" "}
              ({player.alchemyExp.toLocaleString("vi-VN")}/{nextAt.toLocaleString("vi-VN")})
            </span>
          ) : null}
        </span>
        <span className="text-muted">
          Đan độc {player.pillToxicity}/{ALCHEMY_RULES.toxicity.threshold}
          {player.pillToxicity > ALCHEMY_RULES.toxicity.threshold ? " · tu vi đan đang yếu đi" : ""}
        </span>
      </Card>

      <section
        aria-label="Đan lô đang dùng"
        className="px-frame flex items-center gap-3 bg-panel p-2 text-lg"
        style={{ ["--px-c" as string]: furnaceColor(furnace?.tier ?? 1) }}
      >
        <AlchemyIcon code={own.id} zoom={1.5} />
        <p className="m-0 min-w-0 flex-1 leading-tight">
          <span style={{ color: furnaceColor(furnace?.tier ?? 1) }}>{furnace?.name}</span>
          <span className="text-muted"> · cấp {own.level}</span>
          {furnace ? <FurnaceElement furnace={furnace} recipe={recipe} /> : null}
          <span className="block text-base">{furnaceText(bonus)}</span>
        </p>
        <Button className="px-3 text-lg" disabled={busy} onClick={() => setPickFurnace(true)}>
          Đan lô
        </Button>
      </section>
      <Modal open={pickFurnace} title="Đan lô" onClose={() => setPickFurnace(false)}>
        <DanLoList recipe={recipe} />
      </Modal>

      <label className="flex flex-col gap-1 text-lg">
        Đan phương
        <select
          value={recipeId}
          onChange={(e) => {
            setRecipeId(e.target.value);
            setPicked({});
            setTimes(1);
            setResult(null);
          }}
          className="px-frame min-h-11 bg-panel px-2 text-text"
        >
          {GROUPS.map((g) => (
            <optgroup key={g.kind} label={g.name}>
              {GAME_DATA.recipes
                .filter((r) => r.effect.kind === g.kind)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({player.recipes.includes(r.id) ? `cấp ${r.level}` : "chưa có"})
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      <p className="m-0 text-base text-muted">
        Đã biết {player.recipes.length}/{GAME_DATA.recipes.length} đan phương
      </p>

      {recipe && !player.recipes.includes(recipe.id) ? (
        <Card className="flex flex-col gap-2 text-lg">
          <div className="flex items-center gap-3">
            <span className="brightness-[.35] grayscale">
              <AlchemyIcon code={recipe.id} zoom={2} />
            </span>
            <p className="m-0 text-muted">{recipe.desc}</p>
          </div>
          <p className="m-0">{pillEffectText(recipe, "pham")}</p>
          <p className="m-0 text-gold">Chưa có đan phương này. {recipeSource(recipe.id)}</p>
          <Link to="/them/bao-cac" className="text-muted">
            Tới Bảo Các ›
          </Link>
        </Card>
      ) : recipe ? (
        <Card className="flex flex-col gap-2 text-lg">
          <div className="flex items-center gap-3">
            <AlchemyIcon code={recipe.id} zoom={2} />
            <p className="m-0 text-muted">{recipe.desc}</p>
          </div>
          <p className="m-0">{pillEffectText(recipe, pillQ ?? "pham")}</p>
          <h2 className="m-0 text-xl text-muted">Thảo dược mỗi mẻ</h2>
          {herbs?.map((h) => (
            <div key={h.herb} className="flex items-center gap-2">
              <AlchemyIcon code={h.herb} />
              <span className="min-w-0 flex-1">
                {herbName(h.herb)} ×{h.qty}
                <span className="block text-base text-muted">có {h.owned}</span>
              </span>
              <select
                aria-label={`Phẩm ${herbName(h.herb)}`}
                value={h.quality ?? ""}
                onChange={(e) => setPicked({ ...picked, [h.herb]: e.target.value as QualityId })}
                className="px-frame min-h-11 bg-panel-2 px-2 text-text"
                style={{ color: h.quality ? q(h.quality)?.color : undefined }}
              >
                {h.quality ? null : <option value="">Chưa có</option>}
                {QUALITIES.filter((x) => (have.get(`${h.herb}|${x.id}`) ?? 0) > 0).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} ({have.get(`${h.herb}|${x.id}`)})
                  </option>
                ))}
              </select>
            </div>
          ))}

          <label className="flex flex-col gap-1">
            Số mẻ (tối đa {Math.max(0, maxTimes)})
            <input
              type="number"
              min={1}
              max={Math.max(1, maxTimes)}
              value={n}
              onChange={(e) => setTimes(Number(e.target.value) || 1)}
              className="px-frame min-h-11 bg-panel-2 px-2 text-text"
            />
          </label>

          <p className="m-0" data-testid="craft-chance">
            Tỉ lệ thành công <span className="text-gold">{pct(chance)}</span>
            {pillQ ? (
              <>
                {" "}
                · ra <span style={{ color: q(pillQ)?.color }}>{q(pillQ)?.name}</span>,{" "}
                {pctFine(qualityUpChance(bonus))} cơ hội lên một bậc
              </>
            ) : null}
            {canPattern(recipe) ? (
              <span className="block text-base text-muted">
                Mỗi viên có {pct(ALCHEMY_RULES.pattern.chance)} cơ hội ra đan văn, mạnh gấp{" "}
                {ALCHEMY_RULES.pattern.power.toLocaleString("vi-VN")} lần
              </span>
            ) : null}
          </p>

          <div
            className={`px-frame relative grid h-24 place-items-center overflow-hidden bg-panel-2 text-2xl ${busy ? "lo-dan-chay text-[#f87171]" : patterned > 0 ? "text-gold" : "text-muted"}`}
            aria-live="polite"
          >
            <span className="flex items-center gap-3">
              <span className="relative grid place-items-center">
                {patterned > 0 ? <Fx name={PATTERN_FX} className="absolute" /> : null}
                <span className="relative">
                  <AlchemyIcon code={patterned > 0 ? recipe.id : own.id} zoom={2} />
                </span>
              </span>
              <span className="relative">
                {busy
                  ? "Đang luyện…"
                  : patterned > 0
                    ? `Đan thành có vân ×${patterned}!`
                    : furnace?.name}
              </span>
            </span>
          </div>
          <Button variant="gold" disabled={busy || !ready} onClick={brew}>
            {ready ? `Luyện ${n} mẻ` : "Thiếu thảo dược"}
          </Button>
          {error ? <p className="m-0 text-[#f87171]">{error}</p> : null}
          {result ? (
            <div className="px-frame bg-panel-2 p-2" role="status">
              <p className="m-0">
                Thành công {result.succeeded}/{result.succeeded + result.failed} mẻ · Đan thuật +
                {result.expGained}
                {result.levelAfter > result.levelBefore ? ` · lên cấp ${result.levelAfter}!` : ""}
              </p>
              {result.pills.map((p) => (
                <p
                  key={`${p.quality}-${p.pattern}`}
                  className="m-0"
                  style={{ color: q(p.quality)?.color }}
                >
                  {recipe.name} {q(p.quality)?.name}
                  {p.pattern ? <span className="text-gold"> đan văn</span> : null} ×{p.qty}
                </p>
              ))}
              {result.pills.length === 0 ? (
                <p className="m-0 text-muted">Không ra viên nào, thảo dược đã mất.</p>
              ) : (
                <p className="m-0 text-base text-muted">Đan nằm trong Hành trang, mục Đan dược.</p>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
