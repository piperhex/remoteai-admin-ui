import { useEffect, useState } from "react";
import { Badge, Button, Input, Tag, Typography } from "antd";
import type { TablePaginationConfig } from "antd";
import { Edit3, Files, Link2, LogIn, Plus, Trash2 } from "lucide-react";
import { usePhoneLayout } from "../hooks/useMediaQuery";
import { RecordToolbar } from "../components/records/RecordToolbar";
import { RecordActions } from "../components/records/RecordActions";
import { RecordTable, type RecordColumns } from "../components/records/RecordTable";
import { useI18n } from "../i18n-context";
import type { PageResult, SystemAccount, SystemAccountFilters } from "../types";
import { formatDate } from "../utils/format";
import { AntigravityOAuthSettings } from "./AntigravityOAuthSettings";
import type { OfficialModelsProps } from "../hooks/useOfficialModels";

interface OfficialAccountsPageProps {
  api: OfficialModelsProps["api"];
  accounts: PageResult<SystemAccount>;
  loading: boolean;
  filters: SystemAccountFilters;
  onFiltersChange: (value: SystemAccountFilters) => void;
  onLoadAccounts: (page?: number, pageSize?: number) => void | Promise<void>;
  onCreate: () => void;
  onCompatibleCreate: () => void;
  onSub2apiCreate: () => void;
  onOAuthCreate: () => void;
  onEdit: (account: SystemAccount) => void;
  onBind: (account: SystemAccount) => void;
  onDelete: (account: SystemAccount) => void;
  onBatchBind: (accounts: SystemAccount[]) => void;
  onBatchDelete: (accounts: SystemAccount[]) => void;
  canManage: boolean;
}

