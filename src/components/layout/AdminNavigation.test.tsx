import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ConfigProvider } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n-context";
import type { MenuKey } from "../../types";
import { AdminNavigation } from "./AdminNavigation";

let host: HTMLDivElement;
let root: Root;
const navigate = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  navigate.mockClear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function render(activeKey: MenuKey, permissions: string[]) {
  await act(async () => root.render(<ConfigProvider theme={{ token: { motion: false } }}>
    <I18nProvider language="en" onLanguageChange={() => {}}>
      <AdminNavigation activeKey={activeKey} permissions={permissions} onMenuChange={navigate} />
    </I18nProvider>
  </ConfigProvider>));
}

it("opens the active group for external navigation and keeps group clicks on the current page", async () => {
  const permissions = ["self.accounts.read", "admin.chat-settings.read"];
  await render("myAccounts", permissions);
  const group = host.querySelector<HTMLElement>(".ant-menu-submenu-title")!;
  expect(group.getAttribute("aria-expanded")).toBe("false");
  await act(async () => group.click());
  expect(group.getAttribute("aria-expanded")).toBe("true");
  await act(async () => group.click());
  expect(group.getAttribute("aria-expanded")).toBe("false");
  expect(navigate).not.toHaveBeenCalled();

  await render("chatSettings", permissions);
  expect(group.getAttribute("aria-expanded")).toBe("true");
  const selected = host.querySelector<HTMLElement>(".ant-menu-item-selected")!;
  expect(selected.closest(".ant-menu-submenu")).toBe(group.parentElement);
  await act(async () => selected.click());
  expect(navigate).toHaveBeenCalledWith("chatSettings");
});

it("keeps own-only account access and removes groups with no accessible children", async () => {
  await render("officialAccounts", ["admin.official-accounts.read-own"]);
  expect(host.querySelectorAll(".ant-menu-submenu")).toHaveLength(1);
  expect(host.querySelectorAll(".ant-menu-item")).toHaveLength(1);
  expect(host.querySelector(".ant-menu-item-selected")).toBeTruthy();

  await render("myAccounts", ["self.accounts.read"]);
  expect(host.querySelectorAll(".ant-menu-submenu")).toHaveLength(0);
  expect(host.querySelectorAll(".ant-menu-item")).toHaveLength(1);
  expect(host.querySelector(".ant-menu-item-selected")).toBeTruthy();
});
