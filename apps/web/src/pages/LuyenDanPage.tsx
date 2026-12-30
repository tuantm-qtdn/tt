import {
  activeFurnace,
  ALCHEMY_RULES,
  alchemyExpFor,
  alchemyLevel,
  basePillQuality,
  bestHerbs,
  canPattern,
  type CraftResult,
  craftChance,
  furnaceBonus,
  furnaceById,
  fusedQuality,
  GAME_DATA,
  QUALITIES,
  type QualityId,
  qualityUpChance,
  type Recipe,
} from "@tt/shared";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { shortNumber } from "../app/short-number.ts";
import { audio } from "../audio/audio.ts";
import { Button } from "../components/ui/Button.tsx";
import { Section, SubScreen } from "../components/ui/Kit.tsx";
import { Fx, preloadFx } from "../components/ui/Fx.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { homeStyle, STAGE, useSceneZoom } from "../components/ui/Screen.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { DanLoList, furnaceColor, pctFine } from "./DanLoList.tsx";
import { herbName, pillEffectText, recipeSource } from "./pill-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const q = (id: string) => QUALITIES.find((x) => x.id === id);
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Chạy trên lò khi mẻ vừa mở có viên đan văn. */
const PATTERN_FX = "sunburst";
/** Tỉ lệ thành công từ đâu ra. */
function ChanceHelp({
  recipe,
  level,
  furnaceChance,
}: {
  recipe: Recipe;
  level: number;
  furnaceChance: number;
}) {
  const skill = ALCHEMY_RULES.perLevel * (level - recipe.level);
  const signed = (v: number) => `${v < 0 ? "-" : "+"}${pctFine(Math.abs(v))}`;
  return (
    <p className="m-0">
      <span className="text-gold">Tỉ lệ thành công:</span> {pct(recipe.baseChance)} gốc,{" "}
      {signed(skill)} từ Đan thuật cấp {level}, {signed(furnaceChance)} từ đan lô. Luôn nằm trong{" "}
      {pct(ALCHEMY_RULES.minChance)} tới {pct(ALCHEMY_RULES.maxChance)}, phẩm thảo dược không đổi tỉ
      lệ này.
    </p>
  );
}

/** Bảng đang mở; `cay` kèm mã cây đang chọn phẩm. */
type Panel = "dan" | "me" | { cay: string };

