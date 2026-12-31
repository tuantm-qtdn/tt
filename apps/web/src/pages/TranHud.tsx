import {
  beastRealm,
  bossBarFill,
  elementInfo,
  type Fusion,
  GAME_DATA,
  ROOT_AWAKENING,
  makeCatalog,
  type RunMode,
  TEMPOS,
  type Zone,
  combatElement,
} from "@tt/shared";
import { type ReactNode, useEffect } from "react";
import { BeastRealm } from "../components/ui/BeastRealm.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Ribbon } from "../components/ui/Kit.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import type { HudSnapshot } from "../game/bridge.ts";

const cat = makeCatalog(GAME_DATA);
const vn = (n: number) => Math.round(n).toLocaleString("vi-VN");

export const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Thanh trong trận: nền đen, chữ nằm giữa, mép sáng ở trên. */
function Bar({
  value,
  label,
  color,
  h = 16,
  children,
  ticks = false,
}: {
  value: number;
  label: string;
  color: string;
  h?: number;
  children?: ReactNode;
  /** Chia khấc, để ước lượng còn bao nhiêu đòn. */
  ticks?: boolean;
}) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="relative overflow-hidden bg-ink shadow-[0_0_0_2px_#0a0d14]"
      style={{ height: h }}
    >
      <div
        className="h-full"
        style={{
          width: `${pct}%`,
          backgroundColor: color,
          backgroundImage: `linear-gradient(rgba(255,255,255,.34) 0 ${h > 8 ? 3 : 1}px, transparent 0)${
            ticks
              ? ", repeating-linear-gradient(90deg, transparent 0 30px, rgba(0,0,0,.4) 30px 32px)"
              : ""
          }`,
        }}
      />
      {children ? (
        <span
          className="absolute inset-0 text-center text-lg text-white [text-shadow:1px_1px_0_#000]"
          style={{ lineHeight: `${h - 1}px` }}
        >
          {children}
        </span>
      ) : null}
    </div>
  );
}

/** Nút góc trên bên phải: xa vùng ngón cái kéo để đi, nên không chạm nhầm. */
const CORNER =
  "px-btn pointer-events-auto grid size-11 place-items-center bg-panel/90 pb-1 text-xl leading-none disabled:opacity-50";

