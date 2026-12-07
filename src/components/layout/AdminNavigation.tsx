import { useEffect, useMemo, useState } from "react";
import { Menu, type MenuProps } from "antd";
import {
  BellRing, ChartNoAxesCombined, Coins, FolderDown, MessageSquareText,
  MessagesSquare, Monitor, PackageOpen, Rows3, Users, type LucideIcon,
} from "lucide-react";
import { marketText } from "@remoteai/shared/provider-market/i18n";
import type { Language, Translate, TranslationKey } from "../../i18n";
import { useI18n } from "../../i18n-context";
import type { MenuKey, Permission } from "../../types";
import { canAccessMenu } from "../../menuAccess";

type GroupKey = Extract<TranslationKey, `nav.group.${string}`>;
type NavigationEntry =
  | { key: MenuKey; icon: LucideIcon }
  | { key: GroupKey; icon: LucideIcon; pages: MenuKey[] };

const navigation: NavigationEntry[] = [
  { key: "dashboard", icon: ChartNoAxesCombined },
  { key: "myAccounts", icon: Rows3 },
  { key: "nav.group.users", icon: Users, pages: ["users", "roles", "invitations", "approvals", "audit"] },
  { key: "nav.group.models", icon: Coins, pages: ["officialAccounts", "officialModels", "tokenPricing", "currency"] },
  { key: "nav.group.chat", icon: MessagesSquare, pages: ["chatSettings", "chatTraffic"] },
  { key: "nav.group.marketplace", icon: PackageOpen, pages: ["providerMarket", "skills", "promptPlugins"] },
  { key: "nav.group.clients", icon: Monitor,
    pages: ["browserHome", "browserAgents", "browserExtensions", "codexHomePresets", "telemetry"] },
  { key: "nav.group.files", icon: FolderDown, pages: ["fileSharing", "updateSharing"] },
  { key: "nav.group.notifications", icon: BellRing, pages: ["announcement", "emailTemplates"] },
  { key: "feedback", icon: MessageSquareText },
];

export function pageLabel(key: MenuKey, language: Language, t: Translate) {
  return key === "providerMarket" ? marketText(language)("market.title") : t(`nav.${key}`);
}

interface AdminNavigationProps {
  activeKey: MenuKey;
  permissions?: Permission[];
  onMenuChange: (key: MenuKey) => void;
}

export function AdminNavigation({ activeKey, permissions, onMenuChange }: AdminNavigationProps) {
  const { language, t } = useI18n();
  const parent = navigation.find(entry => "pages" in entry && entry.pages.includes(activeKey))?.key;
  const [openKeys, setOpenKeys] = useState<string[]>(() => parent ? [parent] : []);

  useEffect(() => {
    if (parent) setOpenKeys(keys => keys.includes(parent) ? keys : [...keys, parent]);
  }, [activeKey, parent]);

  const items = useMemo(() => {
    const grants = new Set(permissions);
    const result: NonNullable<MenuProps["items"]> = [];
    const pageItem = (key: MenuKey) => ({
      key, label: pageLabel(key, language, t), onClick: () => onMenuChange(key),
    });
    for (const entry of navigation) {
      const icon = <entry.icon size={17} />;
      if ("pages" in entry) {
        const children = entry.pages.filter(key => canAccessMenu(key, grants)).map(pageItem);
        if (children.length) result.push({ key: entry.key, label: t(entry.key), icon, children });
      } else if (canAccessMenu(entry.key, grants)) {
        result.push({ ...pageItem(entry.key), icon });
      }
    }
    return result;
  }, [language, onMenuChange, permissions, t]);

  // The narrow sidebar hides completely. Keep its inline groups open while it is hidden.
  return <Menu theme="dark" mode="inline" inlineCollapsed={false} items={items} selectedKeys={[activeKey]}
    openKeys={openKeys} onOpenChange={setOpenKeys} />;
}
