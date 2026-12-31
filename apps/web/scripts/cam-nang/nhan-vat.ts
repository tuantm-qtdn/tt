import {
  ACHIEVEMENT_GROUPS,
  ACHIEVEMENTS,
  ACTIVE_SKILLS,
  AFFINITY,
  AURAS,
  CHARACTERS,
  type Character,
  CHARACTER_TIERS,
  characterCombatElement,
  characterUnlock,
  COSMETIC_NAMES,
  COSMETIC_REALMS,
  type Cosmetic,
  type CosmeticNeed,
  DAO_PATHS,
  DAO_SEEDS,
  DAO_TAM,
  ELEMENT_COUNTERS,
  ELEMENT_GENERATES,
  FX_MANIFEST,
  GAME_DATA,
  MASTERY_RULES,
  metaCost,
  type MetaNode,
  type Outfit,
  OUTFIT_TIERS,
  OUTFITS,
  PASSIVE_ULTIMATES,
  ATTACK_ULTIMATES,
  REALMS,
  realmPower,
  RECIPES,
  RUN_RULES,
  STAGES_PER_MAJOR,
  TECHNIQUES,
  tierText,
  TRAILS,
  WARDROBE_RULES,
  WINGS,
  ZONES,
  type ElementId,
} from "@tt/shared";
import { riderText } from "../../src/game/skill-info.ts";
import { markOf } from "../../src/game/world-fx.ts";
import { rewardText } from "../../src/pages/achievement-text.ts";
import { fmtStat } from "../../src/pages/HanhTrangPage.tsx";
import { meridianText, metaEffectText, metaIcon } from "../../src/pages/meta-text.ts";
import { procText } from "../../src/pages/proc-text.ts";
import {
  bang,
  danhSach,
  esc,
  hangHinh,
  hinhBuBe,
  hinhChieu,
  hinhDan,
  hinhDo,
  hinhNgoaiTrang,
  hinhNhoNeuCo,
  hinhQuyen,
  hinhTuSi,
  khoi,
  lien,
  type Loc,
  locHe,
  type Muc,
  nhan,
  nhanHe,
  pct,
  phan,
  so,
  tenHe,
  type The,
} from "./html.ts";
import { hinhFx } from "./hinh.ts";
import { luat } from "./luat.tsx";

const tenGioi = (id: string) => ZONES.find((z) => z.id === id)?.name ?? id;
const tenCanh = (major: string) => REALMS.find((r) => r.major === major)?.majorName ?? major;
const tuSi = (id: string): Character => {
  const c = CHARACTERS.find((x) => x.id === id);
  if (!c) throw new RangeError(`không có tu sĩ "${id}"`);
  return c;
};
const chon = (id: string, ten: string, lua: Readonly<Record<string, string>>): Loc => ({
  id,
  ten,
  lua: Object.entries(lua).map(([v, t]) => ({ v, t })),
});
const locTuSi = chon("tusi", "Tu sĩ", Object.fromEntries(CHARACTERS.map((c) => [c.id, c.name])));

// ---- Tu sĩ ----

