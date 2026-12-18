const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { chromium } = require('playwright');
const { startStaticServer } = require('./capture-routes.cjs');
const root = path.resolve(__dirname, '../..');

async function open(browser, baseURL, route, viewport = { width: 390, height: 844 }) {
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
  const response = await page.goto(baseURL + route, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  return page;
}

const pilots = [
  { route: '/game.html?game=snake', root: '.play', stage: '.gamebox', board: '#stage canvas', controls: '#mobile-controls' },
  { route: '/tetris/', root: '.game-shell', stage: '.game-layout', board: '.board-wrap', controls: '.board-column > .mobile-controls', start: true },
  { route: '/rem-runner/', root: '.runner-shell', stage: '.runner-card', board: '#game', controls: '.controls' },
];

test('pilot pages use the approved Game-first shell without repeated branding', async () => {
  const server = await startStaticServer(root);
  const browser = await chromium.launch({ headless: true });
  try {
    for (const pilot of pilots) {
      const page = await open(browser, server.baseURL, pilot.route);
      assert.equal(await page.locator('body').getAttribute('data-ui'), 'game-first', pilot.route);
      assert.equal(await page.locator('.game-first-bar').count(), 1, pilot.route);
      assert.equal(await page.locator('.game-first-bar .brand-logo, .game-first-bar .eyebrow').count(), 0, pilot.route);
      assert.equal(await page.locator('.game-first-bar').getAttribute('aria-label'), 'Barra de juego');
      await page.close();
    }
  } finally { await browser.close(); await server.close(); }
});

test('Snake defers records until a real touch-driven game over', async () => {
  const server = await startStaticServer(root);
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await open(browser, server.baseURL, '/game.html?game=snake');
    await page.waitForSelector('#stage canvas');
    assert.equal(await page.locator('#records').evaluate(element => getComputedStyle(element).display), 'none');
    await page.waitForFunction(() => document.querySelector('#score').textContent === '1', null, { timeout: 2500 });
    await page.getByRole('button', { name: 'Mover abajo' }).click();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.head === '15,11', null, { timeout: 1500 });
    await page.getByRole('button', { name: 'Mover izquierda' }).click();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.head === '14,11', null, { timeout: 1500 });
    await page.getByRole('button', { name: 'Mover arriba' }).click();
    await page.waitForFunction(() => document.body.classList.contains('game-over'), null, { timeout: 1200 });
    assert.equal(await page.locator('#records').evaluate(element => getComputedStyle(element).display), 'none');
    const toggle=page.locator('#records-toggle');
    assert.equal(await toggle.getAttribute('aria-controls'),'records');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await page.locator('#records').getAttribute('role'),'dialog');
    assert.notEqual(await page.locator('#records').evaluate(element => getComputedStyle(element).display), 'none');
    await page.locator('#records-close').click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('#records').evaluate(element => getComputedStyle(element).display),'none');
    await toggle.click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#records').evaluate(element => getComputedStyle(element).display),'none');
  } finally { await browser.close(); await server.close(); }
});

test('pilot stage, HUD and touch controls share short and standard phone viewports', async () => {
  const server = await startStaticServer(root);
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      for (const pilot of pilots) {
        const page = await open(browser, server.baseURL, pilot.route, viewport);
        if (pilot.start) await page.getByRole('button', { name: 'Jugar', exact: true }).click();
        await page.locator(pilot.board).waitFor({ state: 'visible' });
        await page.locator(pilot.controls).waitFor({ state: 'visible' });
        const report = await page.evaluate(({ root, stage, board, controls }) => {
          const rect = selector => { const box = document.querySelector(selector).getBoundingClientRect(); return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height }; };
          const targets = [...document.querySelectorAll('button, a[href], input')].filter(element => { const style = getComputedStyle(element), box = element.getBoundingClientRect(); return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0; }).map(element => { const box = element.getBoundingClientRect(); return { name: element.getAttribute('aria-label') || element.textContent.trim(), width: box.width, height: box.height }; });
          return { root: rect(root), stage: rect(stage), board: rect(board), controls: rect(controls), targets, documentWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth, viewportHeight: innerHeight };
        }, pilot);
        const label = `${pilot.route} ${viewport.width}x${viewport.height}`;
        assert.equal(report.documentWidth, report.viewportWidth, label);
        assert.ok(report.root.top >= 0 && report.root.right <= report.viewportWidth + 1, `${label} root ${JSON.stringify(report.root)}`);
        assert.ok(report.board.bottom <= report.controls.top + 1, `${label} overlap ${JSON.stringify(report)}`);
        assert.ok(report.controls.bottom <= report.viewportHeight + 1, `${label} controls below fold ${JSON.stringify(report.controls)}`);
        for (const target of report.targets) assert.ok(target.width >= 44 && target.height >= 44, `${label} small target ${JSON.stringify(target)}`);
        await page.close();
      }
    }
  } finally { await browser.close(); await server.close(); }
});


test('terminal state is explicit and Tetris preview never covers the well', async () => {
  const source = ['motion','quick','adventure','boards'].map(f=>require('node:fs').readFileSync(path.join(root,'games',f+'.js'),'utf8')).join('\n');
  assert.doesNotMatch(source, /const terminal\s*=\s*\//, 'completion must not parse localized status copy');
  assert.ok((source.match(/,\s*true\s*[,)]/g) || []).length >= 10, 'score-producing terminal paths are explicit');
  const server = await startStaticServer(root);
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 592, height: 1280 }]) {
      const page = await open(browser, server.baseURL, '/tetris/', viewport);
      const geometry = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
        return { board: rect('.board-wrap'), panel: rect('.game-first-tetris-panel') };
      });
      assert.ok(geometry.board.right + 4 <= geometry.panel.left, `${viewport.width} preview obstructs well: ${JSON.stringify(geometry)}`);
      await page.close();
    }
  } finally { await browser.close(); await server.close(); }
});
