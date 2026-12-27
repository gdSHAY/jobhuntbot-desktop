import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const exe = process.env.JOBHUNTBOT_EXE
  ? path.resolve(root, process.env.JOBHUNTBOT_EXE)
  : path.join(root, 'release', 'win-unpacked', 'JobHuntBot.exe');
const shot = path.join(root, 'release', 'JobHuntBot-tools.png');
const channelsShot = path.join(root, 'release', 'JobHuntBot-channels.png');
const channelSearchShot = path.join(root, 'release', 'JobHuntBot-channel-search.png');
if (!fs.existsSync(exe)) throw new Error(`Missing packaged executable: ${exe}`);

const child = spawn(exe, ['--remote-debugging-port=9339', '--disable-gpu'], { stdio: 'ignore' });
let browser;
try {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    try { browser = await chromium.connectOverCDP('http://127.0.0.1:9339'); break; }
    catch { await new Promise((resolve) => setTimeout(resolve, 500)); }
  }
  if (!browser) throw new Error('Could not connect to packaged Electron window');
  const pages = browser.contexts().flatMap((context) => context.pages());
  const page = pages.find((item) => item.url().startsWith('file:')) || pages[0];
  if (!page) throw new Error('Packaged app did not create a renderer page');
  await page.waitForSelector('text=JobHuntBot', { timeout: 15000 });
  if (await page.getByText('OpenClaw', { exact: true }).count()) throw new Error('Removed OpenClaw navigation is still visible');
  await page.getByRole('button', { name: '求职工具箱' }).click();
  await page.waitForSelector('text=黑名单', { timeout: 15000 });
  await page.waitForSelector('text=岗位背调', { timeout: 15000 });
  await page.screenshot({ path: shot, fullPage: true });
  await page.getByRole('button', { name: '设置' }).click();
  await page.getByText('招聘平台', { exact: true }).last().click();
  await page.waitForSelector('text=鱼泡直聘', { timeout: 15000 });
  await page.getByRole('button', { name: '工作台' }).click();
  const platformSelect = page.locator('.browser-tabs-strip .ant-select').first();
  await platformSelect.click();
  await page.getByText('空白标签页', { exact: true }).last().click();
  await page.getByRole('button', { name: '新标签页' }).click();
  await page.waitForSelector('text=苏州人才网', { timeout: 15000 });
  await page.waitForSelector('text=圆才网', { timeout: 15000 });
  await page.waitForSelector('text=公众号招聘搜索', { timeout: 15000 });
  await page.screenshot({ path: channelsShot, fullPage: true });
  await page.getByRole('button', { name: '渠道检索' }).click();
  await page.waitForSelector('text=渠道自动检索', { timeout: 15000 });
  await page.waitForSelector('text=国家大学生就业服务平台', { timeout: 15000 });
  await page.waitForSelector('text=地方官网 / 人社局', { timeout: 15000 });
  await page.waitForSelector('text=企业官网招聘', { timeout: 15000 });
  await page.screenshot({ path: channelSearchShot, fullPage: true });
  console.log(JSON.stringify({ ok: true, title: await page.title(), url: page.url(), screenshots: [shot, channelsShot, channelSearchShot] }));
} finally {
  try { await browser?.close(); } catch {}
  if (process.platform === 'win32' && child.pid) {
    try { execFileSync('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {}
  } else {
    child.kill('SIGTERM');
  }
}
