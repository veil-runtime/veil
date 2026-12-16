// Requires the existing Playwright development dependency and local Chrome.
// Serve the Jekyll output first; screenshots and results are written outside the repo.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:4176/veil';
const output = process.argv[3] ?? '/tmp/veil-website-review';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const routes = ['', '/core/overview.html', '/core/capabilities.html', '/core/onboarding.html', '/core/execution.html', '/core/evidence.html', '/developer.html', '/getting-started/five-minutes.html'];
const results = [];
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 950 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    for (const route of routes) {
      await page.goto(`${base}${route || '/'}`, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('h1').count(), 1, `One h1: ${route}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `No page overflow: ${route} at ${width}`);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('.skip-link').evaluate(el => el === document.activeElement), true, 'Skip link is first focus target');
      if (route === '/core/execution.html') {
        for (let i = 0; i < 6; i++) await page.locator('#trace-next').click();
        await page.waitForFunction(() => document.querySelector('#trace-status').textContent.startsWith('Event 6 '));
        assert.equal(await page.locator('[data-state="running"]').count(), 2, 'Both independent checks running');
        for (let i = 6; i < 15; i++) await page.locator('#trace-next').click();
        assert.equal(await page.locator('[data-state="completed"]').count(), 3, 'All recorded steps completed');
        assert.equal(await page.locator('#trace-next').isDisabled(), true);
        await page.locator('#trace-reset').click();
        assert.equal(await page.locator('[data-state="pending"]').count(), 3);
        await page.locator('#trace-position').focus();
        await page.keyboard.press('End');
        assert.equal(await page.locator('[data-state="completed"]').count(), 3, 'Keyboard range control reaches final state');
      }
      await page.locator('h1').click();
      if (width !== 320) {
        await page.screenshot({ path: `${output}/${route.replaceAll('/', '-').replace('.html', '') || 'home'}-${width}.png`, fullPage: true });
      }
      results.push({ route: route || '/', width, overflow: false, title: await page.title() });
    }
    assert.deepEqual(errors, [], 'No page errors or failed requests');
    await page.close();
  }
  const offline = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await offline.goto(`${base}/core/execution.html`);
  assert.equal(await offline.getByRole('link', { name: 'Read the complete trace as JSON' }).isVisible(), true);
  await offline.close();
  writeFileSync(`${output}/results.json`, JSON.stringify({ results, javascriptFallback: true, traceControls: true }, null, 2));
  console.log(`PASS: ${results.length} route/viewport checks, trace controls, keyboard range and no-JS fallback. Artifacts: ${output}`);
} finally { await browser.close(); }
