import { useMemo, useState } from "react";
import { Alert, Button, Empty, Segmented, Select, Skeleton, Table, type TableColumnsType } from "antd";
import { CalendarDays, ChevronRight, LayoutGrid, MousePointerClick, Users } from "lucide-react";
import type { Translate } from "../i18n";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useI18n } from "../i18n-context";
import {
  cardName, cardRows, clickPlatforms, clickSummary, dailyRows,
  type ClickSeries, type DiscoveryCounts, type DiscoveryReport, type PlatformFilter,
} from "./discovery-clicks";
import "./discovery-clicks.css";

interface Props {
  data?: DiscoveryReport;
  error?: boolean;
  loading: boolean;
  refresh: () => void;
}

type View = "cards" | "days";
type CardRow = ReturnType<typeof cardRows>[number];
type DailyRow = ReturnType<typeof dailyRows>[number];

// Leave the first two metrics beside the pinned label before scrolling to the platform breakdown.
function useColumnWidths() {
  const compact = useMediaQuery("(max-width: 575px)");
  const narrow = useMediaQuery("(max-width: 365px)");
  if (narrow) return { label: 96, metric: 80, clicks: 80, users: 80 };
  return compact
    ? { label: 108, metric: 100, clicks: 100, users: 100 }
    : { label: 146, metric: 116, clicks: 160, users: 130 };
}

function platformColumns<Row>(
  t: Translate, format: Intl.NumberFormat, counts: (row: Row) => DiscoveryCounts,
): TableColumnsType<Row> {
  return clickPlatforms(t).map(({ name, label }) => ({
    title: label,
    key: name,
    align: "right",
    render: (_, row) => {
      const item = counts(row).platforms.find(entry => entry.platform === name);
      return item ? format.format(item.clicks) : <span className="discovery-no-clicks">—</span>;
    },
  }));
}

interface SeriesProps {
  series: ClickSeries;
  filter: PlatformFilter;
  format: Intl.NumberFormat;
}

function ClickMetrics({ series, filter, format }: SeriesProps) {
  const { t } = useI18n();
  const { today, total } = clickSummary(series, filter);
  const metrics = [
    { label: t("discoveryClicks.todayClicks"), value: today.clicks, icon: MousePointerClick },
    { label: t("discoveryClicks.todayUsers"), value: today.users, icon: Users },
    { label: t("discoveryClicks.totalClicks"), value: total.clicks, icon: MousePointerClick },
    { label: t("discoveryClicks.totalUsers"), value: total.users, icon: Users },
  ];
  return <dl className="discovery-metrics">
    {metrics.map(({ label, value, icon: Icon }) => <div key={label}>
      <dt><Icon size={15} aria-hidden />{label}</dt>
      <dd>{format.format(value)}</dd>
    </div>)}
  </dl>;
}

function DailyClicks({ series, filter, format }: SeriesProps) {
  const { t } = useI18n();
  const width = useColumnWidths();
  const rows = dailyRows(series, filter);
  const max = Math.max(1, ...rows.map(row => row.clicks));
  const columns: TableColumnsType<DailyRow> = [
    { title: t("dashboard.activityDate"), dataIndex: "date", width: width.label, fixed: "left" },
    { title: t("discoveryClicks.dailyClicks"), dataIndex: "clicks", align: "right", width: width.clicks,
      render: (clicks: number) => <div className="discovery-day-count">
        <span aria-hidden style={{ width: `${clicks / max * 100}%` }} />{format.format(clicks)}
      </div> },
    { title: t("discoveryClicks.dailyUsers"), dataIndex: "users", align: "right", width: width.users,
      render: format.format },
  ];
  if (filter === "all") columns.push({
    title: t("discoveryClicks.dailyPlatforms"), key: "platforms",
    children: platformColumns<DailyRow>(t, format, row => row),
  });
  return <Table rowKey="date" dataSource={rows} columns={columns} size="small"
    scroll={{ x: "max-content" }}
    pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }} />;
}

interface CardTableProps {
  data: DiscoveryReport;
  filter: PlatformFilter;
  format: Intl.NumberFormat;
  open: (card: string) => void;
}

