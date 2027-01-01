import {
  ACTIVE_SKILLS,
  ARTIFACT_POWER,
  type ActiveSkill,
  AFFIXES,
  ALCHEMY_RULES,
  enhanceCost,
  enhanceFailChance,
  ENHANCE_MAIN_PER_LEVEL,
  FURNACE_RULES,
  furnaceSource,
  FURNACES,
  FUSIONS,
  GAME_DATA,
  GEAR_CAPS,
  GEAR_SETS,
  GEAR_SLOTS,
  GEAR_STAT_INFO,
  GEAR_TEMPLATES,
  type GearTemplate,
  GOD_TALENTS,
  HERBS,
  MAX_DODGE,
  MAX_ENHANCE,
  NORMAL_RULES,
  DIFFICULTIES,
  PASSIVE_SKILLS,
  type PassiveSkill,
  petBite,
  petMaxLevel,
  PET_RULES,
  petUnlock,
  PETS,
  type Pet,
  plainGearOfZone,
  QUALITIES,
  qualityWeights,
  type Recipe,
  RECIPES,
  RUN_REWARDS,
  RUN_RULES,
  SALVAGE_BASE,
  skillStatsAt,
  type Technique,
  TECHNIQUE_BREAKS,
  TECHNIQUE_GRADES,
  TECHNIQUE_KINDS,
  TECHNIQUE_PATHS,
  techniqueMasteryFor,
  RARE_HARD_MULT,
  RARE_SCROLLS,
  TECHNIQUES,
  techniqueUltimate,
  techniqueZone,
  ZONE_LADDER,
} from "@tt/shared";
import { petFrame, PET_COLUMNS } from "../../src/game/pet-anim.ts";
import {
  activeLines,
  passiveLines,
  riderText,
  type SkillLine,
  skillStyle,
} from "../../src/game/skill-info.ts";
import { diffLine, effectLines, pathText } from "../../src/pages/cong-phap-text.ts";
import { setSteps } from "../../src/pages/gear-set-text.ts";
import { petTalentText } from "../../src/pages/pet-text.ts";
import { pillEffectText, recipeSource } from "../../src/pages/pill-text.ts";
import { procText } from "../../src/pages/proc-text.ts";
import {
  bang,
  chiSo,
  danhSach,
  esc,
  hangHinh,
  hinhChieu,
  hinhDan,
  hinhDo,
  hinhQuyen,
  hinhSung,
  hinhTran,
  hinhTuSi,
  khoi,
  lien,
  locHe,
  type Muc,
  nhan,
  nhanHe,
  pct,
  pham,
  phan,
  so,
  tenHe,
  type The,
} from "./html.ts";
import { hinhFx } from "./hinh.ts";
import { luatChung } from "./luat.tsx";
import { locGioi } from "./the-gioi.ts";

const tenO = (id: string) => GEAR_SLOTS.find((s) => s.id === id)?.name ?? id;
const heSkill = (s: ActiveSkill): string => s.aspect ?? s.element;
const CHIEU: readonly ActiveSkill[] = ACTIVE_SKILLS;

// ---- Trang bị ----

/** Bảy khung phẩm của một món, số trong ô do trang tính theo cấp đồ đang chọn. */
const bayPham = (t: GearTemplate) =>
  `<div class="pham7">${QUALITIES.map(
    (q, i) =>
      `<div class="p" style="--m:${q.color}"><span class="o-do">${hinhDo(t.id, 1.5)}</span><span class="tp">${esc(q.name.replace(" phẩm", ""))}</span>${t.main
        .map(
          (m) => `<span class="gt" data-cs="${m.stat}" data-v="${m.value}" data-p="${i}"></span>`,
        )
        .join(
          "",
        )}<span class="dp">${q.affixCount ? `${q.affixCount} dòng phụ` : "Không dòng phụ"}</span></div>`,
  ).join("")}</div>`;

