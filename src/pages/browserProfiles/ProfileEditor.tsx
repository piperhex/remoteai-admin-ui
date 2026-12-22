import { Card, Col, Form, Input, Row, Select, Tabs } from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '../../i18n-context';
import { DeviceSettings } from './DeviceSettings';
import type { Profile, ProfileEnvironment } from './model';

export function ProfileEditor({ profile, disabled, update, remove }: {
  profile: Profile; disabled: boolean; update: (patch: Partial<Profile>) => void; remove?: ReactNode;
}) {
  const { t } = useI18n();
  const env = profile.environment ?? {};
  const change = (patch: Partial<ProfileEnvironment>) => update({ environment: { ...env, ...patch } });
  const id = profile.id;
  return <Card size="small" title={profile.name || t('browserAgents.add')} extra={remove}>
    <Form layout="vertical" component="div" disabled={disabled}>
      <Form.Item label={t('common.name')} htmlFor={id + '-name'} required>
        <Input id={id + '-name'} maxLength={80} value={profile.name}
          onChange={event => update({ name: event.target.value })} />
      </Form.Item>
      <Row gutter={{ xs: 0, sm: 16 }}>
        <Col xs={24} md={8}><Form.Item label={t('browserAgents.language')} htmlFor={id + '-language'}>
          <Input id={id + '-language'} value={env.language} placeholder="zh-CN" maxLength={64}
            onChange={event => change({ language: event.target.value || undefined })} />
        </Form.Item></Col>
        <Col xs={24} md={8}><Form.Item label={t('browserAgents.timezone')} htmlFor={id + '-zone'}>
          <Input id={id + '-zone'} value={env.timezone} placeholder="Asia/Shanghai" maxLength={128}
            onChange={event => change({ timezone: event.target.value || undefined })} />
        </Form.Item></Col>
        <Col xs={24} md={8}><Form.Item label={t('browserAgents.storage')} htmlFor={id + '-storage'}>
          <Select id={id + '-storage'} value={env.storage || 'shared'} onChange={storage => change({ storage })}
            classNames={{ root: 'profile-select', popup: { root: 'profile-select-options' } }}
            options={(['shared', 'isolated', 'temporary'] as const).map(value => ({
              value, label: t(`browserAgents.${value}`),
            }))} />
        </Form.Item></Col>
      </Row>
      <Form.Item label={t('browserAgents.proxy')} htmlFor={id + '-proxy'} extra={t('browserAgents.proxyHelp')}>
        <Input id={id + '-proxy'} value={env.proxy} maxLength={300} placeholder="http://proxy.example:8080"
          onChange={event => change({ proxy: event.target.value || undefined })} />
      </Form.Item>
      <Tabs items={(['desktop', 'mobile'] as const).map(mode => ({ key: mode,
        label: t(mode === 'desktop' ? 'browserAgents.desktopEnvironment' : 'browserAgents.mobileEnvironment'),
        children: <DeviceSettings mode={mode} profile={profile} update={update} />,
      }))} />
    </Form>
  </Card>;
}
