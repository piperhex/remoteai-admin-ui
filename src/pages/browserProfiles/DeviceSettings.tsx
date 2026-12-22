import { Col, Form, Input, InputNumber, Row, Select } from 'antd';
import { useI18n } from '../../i18n-context';
import type { DeviceEnvironment, Profile } from './model';

export function DeviceSettings({ profile, mode, update }: {
  profile: Profile; mode: 'desktop' | 'mobile'; update: (patch: Partial<Profile>) => void;
}) {
  const { t } = useI18n();
  const device = profile.environment?.[mode] ?? {};
  const change = (patch: Partial<DeviceEnvironment>) =>
    update({ environment: { ...profile.environment, [mode]: { ...device, ...patch } } });
  const dimension = (key: 'width' | 'height' | 'dpr', value: number | null) => {
    const viewport = { ...device.viewport, [key]: value ?? undefined };
    change({ viewport: Object.values(viewport).some(n => n !== undefined) ? viewport : undefined });
  };
  const prefix = profile.id + '-' + mode;
  const inherit = t('browserAgents.inherit');
  return <>
    <Form.Item label={t(mode === 'desktop' ? 'browserAgents.desktop' : 'browserAgents.mobile')} htmlFor={prefix} required>
      <Input.TextArea id={prefix} autoSize={{ minRows: 2 }} maxLength={1024} value={profile[mode]}
        onChange={event => update({ [mode]: event.target.value })} />
    </Form.Item>
    <Row gutter={{ xs: 0, sm: 16 }}>
      <Col xs={24} md={8}><Form.Item label={t('browserAgents.platform')} htmlFor={prefix + '-platform'}>
        <Input id={prefix + '-platform'} value={device.platform} maxLength={80} placeholder={inherit}
          onChange={event => change({ platform: event.target.value || undefined })} />
      </Form.Item></Col>
      <Col xs={24} sm={12} md={8}><Form.Item label={t('browserAgents.cores')} htmlFor={prefix + '-cores'}>
        <InputNumber id={prefix + '-cores'} value={device.hardwareConcurrency} min={1} max={256} precision={0}
          placeholder={inherit} style={{ width: '100%' }} onChange={value => change({ hardwareConcurrency: value ?? undefined })} />
      </Form.Item></Col>
      <Col xs={24} sm={12} md={8}><Form.Item label={t('browserAgents.touch')} htmlFor={prefix + '-touch'}>
        <Select id={prefix + '-touch'} value={device.touch === undefined ? 'auto' : String(device.touch)}
          classNames={{ root: 'profile-select', popup: { root: 'profile-select-options' } }}
          options={[{ value: 'auto', label: inherit }, { value: 'true', label: t('common.enabled') },
            { value: 'false', label: t('common.disabled') }]}
          onChange={value => change({ touch: value === 'auto' ? undefined : value === 'true' })} />
      </Form.Item></Col>
      {(['width', 'height', 'dpr'] as const).map(key => <Col key={key} xs={24} sm={12} md={8}>
        <Form.Item label={t(`browserAgents.${key}`)} htmlFor={prefix + '-' + key}>
          <InputNumber id={prefix + '-' + key} style={{ width: '100%' }} value={device.viewport?.[key]}
            placeholder={inherit} min={key === 'dpr' ? 0.25 : 1} max={key === 'dpr' ? 8 : 16384}
            precision={key === 'dpr' ? 2 : 0} onChange={value => dimension(key, value)} />
        </Form.Item>
      </Col>)}
    </Row>
  </>;
}
