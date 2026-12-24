import { GAME_DATA, type ItemView, QUALITIES } from "@tt/shared";
import { useState } from "react";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemCell } from "../components/ui/ItemCell.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { QualityBadge } from "../components/ui/QualityBadge.tsx";

/** Túi đầy giả lập: hàng đầu mỗi phẩm một món, còn lại toàn đồ phẩm cao để thử độ mượt. */
const SAMPLE_BAG = Array.from({ length: 60 }, (_, i) => {
  const t = GAME_DATA.gearTemplates[(i * 5) % GAME_DATA.gearTemplates.length];
  const q = QUALITIES[i < QUALITIES.length ? i : 3 + (i % 4)];
  return {
    id: `mau-${i}`,
    templateId: t?.id,
    slot: t?.slot,
    quality: q?.id,
    itemLevel: 1,
    enhanceLevel: i % 6 === 5 ? 7 : 0,
    locked: i % 9 === 4,
    equippedBy: null,
    main: [],
    affixes: [],
  } as unknown as ItemView;
});

/** Trang xem thử UI kit, chỉ để phát triển: /dev/ui */
export function DevUiPage() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4 p-5">
      <h1 className="m-0 text-3xl text-gold">UI kit</h1>
      <Card>
        <h2 className="m-0 mb-2 text-xl text-muted">Phẩm chất</h2>
        <div className="flex flex-wrap gap-2">
          {QUALITIES.map((q) => (
            <QualityBadge key={q.id} quality={q.id} />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {SAMPLE_BAG.map((it) => (
            <ItemCell key={it.id} item={it} large onClick={() => undefined} />
          ))}
        </div>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="m-0 text-xl text-muted">Thanh tiến độ</h2>
        <ProgressBar value={0.72} label="Tu vi" />
        <ProgressBar value={0.4} label="Linh khí" color="var(--color-qi)" />
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="m-0 text-xl text-muted">Nút</h2>
        <Button variant="primary">Vào trận</Button>
        <Button variant="gold">Đột phá</Button>
        <Button onClick={() => setOpen(true)}>Mở hộp thoại</Button>
      </Card>
      <Modal open={open} title="Đột phá thành công" onClose={() => setOpen(false)}>
        Trúc Cơ · Trung kỳ. Chiến lực tăng thêm 1.240.
      </Modal>
    </div>
  );
}
