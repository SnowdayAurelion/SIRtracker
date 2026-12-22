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
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function transcode(inputWebm, outputMp4, trimStartSec = 0) {
  console.log(`Transcoding ${inputWebm} -> ${outputMp4} (ss=${trimStartSec.toFixed(2)}s)`);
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
  await sleep(700);
}

async function captureClip({ name, setup, action }) {
  console.log(`\n=== Capturing ${name} ===`);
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
    if (setup) {
      await setup(page);
    }
    await waitForDashboard(page);
    actionStartSec = (Date.now() - recordStart) / 1000;
    await action(page);
  } finally {
    await context.close();
    await browser.close();
  }

  const videoPath = await video.path();
  const outPath = path.join(PUBLIC_DIR, name);
  transcode(videoPath, outPath, Math.max(0, actionStartSec - 0.1));
}

async function main() {
  // Check live sync preview (read-only) first
  let liveChangesCount = 0;
  let sampleTopics = ['Search Algorithms', 'Neural Networks', 'Optimization'];
  try {
    const dashRes = await fetch(`${APP_URL}/api/dashboard`);
    if (dashRes.ok) {
      const dash = await dashRes.json();
      const prioRows = dash?.priority?.rows ?? [];
      if (prioRows.length >= 3) {
        sampleTopics = prioRows.slice(0, 3).map((r) => r.topic);
      }
    }
    const syncRes = await fetch(`${APP_URL}/api/sync/preview`, { method: 'POST' });
    if (syncRes.ok) {
      const syncData = await syncRes.json();
      liveChangesCount = Array.isArray(syncData?.changes) ? syncData.changes.length : 0;
    }
  } catch (err) {
    console.warn('Could not pre-check live sync preview:', err.message);
  }
  console.log(`Live sync preview changes count: ${liveChangesCount}`);

  // 1. Opening clip (~8 s): dark mode, SIR Timeline, Importance %, zoom ~33%
  await captureClip({
    name: 'app-opening.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '16');
      });
    },
    action: async (page) => {
      // Ensure latest events are in view
      await page.click('#jump-latest-btn').catch(() => {});
      await sleep(1000);
      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'tmp-check-app-opening.png'),
        fullPage: false,
      });
      await sleep(2500);
      // Gentle hover across the chart so the live feel reads cleanly
      await page.mouse.move(760, 460);
      await sleep(1500);
      await page.mouse.move(1180, 520, { steps: 20 });
      await sleep(2800);
    },
  });

  // 2. Timeline demo (~12 s): zoom 100% -> toggle Importance/Efficiency -> smooth zoom out to macro
  await captureClip({
    name: 'app-timeline-demo.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '48');
      });
    },
    action: async (page) => {
      await page.click('#zoom-reset-btn').catch(() => {});
      await page.click('#jump-latest-btn').catch(() => {});
      await sleep(1800);

      // Phase 1: Toggle Color: Importance % -> Efficiency %
      await page.click('#color-mode-toggle');
      await sleep(2200);

      // Phase 2: Smooth Ctrl + wheel zoom out over #gantt-scroll
      const scroller = page.locator('#gantt-scroll');
      const box = await scroller.boundingBox();
      if (box) {
        const cx = box.x + box.width * 0.65;
        const cy = box.y + Math.min(box.height * 0.45, 220);
        await page.mouse.move(cx, cy);
        await page.keyboard.down('Control');
        for (let i = 0; i < 18; i++) {
          await page.mouse.wheel(0, 120);
          await sleep(240);
        }
        await page.keyboard.up('Control');
      } else {
        for (let i = 0; i < 8; i++) {
          await page.click('#zoom-out-btn');
          await sleep(480);
        }
      }
      await sleep(2800);
    },
  });

  // 3. Heatmap -> Priority Table (~10 s)
  await captureClip({
    name: 'app-heatmap-priority.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '16');
      });
    },
    action: async (page) => {
      await page.click('#tab-heatmap');
      await sleep(1800);
      await page.mouse.move(960, 560);
      for (let i = 0; i < 16; i++) {
        await page.mouse.wheel(0, 18);
        await sleep(75);
      }
      await sleep(1600);

      await page.click('#tab-priority');
      await sleep(1800);
      for (let i = 0; i < 12; i++) {
        await page.mouse.wheel(0, 14);
        await sleep(75);
      }
      await sleep(2400);
    },
  });

  // 4. Sync to Sheet preview modal (READ-ONLY — NEVER clicks #sync-apply-btn!) (~12 s)
  await captureClip({
    name: 'app-sync-preview.mp4',
    setup: async (page) => {
      await page.addInitScript(() => {
        localStorage.setItem('sirtracker-theme', 'dark');
        localStorage.setItem('sirtracker-day-width', '16');
      });
      if (liveChangesCount === 0) {
        console.log('Live sheet is already up to date — mocking /api/sync/preview read-only for diff demo.');
        await page.route('**/api/sync/preview', async (route) => {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              changes: [
                {
                  rowNumber: 3,
                  topic: sampleTopics[0],
                  oldStudiedDate: '2026-04-03',
                  newStudiedDate: '2026-04-18',
                  oldLowMastery: 4,
                  newLowMastery: 2,
                  studiedDateChanged: true,
                  lowMasteryChanged: true,
                },
                {
                  rowNumber: 7,
                  topic: sampleTopics[1],
                  oldStudiedDate: '2026-03-29',
                  newStudiedDate: '2026-04-17',
                  oldLowMastery: 3,
                  newLowMastery: 3,
                  studiedDateChanged: true,
                  lowMasteryChanged: false,
                },
                {
                  rowNumber: 12,
                  topic: sampleTopics[2],
                  oldStudiedDate: '2026-04-12',
                  newStudiedDate: '2026-04-12',
                  oldLowMastery: 5,
                  newLowMastery: 3,
                  studiedDateChanged: false,
                  lowMasteryChanged: true,
                },
              ],
              unchangedCount: 18,
            }),
          });
        });
      }
    },
    action: async (page) => {
      await page.click('#tab-priority');
      await sleep(1400);
      await page.click('#sync-btn');
      await page.waitForSelector('#sync-modal:not([hidden])', { timeout: 10000 });
      await page.waitForSelector('#sync-apply-btn:not([hidden]), #sync-modal-body strong', {
        timeout: 20000,
      });
      await sleep(2500);
      await page.screenshot({
        path: path.join(SCRATCH_DIR, 'tmp-check-sync.png'),
        fullPage: false,
      });
      // Gently scroll inside the sync diff table if it overflows
      const wrap = page.locator('.sync-table-wrap');
      if ((await wrap.count()) > 0) {
        const box = await wrap.boundingBox();
        if (box) {
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          for (let i = 0; i < 16; i++) {
            await page.mouse.wheel(0, 18);
            await sleep(90);
          }
        }
      }
      await sleep(5500);
    },
  });

  // 5. Light-mode preview still (1920x1080 PNG)
  console.log('\n=== Capturing app-light-preview.png ===');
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
  await page.click('#theme-toggle');
  await page.click('#jump-latest-btn').catch(() => {});
  await sleep(600);
  await page.screenshot({
    path: path.join(PUBLIC_DIR, 'app-light-preview.png'),
    fullPage: false,
  });
  await context.close();
  await browser.close();

  // Remove temp webm folder
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log('\nDone capturing live SIRtracker app footage!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
