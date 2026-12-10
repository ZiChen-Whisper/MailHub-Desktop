import { test as base, expect, type Locator } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Server = { origin: string; directory: string };
const test = base.extend<{ server: Server }>({
  server: [
    async ({ page }, use) => {
      const root = resolve(import.meta.dirname, '../../..');
      const directory = resolve(root, '.local/product-e2e', randomUUID());
      mkdirSync(directory, { recursive: true });
      const startup = resolve(directory, 'startup.json');
      let child: ChildProcess | undefined;
      try {
        child = spawn(
          process.env.MAILHUB_E2E_HOST || process.env.MAILHUB_DOTNET || 'dotnet',
          [
            ...(process.env.MAILHUB_E2E_HOST
              ? []
              : [resolve(root, 'backend/src/MailHub.Host/bin/Debug/net10.0/MailHub.Host.dll')]),
            '--demo',
            '--no-browser',
          ],
          {
            cwd: root,
            windowsHide: true,
            stdio: 'ignore',
            env: {
              ...process.env,
              MAILHUB_ENGINEERING: '',
              MAILHUB_ROOT: process.env.MAILHUB_E2E_ROOT || root,
              MAILHUB_DATA: resolve(directory, 'data'),
              MAILHUB_STARTUP_FILE: startup,
            },
          },
        );
        await expect.poll(() => existsSync(startup), { timeout: 25_000 }).toBe(true);
        const meta = JSON.parse(readFileSync(startup, 'utf8')) as { origin: string; url: string };
        await page.setViewportSize({ width: 1440, height: 1000 });
        try {
          await page.goto(meta.url);
        } catch {
          throw new Error('无法打开本机合成测试工作台');
        }
        await page.getByRole('button', { name: '进入演示工作台', exact: true }).click();
        await expect(page.getByRole('heading', { name: '统一收件箱', exact: true })).toBeVisible({
          timeout: 25_000,
        });
        await expect(page.locator('.mail-item').first()).toBeVisible({ timeout: 25_000 });
        await expect(page.getByRole('heading', { name: '尚未打开邮件' })).toBeVisible();
        await page.locator('.mail-item').first().click();
        await expect(page.locator('.message-heading h2')).toBeVisible();
        await expect(page.locator('.sync-button')).toHaveText('同步', { timeout: 20000 });
        await use({ origin: meta.origin, directory });
      } finally {
        child?.kill();
      }
    },
    { auto: true },
  ],
});

test.describe('附件下载', () => {
  // Edge on Windows can close the browser while tearing down its download context.
  // A dedicated download directory gives this scenario its own browser process.
  test.use({
    launchOptions: {
      executablePath: process.env.MAILHUB_BROWSER_EXECUTABLE,
      downloadsPath: resolve(import.meta.dirname, '../../../.local/e2e-downloads'),
    },
  });

  test('聚合收件箱、跨账号搜索、附件和HTML安全隔离', async ({ page, context, server }) => {
    expect(new URL(page.url()).hash).not.toContain('code=');
    await expect(page.getByText('演示模式', { exact: true })).toBeVisible();
    expect(await page.locator('.mail-item .account-label').allTextContents()).toEqual(
      expect.arrayContaining(['QQ 邮箱', '163 邮箱', 'Gmail']),
    );
    const denied = await page.request.get(server.origin + '/api/v1/accounts');
    expect(denied.status()).toBe(401);
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storage).toEqual({ local: [], session: [] });
    let trackingRequests = 0;
    await context.route('https://tracker.example.invalid/**', async (route) => {
      trackingRequests++;
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=',
          'base64',
        ),
      });
    });
    const control = await context.newPage();
    await control.setContent('<img src="https://tracker.example.invalid/positive-control">');
    await expect.poll(() => trackingRequests).toBe(1);
    await control.close();
    trackingRequests = 0;
    const search = page.getByRole('searchbox', { name: '搜索所有邮箱', exact: true });
    await search.fill('安全阅读测试');
    await search.press('Enter');
    await expect(page.getByRole('heading', { name: '搜索结果', exact: true })).toBeVisible();
    await page.locator('.mail-item').first().click();
    const body = page.frameLocator('iframe').locator('body');
    await expect(body).toContainText('安全阅读测试');
    expect(
      await page.frameLocator('iframe').locator('script,img,iframe,svg,object,form').count(),
    ).toBe(0);
    expect(
      await page.evaluate(() => (window as Window & { __mailhubXss?: boolean }).__mailhubXss),
    ).toBeUndefined();
    expect(trackingRequests).toBe(0);
    await search.fill('实习证明');
    await search.press('Enter');
    await expect(page.locator('.mail-item').first()).toBeVisible();
    await page.locator('.mail-item').filter({ hasText: '你的实习证明已准备就绪' }).first().click();
    await expect(page.locator('.attachment-tile').first()).toBeVisible();
    await page.evaluate(() =>
      Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true }),
    );
    const downloading = page.waitForEvent('download');
    await page.locator('.attachment-tile').first().click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe('实习证明.txt');
    expect(await file.failure()).toBeNull();
    await file.delete();
    await page.screenshot({
      path: resolve(server.directory, 'inbox-security.png'),
      fullPage: true,
    });
  });
});