function CardClicks({ data, filter, format, open }: CardTableProps) {
  const { t } = useI18n();
  const { label, metric } = useColumnWidths();
  const columns: TableColumnsType<CardRow> = [
    { title: t("discoveryClicks.card"), dataIndex: "card", width: label, fixed: "left", render: (card: string) => {
      const name = cardName(card, t);
      return <Button type="link" className="discovery-card-link" size="small" onClick={() => open(card)}
        aria-label={t("discoveryClicks.openDaily", { card: name })}>
        {name}<ChevronRight size={14} aria-hidden />
      </Button>;
    } },
    { title: t("discoveryClicks.todayClicks"), dataIndex: ["today", "clicks"], align: "right", width: metric,
      render: format.format, sorter: (a, b) => a.today.clicks - b.today.clicks },
    { title: t("discoveryClicks.todayUsers"), dataIndex: ["today", "users"], align: "right", width: metric,
      render: format.format, sorter: (a, b) => a.today.users - b.today.users },
    { title: t("discoveryClicks.totalClicks"), dataIndex: ["total", "clicks"], align: "right", width: metric,
      render: format.format, sorter: (a, b) => a.total.clicks - b.total.clicks },
    { title: t("discoveryClicks.totalUsers"), dataIndex: ["total", "users"], align: "right", width: metric,
      render: format.format, sorter: (a, b) => a.total.users - b.total.users },
  ];
  if (filter === "all") columns.push({
    title: t("discoveryClicks.totalPlatforms"), key: "platforms",
    children: platformColumns<CardRow>(t, format, row => row.total),
  });
  return <Table rowKey="card" dataSource={cardRows(data, filter)} size="small" columns={columns}
    scroll={{ x: "max-content" }}
    pagination={{ pageSize: 7, showSizeChanger: false, hideOnSinglePage: true }} />;
}

export function DiscoveryClicksPanel({ data, loading, error, refresh }: Props) {
  const { t, language } = useI18n();
  const format = useMemo(() => new Intl.NumberFormat(language), [language]);
  const [view, setView] = useState<View>("cards");
  const [card, setCard] = useState("");
  const [filter, setFilter] = useState<PlatformFilter>("all");
  const selected = data?.cards.find(item => item.card === card);
  const series = view === "days" && selected ? selected : data?.summary;
  const open = (id: string) => { setCard(id); setView("days"); };
  const hasClicks = series && clickSummary(series, filter).total.clicks > 0;

  return <article className="dashboard-panel discovery-clicks" aria-busy={loading}>
    <div className="discovery-heading">
      <div className="dashboard-panel-heading">
        <div>
          <h2>{t("discoveryClicks.title")}</h2>
          <span>{t("discoveryClicks.note")}</span>
        </div>
      </div>
      <div className="discovery-controls">
        <Segmented<View> value={view} onChange={setView} options={[
          { value: "cards", icon: <LayoutGrid size={14} />, label: t("discoveryClicks.byCard") },
          { value: "days", icon: <CalendarDays size={14} />, label: t("discoveryClicks.byDay") },
        ]} />
        {view === "days" && <Select aria-label={t("discoveryClicks.card")} value={selected?.card ?? ""}
          popupMatchSelectWidth={false}
          onChange={setCard} disabled={!data} options={[
            { value: "", label: t("discoveryClicks.allCards") },
            ...(data?.cards ?? []).map(item => ({ value: item.card, label: cardName(item.card, t) })),
          ]} />}
        <Select<PlatformFilter> aria-label={t("discoveryClicks.platform")} value={filter}
          onChange={setFilter} disabled={!data} options={[
            { value: "all", label: t("discoveryClicks.allPlatforms") },
            ...clickPlatforms(t).map(item => ({ value: item.name, label: item.label })),
          ]} />
      </div>
    </div>
    {error && <Alert type="warning" message={t("discoveryClicks.failed")} showIcon
      action={<Button size="small" onClick={refresh}>{t("common.refresh")}</Button>} />}
    {loading && !data && <Skeleton active paragraph={{ rows: 4 }} />}
    {data && series && <>
      <ClickMetrics series={series} filter={filter} format={format} />
      {!hasClicks && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("discoveryClicks.empty")} />}
      {hasClicks && view === "cards" &&
        <CardClicks key={filter} data={data} filter={filter} format={format} open={open} />}
      {hasClicks && view === "days" && <>
        <div className="discovery-dates">{series.daily[0].date} → {series.daily.at(-1)?.date}</div>
        <DailyClicks key={card + filter} series={series} filter={filter} format={format} />
      </>}
    </>}
  </article>;
}
