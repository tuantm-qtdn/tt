import { useEffect, useSyncExternalStore } from "react";

const KEY = "tt.da-xem";
const listeners = new Set<() => void>();
let seen: Readonly<Record<string, number>> | null = null;

function read(): Readonly<Record<string, number>> {
  if (seen === null) {
    try {
      seen = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
    } catch {
      seen = {};
    }
  }
  return seen ?? {};
}

function write(path: string, count: number): void {
  if ((read()[path] ?? 0) === count) return;
  seen = { ...read(), [path]: count };
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // Chế độ riêng tư chặn localStorage: chỉ nhớ trong phiên.
  }
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

/** Số trên huy hiệu: chỉ hiện khi có thêm việc mới kể từ lần cuối mở màn đó. */
export const unseen = (count: number, seenCount: number): number => (count > seenCount ? count : 0);

/** Huy hiệu của từng màn sau khi trừ những gì đã xem; đang đứng ở màn nào thì tính là đã xem. */
export function useUnseen(
  counts: Readonly<Record<string, number>>,
  pathname: string,
): Readonly<Record<string, number>> {
  const map = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    for (const [path, n] of Object.entries(counts))
      // Việc đã làm bớt thì hạ mốc, để lần sau có việc mới lại hiện.
      if (path === pathname || n < (read()[path] ?? 0)) write(path, n);
  }, [counts, pathname]);
  return Object.fromEntries(
    Object.entries(counts).map(([path, n]) => [
      path,
      path === pathname ? 0 : unseen(n, map[path] ?? 0),
    ]),
  );
}