export function OfficialAccountsPage({
  api,
  accounts,
  loading,
  filters,
  onBind,
  onBatchBind,
  onBatchDelete,
  onCreate,
  onCompatibleCreate,
  onSub2apiCreate,
  onOAuthCreate,
  onDelete,
  onEdit,
  onLoadAccounts,
  onFiltersChange,
  canManage,
}: OfficialAccountsPageProps) {
  const { language, t } = useI18n();
  const phone = usePhoneLayout();
  const [selectedAccounts, setSelectedAccounts] = useState<SystemAccount[]>([]);
  const updateFilter = (key: keyof SystemAccountFilters, value: string) => {
    onFiltersChange({ ...filters, [key]: value });
  };
  useEffect(() => {
    const visibleIds = new Set(accounts.items.map((account) => account.id));
    setSelectedAccounts((current) => current.filter((account) => visibleIds.has(account.id)));
  }, [accounts.items]);
  const columns: RecordColumns<SystemAccount> = [
    {
      title: t("common.email"),
      dataIndex: "email",
      render: (email: string, row) => (
        <div>
          <Typography.Text strong>{email}</Typography.Text>
          <br />
          <Typography.Text type="secondary" copyable={{ text: row.syncAccountId }}>
            {row.syncAccountId}
          </Typography.Text>
        </div>
      ),
    },
    { title: t("common.plan"), dataIndex: "plan", mobile: "badge", width: 120, render: (value) => <Tag>{value}</Tag> },
    {
      title: t("officialAccounts.source"),
      dataIndex: "source",
      mobile: "badge",
      width: 120,
      render: (source: SystemAccount["source"]) => (
        <Tag color={source === "desktop" ? "cyan" : "purple"}>
          {t(source === "desktop" ? "officialAccounts.sourceDesktop" : "officialAccounts.sourceAdmin")}
        </Tag>
      ),
    },
    {
      title: t("officialAccounts.addedBy"),
      dataIndex: "addedByEmail",
      mobile: "detail",
      width: 220,
      render: (email: string | null, row) => email ? (
        <div>
          <Typography.Text>{email}</Typography.Text>
          {row.addedByUserId && (
            <>
              <br />
              <Typography.Text type="secondary" copyable={{ text: row.addedByUserId }}>
                {row.addedByUserId}
              </Typography.Text>
            </>
          )}
        </div>
      ) : "-",
    },
    { title: t("common.note"), dataIndex: "note", mobile: "detail", ellipsis: true, render: (value) => value || "-" },
    {
      title: t("officialAccounts.boundUsers"),
      dataIndex: "boundUserCount",
      width: 120,
      render: (count: number) => (
        <Badge count={count} showZero color={count ? "#1677ff" : "#94a3b8"} />
      ),
    },
    {
      title: t("common.lastModifiedAt"),
      dataIndex: "lastModifiedAt",
      mobile: "detail",
      width: 180,
      render: (value) => formatDate(value, language),
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: 150,
      render: (_, row) => (
        <RecordActions phone={phone} items={[
          { key: "bind", label: t("officialAccounts.bindUsers"), icon: <Link2 size={15} />,
            disabled: !canManage, onClick: () => onBind(row) },
          { key: "edit", label: t("common.edit"), icon: <Edit3 size={15} />,
            disabled: !canManage, onClick: () => onEdit(row) },
          { key: "delete", label: t("common.delete"), icon: <Trash2 size={15} />,
            danger: true, disabled: !canManage, onClick: () => onDelete(row) },
        ]} />
      ),
    },
  ];

  return (
    <>
      <h1 className="page-title">{t("officialAccounts.title")}</h1>
      <RecordToolbar onSearch={() => onLoadAccounts(1)} onRefresh={() => onLoadAccounts()}
        onReset={() => onFiltersChange({})}
        searchLabel={t("common.search")} filterCount={Object.values(filters).filter(Boolean).length}
        filters={<>
          {(["email", "plan", "note", "addedByEmail", "boundUserCount"] as const).map((key) => (
            <Input
              key={key}
              allowClear
              type={key === "boundUserCount" ? "number" : "text"}
              min={key === "boundUserCount" ? 0 : undefined}
              aria-label={t(`officialAccounts.filter.${key}`)}
              placeholder={t(`officialAccounts.filter.${key}`)}
              value={filters[key]}
              onChange={(event) => updateFilter(key, event.target.value)}
              style={{ width: key === "boundUserCount" ? 150 : 180 }}
            />
          ))}
        </>}
        actions={canManage && <>
          <AntigravityOAuthSettings api={api} />
          <Button
            icon={<Link2 size={15} />}
            disabled={!selectedAccounts.length}
            onClick={() => onBatchBind(selectedAccounts)}
          >
            {t("officialAccounts.batchBind", { count: selectedAccounts.length })}
          </Button>
          <Button
            danger
            icon={<Trash2 size={15} />}
            disabled={!selectedAccounts.length}
            onClick={() => onBatchDelete(selectedAccounts)}
          >
            {t("officialAccounts.batchDelete", { count: selectedAccounts.length })}
          </Button>
          <Button icon={<Plus size={15} />} onClick={onCreate}>
            {t("officialAccounts.createWithAuthJson")}
          </Button>
          <Button icon={<Files size={15} />} onClick={onCompatibleCreate}>
            {t("officialAccounts.compatibleImport")}
          </Button>
          <Button icon={<Files size={15} />} onClick={onSub2apiCreate}>
            {t("officialAccounts.sub2apiImport")}
          </Button>
          <Button type="primary" icon={<LogIn size={15} />} onClick={onOAuthCreate}>
            {t("officialAccounts.oauthCreate")}
          </Button>
        </>}
      />
      <div className="panel">
        <RecordTable
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={accounts.items}
          rowSelection={canManage ? {
            selectedRowKeys: selectedAccounts.map((account) => account.id),
            onChange: (_keys, rows) => setSelectedAccounts(rows),
          } : undefined}
          pagination={{
            current: accounts.page,
            pageSize: accounts.pageSize,
            total: accounts.total,
            showSizeChanger: true,
          }}
          onChange={(pagination: TablePaginationConfig) => onLoadAccounts(pagination.current, pagination.pageSize)}
          scroll={{ x: 1340 }}
        />
      </div>
    </>
  );
}
