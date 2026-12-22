import { useRef, useState, type ReactNode } from "react";
import { Button, Table, Typography, type TableColumnType, type TableProps } from "antd";
import type { TableRef } from "antd/es/table";
import { ChevronDown } from "lucide-react";
import { usePhoneLayout } from "../../hooks/useMediaQuery";
import { useI18n } from "../../i18n-context";
import "./RecordTable.css";

// Only flat columns with a single field or a node renderer can be displayed as record cards.
type CellRenderer<Row> = NonNullable<TableColumnType<Row>["render"]>;
type RecordColumn<Row> = Pick<TableColumnType<Row>,
  "width" | "align" | "fixed" | "ellipsis" | "sorter" | "sortOrder" | "responsive"
> & {
  key?: string;
  dataIndex?: Extract<keyof Row, string>;
  title: string;
  render?: (...args: Parameters<CellRenderer<Row>>) => ReactNode;
  renderCard?: (row: Row) => ReactNode;
  mobile?: "heading" | "badge" | "detail";
};

export type RecordColumns<Row> = RecordColumn<Row>[];

export function RecordPreview({ title, text }: { title?: string; text: string }) {
  return (
    <>
      {title}
      <Typography.Text type={title ? "secondary" : undefined} className="record-preview">{text}</Typography.Text>
    </>
  );
}

interface Props<Row extends object> extends Omit<TableProps<Row>, "columns"> {
  columns: RecordColumns<Row>;
  editable?: boolean;
}

function splitColumns<Row>(columns: RecordColumns<Row>, editable: boolean) {
  const heading = editable ? undefined : columns.find(column => column.mobile === "heading") ?? columns[0];
  const actions = columns.find(column => column.key === "actions");
  return {
    heading,
    actions,
    badges: columns.filter(column => column.mobile === "badge"),
    fields: columns.filter(column => !column.mobile && column !== heading && column !== actions),
    details: columns.filter(column => column.mobile === "detail"),
  };
}

interface RecordCardProps<Row> {
  layout: ReturnType<typeof splitColumns<Row>>;
  row: Row;
  index: number;
}

function RecordCard<Row>({ layout, row, index }: RecordCardProps<Row>) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const content = (column: RecordColumn<Row>) => {
    if (column.renderCard) return column.renderCard(row);
    const value = column.dataIndex ? row[column.dataIndex] : undefined;
    return column.render ? column.render(value, row, index) : String(value ?? "—");
  };
  const fields = expanded ? [...layout.fields, ...layout.details] : layout.fields;
  return (
    <article className="record-card" data-expanded={expanded}>
      {layout.heading && <div className="record-heading">{content(layout.heading)}</div>}
      {layout.badges.length > 0 && <div className="record-badges">
        {layout.badges.map(column => <span key={column.title}>{content(column)}</span>)}
      </div>}
      {fields.length > 0 && <dl>
        {fields.map(column => <div key={column.title}>
          <dt>{column.title}</dt>
          <dd>{content(column)}</dd>
        </div>)}
      </dl>}
      <div className="record-footer">
        {layout.details.length > 0 && (
          <Button type="text" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
            icon={<ChevronDown size={16} />}>{t("audit.details")}</Button>
        )}
        {layout.actions && content(layout.actions)}
      </div>
    </article>
  );
}

export function RecordTable<Row extends object>({ columns, editable = false, ...props }: Props<Row>) {
  const phone = usePhoneLayout();
  const table = useRef<TableRef>(null);
  if (!phone) return <Table<Row> {...props} columns={columns} />;

  const layout = splitColumns(columns, editable);
  const sorters = columns.filter(column => column.sorter);
  const headers: RecordColumns<Row> = sorters.length ? sorters : [{ title: layout.heading?.title ?? "" }];
  // Retain each sorting control in the header. The record spans all columns underneath.
  const mobileColumns: TableColumnType<Row>[] = headers.map((column, position) => ({
    title: column.title,
    key: column.key ?? column.dataIndex ?? "record",
    sorter: column.sorter,
    ...("sortOrder" in column && { sortOrder: column.sortOrder }),
    onCell: () => ({ colSpan: position === 0 ? headers.length : 0 }),
    render: position === 0
      ? (_, row, index) => <RecordCard layout={layout} row={row} index={index} />
      : undefined,
  }));
  const classes = [props.className, "record-list", editable && "record-editor"].filter(Boolean).join(" ");
  const scroll = props.scroll?.y ? { y: "min(45dvh, 420px)" } : undefined;
  const onChange: TableProps<Row>["onChange"] = (pagination, filters, sorter, extra) => {
    props.onChange?.(pagination, filters, sorter, extra);
    if (!scroll && extra.action === "paginate") {
      table.current?.nativeElement.scrollIntoView?.({ block: "start" });
    }
  };
  // Keep Ant Design in charge of selection, pagination, sorting and loading in both layouts.
  return <Table<Row> {...props} ref={table} className={classes} size="small" scroll={scroll} onChange={onChange}
    expandable={props.expandable && { ...props.expandable, columnWidth: 40 }}
    showHeader={Boolean(props.rowSelection || sorters.length)} tableLayout="fixed"
    showSorterTooltip={false} columns={mobileColumns} />;
}
