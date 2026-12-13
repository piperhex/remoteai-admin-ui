import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n-context';
import { ChatSettingsPage } from './ChatSettingsPage';
import { DEFAULT_CHAT_POLICY, type ChatPolicy } from '@remoteai/shared/chat/chatPolicy';

// Relay settings have their own API/form coverage in TurnQuotaSettings.test.tsx.
vi.mock('./TurnQuotaSettings', () => ({ TurnQuotaSettings: () => null }));

let root: Root;
let container: HTMLDivElement;
let saved: ChatPolicy | undefined;
let loadedPolicy: Record<string, unknown>;
const api = async <T,>(path: string, options?: RequestInit): Promise<T> => {
  expect(path).toBe('/admin/api/chat-settings?view=configured');
  if (options?.method === 'PATCH') saved = JSON.parse(String(options.body)) as ChatPolicy;
  return (saved ?? loadedPolicy) as T;
};
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {} }));
  loadedPolicy = { ...DEFAULT_CHAT_POLICY };
  saved = undefined; container = document.createElement('div'); document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount()); container.remove(); vi.unstubAllGlobals();
});
async function render(canManage = true, language: 'zh' | 'en' | 'ru' = 'zh') {
  await act(async () => root.render(<ConfigProvider theme={{ token: { motion: false } }}>
    <I18nProvider language={language} onLanguageChange={() => {}}><App>
      <ChatSettingsPage api={api} canManage={canManage} />
    </App></I18nProvider>
  </ConfigProvider>));
}
function input(name: string) {
  const element = container.querySelector<HTMLInputElement>(`input[id="${name}"]`);
  expect(element).not.toBeNull(); return element!;
}
async function fill(name: string, value: string) {
  const element = input(name);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
it('loads the default file limit and saves three independent attachment limits', async () => {
  await render();
  expect(input('loungeFileMaxMb').value).toBe('300');
  expect(input('loungeGroupImageMaxMb').value).toBe('1');
  expect(input('loungeDirectImageMaxMb').value).toBe('1');
  await fill('loungeFileMaxMb', '500');
  await fill('loungeGroupImageMaxMb', '2');
  await fill('loungeDirectImageMaxMb', '5');
  await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit',
    { bubbles: true, cancelable: true })));
  expect(saved).toMatchObject({ loungeFileMaxMb: 500, loungeGroupImageMaxMb: 2, loungeDirectImageMaxMb: 5 });
});
const mapKeys = ['mindMapRequestMaxKiB', 'mindMapNodeLimit', 'mindMapAttachmentLimit', 'mindMapAttachmentMaxMiB'];

it('loads defaults for old servers, validates and saves independent workbook limits', async () => {
  for (const key of mapKeys) delete loadedPolicy[key];
  loadedPolicy.conversationSyncRelayKbps = 800;
  await render();
  expect(mapKeys.map(key => input(key).value)).toEqual(['512', '4000', '256', '16']);
  const submit = () => act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit',
    { bubbles: true, cancelable: true })));
  for (const [index, key] of mapKeys.entries()) {
    await fill(key, ['4097', '0', '1.5', '65'][index]);
    await submit();
    expect(saved).toBeUndefined();
    await fill(key, ['1024', '6000', '512', '32'][index]);
  }
  await submit();
  expect(saved).toMatchObject({ mindMapRequestMaxKiB: 1024, mindMapNodeLimit: 6000,
    mindMapAttachmentLimit: 512, mindMapAttachmentMaxMiB: 32, loungeFileMaxMb: 300, conversationSyncRelayKbps: 800 });
  await render(true, 'en');
  expect(container.textContent).toContain('Mind maps');
  expect(input(mapKeys[0]).value).toBe('1024');
});

it('keeps attachment settings read-only without management permission', async () => {
  await render(false);
  for (const name of [...mapKeys, 'loungeFileMaxMb', 'loungeGroupImageMaxMb', 'loungeDirectImageMaxMb',
    'remoteCommandConcurrencyLimit', 'portMappingConnectionLimit', 'portMappingStreamLimit', 'chatSessionLimit']) {
    expect(input(name).disabled).toBe(true);
  }
  expect(container.querySelector('button[type=submit]')).toBeNull();
});

it('loads legacy settings with five commands and saves a separate limit of eight', async () => {
  delete loadedPolicy.remoteCommandConcurrencyLimit;
  await render();
  expect(input('remoteCommandConcurrencyLimit').value).toBe('5');
  await fill('remoteCommandConcurrencyLimit', '8');
  await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit',
    { bubbles: true, cancelable: true })));
  expect(saved).toMatchObject({ remoteCommandConcurrencyLimit: 8, chatSessionLimit: 10 });
});

it('rejects command limits outside the shared bounds', async () => {
  await render();
  for (const value of ['0', '33', '1.5', '']) {
    await fill('remoteCommandConcurrencyLimit', value);
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit',
      { bubbles: true, cancelable: true })));
    expect(saved).toBeUndefined();
    expect(container.querySelector('.ant-form-item-explain-error')).not.toBeNull();
  }
});

it('loads missing connection limits, saves independent overrides, and restores defaults when cleared', async () => {
  delete loadedPolicy.portMappingConnectionLimit;
  delete loadedPolicy.portMappingStreamLimit;
  loadedPolicy.chatSessionLimit = 5;
  await render();
  const fields = ['chatSessionLimit', 'portMappingConnectionLimit', 'portMappingStreamLimit'];
  expect(fields.map(key => input(key).value)).toEqual(['5', '', '']);
  expect(fields.map(key => input(key).placeholder)).toEqual(['10', '15', '24']);
  const submit = () => act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit',
    { bubbles: true, cancelable: true })));
  for (const [i, key] of fields.entries()) await fill(key, String(30 + i));
  await submit();
  expect(saved).toMatchObject({ chatSessionLimit: 30, portMappingConnectionLimit: 31, portMappingStreamLimit: 32 });
  for (const key of fields) await fill(key, '');
  await submit();
  expect(fields.map(key => input(key).value)).toEqual(['', '', '']);
  expect(saved).toBeDefined();
  expect(fields.filter(key => Object.hasOwn(saved!, key))).toEqual([]);
});

it('switches remote command copy and keeps the existing Russian fallback', async () => {
  await render();
  expect(container.textContent).toContain('远程命令并发上限');
  await render(true, 'en');
  expect(container.textContent).toContain('Concurrent remote command limit');
  await render(true, 'ru');
  expect(container.textContent).toContain('Concurrent remote command limit');
});
