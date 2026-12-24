import { atQuality, type Pet, type QualityId } from "@tt/shared";

const vn = (n: number) => n.toLocaleString("vi-VN");

/** Tài của linh sủng ở một phẩm, viết thành câu. */
export function petTalentText(pet: Pet, q: QualityId): string {
  const t = pet.talent;
  switch (t.kind) {
    case "magnet":
      return `Cứ ${atQuality(t.everySec, q)} giây hút hết linh khí trên đất.`;
    case "heal":
      return `Cứ ${t.everySec} giây hồi ${vn(atQuality(t.pct, q))}% sinh lực cho tu sĩ.`;
    case "nova":
      return `Cứ ${t.everySec} giây nổ một vòng lửa mạnh gấp ${vn(atQuality(t.mult, q))} cú vồ.`;
    case "stun":
      return `Mỗi cú vồ có ${atQuality(t.chance, q)}% làm choáng ${vn(t.sec)} giây, trừ boss.`;
    case "slow":
      return `Yêu thú ở gần tu sĩ đi chậm ${atQuality(t.pct, q)}%, trừ boss.`;
    case "fortune":
      return `Linh khí trong trận +${atQuality(t.growth, q)}%, linh thạch sau trận +${atQuality(t.stones, q)}%.`;
  }
}
