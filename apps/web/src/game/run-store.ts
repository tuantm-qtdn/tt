import { LOG_VERSION } from "./sim/log-version.ts";
import type { RunLog } from "./sim/replay.ts";

/** Nhật ký trận đang chơi trong IndexedDB. Chỉ giữ một trận, vì server chỉ cho một trận active. */
const DB = "tu-tien";
const STORE = "run";
const KEY = "current";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("không mở được IndexedDB"));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("lỗi IndexedDB"));
    });
  } finally {
    db.close();
  }
}

export async function loadRunLog(): Promise<RunLog | null> {
  try {
    const log = (await run("readonly", (s) => s.get(KEY))) as RunLog | undefined;
    return log?.v === LOG_VERSION ? log : null;
  } catch {
    return null;
  }
}

export async function saveRunLog(log: RunLog): Promise<void> {
  try {
    await run("readwrite", (s) => s.put(structuredClone(log), KEY));
  } catch {
    // Trình duyệt chặn IndexedDB (vd chế độ riêng tư): vẫn chơi được, chỉ không khôi phục.
  }
}

export async function clearRunLog(): Promise<void> {
  try {
    await run("readwrite", (s) => s.delete(KEY));
  } catch {
    /* như trên */
  }
}
