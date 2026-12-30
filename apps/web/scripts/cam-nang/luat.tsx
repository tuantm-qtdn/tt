import { renderToStaticMarkup } from "react-dom/server";
import { GUIDE } from "../../src/pages/huong-dan-noi-dung.tsx";

/** Lớp Tailwind nào còn ý nghĩa ngoài game thì đổi sang lớp của cẩm nang, còn lại bỏ. */
function doiLop(lop: string): string {
  const co = lop.split(/\s+/);
  const ra = [
    co.includes("text-gold") ? "v" : "",
    co.includes("text-muted") ? "mo" : "",
    co.includes("block") ? "kh" : "",
    co.includes("px-frame") ? "o-luat" : "",
    co.includes("list-none") ? "tron" : "",
  ].filter(Boolean);
  return ra.length ? ` class="${ra.join(" ")}"` : "";
}

/** Lời hướng dẫn đang có trong game, giữ nguyên câu chữ để hai nơi không nói khác nhau. */
export function luat(id: string): string {
  const s = GUIDE.find((x) => x.id === id);
  if (!s) throw new RangeError(`hướng dẫn trong game không có mục "${id}"`);
  return renderToStaticMarkup(<s.body />)
    .replace(/ class="([^"]*)"/g, (_, l: string) => doiLop(l))
    .replace(/url\([^)]*sprites\/([\w-]+\.(?:png|webp))[^)]*\)/g, "url(hinh/$1)")
    .replace(/ \(0\/\d+\)/g, "");
}
export const luatChung = (id: string): string =>
  `<details class="luat"><summary>Luật chung</summary><div class="luat-n">${luat(id)}</div></details>`;
