import {
  ACHIEVEMENTS,
  beastRealm,
  BOSS_MOVES,
  BOSSES,
  bossElements,
  CHARACTERS,
  type BossAttack,
  combatElement,
  DIFFICULTIES,
  dropLevelRange,
  ENDLESS_BOSS_SEC,
  type EliteTrait,
  ELITE_MOVES as E,
  FORTUNE_RULES as F,
  FURNACES,
  GAME_DATA,
  GEAR_SETS,
  GEAR_TEMPLATES,
  modeRules,
  modeZone,
  type Monster,
  OUTFITS,
  PET_RULES,
  PETS,
  plainGearOfZone,
  RECIPE_DROP,
  RECIPE_FIND,
  RUN_REWARDS,
  RUN_RULES,
  TECHNIQUES,
  TECHNIQUES_BY_ZONE,
  TEMPOS,
  metaCost,
  TOWER,
  TOWER_NODES,
  towerFirstClear,
  towerFloorNo,
  TOWER_DOORS,
  towerFloors,
  type Zone,
  ZONE_LADDER,
  type ZoneMechanic,
  COSMETICS,
} from "@tt/shared";
import { FORTUNE_TEXT } from "../../src/game/sim/fortunes.ts";
import { MODES, rulesText, tempoText } from "../../src/pages/mode-text.ts";
import { towerEffectText } from "../../src/pages/tower-text.ts";
import {
  bang,
  chiSo,
  danhSach,
  esc,
  hangHinh,
  heKhac,
  hinhBuBe,
  hinhDan,
  hinhDo,
  hinhQuyen,
  hinhSung,
  hinhTran,
  hinhTuSi,
  khoi,
  lien,
  type Loc,
  locHe,
  type Muc,
  nhanHe,
  pct,
  phan,
  phut,
  so,
  tenHe,
  type The,
} from "./html.ts";
import { hinhFx } from "./hinh.ts";

type MonsterTier = Monster["tier"];
const quai = (id: string): Monster => {
  const m = GAME_DATA.monsters.find((x) => x.id === id);
  if (!m) throw new RangeError(`không có yêu thú "${id}"`);
  return m;
};
const gioiCo = (id: string): Zone => {
  const z = ZONE_LADDER.find(
    (x) =>
      x.boss.id === id ||
      x.elites.some((e) => e.id === id) ||
      x.waves.some((w) => w.monsters.some((m) => m.id === id)),
  );
  if (!z) throw new RangeError(`"${id}" không ở giới nào`);
  return z;
};
export const locGioi: Loc = {
  id: "gioi",
  ten: "Giới",
  lua: ZONE_LADDER.map((z) => ({ v: z.id, t: `${z.tier}. ${z.name}` })),
};
const DO_KHO = ["thuong", ...DIFFICULTIES.map((d) => d.mode)];
const TEN_DO_KHO = ["Lịch luyện", ...DIFFICULTIES.map((d) => d.name)];
/** Số đổi theo độ khó đang chọn. */
const doi = (loai: "hp" | "dmg" | "spd", v: number) =>
  `<b data-${loai}="${v}">${so(Math.round(v))}</b>`;
const canhGioi = (zone: string, tier: MonsterTier) =>
  `<span data-cg="${DO_KHO.map((m) => {
    const r = beastRealm(zone, m, tier);
    return `${r.name}, ngang ${r.equal}`;
  }).join("|")}"></span>`;
const heQuai = (m: Pick<Monster, "element" | "aspect">): string => combatElement(m);
const cachKhac = (m: Monster) => {
  const k = heKhac(heQuai(m));
  return k ? `Dùng hệ ${nhanHe(k)} để khắc` : `Không hệ nào khắc được`;
};
const thongSo = (m: Monster) =>
  chiSo([
    ["Máu", doi("hp", m.hp)],
    ["Sát thương", doi("dmg", m.damage)],
    ["Thủ", so(m.def)],
    ["Tốc độ", doi("spd", m.speed)],
  ]);

/** Các khoảng thời gian con này ra, gộp đợt liền nhau. */
function luotRa(z: Zone, id: string) {
  const co = z.waves.filter((w) => w.monsters.some((m) => m.id === id));
  const gop: { tu: number; den: number }[] = [];
  for (const w of co) {
    const cuoi = gop.at(-1);
    if (cuoi?.den === w.fromSec) cuoi.den = w.toSec;
    else gop.push({ tu: w.fromSec, den: w.toSec });
  }
  return { co, gop };
}

function theQuai(m: Monster): The {
  const z = gioiCo(m.id);
  const { co, gop } = luotRa(z, m.id);
  const [dau, cuoi] = [co[0], co.at(-1)];
  return {
    id: m.id,
    ten: m.name,
    hinh: hinhTran(m.id),
    phu: `Yêu thú hệ ${tenHe(heQuai(m))}, ${z.name}`,
    nhan: nhanHe(heQuai(m)),
    loc: { he: heQuai(m), gioi: z.id },
    html:
      `<p class="mo">${lien("gioi", z.id, z.name)} ${canhGioi(z.id, "normal")}</p>` +
      thongSo(m) +
      danhSach(
        [
          `Ra trận ở phút ${gop.map((g) => `${phut(g.tu)} tới ${phut(g.den)}`).join(", ")}`,
          dau && cuoi
            ? `Máu ${doi("hp", m.hp * dau.hpScale)} khi mới ra, ${doi("hp", m.hp * cuoi.hpScale)} ở đợt cuối`
            : "",
          `Rơi ${m.xp} linh khí`,
          cachKhac(m),
        ].filter(Boolean),
      ),
  };
}

const T = RUN_RULES.eliteTraits;
const DAC_TINH: Readonly<Record<EliteTrait, { ten: string; ta: string }>> = {
  fast: { ten: "Thần tốc", ta: `Chạy nhanh hơn ${pct(T.fastSpeed - 1)}.` },
  shield: {
    ten: "Cương khí",
    ta: `Có thêm lớp khiên bằng ${pct(T.shieldFraction)} máu, phá hết khiên mới trừ vào máu.`,
  },
  split: {
    ten: "Phân thân",
    ta: `Khi chết tách thành ${T.splitCount} con nhỏ, mỗi con ${pct(T.splitHpFraction)} máu.`,
  },
  explode: {
    ten: "Tự bạo",
    ta: `Chết ${so(T.explodeDelay)} giây thì nổ, gây ${so(T.explodeDamage * 100)}% sát thương của nó cho ai đứng gần. Hạ xong chạy ra ngay.`,
  },
};