function theDo(t: GearTemplate): The {
  const bo = GEAR_SETS.find((s) => s.id === t.set);
  const noi = bo
    ? ZONE_LADDER.filter((z) => bo.zones.includes(z.id))
    : ZONE_LADDER.filter((z) => plainGearOfZone(z.id).some((x) => x.id === t.id));
  const chieu = CHIEU.find((s) => s.id === t.skill);
  return {
    id: t.id,
    ten: t.name,
    hinh: hinhDo(t.id, 2),
    phu: `${tenO(t.slot)}${bo ? `, bộ ${bo.name}` : ""}`,
    nhan: nhan(tenO(t.slot)) + (bo ? nhan(`Bộ ${bo.name}`, "#f3c969") : ""),
    loc: { o: t.slot, bo: bo?.id ?? "le", gioi: noi.map((z) => z.id) },
    html:
      `<p class="mo">${esc(t.desc)}</p>${bayPham(t)}` +
      (t.main.length
        ? ""
        : "<p>Pháp bảo không có chỉ số chính, sức mạnh nằm ở thần thông và dòng phụ.</p>") +
      (chieu
        ? `<p>Chiêu riêng, nhận khi lên cấp: ${lien("thanthong", chieu.id, chieu.name, hinhChieu(chieu.id))}</p>` +
          khoi(
            "Sát thương chiêu theo phẩm",
            hangHinh(
              QUALITIES.map((q) =>
                nhan(
                  `${q.name} ${ARTIFACT_POWER[q.id] ? `+${ARTIFACT_POWER[q.id]}%` : "mức gốc"}`,
                  q.color,
                ),
              ),
            ),
          )
        : "") +
      khoi("Rơi ở", hangHinh(noi.map((z) => lien("gioi", z.id, `${z.tier}. ${z.name}`)))),
  };
}

function boVaCuongHoa(): string {
  const bo = GEAR_SETS.map((s) => {
    const mon = GEAR_TEMPLATES.filter((t) => t.set === s.id);
    return `<article class="the" id="botrangbi-${s.id}"><header><h4>${esc(s.name)}</h4>${nhanHe(s.element)}</header>${hangHinh(
      mon.map((t) => lien("trangbi", t.id, t.name, hinhDo(t.id))),
    )}<div class="fxben">${hinhFx(s.four.fx)}<div>${danhSach(
      setSteps(s).map((b) => `<b class="v">${b.need} món:</b> ${esc(b.text)}`),
    )}</div></div>${hangHinh(
      ZONE_LADDER.filter((z) => s.zones.includes(z.id)).map((z) =>
        lien("gioi", z.id, `${z.tier}. ${z.name}`),
      ),
    )}</article>`;
  }).join("");
  const tong = AFFIXES.reduce((s, a) => s + a.weight, 0);
  const muc = [0, 4, 9, 10, 12, 15, 17, 19];
  return (
    phan("Năm bộ trang bị", `<div class="luoi">${bo}</div>`) +
    phan(
      "Phẩm chất",
      bang(
        ["Phẩm", "Chỉ số nhân", "Dòng phụ", "Tỉ lệ gốc", "Có hệ", "Phân giải"],
        QUALITIES.map((q, i) => [
          `<b style="color:${q.color}">${esc(q.name)}</b>`,
          `×${so(q.statMultiplier)}`,
          String(q.affixCount),
          `${so(q.baseDropRate * 100, 2)}%`,
          pct(RUN_REWARDS.gear.elementChance[q.id]),
          `${SALVAGE_BASE[i] ?? 0} tinh thiết`,
        ]),
      ) +
        `<h4>Tỉ lệ ra từng phẩm theo độ khó, khi Cơ duyên bằng 0</h4>` +
        bang(
          ["Độ khó", ...QUALITIES.map((q) => esc(q.name.replace(" phẩm", "")))],
          [
            { name: "Lịch luyện", rules: NORMAL_RULES },
            ...DIFFICULTIES.map((d) => ({ name: d.name, rules: { ...NORMAL_RULES, ...d.rules } })),
          ].map((d) => [
            esc(d.name),
            ...qualityWeights(d.rules.lootLuck, 1, d.rules.minQuality).map((w) =>
              w === 0 ? "không ra" : `${so(w, 2)}%`,
            ),
          ]),
        ),
    ) +
    phan(
      "Dòng phụ",
      "<p>Mỗi món không có hai dòng cùng chỉ số, và không trùng chỉ số chính. Số dưới đây ở cấp đồ 0; công, sinh lực và thủ nhân 1,12 mỗi cấp đồ, các chỉ số khác thêm 10% mỗi cấp.</p>" +
        bang(
          ["Tên", "Chỉ số", "Khoảng gốc", "Độ dễ ra", "Ô có thể ra"],
          AFFIXES.map((a) => [
            esc(a.name),
            esc(GEAR_STAT_INFO[a.stat].name),
            `${so(a.min)} tới ${so(a.max)}${GEAR_STAT_INFO[a.stat].pct ? "%" : ""}`,
            `${so((a.weight / tong) * 100, 1)}%`,
            a.slots ? a.slots.map(tenO).join(", ") : "Mọi ô",
          ]),
        ),
    ) +
    phan(
      "Thiên phú Thần phẩm",
      "<p>Món Thần phẩm nào cũng có đúng một thiên phú.</p>" +
        bang(
          ["Thiên phú", "Tác dụng", "Ô có thể ra"],
          GOD_TALENTS.map((g) => [
            `<b class="v">${esc(g.name)}</b>`,
            esc(g.desc),
            g.slots ? g.slots.map(tenO).join(", ") : "Mọi ô",
          ]),
        ),
    ) +
    phan(
      "Cường hóa",
      `<p>Tối đa +${MAX_ENHANCE}, mỗi cấp thêm ${pct(ENHANCE_MAIN_PER_LEVEL)} chỉ số chính. Thất bại chỉ mất nguyên liệu. Giá dưới đây cho đồ Phàm phẩm, phẩm thứ mấy thì nhân bấy nhiêu lần (Linh ×2, Thần ×7).</p>` +
        bang(
          ["Lên cấp", "Tinh thiết", "Linh thạch", "Thất bại"],
          muc.map((l) => {
            const c = enhanceCost(l, "pham");
            return [`+${l + 1}`, so(c.tinhThiet), so(c.linhThach), pct(enhanceFailChance(l))];
          }),
        ),
    ) +
    phan(
      "Trần chỉ số mang vào trận",
      "<p>Cộng mọi nguồn ngoài trận (đồ, linh mạch, công pháp, linh sủng), quá mức này thì phần dư không có tác dụng. Bị động nhặt trong trận vẫn cộng thêm được.</p>" +
        danhSach([
          ...Object.entries(GEAR_CAPS).map(
            ([k, v]) => `${esc(TRAN[k] ?? k)}: ${so(v)}${k === "amount" ? "" : "%"}`,
          ),
          `Né: ${MAX_DODGE}%`,
        ]),
    )
  );
}
const TRAN: Readonly<Record<string, string>> = {
  moveSpeed: "Tốc độ di chuyển",
  area: "Diện tích",
  cooldown: "Giảm hồi chiêu",
  magnet: "Tầm hút",
  growth: "Linh khí nhận",
  duration: "Thời lượng",
  amount: "Số đạn",
};

