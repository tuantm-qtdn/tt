import type { ItemView } from "@tt/shared";
import { useCallback, useEffect, useState } from "react";
import { api } from "./client.ts";

/** Túi đồ (GET /inventory), gồm cả đồ đang mặc. `items` là null khi chưa tải xong. */
export function useInventory() {
  const [items, setItems] = useState<ItemView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setItems(await api<ItemView[]>("GET", "/inventory"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { items, error, load };
}
