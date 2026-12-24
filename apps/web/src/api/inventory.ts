import type { ItemView } from "@tt/shared";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api } from "./client.ts";

interface Bag {
  readonly items: ItemView[] | null;
  readonly error: string | null;
}

const EMPTY: Bag = { items: null, error: null };

/** Một bản túi đồ cho mọi màn, để chấm đỏ ở thanh dưới khớp với màn đang mở. */
let bag = EMPTY;
let latest = 0;
let loading = false;
const listeners = new Set<() => void>();

const publish = (next: Bag) => {
  bag = next;
  for (const f of listeners) f();
};

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

/** Tải lại túi đồ. Nhiều lần tải chồng nhau thì chỉ lần gọi sau cùng được dùng. */
export async function loadInventory(): Promise<void> {
  const mine = ++latest;
  loading = true;
  try {
    const items = await api<ItemView[]>("GET", "/inventory");
    if (mine === latest) publish({ items, error: null });
  } catch (e) {
    if (mine === latest)
      publish({ items: bag.items, error: e instanceof Error ? e.message : String(e) });
  }
  if (mine === latest) loading = false;
}

/** Thay túi đồ bằng bản server vừa trả; lần tải đang dở thì bỏ. */
export function setInventory(items: ItemView[]): void {
  latest++;
  loading = false;
  publish({ items, error: null });
}

const fits = new WeakSet<object>();
/** Bản hồ sơ này đến từ một lệnh không đổi túi đồ, hoặc đã kèm túi mới: khỏi tải lại túi. */
export const bagStillFits = (player: object): void => void fits.add(player);
export const needsBag = (player: object): boolean => !fits.has(player);

/** Bỏ túi đồ đang giữ, kể cả lần tải còn dở, khi rời khung chính (vào trận, đổi tài khoản). */
export function clearInventory(): void {
  latest++;
  loading = false;
  publish(EMPTY);
}

/**
 * Túi đồ (GET /inventory), gồm cả đồ đang mặc. `items` là null khi chưa tải xong. Thanh dưới tải lại
 * mỗi khi hồ sơ đổi, nên mở màn khác không cần tải nữa.
 */
export function useInventory() {
  const { items, error } = useSyncExternalStore(subscribe, () => bag);
  const load = useCallback(loadInventory, []);
  useEffect(() => {
    if (!bag.items && !loading) void load();
  }, [load]);
  return { items, error, load };
}
