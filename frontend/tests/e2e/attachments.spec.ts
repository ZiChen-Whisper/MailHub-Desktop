import { expect } from '@playwright/test';
import { resolve } from 'node:path';
import { test } from './workspace.fixture';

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
