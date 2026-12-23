import * as Phaser from "phaser";
import type { RunBridge } from "./bridge.ts";
import { RunScene, type RunSceneOptions } from "./RunScene.ts";

/** Chiều ngang mục tiêu của màn trận theo pixel game (mục 5.1). */
const TARGET_W = 360;

/** Phóng nguyên lần gần 360 px nhất để pixel luôn vuông và sắc. */
export function fitPixels(
  cssW: number,
  cssH: number,
): { zoom: number; width: number; height: number } {
  const zoom = Math.max(1, Math.round(cssW / TARGET_W));
  return { zoom, width: Math.ceil(cssW / zoom), height: Math.ceil(cssH / zoom) };
}

export function createRunGame(parent: HTMLElement, opts: RunSceneOptions, bridge: RunBridge) {
  const fit = fitPixels(parent.clientWidth, parent.clientHeight);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: fit.width,
    height: fit.height,
    zoom: fit.zoom,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: "#0e1014",
    banner: false,
    scene: new RunScene(opts, bridge),
    fps: { target: 60 },
  });

  const ro = new ResizeObserver(() => {
    const f = fitPixels(parent.clientWidth, parent.clientHeight);
    game.scale.resize(f.width, f.height);
    // Gọi sau resize: cỡ CSS của canvas chỉ được tính lại ở đây, gọi trước thì hình chậm một nhịp.
    game.scale.setZoom(f.zoom);
  });
  ro.observe(parent);

  // Ẩn tab thì tự dừng (mục 2.8); quay lại thì để người chơi bấm tiếp tục.
  const onVisibility = () => {
    if (document.hidden) bridge.commands?.pause();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    ro.disconnect();
    game.destroy(true);
  };
}
