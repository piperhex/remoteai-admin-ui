import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { testBrowserLaunchOptions } from '../../../scripts/test-browser.mjs';

const built = await build({ entryPoints: ['shared/chat/chatPolicy.ts'], bundle: true, write: false,
  platform: 'node', format: 'esm' });
const { DEFAULT_CHAT_POLICY } = await import('data:text/javascript;base64,'
  + Buffer.from(built.outputFiles[0].text).toString('base64'));
const directory = resolve('.codex-tmp/remote-command-evidence');
await mkdir(directory, { recursive: true });
const browser = await chromium.launch(testBrowserLaunchOptions({ headless: true }));
const results = [];
const limits = ['chatSessionLimit', 'portMappingConnectionLimit', 'portMappingStreamLimit'];
try {
  for (const scenario of [
    { name: 'admin-web-light-zh-default', language: 'zh', dark: false, width: 1440, manage: true },
    { name: 'admin-web-dark-en-narrow', language: 'en', dark: true, width: 960, manage: true },
    { name: 'admin-web-light-ru-readonly', language: 'ru', dark: false, width: 1440, manage: false },
  ]) {
    const context = await browser.newContext({ viewport: { width: scenario.width, height: 1000 } });
    const profile = { id: 'command-test-admin', email: 'admin@example.test', role: 'admin',
      permissions: ['admin.chat-settings.read', ...(scenario.manage ? ['admin.chat-settings.manage'] : [])] };
    await context.addInitScript(({ profile, scenario }) => {
      localStorage.setItem('codex-switch-admin-auth', JSON.stringify({
        accessToken: 'local-fixture', refreshToken: 'local-fixture', user: profile,
      }));
      localStorage.setItem('codex-switch-admin-language', scenario.language);
      localStorage.setItem('codex-switch-admin-theme', scenario.dark ? 'dark' : 'light');
    }, { profile, scenario });
    let policy = { ...DEFAULT_CHAT_POLICY };
    delete policy.remoteCommandConcurrencyLimit; // Legacy saved policy must load with five.
    for (const key of limits) delete policy[key];
    if (scenario.language === 'en') policy.chatSessionLimit = 5;
    let saves = 0;
    await context.route('**/auth/me', route => route.fulfill({ json: profile }));
    await context.route('**/admin/api/**', async route => {
      if (new URL(route.request().url()).pathname !== '/admin/api/chat-settings') {
        await route.fulfill({ json: { items: [], total: 0 } }); return;
      }
      if (route.request().method() === 'PATCH') {
        assert(scenario.manage);
        policy = route.request().postDataJSON();
        saves++;
      }
      await route.fulfill({ json: policy });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('/admin.html', process.env.ADMIN_TEST_ORIGIN ?? 'http://127.0.0.1:1431').href);
    const field = page.locator('#remoteCommandConcurrencyLimit');
    const policyForm = page.locator('form').filter({ has: field });
    await field.waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelector('#remoteCommandConcurrencyLimit')?.value === '5');
    assert.equal(await field.inputValue(), '5');
    if (scenario.manage) {
      await page.waitForFunction(() => !document.querySelector('#remoteCommandConcurrencyLimit')?.disabled);
    }
    await page.screenshot({ path: resolve(directory, scenario.name + '.png') });
    const connections = page.locator('.chat-policy-connections');
    async function captureConnections(suffix) {
      await connections.evaluate(card => card.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await connections.screenshot({ path: resolve(directory, scenario.name + suffix + '.png') });
    }
    const initial = scenario.language === 'en' ? ['5', '', ''] : ['', '', ''];
    const inputs = limits.map(key => page.locator('#' + key));
    assert.deepEqual(await Promise.all(inputs.map(input => input.inputValue())), initial);
    assert.deepEqual(await Promise.all(inputs.map(input => input.getAttribute('placeholder'))), ['10', '15', '24']);
    await captureConnections('-connections');
    if (scenario.manage) {
      await field.fill('8');
      await policyForm.locator('button[type=submit]').click();
      await page.waitForFunction(() => document.querySelector('.ant-message-success'));
      assert.equal(saves, 1);
      assert.equal(policy.remoteCommandConcurrencyLimit, 8);
      assert.equal(policy.chatSessionLimit, initial[0] ? 5 : undefined);
      await page.locator('.chat-policy-remoteCommands').screenshot({
        path: resolve(directory, scenario.name + '-saved-eight.png'),
      });
      await field.fill('33');
      await policyForm.evaluate(form => form.requestSubmit());
      await page.locator('.chat-policy-remoteCommands .ant-form-item-explain-error').waitFor();
      assert.equal(saves, 1);
      await page.locator('.chat-policy-remoteCommands').screenshot({
        path: resolve(directory, scenario.name + '-invalid.png'),
      });
      await field.fill('8');
      for (const [index, input] of inputs.entries()) await input.fill(['5', '40', '48'][index]);
      const submit = () => Promise.all([
        page.waitForResponse(r => r.request().method() === 'PATCH' && r.url().includes('/chat-settings')),
        policyForm.evaluate(form => form.requestSubmit()),
      ]);
      await submit();
      assert.deepEqual(limits.map(key => policy[key]), [5, 40, 48]);
      await page.reload();
      await inputs[2].waitFor();
      await page.waitForFunction(() => document.querySelector('#portMappingStreamLimit')?.value === '48');
      await captureConnections('-connections-saved');
      for (const input of inputs) await input.fill('');
      await submit();
      assert(limits.every(key => !Object.hasOwn(policy, key)));
    } else {
      assert(await field.isDisabled());
      assert((await Promise.all(inputs.map(input => input.isDisabled()))).every(Boolean));
      assert.equal(await policyForm.locator('button[type=submit]').count(), 0);
    }
    assert.deepEqual(errors, []);
    results.push({ ...scenario, saves, fontSize: await field.evaluate(el => getComputedStyle(el).fontSize) });
    await context.close();
  }
  await writeFile(resolve(directory, 'verification.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
