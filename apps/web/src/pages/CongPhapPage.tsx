import {
  type ElementId,
  ELEMENTS,
  GAME_DATA,
  type GearStat,
  QUALITIES,
  type QualityId,
  type ResolvedSecret,
  REALMS,
  scrollTechnique,
  TECHNIQUE_KINDS,
  TECHNIQUE_RULES,
  type TechniqueKind,
  type TechniqueResult,
  type TechniqueView,
  canLearnTechnique,
  techniqueEffects,
  techniqueLayerCost,
  techniqueMinRealm,
  highestRealm,
} from "@tt/shared";
import { useState } from "react";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { QualityBadge } from "../components/ui/QualityBadge.tsx";
import { SmallIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const def = (id: string) => GAME_DATA.techniques.find((t) => t.id === id);
const qColor = (q: string) => QUALITIES.find((x) => x.id === q)?.color;
const kindName = (k: TechniqueKind) => TECHNIQUE_KINDS.find((x) => x.id === k)?.name ?? k;
const elementName = (e: string) => ELEMENTS.find((x) => x.id === e)?.name ?? e;
const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

function secretText(s: ResolvedSecret): string {
  switch (s.kind) {
    case "lowHpMight":
      return `Máu dưới ${Math.round(s.below * 100)}%: sát thương +${num(s.value)}%`;
    case "healPerKills":
      return `Mỗi ${s.every} yêu thú diệt được: hồi ${num(s.value)} sinh lực`;
    case "revive":
      return `Hồi sinh một lần với ${num(s.hpPct)}% sinh lực`;
    case "passive": {
      const p = GAME_DATA.passiveSkills.find((x) => x.id === s.passive);
      return `Vào trận đã có ${p?.name ?? s.passive} cấp ${s.level}`;
    }
  }
}

/** Các dòng hiệu ứng ở một tầng, đã tính phẩm và cùng hệ linh căn. */
export function effectLines(
  t: { techniqueId: string; quality: QualityId; layer: number },
  spiritRoot: readonly ElementId[],
): string[] {
  const e = techniqueEffects([t], spiritRoot, GAME_DATA);
  const lines: string[] = [];
  if (e.expPct) lines.push(`Tu vi sau trận +${num(e.expPct)}%`);
  for (const [el, v] of Object.entries(e.elementDamage))
    lines.push(`Thần thông hệ ${elementName(el)} +${num(v)}% sát thương`);
  for (const [k, v] of Object.entries(e.stats) as [GearStat, number][]) lines.push(fmtStat(k, v));
  if (e.poolSkills.length > 0)
    lines.push(
      `Mở thần thông ${e.poolSkills.map((id) => GAME_DATA.activeSkills.find((s) => s.id === id)?.name).join(", ")} trong bảng lên cấp`,
    );
  for (const s of e.secrets) lines.push(secretText(s));
  return lines;
}

/** Màn Công pháp (mục 1.6, 2.7): ô theo loại, bí tịch chờ học, công pháp đã học. */
export function CongPhapPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const { refresh } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const [kind, setKind] = useState<TechniqueKind | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const learned = player.techniques;
  const realm = highestRealm(player);
  const root = player.spiritRoot.elements;
  const scrolls = player.stacks.flatMap((s) => {
    const id = scrollTechnique(s.code);
    const t = id ? def(id) : undefined;
    return t && s.qty > 0 ? [{ t, quality: s.quality, qty: s.qty }] : [];
  });
  // Học được thì lên trước.
  scrolls.sort(
    (a, b) =>
      Number(canLearnTechnique(realm, b.quality)) - Number(canLearnTechnique(realm, a.quality)),
  );
  const open = learned.find((x) => x.techniqueId === openId) ?? null;

  const learn = (techniqueId: string, quality: QualityId) => {
    setBusy(true);
    setMsg(null);
    api<TechniqueResult>("POST", "/techniques/learn", { techniqueId, quality })
      .then(async (r) => {
        await refresh();
        setMsg(`Đã học ${def(r.technique.techniqueId)?.name}.`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">Công pháp</h1>
        <span className="flex items-center gap-1 text-lg">
          <SmallIcon icon="ngo-dao" label="Ngộ đạo điểm" />
          {(player.currencies["ngo-dao"] ?? 0).toLocaleString("vi-VN")}
        </span>
      </header>

      <CharacterPicker player={player} />
      <section aria-label="Đang lắp" className="flex flex-col gap-2">
        {TECHNIQUE_KINDS.map((k) => {
          const worn = learned.filter(
            (x) => me.techniques.includes(x.techniqueId) && def(x.techniqueId)?.kind === k.id,
          );
          const empty = TECHNIQUE_RULES.slots[k.id] - worn.length;
          return (
            <div key={k.id} className="flex items-center gap-2">
              <span className="w-24 shrink-0 text-lg text-muted">{k.name}</span>
              {worn.map((x) => (
                <TechniqueCell key={x.techniqueId} t={x} onClick={() => setOpenId(x.techniqueId)} />
              ))}
              {Array.from({ length: Math.max(0, empty) }, (_, i) => (
                <button
                  key={`e${i}`}
                  type="button"
                  aria-label={`${k.name}: ô trống, lọc công pháp loại này`}
                  onClick={() => setKind(k.id)}
                  className="px-frame size-12 bg-panel text-2xl text-muted"
                >
                  +
                </button>
              ))}
            </div>
          );
        })}
      </section>

      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}

      {scrolls.length > 0 ? (
        <section aria-label="Bí tịch" className="flex flex-col gap-2">
          <h2 className="m-0 text-xl text-muted">Bí tịch chưa học</h2>
          {scrolls.map(({ t, quality, qty }) => {
            const ok = canLearnTechnique(realm, quality);
            const known = learned.find((x) => x.techniqueId === t.id);
            const worse =
              known &&
              (QUALITIES.find((q) => q.id === known.quality)?.tier ?? 0) >=
                (QUALITIES.find((q) => q.id === quality)?.tier ?? 0);
            return (
              <Card key={`${t.id}-${quality}`} className="flex items-center gap-3">
                <span
                  className="px-frame relative p-0.5"
                  style={{ ["--px-c" as string]: qColor(quality) }}
                >
                  <TechniqueIcon technique={t.id} />
                  <Shine quality={quality} seed={t.id} />
                </span>
                <div className="min-w-0 flex-1 text-lg">
                  <div>
                    {t.name} <span className="text-muted">×{qty}</span>
                  </div>
                  <div className="text-base text-muted">
                    {kindName(t.kind)} · hệ {elementName(t.element)} ·{" "}
                    <span style={{ color: qColor(quality) }}>
                      {QUALITIES.find((q) => q.id === quality)?.name}
                    </span>
                    {!ok ? ` · cần ${REALMS[techniqueMinRealm(quality)]?.name}` : ""}
                    {worse ? " · đã học phẩm bằng hoặc cao hơn" : ""}
                  </div>
                </div>
                <Button
                  disabled={busy || !ok || Boolean(worse)}
                  onClick={() => learn(t.id, quality)}
                >
                  {known ? "Nâng phẩm" : "Học"}
                </Button>
              </Card>
            );
          })}
        </section>
      ) : null}

      <section aria-label="Đã học" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-xl text-muted">Đã học ({learned.length})</h2>
          <select
            aria-label="Lọc theo loại"
            value={kind}
            onChange={(e) => setKind(e.target.value as TechniqueKind | "")}
            className="px-frame min-h-11 bg-panel px-2 text-lg text-text"
          >
            <option value="">Mọi loại</option>
            {TECHNIQUE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>
        {learned.length === 0 ? (
          <p className="m-0 text-lg text-muted">
            Chưa học công pháp nào. Hạ boss hoặc tinh anh để nhận bí tịch.
          </p>
        ) : (
          learned
            .filter((x) => !kind || def(x.techniqueId)?.kind === kind)
            .map((x) => {
              const t = def(x.techniqueId);
              return (
                <button
                  key={x.techniqueId}
                  type="button"
                  onClick={() => setOpenId(x.techniqueId)}
                  className="px-frame flex items-center gap-3 bg-panel p-2 text-left"
                >
                  <span
                    className="px-frame relative p-0.5"
                    style={{ ["--px-c" as string]: qColor(x.quality) }}
                  >
                    <TechniqueIcon technique={x.techniqueId} />
                    <Shine quality={x.quality} seed={x.techniqueId} />
                  </span>
                  <span className="min-w-0 flex-1 text-lg">
                    {t?.name}{" "}
                    <span className="text-muted">
                      tầng {x.layer}/{TECHNIQUE_RULES.maxLayer}
                    </span>
                    <span className="block text-base text-muted">
                      {t ? kindName(t.kind) : ""} · hệ {t ? elementName(t.element) : ""}
                      {t && root.includes(t.element) ? " · cùng hệ linh căn" : ""}
                    </span>
                  </span>
                  {me.techniques.includes(x.techniqueId) ? (
                    <span className="text-base text-jade">đang lắp</span>
                  ) : null}
                </button>
              );
            })
        )}
      </section>

      {open ? (
        <TechniqueDetail
          t={open}
          characterId={me.id}
          worn={me.techniques.includes(open.techniqueId)}
          spiritRoot={root}
          insight={player.currencies["ngo-dao"] ?? 0}
          onClose={() => setOpenId(null)}
          onChanged={refresh}
        />
      ) : null}
    </div>
  );
}

function TechniqueCell({ t, onClick }: { t: TechniqueView; onClick: () => void }) {
  const d = def(t.techniqueId);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${d?.name}, tầng ${t.layer}`}
      className="px-frame relative grid size-12 place-items-center bg-panel-2"
      style={{ ["--px-c" as string]: qColor(t.quality) }}
    >
      <TechniqueIcon technique={t.techniqueId} />
      <Shine quality={t.quality} seed={t.techniqueId} />
      <span className="absolute right-0.5 top-0 text-base leading-none text-gold">{t.layer}</span>
    </button>
  );
}

function TechniqueDetail({
  t,
  characterId,
  worn,
  spiritRoot,
  insight,
  onClose,
  onChanged,
}: {
  t: TechniqueView;
  characterId: string;
  worn: boolean;
  spiritRoot: readonly ElementId[];
  insight: number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const d = def(t.techniqueId);
  if (!d) return null;
  const same = spiritRoot.includes(d.element);
  const max = t.layer >= TECHNIQUE_RULES.maxLayer;
  const cost = max ? 0 : techniqueLayerCost(t.layer, t.quality);
  const now = effectLines(t, spiritRoot);
  const next = max ? [] : effectLines({ ...t, layer: t.layer + 1 }, spiritRoot);

  const run = (path: string, done: (r: TechniqueResult) => string) => {
    setBusy(true);
    setMsg(null);
    api<TechniqueResult>("POST", path, { characterId })
      .then(async (r) => {
        await onChanged();
        setMsg(done(r));
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Modal open title={d.name} onClose={onClose}>
      <div className="flex flex-col gap-2 text-lg">
        <div className="flex items-center gap-3">
          <span
            className="px-frame relative bg-panel-2 p-1"
            style={{ ["--px-c" as string]: qColor(t.quality) }}
          >
            <TechniqueIcon technique={d.id} zoom={2} />
            <Shine quality={t.quality} seed={d.id} />
          </span>
          <div>
            <QualityBadge quality={t.quality} />
            <div className="text-muted">
              {kindName(d.kind)} · hệ {elementName(d.element)}
            </div>
            <div className="text-gold">
              Tầng {t.layer}/{TECHNIQUE_RULES.maxLayer}
            </div>
          </div>
        </div>
        <p className="m-0 text-muted">{d.desc}</p>
        {same ? (
          <p className="m-0 text-jade">
            Cùng hệ linh căn: hiệu quả +{TECHNIQUE_RULES.sameElementBonus * 100}%
          </p>
        ) : null}
        <section className="px-frame bg-panel-2 p-2">
          {now.map((l) => (
            <p key={l} className="m-0">
              {l}
            </p>
          ))}
        </section>
        {!max ? (
          <section className="px-frame bg-panel-2 p-2">
            <h3 className="m-0 text-lg text-muted">Tầng {t.layer + 1}</h3>
            {next.map((l) => (
              <p key={l} className="m-0 text-jade">
                {l}
              </p>
            ))}
          </section>
        ) : null}
        {msg ? <p className="m-0 text-gold">{msg}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          {worn ? (
            <Button
              disabled={busy}
              onClick={() => run(`/techniques/${d.id}/unequip`, () => "Đã tháo.")}
            >
              Tháo
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={busy}
              onClick={() =>
                run(`/techniques/${d.id}/equip`, () => "Đã lắp, trận sau có hiệu lực.")
              }
            >
              Lắp
            </Button>
          )}
          <Button
            variant="gold"
            disabled={busy || max || insight < cost}
            onClick={() =>
              run(`/techniques/${d.id}/upgrade`, (r) => `Lên tầng ${r.technique.layer}.`)
            }
          >
            Lên tầng
          </Button>
        </div>
        <p className="m-0 text-base text-muted">
          {max
            ? "Đã đạt tầng cao nhất."
            : `Lên tầng ${t.layer + 1}: ${cost.toLocaleString("vi-VN")} Ngộ đạo điểm (đang có ${insight.toLocaleString("vi-VN")}).`}
        </p>
      </div>
    </Modal>
  );
}
