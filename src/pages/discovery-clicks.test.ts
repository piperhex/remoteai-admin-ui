import { describe, expect, it } from "vitest";
import { translate } from "../i18n";
import { cardName, cardRows, clickSummary, dailyRows, type DiscoveryReport } from "./discovery-clicks";

const none = { clicks: 0, users: 0, platforms: [] };
const mobile = { platform: "web-mobile" as const, clicks: 2, users: 1 };
const android = { platform: "android" as const, clicks: 3, users: 1 };
const total = { clicks: 5, users: 1, platforms: [mobile, android] };
const series = {
  total, daily: [
    { date: "2026-12-31", ...none },
    { date: "2027-01-01", ...total },
  ],
};

describe("Discover click metrics", () => {
  it("uses the distinct count for the selected scope, including cross-platform visitors", () => {
    const history = { ...series, total: { ...total, clicks: 8, users: 2 } };
    expect(clickSummary(history, "all")).toEqual({ today: series.daily[1], total: history.total });
    expect(clickSummary(series, "web-mobile").today).toMatchObject({ clicks: 2, users: 1 });
    expect(clickSummary(series, "linux")).toEqual({ today: none, total: none });
    expect(dailyRows(series, "android")).toEqual([
      { date: "2027-01-01", clicks: 3, users: 1, platforms: [android] },
      { date: "2026-12-31", ...none },
    ]);
    expect(series.daily[0].date).toBe("2026-12-31");
  });

  it("ranks cards for the selected platform without changing the underlying report", () => {
    const data: DiscoveryReport = { summary: series, cards: [
      { card: "notes", ...series },
      { card: "boards", ...series, total: { clicks: 6, users: 1, platforms: [{ ...mobile, clicks: 6 }] } },
    ] };
    expect(cardRows(data, "all").map(row => row.card)).toEqual(["boards", "notes"]);
    expect(cardRows(data, "android").map(row => row.card)).toEqual(["notes", "boards"]);
    expect(data.cards[0].card).toBe("notes");
  });

  it("translates known card IDs and keeps unknown IDs readable across staggered upgrades", () => {
    for (const language of ["en", "zh", "ru"] as const) {
      expect(cardName("notes", key => translate(language, key))).not.toMatch(/notes|discoveryClicks/);
      expect(cardName("new-card", key => translate(language, key))).toBe("new-card");
    }
  });
});