// ---- Thần thông ----

const dong = (l: SkillLine) =>
  `${esc(l.label)} ${l.from === null ? "" : `${esc(l.from)} → `}<b>${esc(l.to)}</b>`;
const RIDER: Readonly<Record<string, string>> = {
  slow: "Làm chậm",
  stun: "Choáng",
  burn: "Cháy, độc, chảy máu",
  leech: "Hút máu",
};
/** Chiêu nằm ở ô nào, theo skillSlot trong engine. */
const O_CHIEU = {
  tusi: "Tu sĩ, luôn có sẵn. Chỉ tu sĩ này dùng được, không hợp kích.",
  quyen:
    "Chính nếu lắp quyển ở ô Chiêu chính, Phụ nếu lắp ở ô Chiêu phụ và nhận khi lên cấp. Không hợp kích.",
  phapbao:
    "Pháp bảo, nhận khi lên cấp nếu đang mặc món đó. Phẩm càng cao càng mạnh. Không hợp kích.",
  chung: "Công kích, nhận khi lên cấp.",
  hop: "Giữ nguyên ô của thần thông gốc.",
};
function theChieu(s: ActiveSkill): The {
  const quyen = TECHNIQUES.find((t) => t.skill === s.id);
  const hop = FUSIONS.find((f) => f.skill === s.id || f.result === s.id);
  const chu = GAME_DATA.characters.filter((c) => c.startSkill === s.id);
  const phapBao = GEAR_TEMPLATES.filter((t) => t.skill === s.id);
  const loai = s.evolved
    ? "hop"
    : quyen
      ? "quyen"
      : s.innate
        ? "tusi"
        : s.artifact
          ? "phapbao"
          : "chung";
  const cap = s.evolved ? [1] : Array.from({ length: RUN_RULES.maxSkillLevel }, (_, i) => i + 1);
  const kem = riderText(s);
  const fx = [...new Set([s.body, s.cast, s.fx, s.hit])].filter((x): x is string => !!x);
  return {
    id: s.id,
    ten: s.name,
    hinh: hinhChieu(s.id),
    phu: `Thần thông hệ ${tenHe(heSkill(s))}, ${skillStyle(s).toLowerCase()}`,
    nhan:
      nhanHe(heSkill(s)) +
      nhan(skillStyle(s)) +
      (s.evolved
        ? nhan("Hợp kích", "#f3c969")
        : s.innate
          ? nhan("Chiêu tu sĩ", "#f3c969")
          : s.artifact
            ? nhan("Chiêu pháp bảo", "#f3c969")
            : ""),
    loc: { he: heSkill(s), loai, kieu: skillStyle(s), kem: s.rider?.kind ?? "khong" },
    html:
      `<div class="fxben"><div class="fxhang">${s.kind === "summon" ? hinhTran(`linh-thu-${s.id}`, 2) : ""}${fx.map((k) => hinhFx(k)).join("")}</div><div><p>${esc(s.desc)}</p>${kem ? `<p><b class="v">Kèm theo:</b> ${esc(kem)}.</p>` : ""}</div></div>` +
      `<p><b class="v">Ô trong trận:</b> ${O_CHIEU[loai]}</p>` +
      khoi(
        s.evolved ? "Chỉ số" : "Từng cấp trong trận",
        `<ol class="cap">${cap
          .map((lv) => {
            const ra = activeLines(s, lv > 1 ? skillStatsAt(s, lv - 1) : null, skillStatsAt(s, lv));
            return `<li><b>${lv}</b><span>${ra.map(dong).join(" · ")}</span></li>`;
          })
          .join("")}</ol>`,
      ) +
      khoi(
        "Có được từ",
        hangHinh([
          ...(quyen ? [lien("congphap", quyen.id, quyen.name, hinhQuyen(quyen.id))] : []),
          ...chu.map((c) => lien("tusi", c.id, `${c.name} có sẵn`, hinhTuSi(c.id))),
          ...phapBao.map((t) => lien("trangbi", t.id, t.name, hinhDo(t.id))),
          ...(hop ? [lien("hopkich", hop.id, `Hợp kích ${tenChieu(hop.result)}`)] : []),
          ...(loai === "chung" ? [nhan("Tu sĩ nào cũng gặp khi lên cấp")] : []),
        ]),
      ),
  };
}
const tenChieu = (id: string) => [...CHIEU, ...PASSIVE_SKILLS].find((s) => s.id === id)?.name ?? id;

