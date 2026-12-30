import { FX_MANIFEST } from "@tt/shared";
import { useEffect, useRef, useState } from "react";

const CELL = 128;
const COLS = 3;

/** Trang xem thử hiệu ứng đã bake, chạy trong Phaser: /dev/fx. Bấm vào ô để phát lại. */
export function DevFxPage() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Đang tải Phaser…");

  useEffect(() => {
    let game: { destroy(removeCanvas: boolean): void } | undefined;
    let cancelled = false;

    void import("phaser").then((Phaser) => {
      if (cancelled || !host.current) return;
      const rows = Math.ceil(FX_MANIFEST.length / COLS);

      class FxScene extends Phaser.Scene {
        preload() {
          for (const e of FX_MANIFEST)
            this.load.aseprite(e.key, `/fx/${e.key}.webp`, `/fx/${e.key}.json`);
        }
        create() {
          FX_MANIFEST.forEach((e, i) => {
            const cx = (i % COLS) * CELL + CELL / 2;
            const cy = Math.floor(i / COLS) * CELL + CELL / 2;
            this.anims.createFromAseprite(e.key);
            const sprite = this.add.sprite(cx, cy - 8, e.key);
            // Phóng to theo bội số nguyên để pixel không nhòe; hiệu ứng lớn hơn ô thì thu nhỏ.
            const fit = Math.min((CELL - 24) / sprite.width, (CELL - 24) / sprite.height);
            sprite.setScale(fit >= 1 ? Math.floor(fit) : fit);
            sprite.play({ key: e.key, repeat: -1, repeatDelay: 300 });
            sprite
              .setInteractive()
              .on("pointerdown", () => sprite.play({ key: e.key, repeat: -1, repeatDelay: 300 }));
            this.add
              .text(cx, cy + CELL / 2 - 14, e.key, {
                fontFamily: "VT323",
                fontSize: "16px",
                color: "#a3a7ae",
              })
              .setOrigin(0.5);
          });
          setStatus(`${FX_MANIFEST.length} hiệu ứng`);
        }
      }

      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: host.current,
        width: COLS * CELL,
        height: rows * CELL,
        pixelArt: true,
        backgroundColor: "#0e1014",
        scene: FxScene,
        banner: false,
      });
    });

    return () => {
      cancelled = true;
      game?.destroy(true);
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 p-5">
      <h1 className="m-0 text-3xl text-gold">Hiệu ứng</h1>
      <p className="m-0 text-muted">{status}</p>
      <div ref={host} className="px-frame self-center" />
    </div>
  );
}
