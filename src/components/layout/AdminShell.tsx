import { useMemo, type ReactNode } from "react";
import { App as AntApp, Avatar, Button, Dropdown, Layout, Space, Tooltip, Typography } from "antd";
import type { MenuProps } from "antd";
import { Download, KeyRound, Languages, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { LanguageSelect } from "@remoteai/shared/localization/LanguageSelect";
import { LANGUAGE_OPTIONS } from "../../i18n";
import { useI18n } from "../../i18n-context";
import type { MenuKey, Profile } from "../../types";
import { getLatestAndroidApkUrl } from "../../utils/releaseDownloads";
import { AdminNavigation, pageLabel } from "./AdminNavigation";
import "./AdminShell.css";

interface AdminShellProps {
  activeKey: MenuKey;
  dark: boolean;
  profile: Profile | null;
  children: ReactNode;
  onMenuChange: (key: MenuKey) => void;
  onThemeChange: (value: boolean) => void;
  onOpenProfile: () => void;
  onOpenPassword: () => void;
  onSignOut: () => Promise<void>;
}

export function AdminShell({
  activeKey,
  children,
  dark,
  profile,
  onMenuChange,
  onOpenPassword,
  onOpenProfile,
  onSignOut,
  onThemeChange,
}: AdminShellProps) {
  const { message } = AntApp.useApp();
  const { language, setLanguage, t } = useI18n();
  const avatarMenu = useMemo<MenuProps["items"]>(() => [
    { key: "profile", icon: <UserRound size={15} />, label: t("header.profile") },
    { key: "password", icon: <KeyRound size={15} />, label: t("header.password") },
    { type: "divider" },
    { key: "androidApp", icon: <Download size={15} />, label: t("header.androidApp") },
    { type: "divider" },
    { key: "logout", icon: <LogOut size={15} />, label: t("header.logout") },
  ], [t]);

  return (
    <Layout className="admin-shell">
      <Layout.Sider className="admin-sider" breakpoint="lg" collapsedWidth={0} width={232}>
        <div className="brand-block" style={{ height: 58, padding: "0 18px" }}>
          <img className="brand-mark" src={new URL("../../assets/brand-logo.png", import.meta.url).href}
            width={32} height={32} alt="" />
          <div className="brand-copy">
            <strong>Remote AI</strong>
            <span>{t("app.subtitle")}</span>
          </div>
        </div>
        <AdminNavigation activeKey={activeKey} permissions={profile?.permissions} onMenuChange={onMenuChange} />
      </Layout.Sider>
      <Layout>
        <header className="app-header">
          <div className="brand-copy">
            <strong>{pageLabel(activeKey, language, t)}</strong>
            <span>{profile?.email}</span>
          </div>
          <div className="header-actions">
            <div className="language-control" aria-label={t("language.label")}>
              <Languages size={15} />
              <LanguageSelect size="small" value={language} options={LANGUAGE_OPTIONS}
                label={t("language.label")} onChange={setLanguage} />
            </div>
            <Tooltip title={dark ? t("header.lightTheme") : t("header.darkTheme")}>
              <Button
                className="icon-button"
                icon={dark ? <Sun size={16} /> : <Moon size={16} />}
                onClick={() => onThemeChange(!dark)}
              />
            </Tooltip>
            <Dropdown
              menu={{
                items: avatarMenu,
                onClick: async ({ key }) => {
                  if (key === "profile") onOpenProfile();
                  if (key === "password") onOpenPassword();
                  if (key === "androidApp") {
                    try {
                      window.location.assign(await getLatestAndroidApkUrl());
                    } catch {
                      message.error(t("header.androidAppDownloadFailed"));
                    }
                  }
                  if (key === "logout") await onSignOut();
                },
              }}
              trigger={["click"]}
            >
              <Button type="text">
                <Space>
                  <Avatar size={30}>{profile?.email.slice(0, 1).toUpperCase()}</Avatar>
                  <Typography.Text>{profile?.email}</Typography.Text>
                </Space>
              </Button>
            </Dropdown>
          </div>
        </header>
        <main className="content-wrap">{children}</main>
      </Layout>
    </Layout>
  );
}