function theBiDong(p: PassiveSkill): The {
  const hop = FUSIONS.filter((f) => f.passive === p.id);
  return {
    id: p.id,
    ten: p.name,
    hinh: hinhChieu(p.id),
    phu: "Bị động trong trận",
    nhan: nhan("Bị động"),
    loc: { loai: "bidong", he: "khong", kieu: "", kem: "khong" },
    html:
      `<p>${esc(p.desc)}</p>` +
      khoi(
        "Từng cấp trong trận",
        `<ol class="cap">${p.values
          .map(
            (_, i) =>
              `<li><b>${i + 1}</b><span>${passiveLines(p, i + 1, false, 1)
                .map(dong)
                .join(" · ")}</span></li>`,
          )
          .join("")}</ol>`,
      ) +
      khoi(
        "Dùng để hợp kích",
        hangHinh(hop.map((f) => lien("hopkich", f.id, tenChieu(f.result), hinhChieu(f.result)))),
      ),
  };
}

function theHop(f: (typeof FUSIONS)[number]): The {
  const ra = CHIEU.find((s) => s.id === f.result);
  const vao = CHIEU.find((s) => s.id === f.skill);
  if (!ra || !vao) throw new RangeError(`hợp kích "${f.id}" thiếu thần thông`);
  const chiSoRa = activeLines(ra, null, skillStatsAt(ra, 1));
  const chiSoVao = activeLines(vao, null, skillStatsAt(vao, RUN_RULES.maxSkillLevel));
  const hang = (l: readonly SkillLine[]) => danhSach(l.map(dong));
  return {
    id: f.id,
    ten: ra.name,
    hinh: hinhChieu(ra.id, 2),
    phu: `Hợp kích từ ${vao.name} và ${tenChieu(f.passive)}`,
    nhan: nhanHe(heSkill(ra)),
    loc: { he: heSkill(ra) },
    html:
      `<div class="congthuc">${lien("thanthong", vao.id, `${vao.name} cấp ${RUN_RULES.maxSkillLevel}`, hinhChieu(vao.id))}<span>và</span>${lien("thanthong", f.passive, tenChieu(f.passive), hinhChieu(f.passive))}<span>rồi mở rương</span></div>` +
      `<div class="fxben">${hinhFx(ra.body ?? ra.fx ?? "level-up")}${ra.fx && ra.body ? hinhFx(ra.fx) : ""}<p>${esc(ra.desc)}${riderText(ra) ? ` ${esc(riderText(ra) ?? "")}.` : ""}</p></div>` +
      `<div class="cot2">${khoi(`${vao.name} cấp ${RUN_RULES.maxSkillLevel}`, hang(chiSoVao))}${khoi(ra.name, hang(chiSoRa))}</div>`,
  };
}

