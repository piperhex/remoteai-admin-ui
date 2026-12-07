import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n-context';

interface Profile { id: string; name: string; desktop: string; mobile: string }
interface Catalog { profiles: Profile[]; revision: number }
interface Props { api: <T>(path: string, options?: RequestInit) => Promise<T>; canManage: boolean }
const endpoint = '/admin/api/browser-agents';
const validHeader = (value: string) => /^[\x20-\x7e]{1,1024}$/.test(value) && value.trim() === value;

export function BrowserAgentProfilesPage({ api, canManage }: Props) {
  const { t } = useI18n();
  const [catalog, setCatalog] = useState<Catalog>();
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<'browserAgents.invalid' | 'browserAgents.failed'>();
  const refresh = useCallback(async () => {
    setBusy(true); setError(undefined);
    try { setCatalog(await api<Catalog>(endpoint)); setDirty(false); }
    catch { setError('browserAgents.failed'); }
    finally { setBusy(false); }
  }, [api]);
  useEffect(() => { void refresh(); }, [refresh]);
  const edit = (profiles: Profile[]) => {
    if (catalog) { setCatalog({ ...catalog, profiles }); setDirty(true); setError(undefined); }
  };
  const update = (id: string, patch: Partial<Profile>) =>
    edit((catalog?.profiles ?? []).map(row => row.id === id ? { ...row, ...patch } : row));
  const save = async () => {
    if (!catalog || busy) return;
    if (catalog.profiles.some(p => !p.name.trim() || !validHeader(p.desktop) || !validHeader(p.mobile))) {
      setError('browserAgents.invalid'); return;
    }
    setBusy(true); setError(undefined);
    try {
      setCatalog(await api<Catalog>(endpoint, { method: 'PATCH', body: JSON.stringify(catalog) })); setDirty(false);
    } catch { setError('browserAgents.failed'); }
    finally { setBusy(false); }
  };
  return <Space direction="vertical" size="middle" style={{ width: '100%' }}>
    <div><Typography.Title level={2}>{t('nav.browserAgents')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('browserAgents.help')}</Typography.Paragraph></div>
    {error && <Alert type="error" showIcon message={t(error)} />}
    <Space wrap>
      {canManage && <Button icon={<Plus size={16} />} disabled={!catalog || busy || catalog.profiles.length >= 50}
        onClick={() => edit([...(catalog?.profiles ?? []), { id: crypto.randomUUID(), name: '', desktop: '', mobile: '' }])}>
        {t('browserAgents.add')}</Button>}
      {canManage && <Button type="primary" loading={busy && dirty} disabled={busy || !dirty}
        onClick={() => void save()}>{t('common.save')}</Button>}
      <Button disabled={busy} onClick={() => void refresh()}>{t('common.refresh')}</Button>
    </Space>
    {catalog?.profiles.map(profile => <Card key={profile.id} size="small">
      <Form layout="vertical" component="div" disabled={!canManage || busy}>
        <Form.Item label={t('common.name')} htmlFor={profile.id + '-name'} required>
          <Input id={profile.id + '-name'} maxLength={80} value={profile.name}
            onChange={e => update(profile.id, { name: e.target.value })} />
        </Form.Item>
        {(['desktop', 'mobile'] as const).map(field => <Form.Item key={field} required
          label={t(field === 'desktop' ? 'browserAgents.desktop' : 'browserAgents.mobile')} htmlFor={profile.id + field}>
          <Input.TextArea id={profile.id + field} autoSize={{ minRows: 2 }} maxLength={1024} value={profile[field]}
            onChange={e => update(profile.id, { [field]: e.target.value })} />
        </Form.Item>)}
        {canManage && <Button danger type="text" icon={<Trash2 size={16} />}
          onClick={() => edit(catalog.profiles.filter(row => row.id !== profile.id))}>{t('common.delete')}</Button>}
      </Form>
    </Card>)}
  </Space>;
}