function theTinhAnh(m: Monster): The {
  const z = gioiCo(m.id);
  const lan = z.elites.filter((e) => e.id === m.id);
  const tinh = [...new Set(lan.flatMap((e) => e.traits))];
  return {
    id: m.id,
    ten: m.name,
    hinh: hinhTran(m.id),
    phu: `Tinh anh hệ ${tenHe(heQuai(m))}, ${z.name}`,
    nhan: nhanHe(heQuai(m)),
    loc: { he: heQuai(m), gioi: z.id, tinh },
    html:
      `<p class="mo">${lien("gioi", z.id, z.name)} ${canhGioi(z.id, "elite")}</p>` +
      thongSo(m) +
      khoi(
        "Lịch xuất hiện",
        danhSach(
          lan.map(
            (e) =>
              `<b>${phut(e.atSec)}</b> ${e.count} con${e.traits.length ? `, ${e.traits.map((t) => DAC_TINH[t].ten).join(" và ")}` : ""}`,
          ),
        ),
      ) +
      danhSach([`Rơi ${m.xp} linh khí`, cachKhac(m)]),
  };
}

function donText(a: BossAttack): string {
  switch (a.kind) {
    case "slam":
      return `Nện ${a.count > 1 ? `${a.count} chỗ quanh bạn` : "ngay chỗ bạn đứng"}: ${doi("dmg", a.damage)} sát thương, báo trước ${so(a.delay)} giây`;
    case "nova":
      return `Nổ một vòng quanh boss: ${doi("dmg", a.damage)} sát thương, báo trước ${so(a.delay)} giây`;
    case "summon":
      return `Gọi ${a.count} ${lien("yeuthu", a.monster, quai(a.monster).name)}`;
  }
}

/** Boss nhiều hệ: từng thanh máu một hệ, kèm hệ thêm ở độ khó cao. */
function thanhHe(z: Zone): string {
  const goc = bossElements(z);
  if (goc.length < 2) return "";
  const kho = DIFFICULTIES.filter((d) => (d.rules.bossExtraElements ?? 0) > 0);
  const them = bossElements(z, 1);
  const day = (l: readonly string[]) => l.map((e) => nhanHe(e)).join(" ");
  return khoi(
    `${goc.length} thanh máu, mỗi thanh một hệ`,
    danhSach(
      [
        `Thứ tự lộ ra: ${day(goc)}`,
        kho[0] && them.length > goc.length ? `Từ ${esc(kho[0].name)}: ${day(them)}` : "",
        "Đánh hết một thanh thì boss đổi sang hệ kế, nên mang thần thông khác hệ.",
      ].filter(Boolean),
    ),
  );
}

function theBoss(z: Zone): The {
  const m = quai(z.boss.id);
  const b = BOSSES.find((x) => x.id === m.id);
  if (!b) throw new RangeError(`boss "${m.id}" chưa có đòn`);
  const rieng = BOSS_MOVES[b.special.move];
  const tuyet = BOSS_MOVES[b.special.ultimate];
  const lo = FURNACES.find((f) => f.zoneId === z.id);
  const san = OUTFITS.filter((o) => o.weapon.huntZone === z.id);
  const bo = GEAR_SETS.find((s) => s.zones.includes(z.id));
  return {
    id: m.id,
    ten: m.name,
    hinh: hinhTran(m.id),
    phu: `Boss ${z.name}, hệ ${tenHe(heQuai(m))}`,
    nhan: nhanHe(heQuai(m)),
    loc: { he: heQuai(m) },
    html:
      `<div class="canh" style="background-image:url(hinh/ground-${z.id}.webp)">${hinhTran(m.id, 4)}</div>` +
      `<p class="mo">${lien("gioi", z.id, `Giới ${z.tier}: ${z.name}`)} ${canhGioi(z.id, "boss")}</p>` +
      thongSo(m) +
      (thanhHe(z) || `<p>${cachKhac(m)}.</p>`) +
      `<div class="cot2">${khoi(
        "Hai đòn riêng",
        danhSach([
          `<b class="v">${esc(rieng.name)}</b> (từ pha 2): ${esc(rieng.hint)}.`,
          `<b class="v">${esc(tuyet.name)}</b> (tuyệt chiêu, pha 3): ${esc(tuyet.hint)}.`,
          `Sát thương chuẩn của đòn riêng: ${doi("dmg", b.special.damage)}.`,
        ]),
      )}${b.phases
        .map((p, i) =>
          khoi(
            `Pha ${i + 1}${p.hpBelow < 1 ? `, máu dưới ${pct(p.hpBelow)}` : ""}`,
            danhSach([
              `Cách ${so(p.cooldown)} giây ra một đòn${p.speedScale > 1 ? `, chạy nhanh hơn ${pct(p.speedScale - 1)}` : ""}`,
              ...p.attacks.map(donText),
            ]),
          ),
        )
        .join("")}${khoi(
        "Rơi riêng ở boss này",
        danhSach(
          [
            bo ? `Chắc chắn một món bộ ${lien("botrangbi", bo.id, bo.name)}` : "",
            lo ? `Phá đảo lần đầu: đan lô ${hinhDan(lo.id)} <b>${esc(lo.name)}</b>` : "",
            san.length
              ? `Gấp đôi mảnh: ${san.map((o) => lien("ngoaitrang", o.id, o.weapon.name)).join(" ")}`
              : "",
          ].filter(Boolean),
        ),
      )}</div>`,
  };
}

