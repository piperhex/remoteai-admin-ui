import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useDiscoveryClicks } from "./useDiscoveryClicks";

const empty = { clicks: 0, users: 0, platforms: [] };
function report(days: number) {
  const daily = Array.from({ length: days }, (_, i) => ({
    ...empty, date: new Date(Date.UTC(2027, 0, i + 1)).toISOString().slice(0, 10),
  }));
  return { summary: { total: empty, daily }, cards: [] };
}

function harness() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const api = vi.fn();
  let state: ReturnType<typeof useDiscoveryClicks>;
  function Page({ days }: { days: 7 | 30 | 90 }) {
    state = useDiscoveryClicks(api, days);
    return null;
  }
  return {
    api,
    get state() { return state; },
    render: (days: 7 | 30 | 90) => act(async () => root.render(<Page days={days} />)),
    unmount: () => act(async () => root.unmount()),
  };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("aborts the previous period and ignores its late result", async () => {
  const page = harness();
  let resolveFirst!: (data: unknown) => void;
  page.api.mockReturnValueOnce(new Promise(resolve => { resolveFirst = resolve; })).mockResolvedValueOnce(report(90));
  try {
    await page.render(7);
    expect(page.api).toHaveBeenCalledWith("/api/v1/admin/dashboard/discovery-clicks?days=7",
      expect.objectContaining({ cache: "no-store" }));
    const signal = page.api.mock.calls[0][1].signal;
    await page.render(90);
    expect(signal.aborted).toBe(true);
    await act(async () => resolveFirst(report(7)));
    expect(page.state.data).toEqual(report(90));
    expect(page.state.loading).toBe(false);
  } finally {
    await page.unmount();
  }
});

it("recovers from old servers, missing data and timeouts without blocking the dashboard", async () => {
  vi.useFakeTimers();
  const page = harness();
  page.api.mockRejectedValueOnce(new Error("404")).mockResolvedValueOnce({})
    .mockResolvedValueOnce({ ...report(30), cards: [{ card: "notes", total: empty, daily: [] }] })
    .mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(report(30));
  try {
    await page.render(30);
    expect(page.state.error).toBe(true);
    await act(async () => page.state.refresh());
    expect(page.state.error).toBe(true);
    await act(async () => page.state.refresh());
    expect(page.state.error).toBe(true);
    await act(async () => page.state.refresh());
    expect(page.state.loading).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(page.state.error).toBe(true);
    expect(page.api.mock.calls[3][1].signal.aborted).toBe(true);
    await act(async () => page.state.refresh());
    expect(page.state.error).toBeFalsy();
    expect(page.state.data).toEqual(report(30));
  } finally {
    await page.unmount();
  }
});
