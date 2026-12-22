import { useId, useState, type ReactNode } from "react";
import { Button, Tag } from "antd";
import { Ellipsis, ListFilter, RefreshCw, Search } from "lucide-react";
import { translateMessage } from "@remoteai/shared/localization/messages";
import { usePhoneLayout } from "../../hooks/useMediaQuery";
import { useI18n } from "../../i18n-context";
import "./RecordToolbar.css";

interface Props {
  filters: ReactNode;
  filterCount: number;
  searchLabel: string;
  onSearch: () => void;
  onReset: () => void;
  onRefresh: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}

export function RecordToolbar(props: Props) {
  const { filters, filterCount, searchLabel, onSearch, onRefresh, onReset, actions, children } = props;
  const { language, t } = useI18n();
  const phone = usePhoneLayout();
  const id = useId();
  const [group, setGroup] = useState<"filters" | "actions">();
  const toggle = (next: typeof group) => setGroup(group === next ? undefined : next);
  const refresh = <Button icon={<RefreshCw size={15} />} onClick={onRefresh} aria-label={t("common.refresh")}>
    {!phone && t("common.refresh")}
  </Button>;
  const form = (
    <form className="toolbar-left" id={id} onSubmit={event => {
      event.preventDefault();
      onSearch();
      setGroup(undefined);
    }}>
      {filters}
      {phone ? (
        <div className="record-filter-actions">
          <Button disabled={!filterCount} onClick={onReset}>{translateMessage(language, "client.shared.reset")}</Button>
          <Button htmlType="submit" type="primary" icon={<Search size={15} />}>{t("common.search")}</Button>
        </div>
      ) : <Button htmlType="submit" icon={<Search size={15} />}>{searchLabel}</Button>}
    </form>
  );
  if (!phone) return <div className="toolbar">
    {form}
    <div className="toolbar-right">{refresh}{actions}{children}</div>
  </div>;
  return (
    <div className="toolbar record-toolbar">
      <div className="toolbar-right">
        <Button icon={<ListFilter size={16} />} onClick={() => toggle("filters")}
          aria-expanded={group === "filters"} aria-controls={id}>
          {t("common.filter")}{filterCount > 0 && <Tag color="blue">{filterCount}</Tag>}
        </Button>
        {refresh}
        {actions && <Button icon={<Ellipsis size={16} />} onClick={() => toggle("actions")}
          aria-expanded={group === "actions"} aria-controls={id + "-actions"}>{t("common.actions")}</Button>}
        {children}
      </div>
      <div hidden={group !== "filters"}>{form}</div>
      {actions && <div hidden={group !== "actions"} id={id + "-actions"}>
        <div className="toolbar-right">{actions}</div>
      </div>}
    </div>
  );
}
