import { useEffect, useReducer, useState } from "react";
import type { TrafficApi } from "../chat-traffic-types";
import type { ClickSeries, DiscoveryCounts, DiscoveryReport } from "../pages/discovery-clicks";

const REQUEST_TIMEOUT_MS = 15_000;

// Older gateways may return a successful HTML fallback. Keep incomplete responses local to this panel.
function hasClickData(data: DiscoveryReport, days: number) {
  const validPair = (value: Pick<DiscoveryCounts, "clicks" | "users">) =>
    Number.isFinite(value?.clicks) && Number.isFinite(value?.users);
  const counts = (value: DiscoveryCounts) => validPair(value) && Array.isArray(value.platforms)
    && value.platforms.every(item => typeof item?.platform === "string" && validPair(item));
  const series = (value: ClickSeries) => counts(value?.total) && Array.isArray(value.daily)
    && value.daily.length === days && value.daily.every(day => counts(day) && typeof day.date === "string");
  return series(data?.summary) && Array.isArray(data.cards)
    && data.cards.every(item => typeof item?.card === "string" && series(item));
}

export function useDiscoveryClicks(api: TrafficApi, days: 7 | 30 | 90) {
  const [revision, refresh] = useReducer(value => value + 1, 0);
  const [state, setState] = useState<{ data?: DiscoveryReport; error?: boolean; loading: boolean }>({ loading: true });

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setState({ error: true, loading: false });
    }, REQUEST_TIMEOUT_MS);
    setState(current => ({
      loading: true, data: current.data?.summary.daily.length === days ? current.data : undefined,
    }));
    void api<DiscoveryReport>(`/api/v1/admin/dashboard/discovery-clicks?days=${days}`, {
      signal: controller.signal, cache: "no-store",
    }).then(data => {
      if (controller.signal.aborted) return;
      if (!hasClickData(data, days)) {
        setState({ error: true, loading: false });
        return;
      }
      setState({ data, loading: false });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ error: true, loading: false });
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [api, days, revision]);

  return { ...state, refresh };
}