/** Cơ chế giới, viết đủ số. */
function coCheText(m: ZoneMechanic): string {
  switch (m.kind) {
    case "poisonPools":
      return `${m.count} vũng độc quanh bạn, đổi chỗ sau ${m.lifeSec} giây. Đứng quá ${m.graceSec} giây thì mất ${pct(m.dps)} sinh lực mỗi giây.`;
    case "lava":
      return `Cứ ${m.everySec} giây phun ${m.count} chỗ, báo trước ${so(m.delay)} giây, trúng mất ${pct(m.damage)} sinh lực.`;
    case "ice":
      return "Đổi hướng chậm hơn bình thường, nên lái sớm trước khi tới chỗ cần rẽ.";
    case "reviveOnce":
      return `${pct(m.chance)} yêu thú ngã xuống đứng dậy một lần với ${pct(m.hpFraction)} máu.`;
    case "tide":
      return `Mỗi ${m.periodSec} giây vùng an toàn co vào rồi nở ra. Ở ngoài vùng mất ${pct(m.dps)} sinh lực mỗi giây.`;
    case "lightning":
      return `Cứ ${so(m.everySec)} giây đánh ${m.count} tia, báo trước ${so(m.delay)} giây. Bạn mất ${pct(m.damage)} sinh lực, yêu thú thường mất ${pct(m.monsterHpFraction)} máu.`;
    case "rifts":
      return `${m.count} khe mở quanh bạn, mỗi khe tồn tại ${m.lifeSec} giây. Chạm vào thì bị đưa đi một đoạn, dùng để thoát vây được.`;
    case "tribulation":
      return `Cứ ${m.everySec} giây một đợt ${m.strikes} đạo sét đuổi theo bạn, mỗi đạo mất ${pct(m.damage)} sinh lực, đợt sau mạnh hơn đợt trước ${pct(m.growth)}.`;
    case "swordLanes":
      return `Cứ ${m.everySec} giây ${m.lanes} làn kiếm chém qua, báo trước ${so(m.delay)} giây. Bạn mất ${pct(m.damage)} sinh lực, yêu thú thường mất ${pct(m.monsterHpFraction)} máu.`;
    case "soulPillar":
      return `Cứ ${m.everySec} giây mọc một trụ, còn trụ thì yêu thú nhanh hơn ${pct(m.speedMult - 1)}. Đứng cạnh ${m.breakSec} giây là phá được: yêu thú gần đó mất ${pct(m.monsterHpFraction)} máu, bạn hồi ${pct(m.healFraction)} sinh lực.`;
    case "fog":
      return `${m.lamps} linh đăng quanh bạn. Chạm vào thì sáng ${m.litSec} giây và choáng yêu thú gần đó ${m.stunSec} giây.`;
    case "shelter":
      return `Cứ ${m.everySec} giây một đợt lửa, báo trước ${m.warnSec} giây. Không vào trận nhãn thì mất ${pct(m.damage)} sinh lực; yêu thú thường ở ngoài mất ${pct(m.monsterHpFraction)} máu.`;
    case "quicksand":
      return `${m.count} hố lưu sa. Trong hố bạn còn ${pct(m.playerSpeed)} tốc độ, yêu thú còn ${pct(m.monsterSpeed)}. Lún quá ${m.graceSec} giây thì mất ${pct(m.dps)} sinh lực mỗi giây.`;
    case "blackHole":
      return `Cứ ${m.everySec} giây mở một hố đen trong ${m.lifeSec} giây. Trong lõi bạn mất ${pct(m.dps)} sinh lực mỗi giây, yêu thú thì bị nghiền nát.`;
    case "sunWheel":
      return `Cứ ${m.everySec} giây mọc trụ quang, ${m.arms} tia quay trong ${m.lifeSec} giây. Chạm tia mất ${pct(m.damage)} sinh lực.`;
    case "gears":
      return `Cứ ${m.everySec} giây lăn ${m.count} bánh răng, báo trước ${so(m.delay)} giây. Trúng mất ${pct(m.damage)} sinh lực.`;
    case "seasons":
      return `Mỗi mùa ${m.seasonSec} giây. Xuân: bạn hồi ${pct(m.playerHeal)} sinh lực mỗi giây, yêu thú (trừ boss) hồi ${pct(m.monsterHeal)}. Hạ: bạn đánh đau hơn ${pct(m.might - 1)}, yêu thú đánh đau hơn ${pct(m.hurt - 1)}. Thu: linh khí thêm ${pct(m.xpMult - 1)}. Đông: bạn còn ${pct(m.playerSpeed)} tốc độ, yêu thú còn ${pct(m.monsterSpeed)}.`;
    case "gates":
      return `Cứ ${m.everySec} giây mở ba cổng trong ${m.staySec} giây, bước vào một cổng. Sinh: hồi ${pct(m.heal)} sinh lực, yêu thú nhanh hơn ${pct(m.haste - 1)} trong ${m.hasteSec} giây. Thương: đánh đau hơn ${pct(m.might - 1)}, trúng đòn đau hơn ${pct(m.hurt - 1)} trong ${m.mightSec} giây. Tử: mất ${pct(m.hpCost)} sinh lực đang có, quét sạch yêu thú thường gần đó. Không chọn thì ${m.rocks} tảng đá rơi theo bạn, mỗi tảng mất ${pct(m.rockDamage)} sinh lực.`;
    case "breath":
      return `Hơi thở đủ ${m.maxSec} giây. Mỗi bọt khí thêm ${m.refillSec} giây và choáng yêu thú gần đó ${m.stunSec} giây. Hết hơi thì mất ${pct(m.dps)} sinh lực mỗi giây.`;
  }
}

/** Yêu thú thường của giới, theo thứ tự ra trận. */
const thuongCua = (z: Zone) => [...new Set(z.waves.flatMap((w) => w.monsters.map((m) => m.id)))];
const tinhAnhCua = (z: Zone) => [...new Set(z.elites.map((e) => e.id))];
const lienQuai = (muc: string, id: string) => lien(muc, id, quai(id).name, hinhTran(id, 1));