function theTuSi(c: Character): The {
  const he = characterCombatElement(c);
  const bac = CHARACTER_TIERS[c.tier];
  const chieu = ACTIVE_SKILLS.find((s) => s.id === c.startSkill);
  const kinh = GAME_DATA.meridianTrees.find((t) => t.characterId === c.id)?.nodes ?? [];
  return {
    id: c.id,
    ten: c.name,
    hinh: hinhTuSi(c.id, 2),
    phu: `Tu sĩ bậc ${bac.name}, hệ ${tenHe(he)}`,
    nhan: nhanHe(he) + nhan(`Bậc ${bac.name}`, "#f3c969"),
    loc: { he, bac: c.tier },
    html:
      `<div class="fxben">${hinhBuBe(`doll-${c.id}`, 2)}<div><p>${esc(c.desc)}</p>${danhSach(
        [
          `<b class="v">Thiên phú:</b> ${esc(c.talentDesc)}`,
          `<b class="v">Bậc ${esc(bac.name)}:</b> ${bac.power ? `sinh lực và công +${bac.power}%` : "không cộng thêm"}`,
          `<b class="v">Mở khóa:</b> ${esc(characterUnlock(c, { realmLevel: 0 }).text.replace(/ \(0\/\d+\)/g, ""))}`,
          chieu
            ? `<b class="v">Khởi đầu:</b> ${lien("thanthong", chieu.id, chieu.name, hinhChieu(chieu.id))}`
            : "",
        ].filter(Boolean),
      )}</div></div>` +
      khoi(
        "Năm thử thách Đạo tâm",
        bang(
          ["Thử thách", "Yêu cầu", "Thưởng vĩnh viễn"],
          DAO_TAM.filter((d) => d.characterId === c.id).map((d) => [
            esc(d.name),
            esc(d.desc),
            [
              d.reward.stat ? fmtStat(d.reward.stat.stat, d.reward.stat.value) : "",
              `${d.reward.insight} Ngộ đạo`,
              d.reward.title ? `danh hiệu ${d.reward.title}` : "",
            ]
              .filter(Boolean)
              .map(esc)
              .join(", "),
          ]),
        ),
      ) +
      `<details class="luat"><summary>Kinh mạch, ${kinh.length} huyệt</summary>${bang(
        ["Huyệt", "Chỉ số", "Điểm"],
        kinh.map((n) => [esc(n.name), esc(meridianText(n)), String(n.cost)]),
      )}</details>` +
      khoi(
        "Ngoại trang",
        hangHinh(
          OUTFITS.filter((o) => o.characterId === c.id).map((o) =>
            lien("ngoaitrang", o.id, `Bộ ${o.name}`, hinhNgoaiTrang(o.robe.id)),
          ),
        ),
      ),
  };
}

// ---- Ngoại trang ----

function theBo(o: Outfit): The {
  const c = tuSi(o.characterId);
  const t = OUTFIT_TIERS[o.tier];
  return {
    id: o.id,
    ten: `Bộ ${o.name}`,
    hinh: hinhNgoaiTrang(o.robe.id, 2),
    phu: `Ngoại trang của ${c.name}`,
    nhan: nhan(c.name) + nhan(o.tier === 1 ? "Bộ thứ nhất" : "Bộ thứ hai", "#f3c969"),
    loc: { loai: "bo", tusi: c.id },
    html:
      `<div class="mac"><figure>${hinhBuBe(`doll-${c.id}`, 2)}<figcaption>Hình gốc</figcaption></figure><figure>${hinhBuBe(`doll-${c.id}-${o.id}-${o.id}`, 2)}<figcaption>Mặc đủ bộ</figcaption></figure>${o.phantoms
        .map(
          (p) =>
            `<figure><img src="hinh/phap-tuong-${p.id}.webp" alt="Pháp tướng ${esc(p.name)}" width="224" height="208" loading="lazy"><figcaption>Pháp tướng ${esc(p.name)}</figcaption></figure>`,
        )
        .join("")}</div>` +
      `<div class="cot2">${khoi(
        `Pháp y: ${o.robe.name}`,
        `<div class="fxben">${hinhNgoaiTrang(o.robe.id, 2)}<div><p>${esc(o.robe.desc)}</p><p>Đạt ${esc(tenCanh(t.robeRealm))}, rồi xong ${t.robeDaoTam} thử thách Đạo tâm của ${esc(c.name)}.</p></div></div>`,
      )}${khoi(
        `Vũ khí truyền thuyết: ${o.weapon.name}`,
        `<div class="fxben">${hinhNgoaiTrang(o.weapon.id, 2)}<div><p><b>${esc(procText(o.weapon.proc))}.</b></p><p>${esc(o.weapon.look)}</p><p>Đạt ${esc(tenCanh(t.weaponRealm))}, rồi gom ${t.weaponShards} mảnh từ boss của trận bậc ${t.shardsRank} trở lên.${o.weapon.huntZone ? ` Đánh ở ${lien("gioi", o.weapon.huntZone, tenGioi(o.weapon.huntZone))} được gấp ${WARDROBE_RULES.huntMult} mảnh.` : ""}</p></div></div>${hinhFx(o.weapon.proc.fx)}`,
      )}${o.phantoms
        .map((p) =>
          khoi(
            `Pháp tướng: ${p.name}`,
            `<p>Có đủ pháp y và vũ khí, mặc cả bộ rồi hạ ${WARDROBE_RULES.phantomBosses} boss ở trận bậc ${p.rank} trở lên.</p>`,
          ),
        )
        .join("")}</div>`,
  };
}
function canText(n: CosmeticNeed): string {
  switch (n.kind) {
    case "daoTam":
      return `xong ${n.count} thử thách Đạo tâm, tính chung mọi tu sĩ`;
    case "tower":
      return `vượt tầng ${n.floor} của tháp`;
    case "zone":
      return `phá đảo ${tenGioi(n.zoneId)} từ Tuyệt địa trở lên`;
    case "buy":
      return `trả ${so(n.spiritStones)} linh thạch`;
  }
}
function theDeo(c: Cosmetic): The {
  const hinh =
    c.kind === "aura"
      ? hinhFx(c.fx, 1.5)
      : c.kind === "wing"
        ? `<img src="hinh/canh-${c.id}.webp" alt="" width="144" height="112" loading="lazy">`
        : `<img src="hinh/vet-${c.id}.webp" alt="" width="64" height="48" loading="lazy">`;
  const ten = COSMETIC_NAMES[c.kind];
  const Ten = ten.charAt(0).toUpperCase() + ten.slice(1);
  return {
    id: c.id,
    ten: c.name,
    hinh: "",
    phu: Ten,
    nhan: nhan(Ten),
    loc: { loai: c.kind, tusi: CHARACTERS.map((x) => x.id) },
    html: `<div class="deo">${hinh}</div><p>Một tu sĩ bất kỳ đạt ${esc(tenCanh(COSMETIC_REALMS[c.kind]))}, rồi ${esc(canText(c.need))}.</p>`,
  };
}

