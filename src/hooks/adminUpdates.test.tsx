import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ApiClient } from "../types";
import { AdminUpdates, AdminUpdatesContext, type AdminWatch } from "./adminUpdates";
import { useAdminResource } from "./useAdminResource";

class FakeSocket {
  static instances: FakeSocket[] = [];
  onopen?: () => void;
  onmessage?: (frame: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  sent: string[] = [];
  closed = false;
  constructor(readonly url: string) { FakeSocket.instances.push(this); }
  send(value: string) { this.sent.push(value); }
  close() { this.closed = true; this.onclose?.({ code: 1000 }); }
  disconnect(code = 1006) { this.closed = true; this.onclose?.({ code }); }
  receive(topic: string, data: unknown) {
    this.onmessage?.({ data: JSON.stringify({ type: "snapshot", topic, data }) });
  }
  open() { this.onopen?.(); return JSON.parse(this.sent[0]); }
}

const bandwidth = { topic: "admin-bandwidth" } as const;
const traffic: AdminWatch = { topic: "admin-traffic", traffic: {
  month: "2026-01", search: "alpha", page: 1, pageSize: 20, sortBy: "monthBytes", sortOrder: "desc",
} };
const detail: AdminWatch = { topic: "admin-traffic-user", trafficUser: { month: "2026-02", userId: "example" } };
let root: Root;
let stream: AdminUpdates;
let release: (() => void)[];
let visibility: ReturnType<typeof vi.spyOn>;
const latest = () => FakeSocket.instances.at(-1)!;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("WebSocket", FakeSocket);
  FakeSocket.instances = [];
  visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  root = createRoot(document.createElement("div"));
  release = [];
  stream = new AdminUpdates(async () => {});
  stream.setToken("private");
});
afterEach(async () => {
  release.forEach(stop => stop());
  await act(async () => root.unmount());
  stream.setToken(undefined);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("multiplexes independently filtered list and detail views and discards old frames", async () => {
  const list = vi.fn(), drawer = vi.fn();
  release.push(stream.subscribe(traffic, list, vi.fn(), vi.fn()), stream.subscribe(detail, drawer, vi.fn(), vi.fn()));
  await Promise.resolve();
  expect(FakeSocket.instances).toHaveLength(1);
  const first = latest();
  expect(first.url).toMatch(/^ws:\/\/[^/]+\/api\/v1\/admin-updates$/);
  expect(first.open()).toEqual({
    type: "subscribe", accessToken: "private", topics: [traffic.topic, detail.topic],
    traffic: traffic.traffic, trafficUser: detail.trafficUser,
  });
  first.receive(traffic.topic, { total: 1 });
  expect(list).toHaveBeenCalledWith({ total: 1 });
  expect(drawer).not.toHaveBeenCalled();
  release.pop()!();
  await Promise.resolve();
  expect(first.closed).toBe(true);
  first.receive(traffic.topic, { total: 2 });
  expect(list).toHaveBeenCalledTimes(1);
  expect(latest().open().topics).toEqual([traffic.topic]);
  visibility.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(90_000);
  expect(FakeSocket.instances).toHaveLength(2);
  expect(latest().closed).toBe(true);
  visibility.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();
  expect(latest().open().topics).toEqual([traffic.topic]);
  stream.setToken(undefined);
  await vi.advanceTimersByTimeAsync(90_000);
  expect(FakeSocket.instances).toHaveLength(3);
  expect(latest().closed).toBe(true);
});

it("renews once for an expired login and stops on repeated rejection or forbidden scope", async () => {
  const renew = vi.fn(async () => stream.setToken("rotated"));
  const error = vi.fn(), offline = vi.fn();
  stream = new AdminUpdates(renew);
  stream.setToken("initial");
  release.push(stream.subscribe(bandwidth, vi.fn(), error, offline));
  await Promise.resolve();
  latest().disconnect(4001);
  await Promise.resolve();
  expect(latest().open().accessToken).toBe("rotated");
  latest().disconnect(4001);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(renew).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledWith("unauthorized");
  expect(offline).not.toHaveBeenCalled();
  stream.setToken("another");
  await Promise.resolve();
  latest().disconnect(4003);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(error).toHaveBeenCalledWith("forbidden");
  expect(FakeSocket.instances).toHaveLength(3);
});

async function render(api: ApiClient) {
  let state!: ReturnType<typeof useAdminResource<{ rate: number }>>;
  function Panel() {
    state = useAdminResource<{ rate: number }>(api, "/admin/api/dashboard/bandwidth", bandwidth);
    return null;
  }
  await act(async () => root.render(
    <AdminUpdatesContext.Provider value={stream}><Panel /></AdminUpdatesContext.Provider>,
  ));
  return () => state;
}

it("keeps HTTP idle across snapshots and reconnects, and a late manual result cannot overwrite a newer push", async () => {
  let resolve!: (value: { rate: number }) => void;
  const api = vi.fn(() => new Promise<{ rate: number }>(done => { resolve = done; }));
  const panel = await render(api as ApiClient);
  await act(async () => latest().receive(bandwidth.topic, { rate: 1 }));
  expect(panel().data).toEqual({ rate: 1 });
  await act(async () => { latest().disconnect(); await vi.advanceTimersByTimeAsync(60_000); });
  expect(api).not.toHaveBeenCalled();
  expect(FakeSocket.instances).toHaveLength(2);
  await act(async () => { void panel().refresh(); void panel().refresh(); });
  expect(api).toHaveBeenCalledTimes(1);
  await act(async () => { latest().receive(bandwidth.topic, { rate: 3 }); resolve({ rate: 2 }); });
  expect(panel().data).toEqual({ rate: 3 });
  expect(panel().error).toBe(false);
  expect(panel().loading).toBe(false);
});

it("reads an older server once per view, even if upgrade retries keep failing", async () => {
  const api = vi.fn(async () => ({ rate: 4 }));
  const panel = await render(api as ApiClient);
  for (let index = 0; index < 5; index++) {
    await act(async () => { latest().disconnect(); await vi.advanceTimersByTimeAsync(60_000); });
  }
  expect(api).toHaveBeenCalledTimes(1);
  expect(panel().data).toEqual({ rate: 4 });
  await act(async () => panel().refresh());
  expect(api).toHaveBeenCalledTimes(2);
  await act(async () => latest().receive(bandwidth.topic, { rate: 5 }));
  expect(panel().data).toEqual({ rate: 5 });
});

it("keeps official authorization active while the user signs in on another tab", async () => {
  const complete = vi.fn();
  const watch = { topic: "admin-official-oauth", sessionId: "a".repeat(43) } as const;
  release.push(stream.subscribe(watch, complete, vi.fn(), vi.fn()));
  await Promise.resolve();
  const socket = latest();
  expect(socket.open().sessionId).toBe(watch.sessionId);
  visibility.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(socket.closed).toBe(false);
  socket.disconnect();
  await vi.advanceTimersByTimeAsync(5000);
  expect(latest().open().topics).toEqual([watch.topic]);
  latest().receive(watch.topic, { status: "complete" });
  expect(complete).toHaveBeenCalledOnce();
});