// ---- Công pháp ----

function theQuyen(t: Technique): The {
  const loai = TECHNIQUE_KINDS.find((k) => k.id === t.kind);
  const bac = TECHNIQUE_GRADES.find((g) => g.id === t.grade);
  const z = techniqueZone(t.id);
  const chieu = CHIEU.find((s) => s.id === t.skill);
  const he = t.aspect ?? t.element;
  const nhanh = TECHNIQUE_PATHS[t.kind];
  const tk = techniqueUltimate(t);
  const lines = QUALITIES.map((q) => {
    const o = (layer: number) =>
      effectLines({ techniqueId: t.id, quality: q.id, layer, rank: 0, path: null }, []);
    const chin = o(9);
    return o(1).map((l, i) =>
      diffLine(l, chin[i])
        .map((d) => (d.to ? `${d.text} → ${d.to}` : d.text))
        .join(""),
    );
  });
  return {
    id: t.id,
    ten: t.name,
    hinh: hinhQuyen(t.id),
    phu: `${loai?.name ?? ""} hệ ${tenHe(he)}, ${bac?.name.toLowerCase() ?? ""}`,
    nhan: nhanHe(he) + nhan(loai?.name ?? "") + nhan(bac?.name ?? "", bac?.color),
    loc: { he, loai: t.kind, bac: t.grade, gioi: z?.id ?? "" },
    pham: lines,
    html:
      `<div class="fxben">${t.proc ? hinhFx(t.proc.fx) : ""}<p>${esc(t.desc)}</p></div>` +
      (chieu
        ? `<p>Thần thông của quyển: ${lien("thanthong", chieu.id, chieu.name, hinhChieu(chieu.id))} ${esc(chieu.desc)}</p>`
        : "") +
      `<div class="khoi"><h4>Tác dụng từ tầng 1 tới tầng 9, <span data-tenpham></span></h4><ul class="ds" data-dong></ul></div>` +
      khoi(
        "Sau khi đột phá",
        danhSach([
          ...nhanh.map(
            (n) =>
              `<b class="v">Nhánh ${esc(n.name)}:</b> ${esc(pathText(t, n, 1))} ở ${TECHNIQUE_BREAKS[0]?.name ?? ""}, ${esc(pathText(t, n, 2))} từ ${TECHNIQUE_BREAKS[1]?.name ?? ""}`,
          ),
          `<b class="v">Tuyệt kỹ ${esc(tk.name)}</b> ở ${TECHNIQUE_BREAKS[2]?.name ?? ""}: ${esc(procText(tk.proc))}`,
        ]),
      ) +
      (t.rare
        ? `<p>Vô cùng hiếm: chỉ boss từ giới ${RARE_SCROLLS[t.rare].tier} rơi, trung bình ${RARE_SCROLLS[t.rare].average} lần hạ boss được một quyển cùng nhóm, chậm nhất lần thứ ${RARE_SCROLLS[t.rare].pity}. Từ Thiên phạt tỉ lệ gấp ${RARE_HARD_MULT}.</p>`
        : z
          ? `<p>Bí tịch rơi từ ${lien("gioi", z.id, `${z.tier}. ${z.name}`)} trở lên.</p>`
          : ""),
  };
}

