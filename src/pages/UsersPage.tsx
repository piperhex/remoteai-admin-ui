import { useState } from "react";
import { Avatar, Badge, Button, Input, Select, Space, Tag, Typography } from "antd";
import type { TablePaginationConfig } from "antd";
import { Database, Edit3, KeyRound, Link2, MessagesSquare, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { usePhoneLayout } from "../hooks/useMediaQuery";
import { RecordToolbar } from "../components/records/RecordToolbar";
import { RecordActions } from "../components/records/RecordActions";
import { RecordTable, type RecordColumns } from "../components/records/RecordTable";
import { LoungeUserModal, type LoungeAdminApi } from './LoungeUserModal';
import { LoungePresence } from './LoungePresence';
import { translateMessage } from '@remoteai/shared/localization/messages';
import { labelForRole } from "../i18n";
import { useI18n } from "../i18n-context";
import { formatDate } from "../utils/format";
import type { PageResult, Profile, RbacRole, Role, UserFilters, UserRow } from "../types";

interface UsersPageProps {
  api: LoungeAdminApi;
  users: PageResult<UserRow>;
  loading: boolean;
  filters: UserFilters;
  profile: Profile | null;
  pendingApprovalCount: number;
  roles: RbacRole[];
  canManage: boolean;
  canBindOfficialAccounts: boolean;
  canManageApprovals: boolean;
  onFiltersChange: (filters: UserFilters) => void;
  onLoadUsers: (page?: number, pageSize?: number) => void | Promise<void>;
  onCreateUser: () => void;
  onEditUser: (user: UserRow) => void;
  onResetPassword: (user: UserRow) => void;
  onOpenAccounts: (user: UserRow) => void;
  onBindPoolAccounts: (users: UserRow[]) => void;
  onRequestApproval: (user: UserRow) => void;
  onDeleteUser: (user: UserRow) => void;
}

export function UsersPage({
  api,
  filters,
  loading,
  pendingApprovalCount,
  profile,
  roles,
  canManage,
  canBindOfficialAccounts,
  canManageApprovals,
  users,
  onCreateUser,
  onDeleteUser,
  onEditUser,
  onFiltersChange,
  onLoadUsers,
  onBindPoolAccounts,
  onOpenAccounts,
  onRequestApproval,
  onResetPassword,
}: UsersPageProps) {
  const { language, t } = useI18n();
  const phone = usePhoneLayout();
  const [selectedUserIds, setSelectedUserIds] = useState<React.Key[]>([]);
  const selectedUsers = users.items.filter(user => selectedUserIds.includes(user.id));
  const [loungeUser, setLoungeUser] = useState<UserRow>();
  const activeVisibleUsers = users.items.filter((item) => !item.disabled).length;
  const adminVisibleUsers = users.items.filter((item) => item.role === "admin").length;
  const roleName = (code: string) => roles.find((role) => role.code === code)?.name ?? labelForRole(code, t);
  const canOpenSyncedData = canManage || canBindOfficialAccounts;

  const columns: RecordColumns<UserRow> = [
    {
      title: t("common.email"),
      dataIndex: "email",
      render: (email: string, row) => (
        <Space>
          <Avatar size={30}>{email.slice(0, 1).toUpperCase()}</Avatar>
          <Space direction="vertical" size={0}>
            <Typography.Text strong>{email}</Typography.Text>
            <Typography.Text type="secondary" copyable={{ text: row.id }}>{row.id}</Typography.Text>
          </Space>
        </Space>
      ),
    },
    {
      title: t("common.role"),
      dataIndex: "role",
      mobile: "badge",
      width: 110,
      render: (role: Role) => <Tag color={role === "admin" ? "blue" : "default"}>{roleName(role)}</Tag>,
    },
    {
      title: t("common.status"),
      dataIndex: "disabled",
      mobile: "badge",
      width: 100,
      render: (disabled: boolean) => (
        <Badge status={disabled ? "default" : "success"} text={disabled ? t("common.disabled") : t("common.enabled")} />
      ),
    },
    { title: t("users.lastLogin"), dataIndex: "lastLoginAt", mobile: "detail",
      width: 180, render: (value) => formatDate(value, language) },
    { title: t("common.createdAt"), dataIndex: "createdAt", mobile: "detail",
      width: 180, render: (value) => formatDate(value, language) },
    {
      title: t("common.actions"),
      key: "actions",
      width: 350,
      render: (_, row) => (
        <RecordActions phone={phone} items={[
          { key: "lounge", label: translateMessage(language, "client.lounge.adminSettings"),
            icon: <MessagesSquare size={15} />, hidden: !canManage, onClick: () => setLoungeUser(row) },
          { key: "accounts", label: t("users.syncAccounts"), icon: <Database size={15} />,
            hidden: !canOpenSyncedData, onClick: () => onOpenAccounts(row) },
          { key: "bind", label: t("users.bindOfficialAccount"), icon: <Link2 size={15} />,
            disabled: !canBindOfficialAccounts, onClick: () => onBindPoolAccounts([row]) },
          { key: "edit", label: t("common.edit"), icon: <Edit3 size={15} />,
            disabled: !canManage, onClick: () => onEditUser(row) },
          { key: "password", label: t("users.resetPassword"), icon: <KeyRound size={15} />,
            disabled: !canManage, onClick: () => onResetPassword(row) },
          { key: "approval", label: t("users.requestApproval"), icon: <ShieldCheck size={15} />,
            disabled: !canManageApprovals || row.role === "admin", onClick: () => onRequestApproval(row) },
          { key: "delete", label: t("common.delete"), danger: true, icon: <Trash2 size={15} />,
            disabled: !canManage || row.id === profile?.id, onClick: () => onDeleteUser(row) },
        ]} />
      ),
    },
  ];

  return (
    <>
      {loungeUser && <LoungeUserModal key={loungeUser.id} user={loungeUser} api={api}
        self={loungeUser.id === profile?.id} close={() => setLoungeUser(undefined)} />}
      <h1 className="page-title">{t("users.title")}</h1>
      <LoungePresence api={api} />
      <div className="summary-grid">
        <div className="metric"><span>{t("users.total")}</span><strong>{users.total}</strong></div>
        <div className="metric"><span>{t("users.activeCurrentPage")}</span><strong>{activeVisibleUsers}</strong></div>
        <div className="metric"><span>{t("users.adminCurrentPage")}</span><strong>{adminVisibleUsers}</strong></div>
        <div className="metric"><span>{t("users.pendingApprovals")}</span><strong>{pendingApprovalCount}</strong></div>
      </div>
      <RecordToolbar onSearch={() => onLoadUsers(1)} onRefresh={() => onLoadUsers()} onReset={() => onFiltersChange({})}
        searchLabel={t("common.filter")} filterCount={Object.values(filters).filter(Boolean).length}
        filters={<>
          <Input
            allowClear
            prefix={<Search size={15} />}
            aria-label={t("users.searchEmail")}
            placeholder={t("users.searchEmail")}
            value={filters.search}
            onChange={(event) => onFiltersChange({ ...filters, search: event.target.value })}
            style={{ width: 240 }}
          />
          <Select
            allowClear
            aria-label={t("common.role")}
            placeholder={t("common.role")}
            value={filters.role}
            onChange={(role) => onFiltersChange({ ...filters, role })}
            options={roles.map((role) => ({ label: role.name, value: role.code }))}
            style={{ width: 130 }}
          />
          <Select
            allowClear
            aria-label={t("common.status")}
            placeholder={t("common.status")}
            value={filters.status}
            onChange={(status) => onFiltersChange({ ...filters, status })}
            options={[{ label: t("common.enabled"), value: "active" }, { label: t("common.disabled"), value: "disabled" }]}
            style={{ width: 130 }}
          />
        </>}>
        {(!phone || selectedUsers.length > 0) && (
          <Button
            icon={<Link2 size={15} />}
            disabled={!canBindOfficialAccounts || !selectedUsers.length}
            onClick={() => onBindPoolAccounts(selectedUsers)}
          >
            {t("users.batchBindAccounts", { count: selectedUsers.length })}
          </Button>
        )}
        {canManage && (
          <Button type="primary" icon={<Plus size={15} />} onClick={onCreateUser}>{t("users.create")}</Button>
        )}
      </RecordToolbar>
      <div className="panel">
        <RecordTable
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={users.items}
          rowSelection={canBindOfficialAccounts ? {
            selectedRowKeys: selectedUserIds,
            onChange: setSelectedUserIds,
          } : undefined}
          pagination={{
            current: users.page,
            pageSize: users.pageSize,
            total: users.total,
            showSizeChanger: true,
          }}
          onChange={(pagination: TablePaginationConfig) => onLoadUsers(pagination.current, pagination.pageSize)}
          scroll={{ x: 1160 }}
        />
      </div>
    </>
  );
}