/** Màn Luyện đan (mục 1.7): chọn đan phương, chọn phẩm thảo dược, xem tỉ lệ rồi luyện. */
export function LuyenDanPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [recipeId, setRecipeId] = useState(
    // Các màn khác mở thẳng một đan phương bằng ?dan=<mã>.
    (GAME_DATA.recipes.find((r) => r.id === params.get("dan")) ?? GAME_DATA.recipes[0])?.id ?? "",
  );
  const [picked, setPicked] = useState<Record<string, QualityId>>({});
  const [tab, setTab] = useState<"luyen" | "lo">("luyen");
  const [panel, setPanel] = useState<Panel | null>(null);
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
  const { ref, zoom } = useSceneZoom<HTMLElement>(3);
  if (!player) return null;

  const recipe = GAME_DATA.recipes.find((r) => r.id === recipeId);
  const level = alchemyLevel(player.alchemyExp);
  const nextAt = alchemyExpFor(level + 1);
  const own = activeFurnace(player.furnaces);
  const furnace = furnaceById(own.id);
  const bonus = furnaceBonus(own.id, own.level, recipe);

  const count = (herb: string, quality: QualityId) => have.get(`${herb}|${quality}`) ?? 0;
  const best = recipe ? bestHerbs(recipe, count) : null;
  /** Phẩm đã chọn cho một thảo dược; mặc định theo bestHerbs, không đủ mẻ nào thì phẩm nhiều cây nhất. */
  const chosen = (herb: string): QualityId | null => {
    const p = picked[herb];
    // Phẩm chọn tay đã luyện hết thì quay về phẩm chọn sẵn.
    if (p && count(herb, p) > 0) return p;
    if (best) return best[herb] ?? null;
    const most = QUALITIES.reduce((a, b) => (count(herb, b.id) > count(herb, a.id) ? b : a));
    return count(herb, most.id) > 0 ? most.id : null;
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

  const up = pillQ ? fusedQuality(pillQ) : null;
  const lacking = herbs?.find((h) => h.batches < 1);

  const brew = () => {
    if (!recipe || !herbs) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setPanel("me");
    const body = {
      recipeId: recipe.id,
      herbs: Object.fromEntries(herbs.map((h) => [h.herb, h.quality])),
      times: n,
    };
    // Lò cháy ít nhất 900ms cho có cảm giác luyện, kể cả khi server trả nhanh.
    act<CraftResult>("/alchemy/craft", body, { after: new Promise((r) => setTimeout(r, 900)) })
      .then((r) => {
        setResult(r);
        // Lỡ đóng bảng lúc lò đang cháy thì mở lại để thấy kết quả.
        setPanel("me");
        if (r.pills.some((p) => p.pattern)) audio.play("len-cap");
      })
      .catch((e: unknown) => {
        setError(errText(e));
        setPanel("me");
      })
      .finally(() => setBusy(false));
  };

  if (!recipe || !herbs) return null;
  const known = player.recipes.includes(recipe.id);
  // Đan phương đã biết đứng trước, giữ thứ tự trong dữ liệu.
  const order = [...GAME_DATA.recipes].sort(
    (a, b) => Number(player.recipes.includes(b.id)) - Number(player.recipes.includes(a.id)),
  );
  const herb = typeof panel === "object" ? herbs.find((h) => h.herb === panel?.cay) : undefined;
  const brewText = ready
    ? `Luyện ${n} mẻ`
    : `Thiếu ${lacking ? herbName(lacking.herb) : "thảo dược"}`;
  const pickRecipe = (id: string) => {
    setRecipeId(id);
    setPicked({});
    setTimes(1);
    setResult(null);
  };

  return (
    <SubScreen
      split
      footer={
        tab === "lo" ? null : known ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Bớt một mẻ"
              disabled={busy || n <= 1}
              onClick={() => setTimes(n - 1)}
              className="px-btn h-14 w-11 shrink-0 bg-panel pb-1 text-3xl leading-none disabled:opacity-35"
            >
              −
            </button>
            <button
              type="button"
              aria-label={`${n} mẻ, bấm để lấy tối đa`}
              disabled={busy || maxTimes <= n}
              onClick={() => setTimes(maxTimes)}
              className="min-h-11 min-w-12 border-0 bg-transparent p-0 text-center text-[28px] leading-none text-text"
            >
              {n}
              {maxTimes > n ? (
                <span className="block text-base leading-none text-gold">tối đa</span>
              ) : null}
            </button>
            <button
              type="button"
              aria-label="Thêm một mẻ"
              disabled={busy || n >= maxTimes}
              onClick={() => setTimes(n + 1)}
              className="px-btn h-14 w-11 shrink-0 bg-panel pb-1 text-3xl leading-none disabled:opacity-35"
            >
              +
            </button>
            <Button
              variant="gold"
              className="min-h-14 min-w-0 flex-1 px-1! text-2xl"
              disabled={busy || !ready}
              sub={
                up && pillQ && ready
                  ? `${pctFine(qualityUpChance(bonus))} mỗi mẻ lên ${q(up)?.name}`
                  : undefined
              }
              onClick={brew}
            >
              {brewText}
            </Button>
          </div>
        ) : (
          <Button className="min-h-14" onClick={() => void navigate("/them/bao-cac")}>
            Chưa có đan phương, tới Bảo Các ›
          </Button>
        )
      }
    >
      <TabRow
        label="Mục"
        tabs={[
          { id: "luyen", name: "Luyện" },
          { id: "lo", name: "Đan lô" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {/* Màn ngang: lò luôn ở cột trái, kể cả khi đang xem thẻ Đan lô. */}
      <section
        ref={ref}
        aria-label={recipe.name}
        className={`px-frame relative h-[190px] [@media(max-height:700px)]:h-[156px] shrink-0 overflow-hidden pad:h-[300px]! ngang:h-auto! [--px-c:var(--color-gold)] ${STAGE} ${tab === "lo" ? "hidden ngang:block" : ""}`}
        style={homeStyle("hoa-phap-tu", zoom, "11172273")}
      >
        <div className="absolute inset-x-0 top-0 h-[136px] pad:top-12 pad:scale-150 ngang:top-[calc(50%-100px)] ngang:scale-[1.75]">
          <span className="absolute inset-x-0 top-1 grid place-items-center">
            <AlchemyIcon code={own.id} zoom={4} />
          </span>
          <span
            className={`absolute inset-x-0 top-9 grid place-items-center ${known ? "" : "brightness-[.35] grayscale"}`}
          >
            <AlchemyIcon code={recipe.id} zoom={1.5} />
          </span>
        </div>
        <button
          type="button"
          onClick={() => setTab("lo")}
          className="absolute left-2 top-2 border-0 bg-[#111722d1] px-2 py-1.5 text-left text-base leading-tight"
          style={{ color: furnaceColor(furnace?.tier ?? 1) }}
        >
          {furnace?.name}
          <span className="block text-muted">cấp {own.level}</span>
        </button>
        <p className="absolute right-2 top-2 m-0 bg-[#111722d1] px-2 py-1.5 text-right text-base leading-tight">
          Đan thuật {level}
          {level < ALCHEMY_RULES.maxLevel ? (
            <span className="block text-muted">
              {shortNumber(player.alchemyExp)}/{shortNumber(nextAt)}
            </span>
          ) : null}
          <span
            className={`block ${player.pillToxicity > ALCHEMY_RULES.toxicity.threshold ? "text-[#ff8f85]" : "text-muted"}`}
          >
            Đan độc {player.pillToxicity}/{ALCHEMY_RULES.toxicity.threshold}
          </span>
        </p>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Tác dụng của ${recipe.name}`}
          onClick={() => setPanel("dan")}
          className="absolute inset-x-0 bottom-0 border-0 bg-[#111722d1] px-2 pb-1.5 pt-1 text-center text-text"
        >
          <span className="block text-2xl leading-none text-gold">{recipe.name} ›</span>
          <span className="line-clamp-1 text-base leading-tight">{recipe.desc}</span>
        </button>
      </section>
      {tab === "lo" ? (
        <DanLoList recipe={known ? recipe : undefined} />
      ) : (
        <>
          {known ? (
            <div className="flex shrink-0 items-center gap-2">
              {herbs.map((h) => (
                <button
                  key={h.herb}
                  type="button"
                  aria-label={`${herbName(h.herb)}${h.quality ? ` ${q(h.quality)?.name}` : ""}: có ${h.owned}, cần ${h.qty * n}, bấm để đổi phẩm`}
                  aria-haspopup="dialog"
                  onClick={() => setPanel({ cay: h.herb })}
                  className="px-btn flex h-[74px] w-20 min-w-0 shrink flex-col items-center justify-center gap-0.5 bg-panel-2"
                  style={{ ["--px-c" as string]: h.quality ? q(h.quality)?.color : undefined }}
                >
                  <span className={h.quality ? "" : "brightness-[.35] grayscale"}>
                    <AlchemyIcon code={h.herb} />
                  </span>
                  <span className="max-w-full truncate text-base leading-none">
                    {herbName(h.herb)}
                  </span>
                  <span
                    className={`text-base leading-none ${h.batches < 1 ? "text-[#ff8f85]" : "text-jade"}`}
                  >
                    {shortNumber(h.owned)}/{h.qty * n}
                  </span>
                </button>
              ))}
              <p
                className="m-0 ml-auto shrink-0 text-right text-base leading-none text-muted"
                data-testid="craft-chance"
              >
                <span
                  className={`block text-[34px] leading-none ${chance >= 0.7 ? "text-jade" : "text-gold"}`}
                >
                  {pct(chance)}
                </span>
                thành
                {pillQ ? (
                  <span className="mt-0.5 block">
                    ra <span style={{ color: q(pillQ)?.color }}>{q(pillQ)?.name}</span>
                  </span>
                ) : null}
              </p>
            </div>
          ) : (
            <p className="px-inset m-0 flex min-h-[62px] shrink-0 items-center gap-2 px-2.5 text-lg leading-tight text-gold">
              <PixelIcon name="lock" size={16} /> {recipeSource(recipe.id)}
            </p>
          )}
          <Section title="Đan phương">
            <span className="text-base text-muted">
              {player.recipes.length}/{GAME_DATA.recipes.length}
            </span>
          </Section>
          <PagedGrid
            label="Đan phương"
            list={order}
            cols={5}
            cell={96}
            row={56}
            start={order.indexOf(recipe)}
            render={(r) => {
              const has = player.recipes.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-label={`${r.name}${has ? "" : ", chưa có đan phương"}`}
                  aria-pressed={r.id === recipe.id}
                  disabled={busy}
                  onClick={() => pickRecipe(r.id)}
                  className={`px-frame relative grid min-w-0 place-items-center ${
                    r.id === recipe.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
                  }`}
                >
                  <span className={has ? "" : "brightness-[.35] grayscale"}>
                    <AlchemyIcon code={r.id} zoom={1.5} />
                  </span>
                  {has ? null : (
                    <span className="absolute bottom-0.5 right-0.5 text-muted">
                      <PixelIcon name="lock" size={12} />
                    </span>
                  )}
                </button>
              );
            }}
          />
        </>
      )}

      <Modal
        open={panel !== null}
        title={herb ? herbName(herb.herb) : panel === "me" ? `Luyện ${recipe.name}` : recipe.name}
        onClose={() => setPanel(null)}
        footer={
          panel === "me" ? (
            <div className="grid grid-cols-[1fr_1.4fr] gap-2">
              <Button className="min-h-14" onClick={() => setPanel(null)}>
                Xong
              </Button>
              <Button
                variant="gold"
                className="min-h-14 px-1! leading-none"
                disabled={busy || !ready}
                onClick={brew}
              >
                {ready ? `Luyện tiếp ${n} mẻ` : brewText}
              </Button>
            </div>
          ) : null
        }
      >
        {panel === "dan" ? (
          <div className="flex flex-col gap-3 text-lg">
            <p className="m-0 text-muted">{recipe.desc}</p>
            <p className="m-0">{pillEffectText(recipe, pillQ ?? "pham")}</p>
            {canPattern(recipe) ? (
              <p className="m-0 text-muted">
                Mỗi viên có {pct(ALCHEMY_RULES.pattern.chance)} cơ hội ra đan văn, mạnh gấp{" "}
                {ALCHEMY_RULES.pattern.power.toLocaleString("vi-VN")} lần.
              </p>
            ) : null}
            {known ? null : (
              <p className="m-0 text-gold">Chưa có đan phương này. {recipeSource(recipe.id)}</p>
            )}
            <ChanceHelp recipe={recipe} level={level} furnaceChance={bonus.chance} />
          </div>
        ) : herb ? (
          <div className="flex flex-col gap-3 text-lg">
            <p className="m-0 leading-tight">
              Mỗi mẻ cần {herb.qty} cây <span className="text-gold">cùng một phẩm</span>. Đan ra
              theo cây <span className="text-gold">phẩm thấp nhất</span> bỏ vào, phẩm càng cao đan
              càng mạnh.
            </p>
            {QUALITIES.every((x) => count(herb.herb, x.id) === 0) ? (
              <p className="m-0 text-[#ff8f85]">
                Chưa có cây nào. Thảo dược nhận sau trận hoặc từ Rương dược ở Bảo Các.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {QUALITIES.map((x) => ({ x, owned: count(herb.herb, x.id) }))
                  .filter((o) => o.owned > 0)
                  .map(({ x, owned }) => (
                    <button
                      key={x.id}
                      type="button"
                      aria-pressed={x.id === herb.quality}
                      disabled={owned < herb.qty}
                      onClick={() => {
                        setPicked({ ...picked, [herb.herb]: x.id });
                        setPanel(null);
                      }}
                      className={`px-btn flex min-h-[72px] flex-col items-center justify-center gap-1 leading-none disabled:opacity-50 ${
                        x.id === herb.quality ? "bg-on" : "bg-panel-2"
                      }`}
                      style={{ ["--px-c" as string]: x.color }}
                    >
                      <AlchemyIcon code={herb.herb} />
                      <span style={{ color: x.color }}>{x.name}</span>
                      <span className="text-base leading-none text-muted">có {owned}</span>
                    </button>
                  ))}
              </div>
            )}
            <p className="m-0 text-base leading-tight text-muted">
              Game chọn sẵn phẩm cho đan tốt nhất đang luyện được mà không phí cây quý. Muốn để dành
              cây quý thì chọn phẩm khác.
            </p>
          </div>
        ) : panel === "me" ? (
          <div className="flex flex-col gap-3 text-lg">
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
            {/* Chừa sẵn chỗ cho kết quả để bảng không nhảy khi lò tắt. */}
            <div role="status" className="min-h-[92px]">
              {error ? <p className="m-0 text-[#f87171]">{error}</p> : null}
              {result ? (
                <>
                  <p className="m-0">
                    Thành công {result.succeeded}/{result.succeeded + result.failed} mẻ · Đan thuật
                    +{result.expGained}
                    {result.levelAfter > result.levelBefore
                      ? ` · lên cấp ${result.levelAfter}!`
                      : ""}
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
                  <p className="m-0 text-base text-muted">
                    {result.pills.length === 0
                      ? "Không ra viên nào, thảo dược đã mất."
                      : "Đan nằm trong Hành trang, mục Đan dược."}
                  </p>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </SubScreen>
  );
}
