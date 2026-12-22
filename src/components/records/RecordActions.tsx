import type { ReactNode } from "react";
import { Button, Dropdown, Tooltip } from "antd";
import { Ellipsis } from "lucide-react";
import { useI18n } from "../../i18n-context";

interface Action {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

export function RecordActions({ phone, items }: { phone: boolean; items: Action[] }) {
  const { t } = useI18n();
  const visible = items.flatMap(({ hidden, ...item }) => hidden ? [] : [item]);
  if (phone) return (
    <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: visible }}
      align={{ offset: [0, 0], overflow: { adjustX: true, adjustY: true, shiftY: true } }}
      overlayClassName="admin-record-menu">
      <Button icon={<Ellipsis size={17} />} aria-haspopup="menu">{t("common.actions")}</Button>
    </Dropdown>
  );
  return (
    <div className="table-actions">
      {visible.map(({ key, label, icon, onClick, danger, disabled }) => (
        <Tooltip key={key} title={label} styles={{ root: { maxWidth: 400 } }}>
          <Button className="icon-button" aria-label={label} icon={icon}
            onClick={onClick} danger={danger} disabled={disabled} />
        </Tooltip>
      ))}
    </div>
  );
}
