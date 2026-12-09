import { useEffect, useRef, useState } from "react";
import { Alert, Button, Col, Divider, Form, Input, Modal, Row, Skeleton, Typography } from "antd";
import { Mail } from "lucide-react";
import { useI18n } from "../i18n-context";

type Provider = "google" | "microsoft";
type Status = { clientId: string; hasSecret: boolean };
type Snapshot = Record<Provider, Status> & { callbackUrl: string; revision: string };
type Pair = { clientId: string; clientSecret: string };
type Values = Record<Provider, Pair> & { callbackUrl: string };
type Props = { api: <T>(path: string, options?: RequestInit) => Promise<T> };
const endpoint = "/admin/api/mailbox/oauth-settings";
const callbackPath = "/api/mailbox/oauth/callback";
const providers = ["google", "microsoft"] as const;

function validCallback(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.pathname === callbackPath
      && !value.includes("?") && !value.includes("#");
  } catch { return false; }
}

function ProviderFields({ provider, saved }: { provider: Provider; saved: Status }) {
  const { t } = useI18n();
  const form = Form.useFormInstance<Values>();
  const clientId = Form.useWatch([provider, "clientId"], form)?.trim() ?? "";
  const canRetain = Boolean(clientId) && clientId === saved.clientId && saved.hasSecret;
  return <>
    <Divider orientation="left" plain>{t(`mailboxOAuth.${provider}`)}</Divider>
    <Row gutter={16}>
      <Col xs={24} sm={12}>
        <Form.Item label={t("mailboxOAuth.id")} name={[provider, "clientId"]}>
          <Input autoComplete="off" spellCheck={false} maxLength={2048} allowClear />
        </Form.Item>
      </Col>
      <Col xs={24} sm={12}>
        <Form.Item label={t("mailboxOAuth.secret")} name={[provider, "clientSecret"]}
          extra={canRetain ? t("mailboxOAuth.retained") : undefined}
          dependencies={[[provider, "clientId"]]} rules={[{ validator: async (_, value: string) => {
            const id = form.getFieldValue([provider, "clientId"])?.trim() ?? "";
            const keep = id === saved.clientId && saved.hasSecret;
            if (Boolean(id) !== Boolean(value?.trim() || (id && keep))) throw Error(t("mailboxOAuth.invalidPair"));
          } }]}>
          <Input.Password autoComplete="new-password" maxLength={2048} />
        </Form.Item>
      </Col>
    </Row>
  </>;
}

function SettingsDialog({ api, close }: Props & { close: () => void }) {
  const { t } = useI18n();
  const [form] = Form.useForm<Values>();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<"loadFailed" | "saveFailed">();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    setFailure(undefined);
    void api<Snapshot>(endpoint).then(data => {
      if (active) setSnapshot(data);
    }).catch(() => { if (active) setFailure("loadFailed"); });
    return () => { active = false; };
  }, [api, attempt]);

  async function save(values: Values) {
    if (!snapshot || busy.current) return;
    busy.current = true;
    setSaving(true);
    setFailure(undefined);
    try {
      await api(endpoint, { method: "PUT", body: JSON.stringify({ ...values, revision: snapshot.revision }) });
      close();
    } catch {
      setFailure("saveFailed");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return <Modal open centered title={t("mailboxOAuth.settings")} width="min(680px, calc(100% - 32px))"
    onCancel={close} closable={!saving}
    maskClosable={!saving} keyboard={!saving} cancelButtonProps={{ disabled: saving }} cancelText={t("common.cancel")}
    okText={t("common.save")} confirmLoading={saving} okButtonProps={{ disabled: !snapshot }} onOk={() => form.submit()}>
    {failure && <Alert type="error" showIcon message={t(`mailboxOAuth.${failure}`)} action={failure === "loadFailed"
      ? <Button size="small" onClick={() => setAttempt(value => value + 1)}>{t("common.refresh")}</Button> : undefined} />}
    {!snapshot && !failure && <Skeleton active />}
    {snapshot && <Form form={form} layout="vertical" disabled={saving} requiredMark={false}
      style={{ marginTop: 20 }} onFinish={save} initialValues={{
        callbackUrl: snapshot.callbackUrl,
        google: { clientId: snapshot.google.clientId, clientSecret: "" },
        microsoft: { clientId: snapshot.microsoft.clientId, clientSecret: "" },
      }}>
      <Form.Item label={t("mailboxOAuth.callback")} name="callbackUrl" extra={t("mailboxOAuth.callbackHelp")}
        rules={[{ validator: async (_, raw: string) => {
          const value = raw?.trim() ?? "";
          const hasProvider = providers.some(provider => form.getFieldValue([provider, "clientId"])?.trim());
          if ((hasProvider || value) && !validCallback(value)) throw Error(t("mailboxOAuth.invalidCallback"));
        } }]}>
        <Input type="url" autoComplete="off" spellCheck={false} maxLength={2048}
          placeholder={`https://mail.example.com${callbackPath}`} />
      </Form.Item>
      {providers.map(provider => <ProviderFields key={provider} provider={provider} saved={snapshot[provider]} />)}
      <Typography.Text type="secondary">{t("mailboxOAuth.pairHelp")}</Typography.Text>
    </Form>}
  </Modal>;
}

export function MailboxOAuthSettings({ api }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return <>
    <Button icon={<Mail size={15} />} onClick={() => setOpen(true)}>{t("mailboxOAuth.settings")}</Button>
    {open && <SettingsDialog api={api} close={() => setOpen(false)} />}
  </>;
}
