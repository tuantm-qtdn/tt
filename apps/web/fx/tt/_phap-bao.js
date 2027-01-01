// Vẽ đúng món pháp bảo đang mặc vào hiệu ứng, phóng to và xoay được.
import { hex, WHITE } from "pixelfx";
import { HINH } from "./_phap-bao-hinh.js";

const LUOI = new Map();
/** Phóng đôi bằng scale2x cho chéo bớt răng cưa; ô trống là 0. */
function luoi(id) {
  let g = LUOI.get(id);
  if (g) return g;
  const { mau, hang } = HINH[id];
  const C = Object.fromEntries(Object.entries(mau).map(([k, v]) => [k, hex(v)]));
  const at = (x, y) => C[hang[y]?.[x]] ?? 0;
  g = new Array(64 * 64).fill(0);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const [e, b, d, f, h] = [at(x, y), at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)];
      const ro = b !== h && d !== f;
      const o = [
        ro && d === b ? d : e,
        ro && b === f ? f : e,
        ro && d === h ? d : e,
        ro && h === f ? f : e,
      ];
      o.forEach((c, i) => {
        g[(y * 2 + (i >> 1)) * 64 + x * 2 + (i & 1)] = c;
      });
    }
  LUOI.set(id, g);
  return g;
}

/** Vẽ món `id`, tâm (x, y), cạnh `co` điểm ảnh, xoay `goc`, độ mờ `a`; `trang` làm lóe trắng cả món. */
export function bao(p, id, x, y, co, { goc = 0, a = 1, trang = false } = {}) {
  if (co < 2 || a <= 0.02) return;
  const g = luoi(id);
  const [c, s] = [Math.cos(goc), Math.sin(goc)];
  const r = Math.ceil(co * (goc ? 0.72 : 0.5));
  for (let j = -r; j < r; j++)
    for (let i = -r; i < r; i++) {
      const u = Math.floor((((i + 0.5) * c + (j + 0.5) * s) / co + 0.5) * 64);
      const v = Math.floor((((j + 0.5) * c - (i + 0.5) * s) / co + 0.5) * 64);
      if (u < 0 || v < 0 || u > 63 || v > 63) continue;
      const m = g[v * 64 + u];
      if (m) p.blend(Math.round(x) + i, Math.round(y) + j, trang ? WHITE : m, a);
    }
}