function theGioi(z: Zone, i: number): The {
  const truoc = ZONE_LADDER[i - 1];
  const bo = GEAR_SETS.find((s) => s.zones.includes(z.id));
  // Quyển vô cùng hiếm rơi theo luật riêng nên không tính là quyển mở ở giới này.
  const quyen = (TECHNIQUES_BY_ZONE[z.id] ?? []).filter(
    (id) => !TECHNIQUES.some((t) => t.id === id && t.rare),
  );
  const he = heQuai(z);
  const lo = FURNACES.find((f) => f.zoneId === z.id);
  const dan = GAME_DATA.recipes.filter((r) => RECIPE_FIND[r.id] === z.tier);
  const mo = [
    ...GAME_DATA.characters
      .filter((c) => c.unlock.kind === "zoneCleared" && c.unlock.zoneId === z.id)
      .map((c) => lien("tusi", c.id, c.name, hinhTuSi(c.id))),
    ...PETS.filter((p) => p.unlock.kind === "zoneCleared" && p.unlock.zoneId === z.id).map((p) =>
      lien("linhsung", p.id, p.name, hinhSung(p.id)),
    ),
  ];
  const deo = COSMETICS.filter((c) => c.need.kind === "zone" && c.need.zoneId === z.id);
  return {
    id: z.id,
    ten: `${z.tier}. ${z.name}`,
    hinh: `<i class="nen" style="background-image:url(hinh/ground-${z.id}.webp)"></i>`,
    phu: `Giới thứ ${z.tier}, hệ ${tenHe(he)}`,
    nhan: nhanHe(he),
    loc: { he },
    html:
      `<div class="canh" style="background-image:url(hinh/ground-${z.id}.webp)">${thuongCua(z)
        .map((id) => hinhTran(id, 2))
        .join("")}${tinhAnhCua(z)
        .map((id) => hinhTran(id, 2))
        .join("")}${hinhTran(z.boss.id, 3)}</div>` +
      chiSo([
        ["Mở khi", truoc ? `Phá đảo ${esc(truoc.name)}` : "Có sẵn từ đầu"],
        ["Thời gian", `${Math.round(z.durationSec / 60)} phút rồi ra boss`],
        ["Boss", beastRealm(z.id, "thuong", "boss").name],
        ["Boss ngang", beastRealm(z.id, "thuong", "boss").equal],
      ]) +
      (z.mechanic
        ? khoi(
            "Cơ chế của giới",
            `<p>${esc(z.mechanicDesc ?? "")}</p><p>${esc(coCheText(z.mechanic))}</p>`,
          )
        : khoi("Cơ chế của giới", "<p>Không có, hợp để làm quen.</p>")) +
      `<div class="cot2">` +
      khoi("Yêu thú thường", hangHinh(thuongCua(z).map((id) => lienQuai("yeuthu", id)))) +
      khoi(
        "Tinh anh và boss",
        hangHinh([
          ...tinhAnhCua(z).map((id) => lienQuai("tinhanh", id)),
          lienQuai("boss", z.boss.id),
        ]),
      ) +
      khoi(
        "Đồ thường rơi ở đây",
        hangHinh(plainGearOfZone(z.id).map((t) => lien("trangbi", t.id, t.name, hinhDo(t.id)))),
      ) +
      (bo
        ? khoi(
            `Bộ ${bo.name}`,
            hangHinh(
              GEAR_TEMPLATES.filter((t) => t.set === bo.id).map((t) =>
                lien("trangbi", t.id, t.name, hinhDo(t.id)),
              ),
            ),
          )
        : "") +
      `</div>` +
      khoi(
        `Bí tịch bắt đầu rơi từ giới này (${quyen.length} quyển)`,
        hangHinh(
          quyen.map((id) =>
            lien("congphap", id, TECHNIQUES.find((t) => t.id === id)?.name ?? id, hinhQuyen(id)),
          ),
        ),
      ) +
      khoi(
        "Mở thêm nhờ giới này",
        hangHinh([
          ...mo,
          ...(lo ? [lien("luyendan", lo.id, lo.name, hinhDan(lo.id))] : []),
          ...dan.map((r) => lien("luyendan", r.id, r.name, hinhDan(r.id))),
          ...deo.map((c) => lien("ngoaitrang", c.id, `${c.name} (từ Tuyệt địa)`)),
        ]),
      ),
  };
}

const thuongTinhAnh = () =>
  danhSach([
    "Chắc chắn một rương ngay trong trận: mở ra nâng một chiêu, hoặc hợp kích nếu đủ điều kiện",
    `${pct(RUN_REWARDS.gear.eliteChance)} rơi một món trang bị, ${pct(RUN_REWARDS.scrolls.eliteChance)} rơi một bí tịch, ${pct(PET_RULES.eggs.eliteChance)} rơi trứng linh thú`,
    `Một thảo dược, và ${pct(RUN_REWARDS.bossHerbs.eliteChance)} được Lôi Âm Thảo`,
    `Cộng ${RUN_REWARDS.cultivation.perElite} tu vi gốc trước khi nhân theo giới và linh căn`,
  ]);
const thuongBoss = () =>
  danhSach([
    `${RUN_REWARDS.gear.bossDrops} món trang bị, trong đó ${RUN_REWARDS.gear.bossSetDrops} món chắc chắn thuộc bộ của giới`,
    `${RUN_REWARDS.scrolls.bossDrops} bí tịch, ${RUN_REWARDS.bossHerbs.bossDrops} Lôi Âm Thảo, ${pct(PET_RULES.eggs.bossChance)} được trứng linh thú`,
    `Phá đảo: ${RUN_REWARDS.completion.spiritStones} linh thạch nhân cấp giới và ${RUN_REWARDS.completion.insight} Ngộ đạo`,
    `${pct(RECIPE_DROP.boss)} được một đan phương chưa biết; phá đảo giới lần đầu thì chắc chắn, nếu giới còn đan phương`,
    "Mảnh vũ khí truyền thuyết khi trận đủ bậc, xem mục Ngoại trang",
  ]);

const goiKy = (ten: string, ta: string, hinh: string, luaChon: readonly string[]) =>
  `<article class="the ky"><div class="ky-h">${hinh}</div><div><h4>${esc(ten)}</h4><p>${ta}</p>${danhSach(luaChon)}</div></article>`;

