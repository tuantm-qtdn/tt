import type { ProcAct, ProcWhen, TechniqueProc } from "@tt/shared";

const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

function whenText(w: ProcWhen): string {
  switch (w.on) {
    case "every":
      return `Mỗi ${w.sec} giây`;
    case "hurt":
      return `Khi trúng đòn (hồi ${w.sec} giây)`;
    case "low":
      return `Khi máu dưới ${Math.round(w.below * 100)}% (hồi ${w.sec} giây)`;
    case "move":
      return `Đi liên tục ${num(w.sec)} giây`;
    case "kills":
      return `Mỗi ${w.count} yêu thú diệt được`;
    case "levelUp":
      return "Mỗi lần lên cấp trong trận";
  }
}

function actText(a: ProcAct): string {
  switch (a.do) {
    case "blast":
    case "strike": {
      const parts = [
        a.damage > 0 ? `gây ${num(a.damage * 100)}% công` : "",
        a.slowPct > 0 ? `làm chậm ${a.slowPct}%` : "",
        a.do === "blast" && a.stunSec > 0 ? `choáng ${num(a.stunSec)} giây` : "",
      ].filter(Boolean);
      const where = a.do === "blast" ? "quanh người" : `giáng xuống ${a.count} chỗ`;
      return `${where} ${parts.join(", ")}`;
    }
    case "rush":
      return `lao ${a.count} đường xuyên bầy, gây ${num(a.damage * 100)}% công`;
    case "pool":
      return [
        `tạo một vùng ${num(a.sec)} giây, mỗi giây gây ${num(a.damage * 200)}% công`,
        a.slowPct > 0 ? `làm chậm ${a.slowPct}%` : "",
        a.pull > 0 ? "hút yêu thú vào giữa" : "",
      ]
        .filter(Boolean)
        .join(", ");
    case "shove":
      return "đẩy lùi yêu thú quanh người";
    case "heal":
      return `hồi ${num(a.pct)}% sinh lực`;
    case "shield":
      return `khiên ${num(a.pct)}% sinh lực trong ${num(a.sec)} giây`;
    case "haste":
      return `tốc độ +${num(a.pct)}% trong ${num(a.sec)} giây`;
    case "might":
      return `sát thương +${num(a.pct)}% trong ${num(a.sec)} giây`;
    case "magnet":
      return "hút linh khí quanh người";
    case "dash":
      return "lướt đi theo hướng đang chạy, thoát đòn trong chốc lát";
  }
}

/** Công pháp hoặc hiệu ứng bộ tự kích hoạt: khi nào, làm gì. */
export const procText = (p: Pick<TechniqueProc, "when" | "acts">): string =>
  `${whenText(p.when)}: ${p.acts.map(actText).join("; ")}`;
