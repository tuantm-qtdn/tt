const $ = (id) => document.getElementById(id);
const CH = JSON.parse($("cau-hinh").textContent);
const MOI_LUOT = 40;
const kho = new Map();
/** Lựa chọn của người đọc: bộ lọc theo mục, và ba ô chỉnh số dùng chung. */
const chon = { loc: {}, doKho: 0, pham: 0, capDo: 1 };
let dangMo = null;
let quanSat = null;

const tai = (ten) => {
  if (!kho.has(ten)) {
    const viec = fetch(`du-lieu/${ten}.json`).then((r) => {
      if (!r.ok) throw new Error(`${ten}: ${r.status}`);
      return r.json();
    });
    viec.catch(() => kho.delete(ten));
    kho.set(ten, viec);
  }
  return kho.get(ten);
};
const tao = (the, lop, chu) => {
  const e = document.createElement(the);
  if (lop) e.className = lop;
  if (chu !== undefined) e.textContent = chu;
  return e;
};
const so = (v, le = 0) => v.toLocaleString("vi-VN", { maximumFractionDigits: le });
/** Máu boss giới cao lên tới hàng nghìn tỷ, viết đủ chữ số thì không đọc nổi. */
const lon = (v) => (v >= 1e9 ? `${so(v / 1e9, 2)} tỷ` : so(Math.round(v)));
const khongDau = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

/** Điền các số phụ thuộc độ khó, cấp đồ, phẩm đang chọn. */
function dien(goc, the) {
  const k = CH.doKho[chon.doKho];
  for (const loai of ["hp", "dmg", "spd"])
    for (const e of goc.querySelectorAll(`[data-${loai}]`))
      e.textContent = lon(Number(e.dataset[loai]) * k[loai]);
  for (const e of goc.querySelectorAll("[data-cg]"))
    e.textContent = e.dataset.cg.split("|")[chon.doKho];
  for (const e of goc.querySelectorAll("[data-cs]")) {
    const cs = e.dataset.cs;
    const phang = cs === "atk" || cs === "hp" || cs === "def";
    const tang = phang ? CH.capDo.nhan ** chon.capDo : 1 + CH.capDo.cong * chon.capDo;
    const v = Number(e.dataset.v) * CH.pham[Number(e.dataset.p)].nhan * tang;
    e.textContent = `${CH.chiSo[cs].name} +${so(v, 1)}${CH.chiSo[cs].pct ? "%" : ""}`;
  }
  const dong = goc.querySelector("[data-dong]");
  if (dong && the?.pham) {
    dong.replaceChildren(...the.pham[chon.pham].map((d) => tao("li", "", d)));
    const ten = goc.querySelector("[data-tenpham]");
    ten.textContent = CH.pham[chon.pham].ten;
    ten.style.color = CH.pham[chon.pham].mau;
  }
}

function veThe(muc, t, hang) {
  const e = tao(hang ? "details" : "article", hang ? "" : "the");
  e.id = `${muc}-${t.id}`;
  const dau = tao(hang ? "summary" : "header");
  // `hinh`, `nhan`, `html` do script dựng trang ghi ra và đã thoát ký tự ở đó.
  if (t.hinh) dau.insertAdjacentHTML("beforeend", t.hinh);
  const chu = tao("div");
  chu.append(tao("h3", "", t.ten));
  if (t.nhan) {
    const n = tao("div", "nhans");
    n.innerHTML = t.nhan;
    chu.append(n);
  }
  dau.append(chu);
  e.append(dau);
  const than = hang ? tao("div") : e;
  const ve = () => {
    than.insertAdjacentHTML("beforeend", t.html);
    dien(e, t);
  };
  if (hang) {
    e.append(than);
    // Phần thân chỉ dựng khi mở, để danh sách dài vẫn nhẹ.
    e.addEventListener("toggle", () => e.open && !than.firstChild && ve());
  } else ve();
  return e;
}

function oChon(ten, id, lua, giaTri, doi) {
  const l = tao("label", "", ten);
  const s = tao("select");
  s.id = id;
  for (const x of lua) {
    const o = tao("option", "", x.t);
    o.value = x.v;
    s.append(o);
  }
  s.value = giaTri;
  s.addEventListener("change", () => doi(s.value));
  l.append(s);
  return l;
}