// ---- Cảnh giới ----

function canhGioi(): string {
  const lon = REALMS.filter((r) => r.stage === 0);
  return (
    `<div class="luat-n">${luat("canh-gioi")}</div>` +
    phan(
      "Chín đại cảnh giới",
      bang(
        [
          "Cảnh giới",
          "Tu vi cả chín tầng",
          "Sinh lực, công gốc",
          "Nhân sức cuối",
          "Đan độ kiếp",
          "Tỉ lệ gốc",
        ],
        lon.map((r) => {
          const tang = REALMS.filter((x) => x.major === r.major);
          const dan = RECIPES.find((x) => x.id === r.breakthrough?.pill);
          return [
            esc(r.majorName),
            so(tang.reduce((s, x) => s + (x.expToNext ?? 0), 0)),
            `×${so(r.statMultiplier)} tới ×${so(tang[STAGES_PER_MAJOR - 1]?.statMultiplier ?? 0)}`,
            `×${so(realmPower(r.level))} tới ×${so(realmPower(tang[STAGES_PER_MAJOR - 1]?.level ?? 0))}`,
            dan ? lien("luyendan", dan.id, dan.name, hinhDan(dan.id)) : "Không cần",
            r.breakthrough ? pct(r.breakthrough.baseChance) : "",
          ];
        }),
      ),
    )
  );
}
const theDaoChung = (s: (typeof DAO_SEEDS)[number]): The => {
  const duong = DAO_PATHS.find((p) => p.id === s.path)?.name ?? "";
  return {
    id: s.id,
    ten: s.name,
    hinh: hinhDo(s.icon, 2),
    phu: `Đạo chủng ${duong}, ${tenCanh(s.major)}`,
    nhan: nhan(tenCanh(s.major)) + nhan(duong, "#f3c969"),
    loc: { canh: s.major, duong: s.path },
    html: `<p>${esc(s.desc)}</p>`,
  };
};

// ---- Linh mạch, thành tựu ----

function theMach(n: MetaNode): The {
  const tong = Array.from({ length: n.maxLevel }, (_, i) => metaCost(n, i)).reduce(
    (a, b) => a + b,
    0,
  );
  const can = n.requires.map((r) => GAME_DATA.metaNodes.find((x) => x.id === r)?.name ?? r);
  return {
    id: n.id,
    ten: n.name,
    hinh: hinhNhoNeuCo(metaIcon(n), 2),
    phu: "Nút Linh mạch",
    nhan: nhan(`Tối đa cấp ${n.maxLevel}`),
    loc: {},
    html:
      danhSach(
        [
          `Cấp 1: ${esc(metaEffectText(n.effect, 1))}`,
          n.maxLevel > 1
            ? `Cấp ${n.maxLevel}: <b>${esc(metaEffectText(n.effect, n.maxLevel))}</b>`
            : "",
        ].filter(Boolean),
      ) +
      `<p class="mo">Giá cấp đầu ${so(metaCost(n, 0))}, nâng hết ${so(tong)} linh thạch.${can.length ? ` Cần mở ${esc(can.join(", "))}.` : ""}${n.exclusive ? " Chỉ chọn được một Đạo Quả." : ""}</p>`,
  };
}
const theThanhTuu = (a: (typeof ACHIEVEMENTS)[number]): The => ({
  id: a.id,
  ten: a.name,
  hinh: hinhNhoNeuCo(a.icon, 2),
  phu: "Thành tựu",
  nhan: nhan(ACHIEVEMENT_GROUPS.find((g) => g.id === a.group)?.name ?? ""),
  loc: { nhom: a.group },
  html: bang(
    ["Bậc", "Yêu cầu", "Thưởng"],
    a.tiers.map((t, i) => [String(i + 1), esc(tierText(a, t)), esc(rewardText(t.reward))]),
  ),
});

