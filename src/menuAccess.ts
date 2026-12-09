import type { MenuKey, Permission, Profile } from "./types";

const menuPermissions: Record<MenuKey, Permission> = {
  chatTraffic: "admin.chat-traffic.read",
  chatSettings: "admin.chat-settings.read",
  updateSharing: "admin.update-sharing.read",
  dashboard: "admin.dashboard.read",
  myAccounts: "self.accounts.read",
  users: "admin.users.read",
  roles: "admin.roles.read",
  officialAccounts: "admin.official-accounts.read",
  officialModels: "admin.official-accounts.read",
  announcement: "admin.announcements.read",
  browserAgents: "admin.browser-agents.read",
  browserHome: "admin.browser-home.read",
  browserExtensions: "admin.browser-extensions.read",
  fileSharing: "admin.file-sharing.read",
  currency: "admin.currency.read",
  tokenPricing: "admin.token-pricing.read",
  providerMarket: "admin.provider-market.read",
  codexHomePresets: "admin.codex-home-presets.read",
  emailTemplates: "admin.email-templates.read",
  skills: "admin.skills.read",
  promptPlugins: "admin.prompt-plugins.read",
  feedback: "admin.feedback.read",
  telemetry: "admin.telemetry.read",
  audit: "admin.audit-logs.read",
  invitations: "admin.invitations.read",
  approvals: "admin.approvals.read",
};

const menuOrder: MenuKey[] = [
  "dashboard",
  "users",
  "roles",
  "myAccounts",
  "officialAccounts",
  "officialModels",
  "announcement",
  "browserHome",
  "browserAgents",
  "browserExtensions",
  "fileSharing",
  "currency",
  "tokenPricing",
  "providerMarket",
  "chatSettings",
  "updateSharing",
  "chatTraffic",
  "codexHomePresets",
  "emailTemplates",
  "skills",
  "promptPlugins",
  "feedback",
  "telemetry",
  "audit",
  "invitations",
  "approvals",
];

export function firstAccessibleMenu(profile: Profile | null | undefined): MenuKey {
  const permissions = new Set(profile?.permissions ?? []);
  return menuOrder.find(key => canAccessMenu(key, permissions)) ?? "myAccounts";
}

export function canAccessMenu(key: MenuKey, permissions: ReadonlySet<Permission>) {
  return permissions.has(menuPermissions[key])
    || (key === "emailTemplates" && permissions.has("admin.mail-services.manage"))
    || (key === "officialAccounts" && permissions.has("admin.official-accounts.read-own"));
}
