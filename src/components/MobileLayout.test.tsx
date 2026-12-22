import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App, ConfigProvider } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n-context";
import type { MenuKey } from "../types";
import { AdminShell } from "./layout/AdminShell";
import { RecordActions } from "./records/RecordActions";
import { RecordPreview, RecordTable } from "./records/RecordTable";
import { RecordToolbar } from "./records/RecordToolbar";

let root: Root;
let host: HTMLDivElement;
let width: number;
let height: number;
let touch: boolean;
const changes = new EventTarget();
const scrollTo = vi.fn();

function matchMedia(query: string) {
  return {
    media: query,
    get matches() {
      return query.split(",").some(group => group.split(" and ").every(condition => {
        if (condition.trim() === "(pointer: coarse)") return touch;
        const rule = /\((min|max)-(width|height):\s*(\d+)px\)/.exec(condition);
        if (!rule) return false;
        const size = rule[2] === "width" ? width : height;
        return rule[1] === "min" ? size >= Number(rule[3]) : size <= Number(rule[3]);
      }));
    },
    addEventListener: changes.addEventListener.bind(changes),
    removeEventListener: changes.removeEventListener.bind(changes),
    addListener(listener: EventListener) { changes.addEventListener("change", listener); },
    removeListener(listener: EventListener) { changes.removeEventListener("change", listener); },
  };
}

