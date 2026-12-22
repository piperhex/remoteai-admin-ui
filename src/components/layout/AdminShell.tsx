import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { App as AntApp, Avatar, Button, Drawer, Dropdown, Layout, Tooltip, Typography } from "antd";
import type { MenuProps } from "antd";
import { Download, KeyRound, Languages, LogOut, Menu, Moon, Sun, UserRound, X } from "lucide-react";
import { LanguageSelect } from "@remoteai/shared/localization/LanguageSelect";
import { translateMessage } from "@remoteai/shared/localization/messages";
import { useDesktopLayout } from "../../hooks/useMediaQuery";
import { LANGUAGE_OPTIONS } from "../../i18n";
import { useI18n } from "../../i18n-context";
import type { MenuKey, Profile } from "../../types";
import { getLatestAndroidApkUrl } from "../../utils/releaseDownloads";
import { AdminNavigation, pageLabel, type AdminNavigationProps } from "./AdminNavigation";
import "./AdminShell.css";
import "./mobile.css";
import "./scrollbars.css";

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

function AdminBrand() {
  const { t } = useI18n();
  return (
    <div className="brand-block">
      <img className="brand-mark" src={new URL("../../assets/brand-logo.png", import.meta.url).href}
        width={32} height={32} alt="" />
      <div className="brand-copy">
        <strong>Remote AI</strong>
        <span>{t("app.subtitle")}</span>
      </div>
    </div>
  );
}

function MobileNavigation({ activeKey, permissions, onMenuChange }: AdminNavigationProps) {
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <Button type="text" className="admin-menu-trigger" icon={<Menu size={21} />}
        aria-label={translateMessage(language, "client.app.expandMainMenu")}
        aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)} />
      <Drawer placement="left" width="min(320px, 86vw)" className="admin-sider admin-nav-drawer"
        open={open} onClose={close} title={<AdminBrand />} closable={false}
        extra={<Button type="text" icon={<X size={20} />} onClick={close}
          aria-label={translateMessage(language, "client.app.collapseMainMenu")} />}>
        <AdminNavigation activeKey={activeKey} permissions={permissions} onMenuChange={key => {
          close();
          onMenuChange(key);
        }} />
      </Drawer>
    </>
  );
}

function LanguageControl({ desktop }: { desktop: boolean }) {
  const { language, setLanguage, t } = useI18n();
  const label = t("language.label");
  if (desktop) return (
    <div className="language-control">
      <Languages size={15} />
      <LanguageSelect size="small" value={language} options={LANGUAGE_OPTIONS} label={label} onChange={setLanguage} />
    </div>
  );

  return (
    <Dropdown trigger={["click"]} overlayClassName="admin-header-menu"
      menu={{
        selectable: true,
        selectedKeys: [language],
        items: LANGUAGE_OPTIONS.map(option => ({
          key: option.value, label: option.label, onClick: () => setLanguage(option.value),
        })),
      }}>
      <Button type="text" icon={<Languages size={20} />} aria-label={label} />
    </Dropdown>
  );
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
  const { language, t } = useI18n();
  const desktop = useDesktopLayout();
  const previousPage = useRef(activeKey);
  const navigation = { activeKey, permissions: profile?.permissions, onMenuChange };
  const themeLabel = dark ? t("header.lightTheme") : t("header.darkTheme");

  useLayoutEffect(() => {
    if (!desktop && previousPage.current !== activeKey) window.scrollTo(0, 0);
    previousPage.current = activeKey;
  }, [activeKey, desktop]);

  const avatarMenu = useMemo<MenuProps["items"]>(() => [
    { key: "profile", icon: <UserRound size={15} />, label: t("header.profile") },
    { key: "password", icon: <KeyRound size={15} />, label: t("header.password") },
    { type: "divider" },
    { key: "androidApp", icon: <Download size={15} />, label: t("header.androidApp") },
    { type: "divider" },
    { key: "logout", icon: <LogOut size={15} />, label: t("header.logout") },
  ], [t]);

  return (
    <Layout className="admin-shell" hasSider={desktop}>
      {desktop && (
        <Layout.Sider className="admin-sider" width={232}>
          <AdminBrand />
          <AdminNavigation {...navigation} />
        </Layout.Sider>
      )}
      <Layout>
        <header className="app-header">
          {!desktop && <MobileNavigation {...navigation} />}
          <div className="brand-copy">
            <strong>{pageLabel(activeKey, language, t)}</strong>
            {desktop && <span>{profile?.email}</span>}
          </div>
          <div className="header-actions">
            <LanguageControl desktop={desktop} />
            <Tooltip title={desktop ? themeLabel : null}>
              <Button
                type={desktop ? "default" : "text"}
                aria-label={themeLabel}
                className="icon-button"
                icon={dark ? <Sun size={18} /> : <Moon size={18} />}
                onClick={() => onThemeChange(!dark)}
              />
            </Tooltip>
            <Dropdown
              overlayClassName="admin-header-menu"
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
              <Button type="text" className="admin-profile"
                aria-label={translateMessage(language, "client.app.accountMenu")}>
                <Avatar size={30}>{profile?.email.slice(0, 1).toUpperCase()}</Avatar>
                {desktop && <Typography.Text ellipsis>{profile?.email}</Typography.Text>}
              </Button>
            </Dropdown>
          </div>
        </header>
        <main className="content-wrap">{children}</main>
      </Layout>
    </Layout>
  );
}
