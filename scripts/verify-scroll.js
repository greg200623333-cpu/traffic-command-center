const { chromium } = require('playwright');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // 1. Homepage scroll capture
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'verify-home-top.png' });
  console.log('[VERIFY] Saved verify-home-top.png');

  await page.evaluate(() => window.scrollTo(0, 800));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'verify-home-mid1.png' });
  console.log('[VERIFY] Saved verify-home-mid1.png');

  await page.evaluate(() => window.scrollTo(0, 1600));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'verify-home-mid2.png' });
  console.log('[VERIFY] Saved verify-home-mid2.png');

  await page.evaluate(() => window.scrollTo(0, 2400));
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'verify-home-bottom.png' });
  console.log('[VERIFY] Saved verify-home-bottom.png');

  // 2. Command page with right panel focused
  await page.goto('http://localhost:3000/command', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);

  // Click map first to show selected point details
  const canvas = await page.locator('canvas').first();
  const box = await canvas.boundingBox();
  if (box) {
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await page.waitForTimeout(2000);
  }

  // Take a screenshot focusing on the right panel by clipping
  await page.screenshot({ path: 'verify-command-rightpanel.png', clip: { x: 980, y: 80, width: 420, height: 800 } });
  console.log('[VERIFY] Saved verify-command-rightpanel.png');

  // Click the greenwave button
  const gwButton = await page.locator('button:has-text("干线绿波优化")').first();
  if (await gwButton.isVisible()) {
    await gwButton.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'verify-command-greenwave.png', clip: { x: 980, y: 80, width: 420, height: 800 } });
    console.log('[VERIFY] Saved verify-command-greenwave.png');
  }

  // Click the priority button (need to close greenwave first or scroll)
  const prButton = await page.locator('button:has-text("特勤优先通行")').first();
  if (await prButton.isVisible()) {
    await prButton.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'verify-command-priority.png', clip: { x: 980, y: 80, width: 420, height: 800 } });
    console.log('[VERIFY] Saved verify-command-priority.png');
  }

  await browser.close();
  console.log('[VERIFY] Done');
})();
