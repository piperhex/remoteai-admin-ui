import { createContext } from "react";

export type AdminWatch =
  | { topic: "admin-bandwidth" | "admin-turn-quota" | "admin-lounge-presence" }
  | { topic: "admin-traffic"; traffic: {
      month: string; search: string; page: number; pageSize: number;
      sortBy: "monthBytes" | "totalBytes" | "monthUsedBytes"; sortOrder: "asc" | "desc";
    } }
  | { topic: "admin-traffic-user"; trafficUser: { userId: string; month: string } }
  | { topic: "admin-official-oauth"; sessionId: string };

interface Listener {
  watch: AdminWatch;
  snapshot: (data: unknown) => void;
  error: (code: string) => void;
  offline: () => void;
}

// One authenticated stream for the currently mounted administration views.
// Only topic identifiers and typed filters can cross the subscription boundary.
export class AdminUpdates {
  private readonly listeners = new Set<Listener>();
  private socket?: WebSocket;
  private token?: string;
  private retry?: number;
  private attempts = 0;
  private scheduled = false;
  private renewing = false;

  constructor(private readonly renew: () => Promise<unknown>) {}

  setToken(token?: string) {
    if (token === this.token) return;
    this.token = token;
    this.restart();
  }

  subscribe<T>(watch: AdminWatch, snapshot: (data: T) => void, error: Listener["error"], offline: Listener["offline"]) {
    const listener: Listener = { watch, snapshot: value => snapshot(value as T), error, offline };
    if (!this.listeners.size) document.addEventListener("visibilitychange", this.visibilityChanged);
    this.listeners.add(listener);
    this.restart();
    return () => {
      this.listeners.delete(listener);
      if (!this.listeners.size) document.removeEventListener("visibilitychange", this.visibilityChanged);
      this.restart();
    };
  }

  // Device authorization opens another tab. Keep its subscription alive
  // while that tab is in the foreground and release unrelated dashboard work.
  private active() {
    return [...this.listeners].filter(({ watch }) => !document.hidden || watch.topic === "admin-official-oauth");
  }

  private visibilityChanged = () => {
    if ([...this.listeners].some(({ watch }) => watch.topic !== "admin-official-oauth")) this.restart();
  };

  private restart = () => {
    window.clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = undefined;
    socket?.close();
    if (this.scheduled) return;
    this.scheduled = true;
    // Batch sibling effects, e.g. a traffic list and its detail drawer.
    queueMicrotask(() => {
      this.scheduled = false;
      this.connect();
    });
  };

  private connect() {
    const accessToken = this.token;
    const active = this.active();
    if (!accessToken || !active.length || this.socket) return;
    const url = new URL("/api/v1/admin-updates", window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket;
    try {
      socket = new WebSocket(url.href);
    } catch {
      this.disconnected();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      const topics = new Set<string>();
      const filters = {};
      for (const { watch } of active) {
        const { topic, ...settings } = watch;
        topics.add(topic);
        Object.assign(filters, settings);
      }
      socket.send(JSON.stringify({ type: "subscribe", topics: [...topics], accessToken, ...filters }));
    };
    socket.onmessage = event => {
      if (this.socket !== socket || typeof event.data !== "string") return;
      let frame;
      try { frame = JSON.parse(event.data); } catch { return; }
      if (frame?.type === "ready") {
        this.attempts = 0;
        this.renewing = false;
        return;
      }
      for (const listener of active) {
        if (frame?.topic !== listener.watch.topic) continue;
        if (frame.type === "snapshot") listener.snapshot(frame.data);
        if (frame.type === "error") listener.error(frame.code);
      }
    };
    socket.onclose = ({ code }) => {
      if (this.socket !== socket) return;
      this.socket = undefined;
      if (code === 4001 && !this.renewing) {
        // Share the existing HTTP refresh flight. A successful token change
        // reconnects through setToken. Never renew indefinitely on rejection.
        this.renewing = true;
        void this.renew().catch(() => {
          if (this.token === accessToken) this.fail("unauthorized");
        });
      } else if (code === 4001 || code === 4002 || code === 4003) {
        this.fail(code === 4001 ? "unauthorized" : code === 4003 ? "forbidden" : "invalid_settings");
      } else {
        this.disconnected();
      }
    };
  }

  private fail(code: string) {
    for (const listener of this.active()) listener.error(code);
  }

  private disconnected() {
    const active = this.active();
    for (const listener of active) listener.offline();
    if (active.length && this.token) {
      const delay = Math.min(30_000, 1000 * 2 ** Math.min(this.attempts++, 5));
      this.retry = window.setTimeout(() => this.connect(), delay);
    }
  }
}

export const AdminUpdatesContext = createContext<AdminUpdates | null>(null);