test('草稿恢复、发送失败保稿与未知状态显式处置', async ({ page }) => {
  await page.getByRole('button', { name: '写邮件', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '新邮件', exact: true })).toBeVisible();
  await expect(dialog.getByText(/演示邮件仅在本机收发|已保存于本机|编辑中/)).toHaveCount(0);
  await expect
    .poll(async () =>
      dialog.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return Math.round(rect.right) === innerWidth && Math.round(rect.width) === 520;
      }),
    )
    .toBe(true);
  await dialog
    .getByRole('textbox', { name: '收件人', exact: true })
    .fill('receiver@example.invalid');
  await dialog.getByRole('textbox', { name: '邮件主题' }).fill('[失败] 浏览器保稿验证');
  await dialog.getByRole('textbox', { name: '邮件正文' }).fill('失败后这段正文必须完整保留。');
  await dialog.getByRole('button', { name: '发送邮件', exact: true }).click();
  await expect(dialog.locator('.notice.warning')).toContainText('服务器拒绝', { timeout: 20_000 });
  await dialog.getByRole('button', { name: '保存草稿', exact: true }).click();
  await page.getByRole('button', { name: '草稿箱', exact: true }).click();
  await page.locator('.draft-row').filter({ hasText: '[失败] 浏览器保稿验证' }).click();
  await expect(dialog.getByRole('textbox', { name: '邮件正文' })).toHaveValue(
    '失败后这段正文必须完整保留。',
  );
  await dialog.getByRole('textbox', { name: '邮件主题' }).fill('[未知] 浏览器确认丢失');
  await dialog.getByRole('button', { name: '发送邮件', exact: true }).click();
  await expect(dialog.locator('.unknown-notice')).toBeVisible({ timeout: 20_000 });
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await page.locator('.draft-row').filter({ hasText: '[未知] 浏览器确认丢失' }).click();
  await expect(dialog.locator('.unknown-notice')).toBeVisible();
  await expect(dialog.getByRole('button', { name: '允许重新编辑，稍后手动发送' })).toBeDisabled();
  await dialog.getByText('我已核对，理解再次发送可能产生重复邮件', { exact: true }).click();
  await expect(dialog.getByRole('checkbox')).toBeChecked();
  await dialog.getByRole('button', { name: '允许重新编辑，稍后手动发送' }).click();
  await expect(dialog.getByRole('textbox', { name: '邮件主题' })).toBeEnabled();
  await expect(dialog.getByRole('textbox', { name: '邮件正文' })).toHaveValue(
    '失败后这段正文必须完整保留。',
  );
});

test('合成邮件提交、回复线程和垃圾箱操作', async ({ page }) => {
  await page.getByRole('button', { name: '回复邮件', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '回复邮件', exact: true })).toBeVisible();
  await expect(dialog.getByText(/演示邮件仅在本机收发|已保存于本机|编辑中/)).toHaveCount(0);
  await expect(dialog.getByRole('textbox', { name: '邮件主题' })).toHaveValue(/^Re:/);
  await dialog
    .getByRole('textbox', { name: '邮件正文' })
    .fill('收到，谢谢！\n\n> 原邮件引用由后端生成并持久保存。');
  await dialog.getByRole('button', { name: '发送邮件', exact: true }).click();
  await expect(dialog).not.toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('演示邮件已发送')).toBeVisible();
  await page.getByRole('button', { name: '切换已读状态' }).click();
  await expect(page.getByText('已读状态已由服务器确认')).toBeVisible({ timeout: 20_000 });
  const original = await page.locator('.message-heading h2').innerText();
  await page.getByRole('button', { name: '移至垃圾箱', exact: true }).click();
  await expect(page.getByText('已移至服务端垃圾箱')).toBeVisible({ timeout: 20_000 });
  await page.locator('.mh-nav-account').first().click();
  await page
    .locator('.mh-folders')
    .first()
    .getByRole('button', { name: '垃圾箱', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: '垃圾箱', exact: true })).toBeVisible();
  await expect(page.locator('.mail-item')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator('.mail-item').filter({ hasText: original })).toBeVisible({
    timeout: 20_000,
  });
});