function kyNgo(): string {
  const S = RUN_RULES.shrines;
  const D = RUN_RULES.drops;
  return (
    phan(
      "Kỳ ngộ",
      `<p>Cuộc gặp đầu tiên từ giây ${F.firstAtSec}, sau đó cách nhau ${F.everySec} giây. Mũi tên chỉ đường tới chỗ họ, bước lại gần thì trận dừng cho bạn chọn. Họ chờ ${F.staySec} giây rồi đi. Trong ${F.quietBeforeBossSec} giây cuối trước boss không có kỳ ngộ mới, Leo tháp thì không có. Hai lần liền nhau không gặp cùng một loại.</p>` +
        goiKy(
          FORTUNE_TEXT.merchant.name,
          esc(FORTUNE_TEXT.merchant.desc),
          hinhTran("fortune-merchant", 3),
          [
            `<b class="v">Đổi máu lấy rương:</b> mở ngay một rương, mất ${pct(F.merchant.chestHpCost)} sinh lực đang có. Tính trên máu đang có nên không bao giờ chết vì đổi, máu càng ít thì giá càng rẻ.`,
            `<b class="v">Mua linh đan:</b> hồi đầy sinh lực, mất ${F.merchant.healRerolls} lượt Làm mới.`,
            `<b class="v">Đi tiếp:</b> không được, không mất.`,
          ],
        ) +
        goiKy(FORTUNE_TEXT.cave.name, esc(FORTUNE_TEXT.cave.desc), hinhTran("fortune-cave", 3), [
          `<b class="v">Vào sâu trong động:</b> ${pct(F.cave.winChance)} mở ${F.cave.chests} rương, ${pct(1 - F.cave.winChance)} sập bẫy mất ${pct(F.cave.trapHpCost)} sinh lực đang có.`,
          `<b class="v">Hái thảo dược ở cửa động:</b> chắc chắn hồi ${pct(F.cave.herbHeal)} sinh lực.`,
        ]) +
        goiKy(FORTUNE_TEXT.duel.name, esc(FORTUNE_TEXT.duel.desc), hinhBuBe("doll-ma-tu", 1.5), [
          `<b class="v">Nhận lời:</b> hạ đối thủ trong ${F.duel.withinSec} giây thì thêm ${F.duel.winPicks} lượt chọn thần thông và +${F.duel.winMight}% sát thương trong ${F.duel.mightSec} giây. Không kịp thì ${so(F.duel.loseMight)}% sát thương trong ${F.duel.mightSec} giây.`,
          `Máu đối thủ bằng tinh anh đầu tiên của giới, nhân ${F.duel.hpFrom} ở đầu trận tới ${F.duel.hpTo} ở cuối trận. Cứ ${so(F.duel.strikeEverySec)} giây ra một chiêu vào chỗ bạn đứng, báo trước ${so(F.duel.strikeDelaySec)} giây.`,
          `<b class="v">Từ chối:</b> không được, không mất.`,
        ]),
    ) +
    phan(
      "Linh đàn",
      `<p>Hiện lần đầu ở giây ${S.firstAtSec}, xong một linh đàn thì ${S.everySec} giây sau có cái mới. Bước vào là nhận một trong ba thử thách.</p>` +
        `<div class="the ky"><div class="ky-h">${hinhTran("shrine", 3)}</div><div>${danhSach([
          `<b class="v">Diệt yêu thú:</b> ${S.killCount} con trong ${S.killWithinSec} giây.`,
          `<b class="v">Đứng trong vòng:</b> đủ ${S.standSec} giây, ra ngoài thì ngừng đếm chứ không mất.`,
          `<b class="v">Không trúng đòn:</b> ${S.noHitSec} giây liền.`,
        ])}<p>Xong thì nhận ngẫu nhiên một trong ba: hồi đầy sinh lực, +${S.buffMight}% sát thương trong ${S.buffSec} giây, hoặc một rương. Rương từ linh đàn và kỳ ngộ cộng lại tối đa ${RUN_RULES.maxBonusChests} mỗi trận.</p></div></div>`,
    ) +
    phan(
      "Đồ rơi trên đất",
      bang(
        ["Món", "Tác dụng", "Tỉ lệ từ mỗi yêu thú"],
        [
          [
            `${hinhTran("item-heal", 1)} Đan hồi máu`,
            `Hồi ${pct(D.healFraction)} sinh lực`,
            pct(D.heal),
          ],
          [
            `${hinhTran("item-magnet", 1)} Nam châm`,
            "Hút linh khí quanh bạn",
            `${so(D.magnet * 100, 2)}%`,
          ],
          [`${hinhTran("item-bomb", 1)} Bom`, "Quét yêu thú quanh bạn", `${so(D.bomb * 100, 2)}%`],
          [
            `${hinhTran("item-chest", 1)} Rương`,
            "Nâng một chiêu, hoặc hợp kích",
            "Tinh anh chắc chắn rơi",
          ],
        ],
      ),
    )
  );
}

function doKho(): string {
  return (
    phan(
      "Năm bậc độ khó",
      bang(
        ["Bậc", "Khác gì Lịch luyện", "Thưởng lần đầu phá đảo"],
        [
          ["Lịch luyện", "Mức gốc", "Không có"],
          ...DIFFICULTIES.map((d) => [
            `<b class="v">${esc(d.name)}</b><br>${esc(d.desc)}`,
            rulesText({
              ...KHONG_DOI,
              ...d.rules,
            } as Parameters<typeof rulesText>[0])
              .map(esc)
              .join("<br>"),
            `${so(d.firstClear.spiritStones)} linh thạch<br>${d.firstClear.insight} Ngộ đạo`,
          ]),
        ],
      ) +
        "<p>Phá đảo một giới thì mở giới kế ở Lịch luyện, và mở độ khó cao hơn một bậc ở chính giới đó.</p>",
    ) +
    phan(
      "Cấp đồ rơi theo giới và độ khó",
      bang(
        ["Giới", ...TEN_DO_KHO],
        ZONE_LADDER.map((z) => [
          `${z.tier}. ${esc(z.name)}`,
          ...[0, ...DIFFICULTIES.map((d) => d.rules.itemLevelBonus ?? 0)].map((c) => {
            const r = dropLevelRange(z.tier, c);
            return `${r.min} tới ${r.max}`;
          }),
        ]),
      ),
    ) +
    phan(
      "Các chế độ khác",
      `${danhSach(MODES.map((m) => `${hinhDo(m.icon)} <b class="v">${esc(m.name)}:</b> ${esc(m.desc)}`))}`,
    ) +
    phan("Vô tận", voTan()) +
    phan("Tốc độ trận", danhSach(TEMPOS.map((t) => esc(tempoText(t)))))
  );
}

