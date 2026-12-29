import { Typography } from 'antd';
import { translateMessage } from '@remoteai/shared/localization/messages';
import { useI18n } from '../i18n-context';
import { useAdminResource } from '../hooks/useAdminResource';
import type { LoungeAdminApi } from './LoungeUserModal';

const watch = { topic: 'admin-lounge-presence' } as const;

export function LoungePresence({ api }: { api: LoungeAdminApi }) {
  const { language } = useI18n();
  const { data, error } = useAdminResource<{ onlineCount: number }>(api, '/admin/api/lounge/presence', watch);
  const count = data?.onlineCount;
  const failed = error || (data !== undefined && (count === undefined || !Number.isSafeInteger(count) || count < 0));
  const text = failed || count === undefined ? translateMessage(language,
    failed ? 'client.lounge.onlineUnavailable' : 'client.lounge.onlineLoading')
    : translateMessage(language, 'client.lounge.adminOnlineCount', { count });
  return <Typography.Paragraph type="secondary" role="status" style={{ maxWidth: 400 }}>{text}</Typography.Paragraph>;
}