const bangThuanThuc = () =>
  bang(
    ["Lên tầng", ...QUALITIES.map((q) => esc(q.name.replace(" phẩm", "")))],
    [
      ...Array.from({ length: 8 }, (_, i) => [
        `Tầng ${i + 2}`,
        ...QUALITIES.map((q) => so(techniqueMasteryFor(i + 1, q.id))),
      ]),
      ...TECHNIQUE_BREAKS.map((b, r) => [
        esc(b.name),
        ...QUALITIES.map((q) => so(techniqueMasteryFor(9, q.id, r))),
      ]),
    ],
  );

// ---- Linh sủng ----

function theSung(p: Pet): The {
  const khung = petFrame(p.sprite, "idle", 0);
  return {
    id: p.id,
    ten: p.name,
    hinh: hinhSung(p.id, 2),
    phu: `Linh sủng hệ ${tenHe(p.element)}`,
    nhan: nhanHe(p.element),
    loc: { he: p.element },
    html:
      `<div class="fxben"><i class="ps" style="--y:${Math.floor(khung / PET_COLUMNS)}"></i><div><p>${esc(p.desc)}</p><p>Nhận bằng cách: <b>${esc(petUnlock(p, {}).text.replace(/ \(0\/\d+\)/, ""))}</b>, hoặc nở từ trứng.</p></div></div>` +
      bang(
        ["Phẩm", "Tài", "Cấp tối đa", "Cú vồ ở cấp tối đa"],
        QUALITIES.map((q) => [
          `<b style="color:${q.color}">${esc(q.name.replace(" phẩm", ""))}</b>`,
          esc(petTalentText(p, q.id)),
          String(petMaxLevel(q.id)),
          `${so(petBite(p, q.id, petMaxLevel(q.id)) * 100, 0)}% Công`,
        ]),
      ),
  };
}

// ---- Luyện đan ----

const LOAI_DAN: Readonly<Record<Recipe["effect"]["kind"], string>> = {
  cultivation: "Tu vi",
  breakthrough: "Độ kiếp",
  tribulation: "Hỗ trợ độ kiếp",
  buff: "Tăng sức",
  cleanse: "Giải Tâm ma",
  reroot: "Đổi linh căn",
};
const tenCay = (id: string) => HERBS.find((h) => h.id === id)?.name ?? id;

