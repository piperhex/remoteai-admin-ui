import { useEffect, useMemo, useState } from "react";
import { App as AntApp, Form } from "antd";
import { useI18n } from "../i18n-context";
import type { AuthTokens } from "../types";

export type AuthMode = "login" | "register";

export interface AuthFormValues {
  email: string;
  password: string;
  verificationCode?: string;
  inviteToken?: string;
}

const CODE_COOLDOWN_SECONDS = 60;
const AUTH_FIELDS: (keyof AuthFormValues)[] = ["email", "password", "verificationCode", "inviteToken"];

export function useLoginForm(onAuth: (tokens: AuthTokens) => void) {
  const { message } = AntApp.useApp();
  const { t } = useI18n();
  const [form] = Form.useForm<AuthFormValues>();
  const inviteToken = useMemo(() => new URLSearchParams(window.location.search).get("inviteToken") ?? "", []);
  const [mode, setMode] = useState<AuthMode>(inviteToken ? "register" : "login");
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [codeCooldown, setCodeCooldown] = useState(0);

  useEffect(() => {
    if (codeCooldown <= 0) return;
    const timer = window.setTimeout(() => setCodeCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [codeCooldown]);

  function showError(error: unknown) {
    if (!(error instanceof Error)) return;
    message.error({
      content: <span style={{ display: "inline-block", maxWidth: 400, whiteSpace: "normal" }}>
        {error.message}
      </span>,
    });
  }

  function changeMode(nextMode: AuthMode) {
    form.setFields(AUTH_FIELDS.map((name) => ({ name, errors: [], warnings: [] })));
    setMode(nextMode);
  }

  async function submit(values: AuthFormValues) {
    setLoading(true);
    try {
      const credentials = { email: values.email, password: values.password };
      const body = mode === "register"
        ? { ...credentials, verificationCode: values.verificationCode, inviteToken: values.inviteToken }
        : credentials;
      const response = await fetch(`/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      const retrySeconds = Number(response.headers.get("Retry-After"));
      if (mode === "login" && response.status === 429 && retrySeconds > 0) {
        throw new Error(t("login.locked", { minutes: Math.ceil(retrySeconds / 60) }));
      }
      if (!response.ok) throw new Error(data.message || response.statusText);
      onAuth(data as AuthTokens);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }

  async function sendRegistrationCode() {
    setSendingCode(true);
    try {
      const { email } = await form.validateFields(["email"]);
      const response = await fetch("/auth/register/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || response.statusText);
      setCodeCooldown(CODE_COOLDOWN_SECONDS);
      message.success(t("login.codeSent"));
    } catch (error) {
      // Form validation displays its own field errors; only request errors need a message.
      showError(error);
    } finally {
      setSendingCode(false);
    }
  }

  return {
    form, mode, changeMode, inviteToken, loading, sendingCode, codeCooldown, submit, sendRegistrationCode,
  };
}