beforeEach(() => {
  width = 390;
  height = 844;
  touch = true;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", matchMedia);
  vi.stubGlobal("scrollTo", scrollTo.mockClear());
  // jsdom has no pseudo-element measurements for Ant Design's scrollbar probe.
  const getStyle = window.getComputedStyle;
  vi.stubGlobal("getComputedStyle", (element: Element) => getStyle(element));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function resize(next: number, nextHeight = height) {
  await act(async () => {
    width = next;
    height = nextHeight;
    changes.dispatchEvent(new Event("change"));
  });
}

async function render(children: ReactNode) {
  await act(async () => root.render(<ConfigProvider theme={{ token: { motion: false } }}>
    <I18nProvider language="en" onLanguageChange={() => {}}><App>{children}</App></I18nProvider>
  </ConfigProvider>));
}

async function click(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  expect(element, selector).not.toBeNull();
  await act(async () => element!.click());
}

it("keeps phone navigation outside the layout and closes only after a permitted page is chosen", async () => {
  const navigate = vi.fn();
  const profile = { id: "me", email: "me@example.test", role: "admin", permissions: [
    "self.accounts.read", "admin.users.read",
  ] };
  const shell = (activeKey: MenuKey) => <AdminShell activeKey={activeKey} dark={false} profile={profile}
    onMenuChange={navigate} onThemeChange={vi.fn()} onSignOut={vi.fn()}
    onOpenProfile={vi.fn()} onOpenPassword={vi.fn()}><input defaultValue="draft" /></AdminShell>;
  await render(shell("myAccounts"));
  const content = host.querySelector("main input");
  expect(host.querySelector(".admin-sider")).toBeNull();
  await click(".admin-menu-trigger");
  await click(".admin-nav-drawer .ant-menu-submenu-title");
  expect(navigate).not.toHaveBeenCalled();
  expect(document.querySelectorAll(".admin-nav-drawer .ant-menu-sub .ant-menu-item")).toHaveLength(1);
  expect(host.querySelector(".admin-menu-trigger")?.getAttribute("aria-expanded")).toBe("true");
  await click(".admin-nav-drawer .ant-menu-sub .ant-menu-item");
  expect(navigate).toHaveBeenCalledWith("users");
  expect(host.querySelector(".admin-menu-trigger")?.getAttribute("aria-expanded")).toBe("false");
  expect(scrollTo).not.toHaveBeenCalled();
  await render(shell("users"));
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
  await click(".admin-menu-trigger");
  await resize(992);
  expect(host.querySelector(".admin-shell > .admin-sider")).toBeTruthy();
  expect(document.querySelector(".admin-nav-drawer")).toBeNull();
  await resize(991);
  expect(host.querySelector(".admin-menu-trigger")?.getAttribute("aria-expanded")).toBe("false");
  expect(host.querySelector("main input")).toBe(content);
});

it("keeps record actions, selection, sorting and pagination available without horizontal scrolling", async () => {
  const edit = vi.fn();
  const select = vi.fn();
  const rows = [{ name: "A", count: 5, note: "alpha" }, { name: "B", count: 1, note: "beta" }];
  await render(<RecordTable rowKey="name" dataSource={rows} pagination={{ pageSize: 1 }}
    rowSelection={{ onChange: select }} scroll={{ x: 980 }} columns={[
      { title: "Name", dataIndex: "name" },
      { title: "Count", dataIndex: "count", sorter: (a, b) => a.count - b.count },
      { title: "Notes", dataIndex: "note", mobile: "detail" },
      { title: "Actions", key: "actions", render: (_, row) => <button onClick={() => edit(row)}>Edit</button> },
    ]} />);
  expect(host.querySelector(".record-heading")?.textContent).toBe("A");
  expect(host.textContent).not.toContain("alpha");
  await click(".record-footer [aria-expanded]");
  expect(host.textContent).toContain("alpha");
  await click(".record-footer button:last-child");
  expect(edit).toHaveBeenCalledWith(rows[0]);
  await click("tbody input[type=checkbox]");
  expect(select.mock.calls[0][0]).toEqual(["A"]);
  await click(".ant-table-column-sorters");
  expect(host.querySelector(".record-heading")?.textContent).toBe("B");
  await click(".ant-pagination-next button");
  expect(host.querySelector(".record-heading")?.textContent).toBe("A");
  await resize(767);
  expect(host.querySelector(".record-card")).toBeTruthy();
  await resize(768);
  expect(host.querySelector(".record-card")).toBeNull();
  expect(host.querySelectorAll("thead th")).toHaveLength(5);
  expect(host.querySelector<HTMLInputElement>("tbody input[type=checkbox]")?.checked).toBe(true);
});

it("retains expanded card text on phone rotation and preserves desktop cell rendering", async () => {
  await render(<RecordTable rowKey="id" dataSource={[{ id: "1", title: "Name", summary: "Full content" }]}
    pagination={false} columns={[
      { title: "Title", dataIndex: "title", render: () => "Desktop cell",
        renderCard: row => <RecordPreview title={row.title} text={row.summary} /> },
      { title: "ID", dataIndex: "id", mobile: "detail" },
    ]} />);
  await click(".record-footer [aria-expanded]");
  await resize(844, 390);
  expect(host.querySelector<HTMLElement>(".record-card")?.dataset.expanded).toBe("true");
  expect(host.querySelector(".record-preview")?.textContent).toBe("Full content");
  touch = false;
  await resize(844, 390);
  expect(host.querySelector(".record-card")).toBeNull();
  expect(host.querySelector("tbody")?.textContent).toContain("Desktop cell");
});

it("retains all server sort fields and renders each record only once", async () => {
  const sort = vi.fn();
  await render(<RecordTable rowKey="name" dataSource={[{ name: "Pat", day: 5, total: 42 }]}
    pagination={false} onChange={sort} columns={[
      { title: "Name", dataIndex: "name" },
      { title: "Day", key: "day", dataIndex: "day", sorter: true, sortOrder: "descend" },
      { title: "Total", key: "total", dataIndex: "total", sorter: true, sortOrder: null },
    ]} />);
  expect(host.querySelectorAll(".record-card")).toHaveLength(1);
  expect(host.querySelector("tbody td")?.getAttribute("colspan")).toBe("2");
  await click("thead th:last-child .ant-table-column-sorters");
  expect(sort.mock.calls[0][2]).toMatchObject({ columnKey: "total", order: "ascend" });
});

it("switches between filters and batch controls and collapses the filters after submitting", async () => {
  const search = vi.fn();
  const refresh = vi.fn();
  const reset = vi.fn();
  await render(<RecordToolbar filters={<input defaultValue="Pat" />} filterCount={1} searchLabel="Search"
    onSearch={search} onRefresh={refresh} onReset={reset} actions={<button>Import</button>} />);
  const filters = host.querySelector("form")!.parentElement!;
  expect(filters.hidden).toBe(true);
  await click(".record-toolbar .toolbar-right button:first-child");
  expect(filters.hidden).toBe(false);
  await click(".record-toolbar .toolbar-right button:last-child");
  expect(filters.hidden).toBe(true);
  await click(".record-toolbar .toolbar-right button:first-child");
  await click(".record-filter-actions button:first-child");
  expect(reset).toHaveBeenCalledTimes(1);
  expect(search).not.toHaveBeenCalled();
  await click(".record-toolbar [type=submit]");
  expect(search).toHaveBeenCalledTimes(1);
  expect(filters.hidden).toBe(true);
  await click(".record-toolbar .ant-btn-icon-only");
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("keeps unavailable actions hidden or disabled in the tap menu", async () => {
  const run = vi.fn();
  await render(<RecordActions phone items={[
    { key: "open", label: "Open", icon: null, onClick: run },
    { key: "delete", label: "Delete", icon: null, onClick: run, disabled: true },
    { key: "approve", label: "Approve", icon: null, onClick: run, hidden: true },
  ]} />);
  await click('button[aria-haspopup="menu"]');
  expect(document.querySelectorAll(".admin-record-menu [role=menuitem]")).toHaveLength(2);
  await click(".admin-record-menu .ant-dropdown-menu-item-disabled");
  expect(run).not.toHaveBeenCalled();
  await click(".admin-record-menu [role=menuitem]");
  expect(run).toHaveBeenCalledTimes(1);
});
