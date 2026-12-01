import { Button, Card, Form, Input, Segmented } from "antd";
import { Languages } from "lucide-react";
import { LanguageSelect } from "@remoteai/shared/localization/LanguageSelect";
import { LANGUAGE_OPTIONS } from "../i18n";
import { useI18n } from "../i18n-context";
import { useLoginForm, type AuthMode } from "../hooks/useLoginForm";
import type { AuthTokens } from "../types";
import "./LoginView.css";

interface LoginViewProps {
  onAuth: (tokens: AuthTokens) => void;
}

const LOGIN_PASSWORD_MIN_LENGTH = 6;
const REGISTER_PASSWORD_MIN_LENGTH = 8;
const VERIFICATION_CODE_LENGTH = 6;

export function LoginView({ onAuth }: LoginViewProps) {
  const { language, setLanguage, t } = useI18n();
  const { form, mode, changeMode, inviteToken, loading, sendingCode, codeCooldown, submit, sendRegistrationCode }
    = useLoginForm(onAuth);
  const registering = mode === "register";

  return (
    <div className="login-screen login-auth-screen">
      <Card className="login-card">
        <div className="login-brand">
          <div className="login-brand-row">
            <div>
              <h1>Remote AI</h1>
              <span>{t("login.subtitle")}</span>
            </div>
            <div className="language-control" aria-label={t("language.label")}>
              <Languages size={15} />
              <LanguageSelect
                size="small"
                label={t("language.label")}
                value={language}
                options={LANGUAGE_OPTIONS}
                onChange={setLanguage}
              />
            </div>
          </div>
        </div>
        <Segmented<AuthMode>
          className="login-mode-switch"
          aria-label={t("login.subtitle")}
          block
          value={mode}
          onChange={changeMode}
          disabled={loading || sendingCode}
          options={[
            { label: t("login.submit"), value: "login" },
            { label: t("login.registerTab"), value: "register" },
          ]}
        />
        <Form form={form} layout="vertical" initialValues={{ inviteToken }} onFinish={submit} disabled={loading}>
          <Form.Item name="email" label={t("common.email")} rules={[{ required: true, type: "email" }]}>
            <Input autoComplete="email" />
          </Form.Item>
          <Form.Item
            name="password"
            label={t("common.password")}
            rules={[
              { required: true },
              {
                min: registering ? REGISTER_PASSWORD_MIN_LENGTH : LOGIN_PASSWORD_MIN_LENGTH,
                message: registering ? t("login.registerPasswordLength") : undefined,
              },
            ]}
          >
            <Input.Password autoComplete={registering ? "new-password" : "current-password"} />
          </Form.Item>
          {registering && <>
            <Form.Item label={t("login.verificationCode")} htmlFor="verificationCode" required>
              <div className="login-verification-row">
                <Form.Item
                  name="verificationCode"
                  noStyle
                  normalize={(value: string) => value.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH)}
                  rules={[{ required: true, pattern: /^\d{6}$/, message: t("login.codeRequired") }]}
                >
                  <Input maxLength={VERIFICATION_CODE_LENGTH} inputMode="numeric" autoComplete="one-time-code" />
                </Form.Item>
                <Button
                  onClick={() => void sendRegistrationCode()}
                  loading={sendingCode}
                  disabled={loading || codeCooldown > 0}
                >
                  {codeCooldown > 0
                    ? t("login.resendCountdown", { seconds: codeCooldown })
                    : t("login.sendCode")}
                </Button>
              </div>
            </Form.Item>
            <Form.Item name="inviteToken" label={t("login.inviteToken")}>
              <Input autoComplete="off" />
            </Form.Item>
          </>}
          <Button type="primary" htmlType="submit" block loading={loading} disabled={sendingCode}>
            {registering ? t("login.register") : t("login.submit")}
          </Button>
        </Form>
      </Card>
    </div>
  );
}
