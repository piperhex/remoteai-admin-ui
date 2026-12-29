import { useEffect, useRef, useState } from 'react';
import { useAdminResource } from '../hooks/useAdminResource';

export interface TurnQuotaStatus {
  totalQuota: number;
  appliedQuota: number | null;
  state: 'applied' | 'pending';
  issue?: 'not_configured' | 'control_unavailable' | 'restart_snapshot_failed';
  checkedAt: string;
}
export interface TurnQuotaProps {
  api: <T>(path: string, options?: RequestInit) => Promise<T>;
  canManage: boolean;
}
const path = '/admin/api/chat-settings/turn-relay';
const watch = { topic: 'admin-turn-quota' } as const;

export function useTurnQuota(api: TurnQuotaProps['api']) {
  const { data, error: readError, refresh } = useAdminResource<TurnQuotaStatus>(api, path, watch);
  const [saved, setSaved] = useState<TurnQuotaStatus>();
  const [writeError, setWriteError] = useState<'saveFailed' | 'retryFailed'>();
  const [busy, setBusy] = useState(false);
  const mutation = useRef<AbortController>();
  useEffect(() => () => { mutation.current?.abort(); }, []);
  // The policy write and the observed runtime status can arrive in either order.
  const status = saved && (!data || saved.checkedAt >= data.checkedAt) ? saved : data;
  const error = writeError ?? (readError ? 'loadFailed' as const : undefined);
  useEffect(() => {
    if (data) setSaved(previous => previous && previous.checkedAt > data.checkedAt ? previous : undefined);
    else if (readError) setSaved(undefined);
  }, [data, readError]);
  const load = () => { setWriteError(undefined); return refresh(); };
  const mutate = async (value?: number) => {
    if (mutation.current) return false;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    try {
      const result = await api<TurnQuotaStatus>(value === undefined ? `${path}/retry` : path, {
        method: value === undefined ? 'POST' : 'PATCH', signal: controller.signal,
        ...(value === undefined ? {} : { body: JSON.stringify({ totalQuota: value }) }),
      });
      if (controller.signal.aborted) return false;
      setSaved(result);
      setWriteError(undefined);
      return true;
    } catch {
      if (!controller.signal.aborted) setWriteError(value === undefined ? 'retryFailed' : 'saveFailed');
      return false;
    } finally {
      mutation.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  return { status, error, busy, load, save: (value: number) => mutate(value), retry: () => mutate() };
}
