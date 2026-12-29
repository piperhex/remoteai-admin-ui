import { useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ApiClient } from "../types";
import { AdminUpdatesContext, type AdminWatch } from "./adminUpdates";

// The URL is used only for an explicit refresh or a single compatibility read
// on older servers. Reconnection and stream errors never schedule HTTP reads.
export function useAdminResource<T>(api: ApiClient, path: string, watch: AdminWatch) {
  const updates = useContext(AdminUpdatesContext);
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  const refresh = useCallback(() => refreshRef.current(), []);
  const [live, setLive] = useState(false);
  const refreshIfOffline = useCallback(() => { if (!live) void refresh(); }, [live, refresh]);

  useEffect(() => {
    let disposed = false;
    let fallbackUsed = false;
    let active: AbortController | undefined;
    setLive(false);
    setData(undefined);
    setError(false);
    setLoading(true);
    const load = async () => {
      if (disposed || active) return;
      const controller = new AbortController();
      active = controller;
      setLoading(true);
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      try {
        const value = await api<T>(path, { signal: controller.signal, cache: "no-store" });
        if (active === controller && !disposed) { setData(value); setError(false); }
      } catch {
        if (active === controller && !disposed) setError(true);
      } finally {
        window.clearTimeout(timeout);
        if (active === controller && !disposed) { active = undefined; setLoading(false); }
      }
    };
    refreshRef.current = load;
    const cancelRead = () => { active?.abort(); active = undefined; };
    const offline = () => {
      setLive(false);
      if (!fallbackUsed) { fallbackUsed = true; void load(); }
    };
    const release = updates?.subscribe<T>(watch, value => {
      cancelRead();
      fallbackUsed = true;
      setLive(true);
      setData(value);
      setError(false);
      setLoading(false);
    }, code => {
      cancelRead();
      fallbackUsed = true;
      setLive(false);
      if (code === "forbidden" || code === "unauthorized") setData(undefined);
      setError(true);
      setLoading(false);
    }, offline);
    if (!updates) offline();
    return () => {
      disposed = true;
      cancelRead();
      release?.();
    };
  }, [api, path, updates, watch]);
  return { data, loading, error, live, refresh, refreshIfOffline };
}
