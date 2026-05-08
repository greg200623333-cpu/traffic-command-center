const { chromium } = require('playwright');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://localhost:3000';

async function capturePage(page, name, waitMs = 3000) {
  console.log(`[VERIFY] Capturing ${name}...`);
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `verify-${name}.png`, fullPage: true });
  console.log(`[VERIFY] Saved verify-${name}.png`);
}

async function checkConsoleErrors(page, name) {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (text.includes('BAILOUT_TO_CLIENT_SIDE_RENDERING')) return;
      if (text.includes('next/dynamic')) return;
      errors.push(text);
    }
  });
  page.on('pageerror', err => {
    errors.push(`PAGEERROR: ${err.message}`);
  });
  await page.waitForTimeout(2000);
  if (errors.length > 0) {
    console.log(`[VERIFY] ⚠️ Console errors on ${name}:`);
    errors.forEach(e => console.log(`  - ${e.substring(0, 200)}`));
  } else {
    console.log(`[VERIFY] ✅ No console errors on ${name}`);
  }
  return errors;
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_PATH,
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // 1. Homepage with longer wait for framer-motion
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'verify-homepage.png', fullPage: true });
  console.log('[VERIFY] Saved verify-homepage.png');
  await checkConsoleErrors(page, 'homepage');

  // 2. Command dashboard
  await page.goto(`${BASE_URL}/command`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'verify-command.png', fullPage: true });
  console.log('[VERIFY] Saved verify-command.png');
  await checkConsoleErrors(page, 'command');

  // Click a map marker
  try {
    const canvas = await page.locator('canvas').first();
    if (await canvas.isVisible()) {
      const box = await canvas.boundingBox();
      if (box) {
        await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'verify-command-clicked.png', fullPage: true });
        console.log('[VERIFY] Saved verify-command-clicked.png');
      }
    }
  } catch (e) {
    console.log('[VERIFY] Could not click map marker:', e.message);
  }

  // Scroll right panel to capture advanced operations
  try {
    const rightSection = await page.locator('section.lg\\:w-\\[420px\\]').first();
    if (await rightSection.isVisible()) {
      await rightSection.evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'verify-command-scrolled.png', fullPage: true });
      console.log('[VERIFY] Saved verify-command-scrolled.png');
    }
  } catch (e) {
    console.log('[VERIFY] Could not scroll right panel:', e.message);
  }

  // 3. Console page (may redirect to login if unauthenticated)
  await page.goto(`${BASE_URL}/console`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'verify-console.png', fullPage: true });
  console.log('[VERIFY] Saved verify-console.png');
  await checkConsoleErrors(page, 'console');

  // 4. Login page
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'verify-login.png', fullPage: true });
  console.log('[VERIFY] Saved verify-login.png');
  await checkConsoleErrors(page, 'login');

  // 5. Register page
  await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'verify-register.png', fullPage: true });
  console.log('[VERIFY] Saved verify-register.png');
  await checkConsoleErrors(page, 'register');

  await browser.close();
  console.log('[VERIFY] All screenshots captured.');
})();
