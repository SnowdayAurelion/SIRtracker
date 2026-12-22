import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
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

function transcode(inputWebm, outputMp4) {
  console.log(`Transcoding ${inputWebm} -> ${outputMp4}`);
  execFileSync(
    'ffmpeg',
    [
      '-y',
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
    ],
    { stdio: 'inherit' },
  );
}

async function smoothWheel(page, { deltaX = 0, deltaY = 0, steps = 40, intervalMs = 50 }) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(deltaX, deltaY);
    await sleep(intervalMs);
  }
}

async function captureSheet({ name, url, checkFile, action }) {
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

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    // Wait for Google Sheets grid container to appear
    await page
      .waitForSelector('#waffle-grid-container, .grid-scrollable-wrapper, canvas', {
        timeout: 30000,
      })
      .catch(() => console.log('Selector wait timed out, continuing to inspect...'));
    await sleep(4500);

    await page.screenshot({ path: path.join(SCRATCH_DIR, checkFile), fullPage: false });
    console.log(`Saved check screenshot: ${checkFile}`);

    // Inspect title/URL to verify no login wall
    console.log(`Page title: ${await page.title()}`);
    await action(page);
  } finally {
    await context.close();
    await browser.close();
  }

  const videoPath = await video.path();
  const outPath = path.join(PUBLIC_DIR, name);
  transcode(videoPath, outPath);
}

async function main() {
  // 1. Learning Efficiency Sheet
  await captureSheet({
    name: 'sheet-learning-efficiency.mp4',
    url: 'https://docs.google.com/spreadsheets/d/18q-rvNs0U3IQVqq76N7KIh18ajeF7i7zp90HvDIpSBg/edit?usp=sharing',
    checkFile: 'tmp-check-le.png',
    action: async (page) => {
      // Move pointer into the spreadsheet grid
      await page.mouse.move(960, 560);
      await sleep(1000);
      // Gently scroll vertically through A:G star chips
      await smoothWheel(page, { deltaY: 22, steps: 25, intervalMs: 60 });
      await sleep(700);
      // Scroll back to top so row 1 headers align
      await smoothWheel(page, { deltaY: -40, steps: 18, intervalMs: 35 });
      await sleep(600);
      // Smoothly pan horizontally right to reveal I:M required targets
      await smoothWheel(page, { deltaX: 28, steps: 45, intervalMs: 60 });
      await sleep(1800);
    },
  });

  // 2. SIR Prioritizer Sheet
  await captureSheet({
    name: 'sheet-prioritizer.mp4',
    url: 'https://docs.google.com/spreadsheets/d/1-U7aG6WgW9P5Hq9CeY5Bv_ZHlOsRQMjohiVdFhPVY_4/edit?usp=sharing',
    checkFile: 'tmp-check-prio.png',
    action: async (page) => {
      await page.mouse.move(960, 560);
      await sleep(1200);
      // Smoothly pan horizontally right from Topic/Studied/Due/Low Mastery to Importance (Col J) & Top Priority
      await smoothWheel(page, { deltaX: 22, steps: 55, intervalMs: 65 });
      await sleep(1800);
      // Slight gentle vertical peek
      await smoothWheel(page, { deltaY: 16, steps: 18, intervalMs: 55 });
      await sleep(1000);
    },
  });

  // Clean up temp recordings
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log('\nDone capturing Google Sheets clips!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
