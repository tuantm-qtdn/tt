/**
 * Dựng cẩm nang game thành một trang web: số liệu, câu chữ và hình đều lấy thẳng từ code game, nên
 * game đổi gì chỉ cần chạy lại rồi đăng đè lên artifact cũ.
 *
 *   pnpm cam-nang <thư mục ra>
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GEAR_STAT_INFO,
  ITEM_LEVEL_GROWTH,
  ITEM_LEVEL_PCT_GROWTH,
  OUTFITS,
  QUALITIES,
  ZONE_LADDER,
  dropLevelRange,
  DIFFICULTIES,
} from "@tt/shared";
import { cssLuoi, hinhBuBe, hinhTran, type Muc, type The } from "./html.ts";
import { chepHinh, cssFx, datMaBo, ghepFx } from "./hinh.ts";
import { mucChung } from "./nhan-vat.ts";
import { mucSucManh } from "./suc-manh.ts";
import { HE_SO_DO_KHO, mucTheGioi } from "./the-gioi.ts";

const O_DAY = dirname(fileURLToPath(import.meta.url));
const GOC = join(O_DAY, "../../../..");
const ra = resolve(process.argv[2] ?? join(GOC, "dist/cam-nang"));
const hinh = join(ra, "hinh");
const duLieu = join(ra, "du-lieu");
rmSync(hinh, { recursive: true, force: true });
rmSync(duLieu, { recursive: true, force: true });
mkdirSync(duLieu, { recursive: true });

datMaBo(OUTFITS.map((o) => o.id));
chepHinh(hinh);
await ghepFx(hinh);

// Các mục dùng hình hiệu ứng đã ghép, nên dựng sau.
const chung = mucChung();
const THU_TU = ["Bắt đầu", "Thế giới", "Trang bị", "Tu luyện", "Nhân vật", "Tra cứu"];
const muc: Muc[] = [
  ...chung.dau,
  ...mucTheGioi(),
  ...mucSucManh(),
  ...chung.nhanVat,
  chung.hieuUng,
].sort((a, b) => THU_TU.indexOf(a.nhom) - THU_TU.indexOf(b.nhom));

/** JSON có mỗi thẻ một dòng, để so hai lần dựng thấy ngay thẻ nào đổi. */
const ghiDong = (file: string, dau: object, the: readonly object[]) => {
  const mo = JSON.stringify(dau).slice(0, -1);
  writeFileSync(
    join(duLieu, file),
    `${mo},"the":[\n${the.map((t) => JSON.stringify(t)).join(",\n")}\n]}\n`,
  );
};
for (const m of muc) {
  const ma = new Set<string>();
  for (const t of m.the ?? []) {
    if (ma.has(t.id)) throw new Error(`mục ${m.id} có hai thẻ "${t.id}"`);
    ma.add(t.id);
  }
  ghiDong(
    `${m.id}.json`,
    { dau: m.dau ?? "", kieu: m.kieu ?? "", dieuKhien: m.dieuKhien ?? "", loc: m.loc ?? [] },
    m.the ?? [],
  );
}

// Lối dẫn chéo nào trỏ tới thẻ không có thì báo ngay lúc dựng.
const co = new Set(muc.flatMap((m) => (m.the ?? []).map((t) => `${m.id}-${t.id}`)));
const moiHtml = muc.map((m) => (m.dau ?? "") + (m.the ?? []).map((t: The) => t.html).join(""));
for (const h of moiHtml) for (const [, id] of h.matchAll(/ id="([^"]+)"/g)) co.add(id ?? "");
const hong = moiHtml.flatMap((h) =>
  [...h.matchAll(/href="#([^"]+)"/g)].map((x) => x[1] ?? "").filter((x) => !co.has(x)),
);
if (hong.length) throw new Error(`lối dẫn hỏng: ${[...new Set(hong)].join(", ")}`);

const tim = muc.flatMap((m) =>
  m.id === "hieuung"
    ? []
    : (m.the ?? []).map((t) => ({ m: m.id, i: t.id, t: t.ten, p: t.phu, h: t.hinh })),
);
ghiDong("tim.json", { kieu: "tim" }, tim);

