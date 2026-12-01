import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App as AntApp, ConfigProvider } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n-context";
import { LoginView } from "./LoginView";

let root: Root;
let container: HTMLDivElement;
const fetchMock = vi.fn();
const onAuth = vi.fn();
const tokens = { accessToken: "test-access", refreshToken: "test-refresh" };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockImplementation(async () => new Response(JSON.stringify(tokens)));
  onAuth.mockReset();
  window.history.replaceState({}, "", "/admin");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function render() {
  await act(async () => root.render(<ConfigProvider theme={{ token: { motion: false } }}>
    <I18nProvider language="en" onLanguageChange={() => {}}>
      <AntApp><LoginView onAuth={onAuth} /></AntApp>
    </I18nProvider>
  </ConfigProvider>));
}

async function fill(name: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(`#${name}`)!;
  expect(input).not.toBeNull();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function switchMode(index: number) {
  await act(async () => container.querySelectorAll<HTMLInputElement>("input[type=radio]")[index].click());
}

async function submit() {
  await act(async () => {
    container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  // Ant Design batches nested field messages after the form validation commit.
  await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
}

function request() {
  const [path, options] = fetchMock.mock.calls.at(-1)!;
  return { path, body: JSON.parse(options.body) };
}

async function sendCode() {
  const button = [...container.querySelectorAll("button")].find((item) => item.textContent === "Send code")!;
  await act(async () => button.click());
}

it("defaults to email/password login and submits only credentials", async () => {
  await render();
  expect(container.querySelector("#verificationCode")).toBeNull();
  expect(container.querySelector("#inviteToken")).toBeNull();
  expect(container.querySelector("#password")?.getAttribute("autocomplete")).toBe("current-password");
  await fill("email", "member@example.com");
  await fill("password", "secret12");
  await submit();
  expect(request()).toEqual({ path: "/auth/login", body: { email: "member@example.com", password: "secret12" } });
  expect(onAuth).toHaveBeenCalledWith(tokens);
});

it("opens invitation links in registration and validates code and password before submitting", async () => {
  window.history.replaceState({}, "", "/admin?inviteToken=invited%2Baccount");
  await render();
  expect(container.querySelector<HTMLInputElement>("#inviteToken")?.value).toBe("invited+account");
  expect(container.querySelector("#password")?.getAttribute("autocomplete")).toBe("new-password");
  await fill("email", "new@example.com");
  await fill("password", "short1");
  await submit();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(container.textContent).toContain("Registration password must be at least 8 characters");
  expect(container.textContent).toContain("Enter the 6-digit verification code");
  await fill("password", "new-secret12");
  await fill("verificationCode", "12x345");
  expect(container.querySelector<HTMLInputElement>("#verificationCode")?.value).toBe("12345");
  await submit();
  expect(fetchMock).not.toHaveBeenCalled();
  await fill("verificationCode", "123456");
  await submit();
  expect(request()).toEqual({ path: "/auth/register", body: {
    email: "new@example.com", password: "new-secret12", verificationCode: "123456", inviteToken: "invited+account",
  } });
});

it("ignores registration fields and errors after switching back to login", async () => {
  await render();
  await switchMode(1);
  await fill("email", "member@example.com");
  await fill("password", "short1");
  await fill("verificationCode", "123");
  await fill("inviteToken", "saved-invite");
  await submit();
  expect(fetchMock).not.toHaveBeenCalled();
  await switchMode(0);
  await submit();
  expect(request()).toEqual({ path: "/auth/login", body: { email: "member@example.com", password: "short1" } });
  await switchMode(1);
  expect(container.querySelector<HTMLInputElement>("#inviteToken")?.value).toBe("saved-invite");
});

it("allows first-account registration without an invitation code", async () => {
  await render();
  await switchMode(1);
  await fill("email", "first@example.com");
  await fill("password", "first-secret");
  await fill("verificationCode", "654321");
  await submit();
  expect(request().path).toBe("/auth/register");
  expect(request().body.inviteToken).toBe("");
});

it("validates email before sending a code and preserves the cooldown across mode switches", async () => {
  await render();
  await switchMode(1);
  await sendCode();
  expect(fetchMock).not.toHaveBeenCalled();
  await fill("email", "new@example.com");
  await sendCode();
  expect(request()).toEqual({ path: "/auth/register/code", body: { email: "new@example.com" } });
  await switchMode(0);
  await switchMode(1);
  const resend = [...container.querySelectorAll("button")].find((item) => item.textContent?.includes("Resend"));
  expect(resend?.disabled).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("keeps login lockout feedback and restores submission after a rejected request", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 429, headers: { "Retry-After": "120" } }));
  await render();
  await fill("email", "member@example.com");
  await fill("password", "secret12");
  await submit();
  expect(document.body.textContent).toContain("2 min.");
  expect(onAuth).not.toHaveBeenCalled();
  expect(container.querySelector<HTMLButtonElement>("button[type=submit]")?.disabled).toBe(false);
});