/** Luật chung của tháp; số tầng và yêu thú lấy từ trọng 1, vì mọi trọng chia tầng như nhau. */
function thapChung(): string {
  const t = TOWER;
  const goc = ZONE_LADDER[0];
  if (!goc) throw new Error("thiếu giới");
  const fc = t.firstClear;
  const thuong = (r: { spiritStones: number; insight: number }) =>
    `${so(r.spiritStones)} linh thạch${r.insight ? `, ${r.insight} Ngộ đạo` : ""}`;
  const moc = [
    ...COSMETICS.flatMap((c) =>
      c.need.kind === "tower" ? [{ tang: c.need.floor, chu: `Ngoại trang ${esc(c.name)}` }] : [],
    ),
    ...CHARACTERS.flatMap((c) =>
      c.unlock?.kind === "tower"
        ? [{ tang: c.unlock.floor, chu: `Tu sĩ ${lien("tusi", c.id, c.name)}` }]
        : [],
    ),
    ...ACHIEVEMENTS.filter((a) => a.metric === "towerFloor").flatMap((a) =>
      a.tiers.map((x) => ({
        tang: x.goal,
        chu: `Thành tựu: ${so(x.reward["linh-thach"] ?? 0)} linh thạch${x.reward["ngo-dao"] ? `, ${x.reward["ngo-dao"]} Ngộ đạo` : ""}`,
      })),
    ),
  ].sort((a, b) => a.tang - b.tang);
  return (
    phan(
      "Cách leo",
      danhSach([
        `${ZONE_LADDER.length} trọng ứng với ${ZONE_LADDER.length} giới, mỗi trọng ${t.floors} tầng, tổng cộng ${ZONE_LADDER.length * t.floors} tầng. Ai cũng vào được ngay, không xét cảnh giới.`,
        `Lượt nào cũng leo từ tầng 1 và đi liền một mạch qua các trọng, thua hoặc rút lui mới dừng. Thưởng của tầng đã vượt vẫn giữ.`,
        `Trọng đã phá ở lượt trước thì qua nhanh: yêu thú còn ${so(t.known.count * 100)}%, linh khí vẫn đủ, chỉ có cửa trước tầng ${t.known.doorFloors.join(" và ")} của trọng.`,
        `Diệt hết yêu thú mới lên tầng. Riêng tầng ${t.floors} mỗi trọng chỉ cần hạ boss tinh anh.`,
        `Lên tầng được nghỉ ${so(t.breakSec)} giây và hồi ${t.healPct}% sinh lực, qua tầng có boss hồi ${t.bossHealPct}%.`,
        `Cửa Phi Thăng có ${t.skip.chance}% hiện ra ở mỗi lần chọn cửa, bay thẳng qua ${t.skip.floors} tầng và chọn bù ngần đó thần thông. Không bay qua được tầng ${t.floors} của trọng.`,
        `Đánh một tầng quá ${t.rage.afterSec} giây thì yêu thú nổi giận: cứ ${t.rage.everySec} giây đánh đau thêm 100% sát thương gốc và nhanh thêm ${pct(t.rage.speed)}, tới gấp ${so(t.rage.maxSpeed)} tốc độ.`,
        `Cả lượt quá ${Math.round((t.maxSec + RUN_RULES.bossFightMaxSec) / 60)} phút thì tính là rút lui.`,
        "Đồ rơi, tu vi và linh thạch cuối lượt tính theo trọng cao nhất đã phá trong lượt đó.",
        "Trong tháp không có linh đàn và kỳ ngộ.",
      ]),
    ) +
    phan(
      "Mười tầng của mỗi trọng",
      bang(
        ["Tầng", "Yêu thú", "Máu", "Sát thương", "Có thêm", "Thưởng lần đầu"],
        towerFloors(goc).map((f) => [
          `${f.floor}`,
          `${f.count}`,
          `×${so(f.hpMult)}`,
          `×${so(f.damageMult)}`,
          f.boss?.elite
            ? `Boss tinh anh mang Cương khí, ${f.guards.length} tinh anh`
            : f.boss
              ? "Phân thân boss"
              : "",
          thuong(f.boss?.elite ? fc.eliteBoss : f.boss ? fc.boss : fc.normal),
        ]),
      ) +
        `<p>Máu và sát thương là số nhân lên chỉ số gốc của yêu thú trong giới. Từ trọng 2, máu nhân thêm ${so(t.upperStages.hpMult)} và sát thương nhân ${so(t.upperStages.damageMult)}. Linh thạch thưởng nhân theo cấp giới.</p>`,
    ) +
    phan(
      "Các cửa",
      `<p>Trước tầng 2 tới tầng ${t.lastDoorFloor} của mỗi trọng có ${t.doors} cửa để chọn một. Luật của cửa chỉ áp cho tầng ngay sau nó.</p>` +
        danhSach([
          ...TOWER_DOORS.map(
            (d) =>
              `<b class="v">${esc(d.name)}:</b> ${esc(d.rule)} Thưởng: ${esc(d.reward)}${d.boss ? "" : ` Không có ở tầng ${t.bossFloor}.`}`,
          ),
          `<b class="v">Cửa Phi Thăng:</b> Bay qua ${t.skip.floors} tầng, không nhận linh khí và Tháp ấn của các tầng đó. Thưởng: chọn ngay ngần đó thần thông. Tháp đồ nâng thêm được.`,
        ]) +
        `<p>Thưởng cửa cộng dồn tới hết lượt, tối đa: sát thương +${t.giftCap.might}%, sinh lực +${t.giftCap.maxHp}%, hồi chiêu ${t.giftCap.cooldown}%, phạm vi +${t.giftCap.area}%.</p>`,
    ) +
    phan(
      "Tháp đồ",
      `<p>Cây sức mạnh chỉ có tác dụng trong tháp, mọi tu sĩ dùng chung, nâng bằng Tháp ấn. Mỗi tinh anh của tầng cho ${t.seals.guard} Tháp ấn, tầng có boss cho ${t.seals.boss}, tầng có boss tinh anh cho ${t.seals.eliteBoss}; mỗi trọng cao hơn thêm ${so(t.seals.perStage * 100)}%. Tẩy lúc nào cũng được, hoàn đủ.</p>` +
        bang(
          ["Nút", "Cần mở trước", "Số cấp", "Đầy cấp được", "Tổng Tháp ấn"],
          TOWER_NODES.map((n) => [
            esc(n.name),
            esc(n.requires.map((r) => TOWER_NODES.find((x) => x.id === r)?.name ?? r).join(", ")),
            `${n.maxLevel}`,
            esc(towerEffectText(n, n.maxLevel)),
            so(
              Array.from({ length: n.maxLevel }, (_, l) => metaCost(n, l)).reduce(
                (x, y) => x + y,
                0,
              ),
            ),
          ]),
        ),
    ) +
    phan(
      "Mốc tầng",
      bang(
        ["Tầng", "Nhận được"],
        [...new Set(moc.map((m) => m.tang))].map((tang) => [
          `${tang}`,
          moc
            .filter((m) => m.tang === tang)
            .map((m) => m.chu)
            .join("<br>"),
        ]),
      ),
    )
  );
}