test('三步添加邮箱、模板参数与同步缓存设置', async ({ page }) => {
  await page.getByRole('button', { name: '添加邮箱账号', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const progress = dialog.getByRole('list', { name: '连接步骤' });
  const currentStep = progress.locator('[aria-current="step"]');
  await expect(currentStep).toHaveText(/选择邮箱/);
  await expect(currentStep.locator('[data-slot="stepper-indicator"]')).toHaveCSS(
    'border-top-width',
    '2px',
  );
  for (const label of ['QQ 邮箱', '163 邮箱', '126 邮箱', 'Gmail', 'Outlook'])
    await expect(dialog.getByRole('radio', { name: label, exact: true })).toBeVisible();
  for (const provider of ['Outlook', '其他 IMAP 邮箱', '126 邮箱']) {
    const row = dialog.locator('[data-slot="radio-content"]').filter({ hasText: provider });
    if (provider === '126 邮箱') await row.locator('[data-slot="radio-control"]').click();
    else await row.click();
    await expect(dialog.getByRole('radio', { name: provider, exact: true })).toBeChecked();
    await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(1);
  }
  await dialog.getByRole('button', { name: '下一步' }).click();
  await expect(currentStep).toHaveText(/授权与连接/);
  await dialog.getByRole('button', { name: '查看 / 修改服务器参数' }).click();
  await expect(dialog.getByPlaceholder('imap.example.com').first()).toHaveValue('imap.126.com');
  await dialog.getByRole('button', { name: '校验并连接', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: '邮箱已连接' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(currentStep).toHaveText(/完成/);
  await dialog.getByRole('button', { name: '完成，查看邮件' }).click();
  await page.getByRole('button', { name: '管理邮箱', exact: true }).click();
  await expect(page.locator('.account-card').filter({ hasText: '126 邮箱' })).toBeVisible();
  await page.getByRole('button', { name: '设置与隐私', exact: true }).click();
  await page.getByRole('spinbutton', { name: '自动同步间隔' }).fill('15');
  await page.getByRole('spinbutton', { name: '正文缓存上限' }).fill('1');
  await page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && response.url().endsWith('/api/v1/settings'),
  );
  await expect(page.getByRole('spinbutton', { name: '自动同步间隔' })).toHaveValue('15');
  await expect(page.getByRole('spinbutton', { name: '正文缓存上限' })).toHaveValue('1');
  await page.getByRole('button', { name: '保存设置', exact: true }).click();
  await expect(page.getByText('同步与缓存设置已保存')).toBeVisible();
});

test('本地用户切换撤销旧令牌并隔离账号和正文', async ({ page, server }) => {
  let headers: Record<string, string> = {};
  page.on('request', (req) => {
    if (req.url().includes('/api/v1/accounts')) headers = req.headers();
  });
  await page.getByRole('button', { name: '同步', exact: true }).click();
  await expect.poll(() => headers['x-mailhub-session']).toBeTruthy();
  const oldHeaders = { ...headers };
  const firstId = await page.locator('.mail-item').first().getAttribute('class');
  expect(firstId).toBeTruthy();
  await page.getByRole('button', { name: '锁定或切换用户' }).click();
  await page.getByRole('button', { name: '创建本地用户', exact: true }).click();
  await page.getByRole('textbox', { name: '本地用户名' }).fill('小周');
  await page.getByLabel('本地用户密码', { exact: true }).fill('Second-Local-User-2026');
  await page.getByRole('button', { name: '创建并进入工作台' }).click();
  await expect(page.locator('.mh-sidebar .mh-user-name')).toHaveText('小周', { timeout: 20_000 });
  const old = await page.request.get(server.origin + '/api/v1/accounts', {
    headers: {
      Authorization: oldHeaders.authorization,
      'X-MailHub-Session': oldHeaders['x-mailhub-session'],
    },
  });
  expect(old.status()).toBe(401);
});

test('桌面、平板和窄屏无横向溢出，阅读可返回列表', async ({ page, server }) => {
  for (const size of [
    { width: 1440, height: 1000 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    if (size.width <= 850) {
      if (await page.getByRole('button', { name: '返回邮件列表' }).isVisible())
        await page.getByRole('button', { name: '返回邮件列表' }).click();
      await expect(page.locator('.mail-item').first()).toBeVisible();
      await page.locator('.mail-item').first().click();
    }
    await expect(page.locator('.message-heading h2')).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      width: innerWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
    await page.screenshot({
      path: resolve(server.directory, `viewport-${size.width}.png`),
      fullPage: true,
    });
  }
  await page.keyboard.press('Control+k');
  const search = page.getByRole('searchbox', { name: '搜索所有邮箱' });
  await expect(search).toBeFocused();
  await search.fill('未提交的搜索');
  await page.getByRole('button', { name: '打开导航' }).click();
  const drawer = page.getByRole('dialog', { name: '工作台导航' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: /^统一收件箱/ }).click();
  await expect(drawer).toBeHidden();
  await expect(search).toHaveValue('');
  await page.getByRole('button', { name: '筛选邮件' }).click();
  await page.getByText('仅显示有附件的邮件', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '仅显示有附件的邮件' })).toBeChecked();
  await expect
    .poll(async () => {
      const rows = page.locator('.mail-item');
      return (
        (await rows.count()) > 0 &&
        (await rows.count()) === (await rows.locator('[aria-label="含附件"]').count())
      );
    })
    .toBe(true);
  writeFileSync(
    resolve(server.directory, 'responsive.json'),
    JSON.stringify({
      status: 'PASS',
      viewports: [1440, 768, 390],
      data: 'synthetic',
      realMailboxes: false,
    }),
  );
});

test('重新授权等待模板就绪，显示错误并允许取消移除', async ({ page }) => {
  await page.getByRole('button', { name: '管理邮箱', exact: true }).click();
  const account = page.locator('.account-card').first();
  const address = await account.locator('.account-address').innerText();
  let release!: () => void;
  const waitForTemplate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    '**/api/v1/providers',
    async (route) => {
      await waitForTemplate;
      await route.continue();
    },
    { times: 1 },
  );
  await account.getByRole('button', { name: '重新授权' }).click();
  const dialog = page.getByRole('dialog', { name: '重新授权邮箱' });
  try {
    await expect(dialog.getByRole('status')).toHaveText('正在加载邮箱模板…');
    await expect(dialog.locator('input[type=password]')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(dialog.locator('input[type=email]')).toHaveValue(address);
  await dialog.locator('input[type=password]').fill('wrong');
  await dialog.getByRole('button', { name: '校验并连接' }).click();
  await expect(dialog.getByRole('alert')).toContainText('授权失败');
  await dialog.getByRole('button', { name: '关闭' }).click();
  await account.getByRole('button', { name: '移除账号' }).click();
  const confirmation = page.getByRole('alertdialog', { name: '移除账号', exact: true });
  await expect(confirmation).toContainText(address);
  await confirmation.getByRole('button', { name: '取消' }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(account.locator('.account-address')).toHaveText(address);
});

test('搜索和空状态图标对齐，窄屏搜索按钮保持可用', async ({ page }) => {
  async function offsets(container: Locator, child: string) {
    await expect(container.locator(child)).toBeVisible();
    return container.evaluate((el, selector) => {
      const box = el.getBoundingClientRect();
      const icon = el.querySelector(selector)!.getBoundingClientRect();
      return {
        left: icon.left - box.left,
        centerX: Math.abs(icon.left + icon.width / 2 - box.left - box.width / 2),
        centerY: Math.abs(icon.top + icon.height / 2 - box.top - box.height / 2),
      };
    }, child);
  }
  await page.getByRole('button', { name: '统一收件箱', exact: true }).click();
  const envelope = await offsets(page.locator('.reading-empty .empty-letter'), '.mail-icon');
  expect(envelope.centerX).toBeLessThanOrEqual(1);
  expect(envelope.centerY).toBeLessThanOrEqual(1);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const search = await offsets(page.locator('.mh-search-row'), '.search-field__search-icon');
    expect(Math.abs(search.left - 12)).toBeLessThanOrEqual(1);
    expect(search.centerY).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: '筛选邮件' })).toBeVisible();
  }
  const field = page.getByRole('searchbox', { name: '搜索所有邮箱' });
  await field.fill('这里没有此验收主题-q731');
  await field.press('Enter');
  const none = await offsets(page.locator('.mh-list-empty .empty-letter'), 'svg');
  expect(none.centerX).toBeLessThanOrEqual(1);
  expect(none.centerY).toBeLessThanOrEqual(1);
  await expect(page.locator('.reading-empty')).toBeHidden();
  await page.getByRole('button', { name: '打开导航' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '草稿箱', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: '搜索所有邮箱' })).toHaveValue('');
  await expect(page.getByRole('button', { name: '写邮件', exact: true })).toHaveCount(1);
});

