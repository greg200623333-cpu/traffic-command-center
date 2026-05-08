const { chromium } = require('playwright');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:3000/command', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);

  const html = await page.content();
  const hasAdvancedOps = html.includes('高级战术操作');
  const hasGreenWave = html.includes('干线绿波优化');
  const hasPriority = html.includes('特勤优先通行');

  console.log('[DEBUG] DOM contains 高级战术操作:', hasAdvancedOps);
  console.log('[DEBUG] DOM contains 干线绿波优化:', hasGreenWave);
  console.log('[DEBUG] DOM contains 特勤优先通行:', hasPriority);

  // Also check homepage content
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  const homeHtml = await page.content();
  const homeSections = ['核心能力', '开放生态', '功能特性', 'BentoGrid', 'footer'];
  homeSections.forEach(s => {
    console.log(`[DEBUG] Homepage contains "${s}":`, homeHtml.includes(s));
  });

  await browser.close();
})();