function theDan(r: Recipe): The {
  const motMuc = r.effect.kind === "cleanse" || r.effect.kind === "reroot";
  return {
    id: r.id,
    ten: r.name,
    hinh: hinhDan(r.id, 2),
    phu: `Đan ${LOAI_DAN[r.effect.kind].toLowerCase()}`,
    nhan: nhan(LOAI_DAN[r.effect.kind]),
    loc: { loai: r.effect.kind },
    html:
      `<p class="mo">${esc(r.desc)}</p>` +
      khoi(
        "Thảo dược",
        hangHinh(
          r.herbs.map((h) =>
            lien("luyendan", h.herb, `${h.qty} ${tenCay(h.herb)}`, hinhDan(h.herb)),
          ),
        ),
      ) +
      chiSo([
        ["Cấp đan phương", String(r.level)],
        ["Tỉ lệ gốc", pct(r.baseChance)],
      ]) +
      danhSach(
        motMuc
          ? [esc(pillEffectText(r, "pham"))]
          : (["pham", "dia", "than"] as const).map(
              (q) =>
                `<b style="color:${pham(q).color}">${esc(pham(q).name)}:</b> ${esc(pillEffectText(r, q))}`,
            ),
      ) +
      `<p class="mo">${esc(recipeSource(r.id))}</p>`,
  };
}
function theCay(h: (typeof HERBS)[number]): The {
  return {
    id: h.id,
    ten: h.name,
    hinh: hinhDan(h.id, 2),
    phu: `Thảo dược hệ ${tenHe(h.element)}`,
    nhan: nhan("Thảo dược") + nhanHe(h.element),
    loc: { loai: "cay" },
    html:
      `<p class="mo">${esc(h.desc)}</p><p>${h.source === "boss" ? "Chỉ rơi từ boss và tinh anh." : `Nhận sau trận ở giới cấp ${h.zoneTier} trở lên.`}</p>` +
      khoi(
        "Dùng để luyện",
        hangHinh(
          RECIPES.filter((r) => r.herbs.some((x) => x.herb === h.id)).map((r) =>
            lien("luyendan", r.id, r.name, hinhDan(r.id)),
          ),
        ),
      ),
  };
}
function theLo(f: (typeof FURNACES)[number]): The {
  const cao = FURNACE_RULES.maxLevel - 1;
  return {
    id: f.id,
    ten: f.name,
    hinh: hinhDan(f.id, 2),
    phu: "Đan lô",
    nhan: nhan("Đan lô", QUALITIES[f.tier - 1]?.color) + (f.element ? nhanHe(f.element) : ""),
    loc: { loai: "lo" },
    html:
      `<p class="mo">${esc(f.desc)}</p>` +
      chiSo([
        [
          "Thành công",
          `+${pct(f.chance)} tới +${pct(f.chance + FURNACE_RULES.chancePerLevel * cao)}`,
        ],
        [
          "Lên phẩm",
          `+${pct(f.qualityUp)} tới +${pct(f.qualityUp + FURNACE_RULES.qualityUpPerLevel * cao)}`,
        ],
      ]) +
      `<p>${f.element ? `Đan phương có thảo dược hệ ${esc(tenHe(f.element))} thì thêm ${pct(FURNACE_RULES.match.chance)} thành công, ${pct(FURNACE_RULES.match.qualityUp)} lên phẩm. ` : ""}${esc(furnaceSource(f))}.</p>`,
  };
}

