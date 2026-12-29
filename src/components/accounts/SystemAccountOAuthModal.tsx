import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, App as AntApp, Button, Modal, Spin, Typography } from "antd";
import { ExternalLink, RefreshCw } from "lucide-react";
import { useI18n } from "../../i18n-context";
import { AdminUpdatesContext } from "../../hooks/adminUpdates";
import type { ApiClient } from "../../types";

interface SystemAccountOAuthModalProps {
  open: boolean;
  api: ApiClient;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

interface OAuthStartResult {
  sessionId: string;
  verificationUrl: string;
  userCode: string;
}

type OAuthStatus =
  | { status: "pending" }
  | { status: "complete"; account: { id: string; email: string } }
  | { status: "failed"; message?: string };

export function SystemAccountOAuthModal({
  api,
  onClose,
  onSaved,
  open,
}: SystemAccountOAuthModalProps) {
  const { message } = AntApp.useApp();
  const { t } = useI18n();
  const [session, setSession] = useState<OAuthStartResult | null>(null);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const updates = useContext(AdminUpdatesContext);
  const [manual, setManual] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startRequest = useRef<AbortController>();
  const refresh = useRef<() => void>();
  const handlers = useRef({ api, message, t, onClose, onSaved });
  useLayoutEffect(() => { handlers.current = { api, message, t, onClose, onSaved }; });

  const start = useCallback(async () => {
    startRequest.current?.abort();
    const controller = new AbortController();
    startRequest.current = controller;
    setStarting(true);
    setFailure(null);
    setSession(null);
    setManual(false);
    setRefreshing(false);
    try {
      const result = await handlers.current.api<OAuthStartResult>("/admin/api/official-accounts/oauth/start", {
        method: "POST", signal: controller.signal,
      });
      if (!controller.signal.aborted) setSession(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      const detail = (error as Error).message;
      setFailure(detail);
      handlers.current.message.error(detail);
    } finally {
      if (!controller.signal.aborted) setStarting(false);
    }
  }, []);

  useEffect(() => {
    if (!open) { setSession(null); setFailure(null); return; }
    let active = true;
    queueMicrotask(() => { if (active) void start(); });
    return () => { active = false; startRequest.current?.abort(); };
  }, [open, start]);

  useEffect(() => {
    if (!open || !session || failure) return;
    let settled = false;
    let active = true;
    let request: AbortController | undefined;
    const fail = (detail?: string) => {
      if (!active || settled) return;
      settled = true;
      const reason = detail || handlers.current.t("officialAccounts.oauthFailed");
      setFailure(reason);
      handlers.current.message.error(reason);
    };
    const accept = (result: OAuthStatus) => {
      if (!active || settled || result.status === "pending") return;
      if (result.status === "failed") { fail(result.message); return; }
      if (result.status !== "complete") return;
      settled = true;
      request?.abort();
      handlers.current.message.success(handlers.current.t("officialAccounts.oauthSuccess"));
      void Promise.resolve().then(() => handlers.current.onSaved()).catch(() => {
        if (active) handlers.current.message.error(handlers.current.t("officialAccounts.oauthFailed"));
      }).finally(() => { if (active) handlers.current.onClose(); });
    };
    const offline = () => { if (active && !settled) setManual(true); };
    // The legacy operation remains available only on a deliberate click.
    refresh.current = async () => {
      if (request || !active || settled) return;
      request = new AbortController();
      setRefreshing(true);
      try {
        accept(await api<OAuthStatus>(`/admin/api/official-accounts/oauth/${session.sessionId}/poll`, {
          method: "POST", signal: request.signal,
        }));
      } catch (error) {
        if (!request.signal.aborted) fail((error as Error).message);
      } finally {
        request = undefined;
        if (active) setRefreshing(false);
      }
    };
    const release = updates?.subscribe<OAuthStatus>(
      { topic: "admin-official-oauth", sessionId: session.sessionId },
      result => { setManual(false); accept(result); },
      code => { if (code === "unavailable") offline(); else fail(); },
      offline,
    );
    if (!updates) offline();
    return () => {
      active = false;
      refresh.current = undefined;
      request?.abort();
      release?.();
    };
  }, [api, failure, open, session, updates]);

  function openAuthorizationPage() {
    if (!session) return;
    window.open(session.verificationUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <Modal
      title={t("officialAccounts.oauthTitle")}
      open={open}
      onCancel={onClose}
      onOk={failure ? () => void start() : openAuthorizationPage}
      okText={failure ? t("officialAccounts.oauthRetry") : t("officialAccounts.oauthOpen")}
      okButtonProps={{
        disabled: !failure && !session,
        icon: failure ? <RefreshCw size={15} /> : <ExternalLink size={15} />,
      }}
      confirmLoading={starting}
      destroyOnClose
      width={520}
    >
      <div className="oauth-content">
        {starting && <Spin tip={t("officialAccounts.oauthStarting")} />}
        {failure && <Alert type="error" showIcon message={t("officialAccounts.oauthFailed")} description={failure} />}
        {session && !failure && (
          <>
            <Typography.Paragraph type="secondary">
              {t("officialAccounts.oauthInstruction")}
            </Typography.Paragraph>
            <div className="oauth-code">
              <Typography.Text type="secondary">{t("officialAccounts.oauthCode")}</Typography.Text>
              <Typography.Text className="oauth-code-value" copyable={{ text: session.userCode }}>
                {session.userCode}
              </Typography.Text>
            </div>
            <div className="oauth-waiting">
              {manual ? (
                <Button size="small" loading={refreshing} icon={<RefreshCw size={14} />}
                  onClick={() => refresh.current?.()}>{t("common.refresh")}</Button>
              ) : <Spin size="small" />}
              <Typography.Text type="secondary">{t("officialAccounts.oauthWaiting")}</Typography.Text>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
