import { type ComponentType, lazy } from "react";
import { LoadFailed } from "../components/ui/LoadFailed.tsx";

const loaders: (() => Promise<unknown>)[] = [];

/**
 * Trang tải riêng khi cần, để lần mở game đầu tiên nhẹ hơn. Không tải được (mất mạng, hoặc máy chủ vừa
 * lên bản mới nên file cũ không còn) thì hiện nút tải lại thay vì trắng màn.
 */
export function lazyPage<P extends object = object>(
  load: () => Promise<ComponentType<P>>,
  prefetch = true,
) {
  if (prefetch) loaders.push(load);
  return lazy(() =>
    load().then(
      (page) => ({ default: page }),
      () => ({ default: LoadFailed as ComponentType<P> }),
    ),
  );
}

/** Tải sẵn các trang lúc rảnh, để bấm vào là mở ngay. */
export function prefetchPages(): () => void {
  const t = setTimeout(() => {
    for (const load of loaders.splice(0)) load().catch(() => undefined);
  }, 2500);
  return () => clearTimeout(t);
}
