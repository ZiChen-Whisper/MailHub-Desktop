import { test as base, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Server = { origin: string; directory: string };
export const test = base.extend<{ server: Server }>({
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