// ---- Hiệu ứng ----

const TEN_DAU: Readonly<Record<string, string>> = {
  slowed: "Chậm",
  stunned: "Choáng",
  frozen: "Đóng băng",
  burning: "Cháy",
  poisoned: "Trúng độc",
  bleeding: "Chảy máu",
  petrified: "Hóa đá",
  sleep: "Ngủ",
  confused: "Lạc hướng",
  cursed: "Trúng chú",
  charmed: "Mê hoặc",
};
const KET_QUA = {
  slow: "yêu thú đi chậm lại",
  stun: "yêu thú đứng yên",
  burn: "yêu thú mất thêm máu theo giây",
} as const;

function trangThai(): string {
  const theo = new Map<string, typeof ACTIVE_SKILLS>();
  for (const s of ACTIVE_SKILLS) {
    const k = markOf(s);
    if (k) theo.set(k, [...(theo.get(k) ?? []), s]);
  }
  const the = [...theo].map(([k, l]) => {
    const kq = [...new Set(l.map((s) => s.rider?.kind))].flatMap((r) =>
      r && r !== "leech" ? [KET_QUA[r]] : [],
    );
    return `<article class="the"><header>${hinhFx(k)}<div><h4>${esc(TEN_DAU[k] ?? k)}</h4><p class="mo">Tác dụng: ${kq.join(", hoặc ")}</p></div></header>${danhSach(
      l.map(
        (s) => `${lien("thanthong", s.id, s.name, hinhChieu(s.id))} ${esc(riderText(s) ?? "")}`,
      ),
    )}</article>`;
  });
  const hut = ACTIVE_SKILLS.filter((s) => s.rider?.kind === "leech");
  the.push(
    `<article class="the"><header>${hinhFx("life-steal")}<div><h4>Hút máu</h4><p class="mo">Tác dụng: tu sĩ hồi máu theo sát thương gây ra</p></div></header>${danhSach(
      hut.map(
        (s) => `${lien("thanthong", s.id, s.name, hinhChieu(s.id))} ${esc(riderText(s) ?? "")}`,
      ),
    )}</article>`,
  );
  return the.join("");
}

function tuKichHoat(): string {
  const quyen = TECHNIQUES.flatMap((t) => (t.proc ? [{ t, proc: t.proc }] : []));
  return (
    phan(
      "Công pháp tự kích hoạt",
      bang(
        ["Công pháp", "Tác dụng ở tầng 1, Phàm phẩm"],
        quyen.map(({ t, proc }) => [
          lien("congphap", t.id, t.name, hinhQuyen(t.id)),
          esc(procText(proc)),
        ]),
      ),
    ) +
    phan(
      "Tuyệt kỹ khi công pháp đạt Thông Thần",
      bang(
        ["Áp dụng cho", "Tuyệt kỹ", "Tác dụng"],
        [
          ...(Object.keys(ATTACK_ULTIMATES) as ElementId[]).map((e) => [
            `Công kích ${nhanHe(e)}`,
            `<b class="v">${esc(ATTACK_ULTIMATES[e].name)}</b>`,
            esc(procText(ATTACK_ULTIMATES[e].proc)),
          ]),
          ...(
            [
              ["tam-phap", "Tâm pháp"],
              ["than-phap", "Thân pháp"],
              ["ho-the", "Hộ thể"],
              ["bi-thuat", "Bí thuật"],
            ] as const
          ).map(([k, ten]) => [
            ten,
            `<b class="v">${esc(PASSIVE_ULTIMATES[k].name)}</b>`,
            esc(procText(PASSIVE_ULTIMATES[k].proc)),
          ]),
        ],
      ),
    )
  );
}