export function TranHud({
  hud,
  zone,
  mode,
  buttons,
  onPause,
  onTempo,
  children,
}: {
  hud: HudSnapshot;
  zone: Zone | undefined;
  mode: RunMode;
  /** Có hiện nút tốc độ và dừng không. */
  buttons: boolean;
  onPause: () => void;
  onTempo: (i: number) => void;
  children?: ReactNode;
}) {
  const bossName = GAME_DATA.monsters.find((m) => m.id === zone?.boss.id)?.name ?? "Boss";
  const bars = hud.bossElements.length;
  const element = hud.bossElements[hud.bossBar] ?? (zone ? combatElement(zone) : null);
  const low = hud.hp / hud.maxHp < 0.3;
  const rate = `×${(TEMPOS[hud.tempo]?.rate ?? 1).toLocaleString("vi-VN")}`;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 bg-[linear-gradient(rgba(8,11,18,.86)_55%,transparent)] pb-6 pt-[var(--mep-tren)] leading-none [text-shadow:1px_1px_0_#000]">
      <Bar value={hud.xp / hud.xpNext} label="Linh khí" color="var(--color-qi)" h={8} />
      <div className="flex items-start gap-2 px-2 pt-2 pad:mx-auto pad:max-w-[760px]">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex justify-between text-xl leading-none">
            <span className="text-gold">Cấp {hud.level}</span>
            <span className="flex items-center gap-1">
              <SmallIcon icon="stat-critDmg" label={hud.tower ? "Còn lại" : "Diệt"} />
              {hud.tower ? `còn ${hud.tower.left}` : vn(hud.kills)}
              {hud.tower ? (
                <>
                  <span className="ml-1.5" />
                  <SmallIcon icon="thap-an" label="Tháp ấn" />
                  {vn(hud.tower.seals)}
                </>
              ) : null}
            </span>
          </div>
          <Bar
            value={hud.hp / hud.maxHp}
            label="Sinh lực"
            color={low ? "#ff5a48" : "#d8483a"}
            h={20}
          >
            {vn(Math.max(0, hud.hp))} / {vn(hud.maxHp)}
          </Bar>
          {hud.root ? <RootMark root={hud.root} tower={hud.tower !== null} /> : null}
        </div>
        <span
          className={`w-[84px] pt-1 text-center text-3xl leading-none ${hud.boss !== null ? "text-[#ff8f85]" : ""}`}
        >
          {hud.tower ? (
            <>
              <span className="block text-base leading-none text-muted">Tầng</span>
              {hud.tower.no}
            </>
          ) : (
            fmtClock(hud.t)
          )}
        </span>
        <div className="flex w-[96px] justify-end gap-2">
          {buttons ? (
            <>
              <button
                type="button"
                aria-label={hud.tempoHeld ? "Tốc độ ×1 khi đánh boss" : `Tốc độ ${rate}`}
                disabled={hud.tempoHeld}
                onClick={() => onTempo((hud.tempo + 1) % TEMPOS.length)}
                className={`${CORNER} ${hud.tempo > 0 && !hud.tempoHeld ? "text-gold [--px-c:var(--color-gold)]" : ""}`}
              >
                {hud.tempoHeld ? "×1" : rate}
              </button>
              <button type="button" aria-label="Tạm dừng" onClick={onPause} className={CORNER}>
                <PixelIcon name="pause" size={20} />
              </button>
            </>
          ) : null}
        </div>
      </div>
      {hud.boss !== null ? (
        <div className="px-3 pt-3 pad:mx-auto pad:max-w-[760px]">
          <div className="mb-1.5 flex items-end justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 text-xl leading-none text-gold">
              {element ? (
                <SmallIcon icon={`he-${element}`} label={elementInfo(element)?.name ?? ""} />
              ) : null}
              {hud.tower?.boss === "elite"
                ? "Tinh anh "
                : hud.tower?.boss === "mid" || hud.bossPhantom
                  ? "Phân thân "
                  : ""}
              {bossName}
            </span>
            <span className="shrink-0 text-base leading-none text-[#ff8f85]">
              giai đoạn {hud.bossPhase}
            </span>
          </div>
          {bars > 1 && element ? (
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <Bar
                  value={bossBarFill(hud.boss, bars, hud.bossBar)}
                  label={`Máu boss, hệ ${elementInfo(element)?.name ?? ""}`}
                  color={elementInfo(element)?.color ?? "var(--color-cinnabar)"}
                  h={16}
                  ticks
                />
              </div>
              {hud.bossElements.slice(hud.bossBar + 1).map((e) => (
                <SmallIcon
                  key={e}
                  icon={`he-${e}`}
                  label={`Còn hệ ${elementInfo(e)?.name ?? ""}`}
                />
              ))}
            </div>
          ) : (
            <Bar value={hud.boss} label="Máu boss" color="var(--color-cinnabar)" h={16} ticks />
          )}
          {hud.tower || !zone ? null : (
            <span className="mt-1.5 block text-base leading-none">
              <BeastRealm realm={beastRealm(zone.id, mode, "boss")} />
            </span>
          )}
        </div>
      ) : null}
      {hud.tower?.door ? (
        <p className="m-0 px-3 pt-3 text-center text-lg leading-none text-gold">
          {hud.tower.door.name}
          {hud.tower.door.timeLeft === null
            ? null
            : hud.tower.door.timeLeft > 0
              ? ` · còn ${Math.ceil(hud.tower.door.timeLeft)}s`
              : " · quá giờ"}
        </p>
      ) : null}
      {hud.shrine ? (
        <div className="px-3 pt-3 pad:mx-auto pad:max-w-[760px]">
          <p className="m-0 mb-1.5 flex justify-between text-lg leading-none text-jade">
            <span>Linh đàn: {hud.shrine.label}</span>
            <span>
              {Math.floor(hud.shrine.progress)}/{Math.floor(hud.shrine.goal)}
              {hud.shrine.timeLeft !== null ? ` · còn ${Math.ceil(hud.shrine.timeLeft)}s` : ""}
            </span>
          </p>
          <Bar
            value={hud.shrine.progress / hud.shrine.goal}
            label="Tiến độ linh đàn"
            color="var(--color-jade)"
            h={8}
          />
        </div>
      ) : null}
      {hud.duel ? (
        <div className="px-3 pt-3 pad:mx-auto pad:max-w-[760px]">
          <p className="m-0 mb-1.5 flex justify-between text-lg leading-none text-[#ff8f85]">
            <span>So tài</span>
            <span>còn {Math.ceil(hud.duel.timeLeft)}s</span>
          </p>
          <Bar value={hud.duel.hp} label="Máu đối thủ" color="var(--color-cinnabar)" h={12} ticks />
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** Các hệ của linh căn: mờ khi chưa thức tỉnh, kèm mốc kế tiếp. */
function RootMark({ root, tower }: { root: NonNullable<HudSnapshot["root"]>; tower: boolean }) {
  const { stage } = root;
  const next = stage === 2 ? null : stage;
  return (
    <span className="mt-1.5 flex items-center gap-1 text-base leading-none" aria-label="Linh căn">
      {root.elements.map((e) => (
        <span key={e} className={stage === 0 ? "opacity-40 grayscale" : ""}>
          <SmallIcon icon={`he-${e}`} label={elementInfo(e)?.name ?? ""} />
        </span>
      ))}
      <span className={`whitespace-nowrap ${stage === 0 ? "text-muted" : "text-gold"}`}>
        {next === null
          ? "đại thành"
          : tower
            ? `tầng ${ROOT_AWAKENING.atFloor[next]}`
            : `phút ${ROOT_AWAKENING.atSec[next] / 60}`}
      </span>
    </span>
  );
}

/** Vạch máu nhỏ dưới chân tu sĩ (luôn ở giữa màn) và dòng báo boss sắp ra đòn. */
export function AtFeet({ hud }: { hud: HudSnapshot }) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 translate-y-[30px] flex-col items-center gap-10">
      <span aria-hidden className="block w-14">
        <Bar value={hud.hp / hud.maxHp} label="Sinh lực" color="#ff6b5e" h={5} />
        {hud.root && hud.root.shield > 0 ? (
          <Bar
            value={hud.root.shield / (ROOT_AWAKENING.tho.shieldPct / 100)}
            label="Khiên linh căn"
            color="#D6A35C"
            h={5}
          />
        ) : null}
      </span>
      {hud.warning ? (
        <p
          role="status"
          className="px-frame m-0 whitespace-nowrap bg-[#4a140ee6] px-4 py-2 text-xl leading-none text-[#fff4d6] [--px-c:var(--color-cinnabar)]"
        >
          Boss sắp ra đòn, tránh vùng sáng
        </p>
      ) : null}
    </div>
  );
}

const FUSE_MS = 2500;

/** Nhịp riêng cho hợp kích: trận dừng, tự đóng sau hơn hai giây nếu không chạm. */
export function HopKich({ fusion, onDone }: { fusion: Fusion; onDone: () => void }) {
  const def = cat.actives.get(fusion.result);
  useEffect(() => {
    const t = setTimeout(onDone, FUSE_MS);
    return () => clearTimeout(t);
  }, [fusion.id]);
  return (
    <div
      role="dialog"
      aria-label={`Hợp kích ${def?.name}`}
      className="absolute inset-0 z-20 flex flex-col justify-center gap-6 bg-[#080b12d9] px-5 pad:px-[max(14px,calc(50%-320px))] pb-[max(24px,env(safe-area-inset-bottom))] pt-[calc(24px+var(--mep-tren))]"
    >
      <div className="mt-auto">
        <Ribbon>Hợp kích</Ribbon>
      </div>
      <div className="relative grid h-52 place-items-center bg-[radial-gradient(rgba(243,201,105,.5),transparent_64%)]">
        <SkillIcon skill={fusion.result} zoom={4} />
      </div>
      <div className="flex items-center justify-center gap-3 text-3xl leading-none text-gold">
        {[fusion.skill, "+", fusion.passive, "=", fusion.result].map((x) =>
          x.length === 1 ? (
            <span key={x}>{x}</span>
          ) : (
            <span
              key={x}
              className={`px-frame grid size-14 place-items-center bg-panel-2 ${x === fusion.result ? "[--px-c:var(--color-gold)]" : ""}`}
            >
              <SkillIcon skill={x} zoom={1.5} />
            </span>
          ),
        )}
      </div>
      <div className="text-center">
        <p className="m-0 text-3xl leading-tight text-gold">{def?.name}</p>
        <p className="m-0 text-xl leading-tight">{def?.desc}</p>
      </div>
      <Button variant="primary" className="mt-auto min-h-14 text-2xl" onClick={onDone}>
        Tiếp tục
      </Button>
    </div>
  );
}
