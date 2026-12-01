import { useEffect, useRef, useState } from "react";
import { Alert, Button, Form, Input, Modal, Space, Typography } from "antd";
import { Settings } from "lucide-react";
import { en, zh } from "@remoteai/i18n/copy/admin/antigravityOAuth";
import type { OfficialModelsProps } from "../hooks/useOfficialModels";
import { useI18n } from "../i18n-context";

type Pair = { clientId: string; clientSecret: string };
type Props = Pick<OfficialModelsProps, "api">;
const endpoint = "/admin/api/antigravity/oauth-client";

function SettingsDialog({ api, close }: Props & { close: () => void }) {
  const { language, t } = useI18n();
  const copy = language === "zh" ? zh : en;
  const [pair, setPair] = useState<Pair>();
  const [failure, setFailure] = useState<"loadFailed" | "saveFailed">();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    setFailure(undefined);
    setPair(undefined);
    void api<Pair>(endpoint).then(value => { if (active) setPair(value); })
      .catch(() => { if (active) setFailure("loadFailed"); });
    return () => { active = false; };
  }, [api, attempt]);

  async function save() {
    if (!pair || pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailure(undefined);
    try {
      await api<Pair>(endpoint, { method: "PUT", body: JSON.stringify(pair) });
      close();
    } catch {
      setFailure("saveFailed");
      setSaving(false);
    } finally {
      pending.current = false;
    }
  }

  const complete = pair && Boolean(pair.clientId.trim()) === Boolean(pair.clientSecret.trim());
  return <Modal open title={copy.settings} onCancel={close} closable={!saving} keyboard={!saving}
    maskClosable={!saving} cancelButtonProps={{ disabled: saving }} cancelText={t("common.cancel")}
    okText={t("common.save")} onOk={save} confirmLoading={saving} okButtonProps={{ disabled: !complete }}>
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Paragraph type="secondary">{copy.public}</Typography.Paragraph>
      {failure && <Alert type="error" showIcon message={copy[failure]} action={
        <Button size="small" onClick={() => setAttempt(value => value + 1)}>{t("common.refresh")}</Button>} />}
      <Form layout="vertical" disabled={!pair || saving}>
        <Form.Item label={copy.clientId} htmlFor="antigravity-client-id">
          <Input id="antigravity-client-id" autoComplete="off" maxLength={1024} value={pair?.clientId ?? ""}
            onChange={event => pair && setPair({ ...pair, clientId: event.target.value })} />
        </Form.Item>
        <Form.Item label={copy.clientSecret} htmlFor="antigravity-client-secret">
          <Input.Password id="antigravity-client-secret" autoComplete="new-password" maxLength={1024}
            value={pair?.clientSecret ?? ""}
            onChange={event => pair && setPair({ ...pair, clientSecret: event.target.value })} />
        </Form.Item>
      </Form>
    </Space>
  </Modal>;
}

export function AntigravityOAuthSettings({ api }: Props) {
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  return <>
    <Button icon={<Settings size={15} />} onClick={() => setOpen(true)}>{(language === "zh" ? zh : en).settings}</Button>
    {open && <SettingsDialog api={api} close={() => setOpen(false)} />}
  </>;
}