test('工作区灰底，阅读卡片和表单保留官方白底', async ({ page }) => {
  async function background(selector: string) {
    return page
      .locator(selector)
      .first()
      .evaluate((el) => {
        const ctx = document.createElement('canvas').getContext('2d')!;
        ctx.fillStyle = getComputedStyle(el).backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      });
  }
  const gray = [245, 245, 245, 255];
  const white = [255, 255, 255, 255];
  expect(await background('.reading-panel')).toEqual(white);
  await expect(page.locator('.reading-panel')).toHaveCSS('border-top-left-radius', '16px');
  await page.getByRole('button', { name: '管理邮箱', exact: true }).click();
  const list = page.getByRole('list', { name: '已连接的邮箱' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  expect(await background('.account-list')).toEqual(white);
  await expect(page.locator('.account-list')).not.toHaveCSS('border-top-left-radius', '0px');
  const card = await page.locator('.account-list').boundingBox();
  const heading = await page.locator('.accounts-page .page-heading').boundingBox();
  expect(card!.x).toBeCloseTo(heading!.x, 0);
  expect(card!.width).toBeCloseTo(heading!.width, 0);
  const logos = await list
    .locator('img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('src')));
  expect(new Set(logos).size).toBe(3);
  for (const name of ['草稿箱', '同步记录', '设置与隐私']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('main .page-content')).toBeVisible();
    expect(await background('.workspace-main')).toEqual(gray);
    await expect(page.getByRole('searchbox', { name: '搜索所有邮箱' })).toBeVisible();
  }
  const password = page.locator('.password-form input[type=password]').first();
  expect(await background('.password-form input[type=password]')).toEqual(white);
  await expect(password).toHaveCSS('border-top-width', '0px');
  await page.getByRole('button', { name: '添加邮箱账号', exact: true }).click();
  expect(await background('.mail-sheet .drawer__dialog')).toEqual(white);
  await expect(page.getByRole('list', { name: '连接步骤' }).getByRole('listitem')).toHaveCount(3);
});

test('HTML 正文保留邮件排版、合并单元格、图片说明和可访问链接', async ({ page }) => {
  const html = `<html><head><style>.headline{color:#225599}</style></head><body>
    <table width="640" role="presentation"><tr><td colspan="2" style="padding:16px;background-color:#f0f4ff">
    <h2 class="headline">项目周报</h2><a href="https://example.org/report">阅读报告</a>
    <img src="https://example.invalid/logo.png" alt="项目组标识"></td></tr></table></body></html>`;
  await page.route('**/messages/*/body', (route) =>
    route.fulfill({
      json: { ok: true, data: { state: 'ready', text: '项目周报', html, cached: true } },
    }),
  );
  await page.locator('.mail-item').nth(1).click();
  const frame = page.frameLocator('iframe.mail-frame');
  await expect(frame.locator('h2')).toHaveCSS('color', 'rgb(34, 85, 153)');
  await expect(frame.locator('td')).toHaveAttribute('colspan', '2');
  await expect(frame.locator('td')).toHaveCSS('padding-left', '16px');
  await expect(frame.getByRole('link', { name: '阅读报告' })).toHaveAttribute(
    'href',
    'https://example.org/report',
  );
  await expect(frame.locator('body')).toContainText('项目组标识');
  await page.setViewportSize({ width: 320, height: 750 });
  expect(await frame.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  );
});