async function moMuc(id, the) {
  const khung = $("trang-muc");
  const muc = CH.muc.find((m) => m.id === id);
  let d;
  try {
    d = await tai(id);
  } catch {
    khung.replaceChildren(tao("p", "", "Không tải được mục này. Kiểm tra mạng rồi mở lại."));
    return;
  }
  // Chữ chưa tải xong thì chiều cao thẻ còn đổi, cuộn tới nơi sẽ lệch.
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  if (dangMo !== id) return;
  const loc = (chon.loc[id] ??= {});
  const dich = the ? d.the.find((t) => t.id === the) : null;
  // Đi theo lối dẫn tới một thẻ đang bị lọc thì bỏ lọc để thấy nó.
  if (dich && !hop(dich, loc)) for (const k of Object.keys(loc)) loc[k] = "";

  const ten = tao("h1", "", muc.ten);
  const dau = tao("div", "dau-muc");
  dau.innerHTML = d.dau;
  dien(dau);
  const thanh = tao("div", "loc");
  const soThe = tao("p", "so-the");
  soThe.setAttribute("aria-live", "polite");
  const ds = tao("div", d.kieu);
  const moc = tao("div");
  khung.replaceChildren(ten, ...(d.dau ? [dau] : []));
  if (d.the.length === 0) return;

  const hang = d.kieu === "hang";
  let con = [];
  const them = (n) => {
    ds.append(...con.splice(0, n).map((t) => veThe(id, t, hang)));
    moc.hidden = con.length === 0;
  };
  const ve = () => {
    con = d.the.filter((t) => hop(t, loc));
    soThe.textContent =
      con.length === d.the.length
        ? `${d.the.length} thẻ`
        : con.length
          ? `${con.length} trên ${d.the.length} thẻ`
          : "Không có thẻ nào khớp. Bỏ bớt bộ lọc để xem thêm.";
    ds.replaceChildren();
    them(MOI_LUOT);
  };
  const tinhLai = () => {
    dien(dau);
    for (const e of ds.children) {
      const t = d.the.find((x) => `${id}-${x.id}` === e.id);
      if (t) dien(e, t);
    }
  };
  for (const l of d.loc)
    thanh.append(
      oChon(
        l.ten,
        `loc-${id}-${l.id}`,
        [{ v: "", t: "Tất cả" }, ...l.lua],
        loc[l.id] ?? "",
        (v) => {
          loc[l.id] = v;
          ve();
        },
      ),
    );
  if (d.dieuKhien === "do-kho")
    thanh.append(
      oChon(
        "Xem số ở độ khó",
        "chon-do-kho",
        CH.doKho.map((k, i) => ({ v: String(i), t: k.ten })),
        String(chon.doKho),
        (v) => {
          chon.doKho = Number(v);
          tinhLai();
        },
      ),
    );
  if (d.dieuKhien === "pham")
    thanh.append(
      oChon(
        "Xem số ở phẩm",
        "chon-pham",
        CH.pham.map((k, i) => ({ v: String(i), t: k.ten })),
        String(chon.pham),
        (v) => {
          chon.pham = Number(v);
          tinhLai();
        },
      ),
    );
  if (d.dieuKhien === "do") {
    const l = tao("label", "keo");
    const o = tao("output", "", String(chon.capDo));
    const c = tao("span", "", "Cấp đồ ");
    c.append(o);
    const r = tao("input");
    r.type = "range";
    r.id = "chon-cap-do";
    r.min = "1";
    r.max = String(CH.capDo.max);
    r.value = String(chon.capDo);
    r.addEventListener("input", () => {
      chon.capDo = Number(r.value);
      o.textContent = r.value;
      tinhLai();
    });
    l.append(c, r);
    thanh.append(l);
  }
  if (thanh.firstChild) khung.append(thanh);
  khung.append(soThe, ds, moc);
  ve();
  quanSat = new IntersectionObserver((x) => x.some((e) => e.isIntersecting) && them(MOI_LUOT), {
    rootMargin: "600px",
  });
  quanSat.observe(moc);

  if (dich) {
    const vt = con.indexOf(dich);
    if (vt >= 0) them(vt + MOI_LUOT);
    toi(`${id}-${the}`);
  }
}
/** Cuộn tới thẻ và làm nổi nó. */
function toi(id) {
  const e = $(id);
  if (!e) return;
  if (e.tagName === "DETAILS") e.open = true;
  for (const c of document.querySelectorAll(".dich")) c.classList.remove("dich");
  e.classList.add("dich");
  requestAnimationFrame(() => e.scrollIntoView({ block: "start" }));
}
const hop = (t, loc) =>
  Object.entries(loc).every(([k, v]) => {
    if (!v) return true;
    const x = t.loc[k];
    return Array.isArray(x) ? x.includes(v) : x === v;
  });