export function mucSucManh(): Muc[] {
  const tu = "Tu luyện";
  const heCo = (l: readonly The[]) => locHe([...new Set(l.map((t) => String(t.loc.he)))]);
  const chieu = [
    ...CHIEU.filter((s) => !s.technique && !s.evolved).map(theChieu),
    ...PASSIVE_SKILLS.map(theBiDong),
    ...CHIEU.filter((s) => s.evolved).map(theChieu),
    ...CHIEU.filter((s) => s.technique).map(theChieu),
  ];
  const quyen = [...TECHNIQUES]
    .sort((a, b) => (techniqueZone(a.id)?.tier ?? 0) - (techniqueZone(b.id)?.tier ?? 0))
    .map(theQuyen);
  const hop = FUSIONS.map(theHop);
  const sung = PETS.map(theSung);
  const chon = (id: string, ten: string, lua: Record<string, string>) => ({
    id,
    ten,
    lua: Object.entries(lua).map(([v, t]) => ({ v, t })),
  });
  return [
    {
      id: "trangbi",
      nhom: "Trang bị",
      ten: "Trang bị",
      mota: "Hình và chỉ số từng món ở cả bảy phẩm",
      hinh: hinhDo("xich-tieu-kiem", 2),
      kieu: "lon",
      dieuKhien: "do",
      dau: "<p>Hình một món giữ nguyên ở mọi phẩm, màu khung cho biết phẩm. Kéo cấp đồ để xem chỉ số chính đổi ra sao, số này chưa tính cường hóa và dòng phụ.</p>",
      the: GEAR_TEMPLATES.map(theDo),
      loc: [
        chon("o", "Ô", Object.fromEntries(GEAR_SLOTS.map((s) => [s.id, s.name]))),
        chon("bo", "Bộ", {
          le: "Đồ lẻ",
          ...Object.fromEntries(GEAR_SETS.map((s) => [s.id, s.name])),
        }),
        locGioi,
      ],
    },
    {
      id: "botrangbi",
      nhom: "Trang bị",
      ten: "Bộ, phẩm, cường hóa",
      mota: "Hiệu ứng bộ, dòng phụ, thiên phú, tỉ lệ",
      hinh: hinhDo("linh-lung-thap", 2),
      dau: luatChung("trang-bi") + boVaCuongHoa(),
    },
    {
      id: "thanthong",
      nhom: tu,
      ten: "Thần thông",
      mota: "Chỉ số cấp 1 tới 8, hiệu ứng kèm, cách có",
      hinh: hinhChieu("ngu-kiem", 2),
      kieu: "hang",
      dau: "<p>Sát thương tính theo phần trăm Công của tu sĩ, chưa kể trang bị, bị động và khắc hệ.</p>",
      the: chieu,
      loc: [
        chon("loai", "Loại", {
          tusi: "Chiêu tu sĩ",
          phapbao: "Chiêu pháp bảo",
          chung: "Ai cũng gặp",
          quyen: "Theo công pháp",
          hop: "Hợp kích",
          bidong: "Bị động",
        }),
        heCo(chieu),
        chon(
          "kieu",
          "Cách đánh",
          Object.fromEntries([...new Set(CHIEU.map(skillStyle))].map((k) => [k, k])),
        ),
        chon("kem", "Kèm theo", RIDER),
      ],
    },
    {
      id: "hopkich",
      nhom: tu,
      ten: "Hợp kích",
      mota: "Công thức và chỉ số trước, sau khi hợp",
      hinh: hinhChieu("van-kiem-quy-tong", 2),
      kieu: "luoi",
      dau: `<p>Nâng thần thông lên cấp ${RUN_RULES.maxSkillLevel}, cầm bị động đi kèm ở cấp nào cũng được, rồi mở một rương.</p>`,
      the: hop,
      loc: [heCo(hop)],
    },
    {
      id: "congphap",
      nhom: tu,
      ten: "Công pháp",
      mota: "Tác dụng theo phẩm và tầng, nhánh đột phá, tuyệt kỹ",
      hinh: hinhQuyen(TECHNIQUES[0]?.id ?? "", 2),
      kieu: "hang",
      dieuKhien: "pham",
      dau:
        luatChung("cong-phap") +
        `<details class="luat"><summary>Điểm thuần thục cần cho mỗi tầng</summary>${bangThuanThuc()}</details>`,
      the: quyen,
      loc: [
        chon("loai", "Loại", Object.fromEntries(TECHNIQUE_KINDS.map((k) => [k.id, k.name]))),
        heCo(quyen),
        chon("bac", "Sức", Object.fromEntries(TECHNIQUE_GRADES.map((g) => [g.id, g.name]))),
        locGioi,
      ],
    },
    {
      id: "linhsung",
      nhom: tu,
      ten: "Linh sủng",
      mota: "Tài ở từng phẩm, cách nhận, cho ăn, dung hợp",
      hinh: hinhSung("thanh-linh-ho", 2),
      kieu: "lon",
      dau:
        luatChung("linh-sung") +
        khoi(
          "Kinh nghiệm khi cho ăn",
          danhSach([
            `Thảo dược Phàm phẩm ${PET_RULES.herbExp} điểm, mỗi phẩm cao hơn gấp đôi, cùng hệ với linh sủng thì nhân ${so(PET_RULES.sameElement)}`,
            `Con trùng Phàm phẩm ${PET_RULES.spareExp} điểm, mỗi phẩm cao hơn gấp ba`,
            `Mỗi điểm tốn ${PET_RULES.stonesPerExp} linh thạch. Lên cấp L+1 cần ${PET_RULES.levelExp} nhân L điểm`,
            `Mỗi cấp cú vồ mạnh thêm ${pct(PET_RULES.perLevel)}`,
          ]),
        ),
      the: sung,
      loc: [heCo(sung)],
    },
    {
      id: "luyendan",
      nhom: tu,
      ten: "Luyện đan",
      mota: "Đan phương, thảo dược, đan lô",
      hinh: hinhDan("tu-khi-dan", 2),
      kieu: "luoi",
      dau:
        luatChung("luyen-dan") +
        `<p>Tỉ lệ thành công bằng tỉ lệ gốc, cộng ${pct(ALCHEMY_RULES.perLevel)} cho mỗi cấp Đan thuật cao hơn cấp đan phương, cộng phần của đan lô; thấp nhất ${pct(ALCHEMY_RULES.minChance)}, cao nhất ${pct(ALCHEMY_RULES.maxChance)}.</p>`,
      the: [...RECIPES.map(theDan), ...HERBS.map(theCay), ...FURNACES.map(theLo)],
      loc: [chon("loai", "Loại", { ...LOAI_DAN, cay: "Thảo dược", lo: "Đan lô" })],
    },
  ];
}