function theTrong(z: Zone, i: number): The {
  const m = quai(z.boss.id);
  const tang = towerFloors(z);
  const mau = (f: number) => so(Math.round(m.hp * (tang[f - 1]?.boss?.hpMult ?? 0)));
  const danh = (f: number) => so(Math.round(m.damage * (tang[f - 1]?.boss?.damageMult ?? 0)));
  const r = dropLevelRange(z.tier);
  const het = towerFirstClear(z, 0, TOWER.floors);
  return {
    id: z.id,
    ten: `Trọng ${i + 1}: tầng ${towerFloorNo(i, 1)} tới ${towerFloorNo(i, TOWER.floors)}`,
    hinh: hinhTran(m.id),
    phu: `Thông Thiên Tháp, ${z.name}, boss ${m.name}`,
    nhan: nhanHe(heQuai(m)),
    loc: { he: heQuai(m) },
    html:
      `<p>Theo giới ${lien("gioi", z.id, z.name)}, boss ${lien("boss", m.id, m.name)}</p>` +
      chiSo([
        [`Máu boss tầng ${TOWER.bossFloor}`, mau(TOWER.bossFloor)],
        [`Máu boss tầng ${TOWER.floors}`, mau(TOWER.floors)],
        [`Sát thương tầng ${TOWER.bossFloor}`, danh(TOWER.bossFloor)],
        [`Sát thương tầng ${TOWER.floors}`, danh(TOWER.floors)],
      ]) +
      danhSach([
        `Máu tầng ${TOWER.floors} chưa tính Cương khí, bằng ${pct(RUN_RULES.eliteTraits.shieldFraction)} máu.`,
        `Hộ vệ tầng ${TOWER.floors}: ${(tang.at(-1)?.guards ?? []).map((g) => lien("tinhanh", g.id, quai(g.id).name)).join(" ")}`,
        `Đồ rơi cấp ${r.min} tới ${r.max}, không đổi theo tầng.`,
        `Tháp ấn cả trọng: ${so(tang.reduce((s, f) => s + f.seals, 0))}, chưa tính cửa và Tháp đồ. Lượt nào đánh qua cũng nhận.`,
        `Thưởng lần đầu cả trọng: ${so(het.spiritStones)} linh thạch, ${het.insight} Ngộ đạo.`,
        `${cachKhac(m)}.`,
      ]),
  };
}

/** Bảng sức yêu thú của Thiên kiếp vô tận, tính từ đúng các đợt mà trận dùng. */
function voTan(): string {
  const goc = ZONE_LADDER[0];
  if (!goc) throw new Error("thiếu giới");
  const z = modeZone(goc, modeRules("vo-tan"));
  const hang = [0, 5, 10, 14, 20, 30, 40, 50, 59].flatMap((p) => {
    const w = z.waves.find((x) => p * 60 >= x.fromSec && p * 60 < x.toSec);
    return w
      ? [[`${p}`, `×${so(w.hpScale, 0)}`, `×${so(w.dmgScale ?? 1, 1)}`, so(w.perSec, 1)]]
      : [];
  });
  return (
    `<p>Trận không có thắng, chỉ dừng khi bạn chết, rút lui hoặc tới phút ${Math.round((z.durationSec + RUN_RULES.bossFightMaxSec) / 60)}. Bảng dưới là giới dài ${goc.durationSec / 60} phút.</p>` +
    bang(["Phút", "Máu yêu thú", "Sát thương", "Số con mỗi giây"], hang) +
    danhSach([
      `Hết giờ của Lịch luyện thì cứ 2 phút yêu thú mạnh thêm một nấc.`,
      `Đủ ${RUN_RULES.maxAliveMonsters} con thì yêu thú mới không ra mà cộng máu vào con đang sống.`,
      `Cứ ${ENDLESS_BOSS_SEC / 60} phút có một boss; boss trước còn sống thì bỏ lượt. Boss ra trước phút ${z.boss.atSec / 60} là phân thân, yếu hơn.`,
      "Boss và tinh anh ra thêm mạnh lên cùng nhịp với yêu thú thường.",
      "Thưởng hạ boss tính một lần mỗi trận, các boss còn lại thưởng như tinh anh.",
    ])
  );
}
const KHONG_DOI = {
  hpMult: 1,
  damageMult: 1,
  speedMult: 1,
  densityMult: 1,
  eliteExtra: 0,
  bossCooldownMult: 1,
  bossExtraElements: 0,
  endless: false,
  durationSec: null,
  rewardMult: 1,
  lootLuck: 0,
  minQuality: "pham",
  itemLevelBonus: 0,
};