async function dinhTuyen() {
  const h = location.hash.slice(1);
  const cat = h.indexOf("-");
  const ma = cat < 0 ? h : h.slice(0, cat);
  const the = cat < 0 ? "" : h.slice(cat + 1);
  const muc = CH.muc.find((m) => m.id === ma);
  $("ket-qua").hidden = true;
  $("o-tim").value = "";
  moBen(false);
  for (const a of document.querySelectorAll("#ben a")) {
    if (a.dataset.muc === muc?.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  quanSat?.disconnect();
  $("trang-dau").hidden = !!muc;
  $("trang-muc").hidden = !muc;
  dangMo = muc?.id ?? null;
  window.scrollTo(0, 0);
  if (!muc) {
    $("trang-muc").replaceChildren();
    return;
  }
  await moMuc(muc.id, the);
  // Vài lối dẫn trỏ tới khung nằm trong phần đầu mục, không phải một thẻ.
  if (the && !document.querySelector(".dich")) toi(h);
}

const oTim = $("o-tim");
const kq = $("ket-qua");
let luotTim = 0;
async function tim() {
  const luot = ++luotTim;
  const tu = khongDau(oTim.value.trim());
  if (!tu) {
    kq.hidden = true;
    return;
  }
  let d;
  try {
    d = await tai("tim");
  } catch {
    kq.replaceChildren(tao("p", "", "Không tải được danh sách tìm kiếm."));
    kq.hidden = false;
    return;
  }
  if (luot !== luotTim) return;
  const khop = [];
  for (const x of d.the) {
    x.k ??= khongDau(x.t);
    x.kp ??= khongDau(x.p);
    const vt = x.k.indexOf(tu);
    const diem =
      vt === 0
        ? 0
        : vt > 0
          ? 1
          : tu.split(/\s+/).every((w) => `${x.k} ${x.kp}`.includes(w))
            ? 2
            : -1;
    if (diem >= 0) khop.push({ x, diem });
  }
  khop.sort((a, b) => a.diem - b.diem);
  const ra = khop.slice(0, 30).map(({ x }) => {
    const a = tao("a");
    a.href = `#${x.m}-${x.i}`;
    const h = tao("span");
    h.innerHTML = x.h;
    const c = tao("span");
    c.append(tao("span", "v", x.t), tao("br"), tao("span", "mo", x.p));
    a.append(h, c);
    return a;
  });
  kq.replaceChildren(...(ra.length ? ra : [tao("p", "", "Không thấy gì khớp.")]));
  kq.hidden = false;
}
oTim.addEventListener("input", tim);
oTim.addEventListener("focus", tim);
oTim.addEventListener("keydown", (e) => {
  if (e.key === "Enter") kq.querySelector("a")?.click();
  if (e.key === "Escape") kq.hidden = true;
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".tim")) kq.hidden = true;
  // Bấm lại đúng lối dẫn đang mở thì hash không đổi, phải tự dẫn tới.
  const a = e.target.closest('a[href^="#"]');
  if (a && a.hash === location.hash) dinhTuyen();
});

const nutMuc = $("mo-muc");
function moBen(mo) {
  $("ben").classList.toggle("mo-ra", mo);
  nutMuc.setAttribute("aria-expanded", String(mo));
}
nutMuc.addEventListener("click", () => moBen(!$("ben").classList.contains("mo-ra")));
window.addEventListener("hashchange", dinhTuyen);

const bat = (luu) => {
  if (luu?.chon) Object.assign(chon, luu.chon);
  dinhTuyen();
};
window.claude?.hot?.snapshot?.(() => ({ chon }));
if (window.claude?.hot?.ready) window.claude.hot.ready(bat);
else bat(null);