const git = (...a: string[]) => execFileSync("git", a, { cwd: GOC, encoding: "utf8" }).trim();
const [nam, thang, ngay] = git(
  "log",
  "-1",
  "--format=%cs",
  "--",
  "packages/shared/src",
  "apps/web/src",
).split("-");
const tranCap = Math.max(
  ...DIFFICULTIES.map(
    (d) => dropLevelRange(ZONE_LADDER.at(-1)?.tier ?? 1, d.rules.itemLevelBonus ?? 0).max,
  ),
);
const cauHinh = {
  muc: muc.map((m) => ({ id: m.id, nhom: m.nhom, ten: m.ten })),
  doKho: HE_SO_DO_KHO,
  pham: QUALITIES.map((q) => ({ ten: q.name, mau: q.color, nhan: q.statMultiplier })),
  chiSo: GEAR_STAT_INFO,
  capDo: { nhan: ITEM_LEVEL_GROWTH, cong: ITEM_LEVEL_PCT_GROWTH, max: tranCap },
};

const nhomMuc = THU_TU.map((nhom) => ({ nhom, muc: muc.filter((m) => m.nhom === nhom) }));
const dem = (m: Muc) => (m.the?.length ? `<b class="dem">${m.the.length}</b>` : "");
const mucLuc = nhomMuc
  .map(
    (g) =>
      `<div class="nhom"><h2>${g.nhom}</h2><div class="o-muc">${g.muc
        .map(
          (m) =>
            `<a href="#${m.id}"><span class="om-h">${m.hinh}</span><span class="om-c"><span class="om-t">${m.ten}${dem(m)}</span><span class="om-m">${m.mota}</span></span></a>`,
        )
        .join("")}</div></div>`,
  )
  .join("\n");
const thanhBen = nhomMuc
  .map(
    (g) =>
      `<p>${g.nhom}</p>${g.muc.map((m) => `<a href="#${m.id}" data-muc="${m.id}">${m.ten}</a>`).join("")}`,
  )
  .join("\n");
const bia = `<div class="bia" aria-hidden="true"><div class="bia-boss">${[
  "hon-don-ma-than",
  "kim-long",
  "phuong-hoang",
]
  .map((k) => hinhTran(k, 4))
  .join(
    "",
  )}</div><div class="bia-ta"><img src="hinh/phap-tuong-tinh-long.webp" alt="">${hinhBuBe("doll-kiem-tu-tinh-ha-tinh-ha", 2)}</div></div>`;

const doc = (f: string) => readFileSync(join(O_DAY, "trang", f), "utf8");
const thay: Readonly<Record<string, string>> = {
  CSS: `${doc("cam-nang.css")}\n${cssLuoi()}\n${cssFx}`,
  JS: doc("cam-nang.js"),
  CAU_HINH: JSON.stringify(cauHinh).replace(/</g, "\\u003c"),
  MUC_LUC: mucLuc,
  THANH_BEN: thanhBen,
  BIA: bia,
  NGAY: `${ngay}/${thang}/${nam}`,
};
writeFileSync(
  join(ra, "index.html"),
  doc("trang.html").replace(/(?:\/\*|")?\{\{(\w+)\}\}(?:\*\/|")?/g, (_, k: string) => {
    const v = thay[k];
    if (v === undefined) throw new Error(`trang.html có chỗ trống lạ: ${k}`);
    return v;
  }),
);

// Chỉ giữ hình mà trang thật sự dùng.
const chuTrang = [join(ra, "index.html"), ...readdirSync(duLieu).map((f) => join(duLieu, f))].map(
  (f) => readFileSync(f, "utf8"),
);
const dung = new Set(
  chuTrang.flatMap((t) => [...t.matchAll(/hinh\/([\w-]+\.(?:png|webp))/g)].map((m) => m[1])),
);
for (const f of readdirSync(hinh)) if (!dung.has(f)) rmSync(join(hinh, f));
for (const f of dung) if (f && !existsSync(join(hinh, f))) throw new Error(`thiếu hình ${f}`);

console.log(`${muc.length} mục, ${tim.length} thẻ tra cứu, ghi vào ${ra}`);
