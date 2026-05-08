const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on('console', msg => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      console.log(`[${type.toUpperCase()}] ${msg.text()}`);
    }
  });

  page.on('pageerror', err => {
    console.log(`[PAGE ERROR] ${err.message}`);
  });

  await page.goto('http://localhost:3000/command', { waitUntil: 'networkidle', timeout: 30000 });

  // Wait for map to potentially load
  await page.waitForTimeout(5000);

  await page.screenshot({ path: 'screenshot-command.png', fullPage: true });
  console.log('Screenshot saved to screenshot-command.png');

  await browser.close();
})();
