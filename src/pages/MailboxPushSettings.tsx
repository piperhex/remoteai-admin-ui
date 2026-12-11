import { useRef, useState } from "react";
import { Alert, App, Button, Form, Input, Modal, Typography } from "antd";
import { BellRing } from "lucide-react";
import { useI18n } from "../i18n-context";

type Props = { api: <T>(path: string, options?: RequestInit) => Promise<T> };
type Values = { privateKey: string; contact: string };

function validContact(raw: string) {
  const value = raw?.trim() ?? "";
  if (!value || /\s/.test(value)) return false;
  if (!value.startsWith("https://")) return /^(?:mailto:)?[^\s@:/]+@[^\s@:/]+$/.test(value);
  try {
    const url = new URL(value);
    return Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

function PushSettingsDialog({ api, close }: Props & { close: () => void }) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  async function save(values: Values) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await api("/admin/api/mailbox/push-settings", { method: "PUT", body: JSON.stringify({
        privateKey: values.privateKey.trim(), contact: values.contact.trim(),
      }) });
      form.resetFields();
      void message.success(t("common.updated"));
      close();
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return <Modal open centered title={t("mailboxPush.settings")} width="min(480px, calc(100% - 32px))"
    onCancel={close} closable={!saving} maskClosable={!saving} keyboard={!saving}
    cancelButtonProps={{ disabled: saving }} cancelText={t("common.cancel")} okText={t("common.save")}
    confirmLoading={saving} onOk={() => form.submit()}>
    <Typography.Paragraph type="secondary">{t("mailboxPush.help")}</Typography.Paragraph>
    <Form form={form} layout="vertical" disabled={saving} onFinish={save} requiredMark={false} autoComplete="off">
      <Form.Item label={t("mailboxPush.privateKey")} name="privateKey"
        rules={[{ required: true, pattern: /^[A-Za-z0-9_-]{43}$/, transform: v => v?.trim(),
          message: t("mailboxPush.invalidKey") }]}>
        <Input type="password" autoComplete="new-password" spellCheck={false} />
      </Form.Item>
      <Form.Item label={t("mailboxPush.contact")} name="contact" rules={[{ validator: async (_, value: string) => {
        if (!validContact(value)) throw Error(t("mailboxPush.invalidContact"));
      } }]}>
        <Input type="password" autoComplete="new-password" spellCheck={false} maxLength={2048} />
      </Form.Item>
      {failed && <Alert type="error" showIcon message={t("mailboxPush.saveFailed")} />}
    </Form>
  </Modal>;
}

export function MailboxPushSettings({ api }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return <>
    <Button icon={<BellRing size={15} />} onClick={() => setOpen(true)}>{t("mailboxPush.settings")}</Button>
    {open && <PushSettingsDialog api={api} close={() => setOpen(false)} />}
  </>;
}
