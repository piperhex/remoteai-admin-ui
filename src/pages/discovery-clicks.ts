import type { Translate } from "../i18n";
import { hasTranslation } from "../i18n";
import type { TelemetryPlatform } from "../types";
import { dashboardPlatforms } from "./dashboard-trend";

type ClickPlatform = TelemetryPlatform | "web-desktop" | "web-mobile";
export type PlatformFilter = ClickPlatform | "all";

interface Counts {
  clicks: number;
  users: number;
}

interface PlatformCounts extends Counts {
  platform: ClickPlatform;
}

export interface DiscoveryCounts extends Counts {
  platforms: PlatformCounts[];
}

export interface ClickSeries {
  total: DiscoveryCounts;
  daily: Array<DiscoveryCounts & { date: string }>;
}

export interface DiscoveryReport {
  summary: ClickSeries;
  cards: Array<ClickSeries & { card: string }>;
}

export function clickPlatforms(t: Translate) {
  return [
    ...dashboardPlatforms,
    { name: "web-desktop" as const, label: t("discoveryClicks.webDesktop") },
    { name: "web-mobile" as const, label: t("discoveryClicks.webMobile") },
  ];
}

export function cardName(card: string, t: Translate) {
  const key = `discoveryClicks.card.${card}`;
  return hasTranslation(key) ? t(key) : card;
}

const empty: DiscoveryCounts = { clicks: 0, users: 0, platforms: [] };

// The server deduplicates each scope. Summing unique counts across platforms or cards overcounts users.
export function countsFor(value: DiscoveryCounts, platform: PlatformFilter): DiscoveryCounts {
  if (platform === "all") return value;
  const counts = value.platforms.find(item => item.platform === platform);
  return counts ? { clicks: counts.clicks, users: counts.users, platforms: [counts] } : empty;
}

export function clickSummary(series: ClickSeries, platform: PlatformFilter) {
  return {
    today: countsFor(series.daily.at(-1) ?? empty, platform),
    total: countsFor(series.total, platform),
  };
}

export function cardRows(report: DiscoveryReport, platform: PlatformFilter) {
  return report.cards.map(series => ({ card: series.card, ...clickSummary(series, platform) }))
    .sort((a, b) => b.total.clicks - a.total.clicks || b.today.clicks - a.today.clicks);
}

export function dailyRows(series: ClickSeries, platform: PlatformFilter) {
  return series.daily.map(day => ({ date: day.date, ...countsFor(day, platform) })).reverse();
}