function nguHanh(): string {
  const he = Object.keys(ELEMENT_COUNTERS) as ElementId[];
  const p = (v: number) => `${v > 1 ? "+" : ""}${so((v - 1) * 100, 0)}%`;
  return (
    `<div class="luat-n">${luat("ngu-hanh")}</div>` +
    phan(
      "Bảng tra nhanh",
      bang(
        ["Hệ", "Khắc", "Bị khắc bởi", "Sinh ra", "Tu sĩ hệ này"],
        he.map((e) => [
          nhanHe(e),
          nhanHe(ELEMENT_COUNTERS[e]),
          nhanHe(he.find((x) => ELEMENT_COUNTERS[x] === e) ?? e),
          nhanHe(ELEMENT_GENERATES[e]),
          CHARACTERS.filter((c) => characterCombatElement(c) === e)
            .map((c) => lien("tusi", c.id, c.name, hinhTuSi(c.id)))
            .join(" ") || "Chưa có",
        ]),
      ) +
        bang(
          ["Hệ tu sĩ so với yêu thú", "Sát thương gây ra", "Sát thương nhận"],
          [
            ["Khắc yêu thú", p(AFFINITY.counters.dealt), p(AFFINITY.counters.taken)],
            ["Quang gặp Ám, Ám gặp Quang", p(AFFINITY.clash.dealt), p(AFFINITY.clash.taken)],
            ["Bị yêu thú khắc", p(AFFINITY.countered.dealt), p(AFFINITY.countered.taken)],
          ],
        ),
    )
  );
}

const cachChoi = () =>
  (
    [
      ["bat-dau", "Bắt đầu từ đâu"],
      ["trong-tran", "Trong trận"],
      ["manh-len", "Mạnh lên lâu dài"],
      ["mac-ket", "Khi bị kẹt"],
    ] as const
  )
    .map(([id, ten]) => phan(ten, `<div class="luat-n">${luat(id)}</div>`))
    .join("") +
  phan(
    "Con số nên nhớ",
    danhSach([
      `Có ô riêng cho chiêu tu sĩ, công pháp chính, công pháp phụ và pháp bảo, thêm ${RUN_RULES.maxActiveSkills} ô thần thông hợp kích và ${RUN_RULES.maxPassiveSkills} ô bị động. Mỗi thứ lên tới cấp ${RUN_RULES.maxSkillLevel}.`,
      `Mỗi trận có sẵn ${RUN_RULES.baseRerolls} lượt Làm mới và ${RUN_RULES.baseBanishes} lượt Cấm.`,
      `Tu sĩ gốc có ${RUN_RULES.player.baseHp} sinh lực, ${RUN_RULES.player.baseAtk} công, ${RUN_RULES.player.baseCrit}% bạo kích, bạo thương ${RUN_RULES.player.baseCritDmg}%.`,
      `Trúng đòn xong được miễn đòn chạm ${so(RUN_RULES.player.invulnSec)} giây; vùng đỏ thì vẫn trúng.`,
      `Giáp đỡ đòn nhỏ tốt hơn đòn lớn: sát thương nhận bằng D×D chia cho (D + giáp), với D là sát thương gốc của đòn.`,
      `Thông thạo tu sĩ tối đa cấp ${MASTERY_RULES.maxLevel}, dùng điểm để mở huyệt Kinh mạch.`,
    ]),
  );

