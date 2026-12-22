import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const APP_URL = 'http://127.0.0.1:8000';
const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');
const TMP_DIR = path.join(PROJECT_ROOT, 'tmp-recordings');
const SCRATCH_DIR =
  'C:\\Users\\light\\.gemini\\antigravity\\brain\\a3216d45-b2c3-4f1f-8adf-a39c5633e565\\scratch';

fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function transcode(inputWebm, outputMp4, trimStartSec = 0) {
  const args = ['-y'];
  if (trimStartSec > 0.05) {
    args.push('-ss', trimStartSec.toFixed(2));
  }
  args.push(
    '-i',
    inputWebm,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '30',
    '-g',
    '30',
    '-crf',
    '18',
    '-movflags',
    '+faststart',
    '-an',
    outputMp4,
  );
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
}

async function waitForDashboard(page) {
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#auth-badge[data-status="authenticated"]', { timeout: 25000 });
  await page.waitForSelector('#gantt-scroll, .gantt-table, .gantt-row', { timeout: 30000 });
  await sleep(600);
}

async function scrollToDateWindow(page, scrollLeftPx) {
  await page.evaluate((x) => {
    const el = document.getElementById('gantt-scroll');
    if (el) {
      el.scrollLeft = x;
      el.scrollTop = 0;
    }
  }, scrollLeftPx);
}

async function showAllTopics(page) {
  const checked = await page.isChecked('#hide-ignored-toggle');
  if (checked) {
    await page.click('#hide-ignored-toggle');
    await sleep(300);
  }
}

async function captureClip({ name, setup, action }) {
  console.log(`\n=== Re-capturing ${name} ===`);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: {
      dir: TMP_DIR,
      size: { width: 1920, height: 1080 },
    },
  });
  const page = await context.newPage();
  const video = page.video();
  const recordStart = Date.now();
  let actionStartSec = 0;

  try {
    if (setup) await setup(page);
    await waitForDashboard(page);
    await showAllTopics(page);
    // Give frame a beat to settle on the target scroll position before trimming
    actionStartSec = (Date.now() - recordStart) / 1000;
    await action(page);
  } finally {
    await context.close();
    await browser.close();
  }

  const videoPath = await video.path();
  const outPath = path.join(PUBLIC_DIR, name);
  transcode(videoPath, outPath, Math.max(0, actionStartSec));
}

async function main() {
  // 1. app-opening.mp4 — show ALL 24 topics at ~33% zoom starting on Jan 24 – May 2026 (where ALL 80 real bars live!)
  await captureClip({
    name: 'app-opening.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '16');
      });
    },
    action: async (page) => {
      // Jan 12 start, 16px/day => scrollLeft=160 lands right around Jan 22 so Feb/Mar/Apr fill the viewport!
      await scrollToDateWindow(page, 160);
      await sleep(900);
      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'tmp-check-opening-bars.png'),
        fullPage: false,
      });
      await sleep(2600);
      // Gentle smooth vertical drift to showcase more rows & color bars
      for (let i = 0; i < 36; i++) {
        await page.evaluate((y) => {
          const el = document.getElementById('gantt-scroll');
          if (el) el.scrollTop = y;
        }, i * 5);
        await sleep(80);
      }
      await sleep(2200);
    },
  });

  // 2. app-timeline-demo.mp4 — start zoomed IN (100% = 48px/day) on March 2026 cluster,
  //    toggle Importance % -> Efficiency %, then Ctrl+scroll smoothly out!
  await captureClip({
    name: 'app-timeline-demo.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '48');
      });
    },
    action: async (page) => {
      // At 48px/day, Jan 12 -> Mar 18 is ~65 days => ~3120px
      await scrollToDateWindow(page, 2850);
      await sleep(1600);
      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'tmp-check-timeline-start.png'),
        fullPage: false,
      });

      // Toggle Color: Importance % -> Efficiency %
      await page.click('#color-mode-toggle');
      await sleep(2200);

      // Ctrl + scroll smoothly OUT anchored right on the dense bars
      const scroller = page.locator('#gantt-scroll');
      const box = await scroller.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width * 0.55, box.y + Math.min(box.height * 0.45, 220));
        await page.keyboard.down('Control');
        for (let i = 0; i < 16; i++) {
          await page.mouse.wheel(0, 120);
          await sleep(250);
        }
        await page.keyboard.up('Control');
      }
      await sleep(2500);
      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'tmp-check-timeline-end.png'),
        fullPage: false,
      });
    },
  });

  // 3. app-light-preview.png — Light mode, Efficiency %, all 24 topics, Feb-Apr cluster!
  console.log('\n=== Re-capturing app-light-preview.png ===');
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('sirtracker-theme', 'dark');
    localStorage.setItem('sirtracker-day-width', '16');
  });
  await waitForDashboard(page);
  await showAllTopics(page);
  await page.click('#color-mode-toggle');
  await page.click('#theme-toggle');
  await scrollToDateWindow(page, 160);
  await sleep(600);
  await page.screenshot({
    path: path.join(PUBLIC_DIR, 'app-light-preview.png'),
    fullPage: false,
  });
  await context.close();
  await browser.close();

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log('\nDone re-capturing vibrant timeline footage!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