export const HE_SO_DO_KHO = [
  { ten: "Lịch luyện", hp: 1, dmg: 1, spd: 1 },
  ...DIFFICULTIES.map((d) => ({
    ten: d.name,
    hp: d.rules.hpMult ?? 1,
    dmg: d.rules.damageMult ?? 1,
    spd: d.rules.speedMult ?? 1,
  })),
];

export function mucTheGioi(): Muc[] {
  const nhom = "Thế giới";
  const cua = (t: MonsterTier) =>
    GAME_DATA.monsters
      .filter((m) => m.tier === t)
      .sort((a, b) => gioiCo(a.id).tier - gioiCo(b.id).tier);
  const heCo = (t: MonsterTier) => locHe([...new Set(cua(t).map(heQuai))]);
  return [
    {
      id: "gioi",
      nhom,
      ten: "Giới",
      mota: "Cơ chế, yêu thú, đồ rơi và bí tịch của từng giới",
      hinh: hinhTran("prop-tree-1"),
      kieu: "lon",
      the: ZONE_LADDER.map(theGioi),
      loc: [locHe([...new Set(ZONE_LADDER.map((z) => heQuai(z)))])],
    },
    {
      id: "yeuthu",
      nhom,
      ten: "Yêu thú",
      mota: "Máu, sát thương, lúc ra trận và hệ khắc",
      hinh: hinhTran("thanh-lang"),
      kieu: "luoi",
      dieuKhien: "do-kho",
      dau: "<p>Số trên thẻ là chỉ số gốc ở phút đầu. Càng về cuối trận máu càng nhân lên, dòng thứ hai cho biết máu ở đợt cuối nó còn ra.</p>",
      the: cua("normal").map(theQuai),
      loc: [locGioi, heCo("normal")],
    },
    {
      id: "tinhanh",
      nhom,
      ten: "Tinh anh",
      mota: "Đặc tính, lịch xuất hiện và đồ rơi",
      hinh: hinhTran("lang-vuong"),
      kieu: "luoi",
      dieuKhien: "do-kho",
      dau: `<div class="cot2">${khoi(
        "Bốn đặc tính",
        danhSach(Object.values(DAC_TINH).map((d) => `<b class="v">${d.ten}:</b> ${d.ta}`)),
      )}${khoi(
        "Đòn và sức kháng",
        danhSach([
          `Cứ ${so(E.everySec)} giây ra một đòn khi leo tháp, ${so(E.everySec * E.outside.wait)} giây ở chế độ khác. Hai đòn thay phiên, đều có vùng đỏ báo trước.`,
          `Số dưới đây tính ở tháp. Ở chế độ khác đòn tinh anh chỉ còn ${pct(E.outside.damage)}, cú lao của boss còn ${pct(E.outside.bossDamage)} sức đó.`,
          `<b class="v">Giáng đòn:</b> đánh xuống chỗ bạn đứng sau ${so(E.strike.warnSec)} giây, gây ${pct(E.strike.damage)} sát thương của nó.`,
          `<b class="v">Lao tới:</b> ngắm ${so(E.charge.warnSec)} giây rồi lao thẳng, gây ${pct(E.charge.damage)} sát thương.`,
          `Choáng chỉ còn ${pct(E.resist.stun)} thời gian, xong thì miễn choáng ${so(E.resist.stunGuardSec)} giây. Chậm mấy cũng còn ${pct(E.resist.eliteSpeed)} tốc độ (ngoài tháp ${pct(E.outside.eliteSpeed)}).`,
          `Boss cũng lao tới khi bạn đứng xa, gây ${pct(E.bossCharge.damage)} sát thương, và chậm mấy cũng còn ${pct(E.resist.bossSpeed)} tốc độ.`,
        ]),
      )}${khoi("Hạ một tinh anh được gì", thuongTinhAnh())}</div>`,
      the: cua("elite").map(theTinhAnh),
      loc: [
        locGioi,
        heCo("elite"),
        {
          id: "tinh",
          ten: "Đặc tính",
          lua: Object.entries(DAC_TINH).map(([v, d]) => ({ v, t: d.ten })),
        },
      ],
    },
    {
      id: "boss",
      nhom,
      ten: "Boss",
      mota: "Ba pha, đòn riêng, tuyệt chiêu và cách né",
      hinh: hinhTran("kim-long"),
      kieu: "lon",
      dieuKhien: "do-kho",
      dau: `<p>Boss ra khi hết giờ, bạn có ${Math.round(RUN_RULES.bossFightMaxSec / 60)} phút để hạ. Vùng đỏ là chỗ sắp nổ, ra khỏi đó trước khi nó đầy.</p>${khoi("Hạ boss nào cũng được", thuongBoss())}`,
      the: ZONE_LADDER.map(theBoss),
      loc: [heCo("boss")],
    },
    {
      id: "kyngo",
      nhom,
      ten: "Kỳ ngộ, linh đàn",
      mota: "Được gì, mất gì ở mỗi lựa chọn giữa trận",
      hinh: hinhTran("fortune-merchant"),
      dau: kyNgo() + `<p class="fxhang">${hinhFx("dan-cho")}${hinhFx("blessing")}</p>`,
    },
    {
      id: "dokho",
      nhom,
      ten: "Độ khó, chế độ",
      mota: "Hệ số từng bậc, cấp đồ rơi, tốc độ trận",
      hinh: hinhDo("phien-thien-an", 2),
      dau: doKho(),
    },
    {
      id: "thap",
      nhom,
      ten: "Thông Thiên Tháp",
      mota: "Boss, số yêu thú, đồ rơi và thưởng của từng trọng",
      hinh: hinhDo("linh-lung-thap", 2),
      kieu: "luoi",
      dau: thapChung(),
      the: ZONE_LADDER.map(theTrong),
      loc: [heCo("boss")],
    },
  ];
}