export function mucChung(): { dau: Muc[]; nhanVat: Muc[]; hieuUng: Muc } {
  const tu = CHARACTERS.map(theTuSi);
  const heCo = (l: readonly The[]) => locHe([...new Set(l.map((t) => String(t.loc.he)))]);
  return {
    dau: [
      {
        id: "cachchoi",
        nhom: "Bắt đầu",
        ten: "Cách chơi",
        mota: "Trận đầu, nhịp một trận, làm gì khi bị kẹt",
        hinh: hinhTuSi("kiem-tu", 2),
        dau: cachChoi(),
      },
      {
        id: "nguhanh",
        nhom: "Bắt đầu",
        ten: "Ngũ hành",
        mota: "Hệ nào khắc hệ nào, cộng trừ bao nhiêu",
        hinh: hinhNhoNeuCo("he-hoa", 3),
        dau: nguHanh(),
      },
      {
        id: "canhgioi",
        nhom: "Bắt đầu",
        ten: "Cảnh giới, Đạo chủng",
        mota: "Tu vi từng tầng, độ kiếp, 24 Đạo chủng",
        hinh: hinhDo(DAO_SEEDS[0]?.icon ?? "", 2),
        kieu: "luoi",
        dau: canhGioi() + "<h3>Đạo chủng</h3>",
        the: DAO_SEEDS.map(theDaoChung),
        loc: [
          chon(
            "canh",
            "Cảnh giới",
            Object.fromEntries(DAO_SEEDS.map((s) => [s.major, tenCanh(s.major)])),
          ),
          chon("duong", "Đường", Object.fromEntries(DAO_PATHS.map((p) => [p.id, p.name]))),
        ],
      },
    ],
    nhanVat: [
      {
        id: "tusi",
        nhom: "Nhân vật",
        ten: "Tu sĩ",
        mota: "Thiên phú, cách mở, Đạo tâm, Kinh mạch",
        hinh: hinhTuSi("phat-tu", 2),
        kieu: "lon",
        the: tu,
        loc: [
          heCo(tu),
          chon(
            "bac",
            "Bậc",
            Object.fromEntries(Object.entries(CHARACTER_TIERS).map(([k, v]) => [k, v.name])),
          ),
        ],
      },
      {
        id: "ngoaitrang",
        nhom: "Nhân vật",
        ten: "Ngoại trang",
        mota: "Pháp y, vũ khí truyền thuyết, pháp tướng, cánh",
        hinh: hinhNgoaiTrang(OUTFITS[0]?.weapon.id ?? "", 2),
        kieu: "lon",
        dau: `<p>Pháp y, pháp tướng, hào quang, cánh và vệt chân chỉ để ngắm. Vũ khí truyền thuyết có thêm một đòn tự kích hoạt. Mỗi boss đủ bậc rơi ${WARDROBE_RULES.shardsBase} mảnh, cao hơn mỗi bậc thêm 1, tối đa ${WARDROBE_RULES.shardsMax}. Bậc trận là số thứ tự của giới cộng một cho mỗi độ khó trên Lịch luyện.</p>`,
        the: [...OUTFITS.map(theBo), ...[...AURAS, ...WINGS, ...TRAILS].map(theDeo)],
        loc: [
          chon("loai", "Loại", {
            bo: "Bộ của tu sĩ",
            aura: "Hào quang",
            wing: "Cánh",
            trail: "Vệt chân",
          }),
          locTuSi,
        ],
      },
      {
        id: "linhmach",
        nhom: "Nhân vật",
        ten: "Linh mạch",
        mota: "Tác dụng và giá nâng hết từng nút",
        hinh: hinhNhoNeuCo("linh-thach", 3),
        kieu: "luoi",
        dau: "<p>Mua bằng linh thạch, mọi tu sĩ cùng hưởng. Tẩy tủy thì lấy lại toàn bộ linh thạch.</p>",
        the: GAME_DATA.metaNodes.map(theMach),
      },
      {
        id: "thanhtuu",
        nhom: "Nhân vật",
        ten: "Thành tựu",
        mota: "Yêu cầu và thưởng từng bậc",
        hinh: hinhNhoNeuCo("dao-qua", 3),
        kieu: "luoi",
        the: ACHIEVEMENTS.map(theThanhTuu),
        loc: [
          chon("nhom", "Nhóm", Object.fromEntries(ACHIEVEMENT_GROUPS.map((g) => [g.id, g.name]))),
        ],
      },
    ],
    hieuUng: {
      id: "hieuung",
      nhom: "Tra cứu",
      ten: "Hiệu ứng",
      mota: "Trạng thái, tuyệt kỹ và hình động trong game",
      hinh: hinhFx("chan-hoa", 0.67),
      kieu: "luoi",
      dau:
        phan(
          "Trạng thái trên yêu thú",
          `<p>Trúng lại thì tính lại thời gian, không cộng dồn. Boss chỉ bị chậm một nửa mức ghi và không bị choáng. Hút máu có mức trần mỗi giây.</p><div class="luoi">${trangThai()}</div>`,
        ) +
        tuKichHoat() +
        `<h3>Hình hiệu ứng</h3><p>Toàn bộ ${FX_MANIFEST.length} hiệu ứng đang dùng, bản thu nhỏ.</p>`,
      the: FX_MANIFEST.map((f) => ({
        id: f.key,
        ten: f.use,
        hinh: "",
        phu: "Hình hiệu ứng",
        loc: {},
        html: `<div class="deo">${hinhFx(f.key, 1.5)}</div>`,
      })),
    },
  };
}
