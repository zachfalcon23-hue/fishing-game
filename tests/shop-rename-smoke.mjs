import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

const failedRequests = [];
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/favicon.ico') {
      response.writeHead(204);
      response.end();
      return;
    }
    const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) throw new Error('Path outside app root');
    const body = await readFile(file);
    response.writeHead(200, {
      'content-type': mime[extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(body);
  } catch {
    failedRequests.push(request.url);
    response.writeHead(404);
    response.end('Not found');
  }
});

let browser;
const results = [];
try {
  await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolveListen); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });

  for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      const k = '__goopShopRenameInit';
      if (sessionStorage.getItem(k) !== '1') { try { localStorage.clear(); } catch { /* restricted */ } sessionStorage.setItem(k, '1'); }
      try { localStorage.setItem('goop-fishing-guide-seen-v1', '1'); } catch { /* restricted */ }
    });
    const page = await context.newPage();
    const pageErrors = [], consoleErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('dialog', (d) => { pageErrors.push(`a browser ${d.type()} box opened: ${d.message()}`); d.dismiss(); });
    await page.goto(`${origin}/?skipintro=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('gone') === true && window.__goop?.game && window.__goop?.tank, undefined, { timeout: 20000 });
    const fill = (n) => page.evaluate((n) => {
      const g = window.__goop.game, ids = [...document.querySelectorAll('.dex-entry[data-goop]')].map((b) => b.dataset.goop);
      for (const id of ids) { if (Object.keys(g.state.dex).length >= n) break; if (!g.state.dex[id]) g.state.dex[id] = { count: 1, fastest: null, best: null, shiny: 0 }; }
      return Object.keys(g.state.dex).length;
    }, n);
    const dexIds = await page.evaluate(() => document.querySelectorAll('.dex-entry[data-goop]').length);
    assert.ok(dexIds >= 40, `${viewport.name}: the GoopDex lists every Goop (${dexIds})`);

    // ---- the shack: past level 1, lures and Tackle Tuning wait for GoopDex progress, however much Essence
    await page.evaluate(() => { window.__goop.game.state.essence = 50000; location.hash = '#shack'; });
    await page.waitForTimeout(600);
    await page.evaluate(() => { document.querySelector('[data-tktab="lures"]')?.click(); });
    await page.waitForTimeout(200);
    await page.locator('[data-lure-buy="spinner"]').click();
    await page.waitForTimeout(200);
    const lureLock = await page.evaluate(() => {
      const card = document.querySelector('[data-try="lures:spinner"]');
      const lock = card && [...card.querySelectorAll('button[disabled]')].find((b) => /GOOPDEX/.test(b.textContent));
      return { lv: window.__goop.game.state.owned.lures.spinner, lock: lock ? lock.textContent.trim() : null, label: lock ? lock.getAttribute('aria-label') : null, note: card ? card.textContent : '' };
    });
    assert.equal(lureLock.lv, 1, `${viewport.name}: level 1 of a lure is open to anyone`);
    assert.match(lureLock.lock || '', /GOOPDEX 10/, `${viewport.name}: level 2 shows a GoopDex lock like a locked rod`);
    assert.match(lureLock.label || '', /Needs 10 Goops in your GoopDex\. You have 0\./, `${viewport.name}: the lock says why in plain words`);
    assert.match(lureLock.note, /Level 2 opens at 10 GoopDex Goops \(you have 0\)/, `${viewport.name}: the card says how far away it is`);
    await fill(10);
    await page.evaluate(() => { document.querySelector('[data-tktab="rods"]')?.click(); document.querySelector('[data-tktab="lures"]')?.click(); });
    await page.waitForTimeout(200);
    await page.locator('[data-lure-buy="spinner"]').click();
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.__goop.game.state.owned.lures.spinner), 2, `${viewport.name}: with 10 GoopDex Goops, level 2 can be bought`);
    await page.evaluate(() => { [...document.querySelectorAll('[data-tktab]')].find((b) => b.dataset.tktab !== 'lures' && b.dataset.tktab !== 'rods' && b.dataset.tktab !== 'skins' && b.dataset.tktab !== 'bobbers' && b.dataset.tktab !== 'lines' && b.dataset.tktab !== 'bait')?.click(); });
    await page.waitForTimeout(200);
    const tuning = await page.evaluate(() => {
      const btn = document.querySelector('#tackleList [data-buy="rod"]'); if (btn) btn.click();
      return { lv: window.__goop.game.state.gear.rod, hasButton: !!btn };
    });
    assert.ok(tuning.hasButton, `${viewport.name}: Tackle Tuning is in the shack`);
    assert.equal(tuning.lv, 1, `${viewport.name}: Tackle Tuning level 1 is open`);
    const lvl2 = await page.evaluate(() => { const b = document.querySelector('#tackleList [data-buy="rod"]'); if (b) b.click(); return window.__goop.game.state.gear.rod; });
    assert.equal(lvl2, 2, `${viewport.name}: Tackle Tuning level 2 opens at 10 GoopDex Goops`);
    const lvl3 = await page.evaluate(() => { const card = document.querySelector('#tackleList [data-buy="rod"]'); return { lock: [...document.querySelectorAll('#tackleList button[disabled]')].some((b) => /GOOPDEX 25/.test(b.textContent)), can: !!card }; });
    assert.ok(lvl3.lock && !lvl3.can, `${viewport.name}: Tackle Tuning level 3 waits for 25 GoopDex Goops`);

    // ---- the Aquarium: the third tank waits for 20 GoopDex Goops
    await page.evaluate(() => { location.hash = '#aquarium'; });
    await page.waitForTimeout(800);
    await page.locator('[data-newtank]').click();
    await page.waitForTimeout(300);
    const tanks = await page.evaluate(() => ({ n: window.__goop.game.state.tank.tanks.length, lock: document.querySelector('#tankNew button')?.textContent.trim(), label: document.querySelector('#tankNew button')?.getAttribute('aria-label') }));
    assert.equal(tanks.n, 2, `${viewport.name}: the second tank is open to anyone`);
    assert.match(tanks.lock || '', /NEW TANK.*GOOPDEX 20/, `${viewport.name}: the third tank shows its GoopDex lock`);
    assert.match(tanks.label || '', /needs 20 Goops in your GoopDex/, `${viewport.name}: the tank lock says why`);
    assert.ok(await page.evaluate(() => { const b = document.querySelector('#tankNew button'); return b.disabled && !b.hasAttribute('data-newtank'); }), `${viewport.name}: a locked tank can't be bought`);

    // ---- naming a tank: the game's own sheet, never the browser's plain box
    const pencil = page.locator('#tankCount [data-rename]');
    assert.equal(await pencil.getAttribute('aria-label'), 'Rename Tank 2', `${viewport.name}: the pencil says which tank it renames`);
    await pencil.click();
    await page.waitForTimeout(250);
    const opened = await page.evaluate(() => {
      const d = document.getElementById('renameDlg'), inp = document.getElementById('renameInput');
      const r = d.getBoundingClientRect();
      return { open: d.open, focus: document.activeElement === inp, selected: inp.selectionStart === 0 && inp.selectionEnd === inp.value.length, value: inp.value, plaque: document.getElementById('renamePlaque').textContent,
        count: document.getElementById('renameCount').textContent, ideas: [...document.querySelectorAll('.rename-idea')].map((b) => b.textContent), fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
        font: parseFloat(getComputedStyle(inp).fontSize) };
    });
    assert.ok(opened.open, `${viewport.name}: the pencil opens the rename sheet`);
    assert.ok(opened.focus && opened.selected, `${viewport.name}: the name is focused and selected, ready to type over`);
    assert.equal(opened.value, 'Tank 2');
    assert.equal(opened.plaque, 'Tank 2', `${viewport.name}: the plaque shows the name`);
    assert.equal(opened.count, '6/18');
    assert.ok(opened.ideas.length >= 3 && opened.ideas.every((n) => n.length <= 18 && n !== 'Tank 2'), `${viewport.name}: a few name ideas (${opened.ideas.join(', ')})`);
    assert.ok(opened.fits, `${viewport.name}: the sheet fits on screen`);
    assert.ok(opened.font >= 16, `${viewport.name}: the box is big enough that phones don't zoom in`);

    // typing updates the plaque and the count; the 18-letter limit holds
    await page.keyboard.type('Bubble');
    assert.equal(await page.locator('#renamePlaque').innerText(), 'Bubble', `${viewport.name}: the plaque follows what you type`);
    await page.locator('#renameInput').fill('');
    await page.keyboard.type('A very long tank name indeed');
    assert.equal((await page.locator('#renameInput').inputValue()).length, 18, `${viewport.name}: names stop at 18 letters`);
    assert.equal(await page.locator('#renameCount').innerText(), '18/18');

    // an empty name is explained, not silently dropped
    await page.locator('#renameInput').fill('   ');
    assert.equal(await page.locator('#renameSave').evaluate((b) => b.classList.contains('dim') && !b.disabled), true, `${viewport.name}: Save dims without a name but stays pressable`);
    await page.locator('#renameInput').press('Enter');
    await page.waitForTimeout(150);
    const empty = await page.evaluate(() => ({ open: document.getElementById('renameDlg').open, err: !document.getElementById('renameErr').hidden, invalid: document.getElementById('renameInput').getAttribute('aria-invalid') }));
    assert.ok(empty.open && empty.err && empty.invalid === 'true', `${viewport.name}: Enter on an empty name explains instead of closing`);
    await page.locator('#renameSave').click();
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.getElementById('renameDlg').open && !document.getElementById('renameErr').hidden), true, `${viewport.name}: pressing Save on an empty name explains too`);
    await page.keyboard.type('B');
    assert.equal(await page.evaluate(() => document.getElementById('renameErr').hidden), true, `${viewport.name}: the explanation goes as soon as you type`);

    // Esc cancels without renaming
    await page.locator('#renameInput').fill('Never saved');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.getElementById('renameDlg').open), false, `${viewport.name}: Esc closes the sheet`);
    assert.equal(await page.evaluate(() => window.__goop.game.state.tank.tanks[1].name), 'Tank 2', `${viewport.name}: Esc keeps the old name`);
    assert.equal(await page.evaluate(() => document.activeElement?.matches('[data-rename]')), true, `${viewport.name}: focus goes back to the pencil`);

    // an idea fills the box; Save renames, keeps it through a reload, and odd characters are cleaned
    await pencil.click();
    await page.waitForTimeout(200);
    const idea = page.locator('.rename-idea').first();
    const ideaText = await idea.innerText();
    await idea.click();
    assert.equal(await page.locator('#renameInput').inputValue(), ideaText, `${viewport.name}: an idea fills the box`);
    await page.locator('#renameInput').fill('  <Glow>   Garden  ');
    await page.locator('#renameSave').click();
    await page.waitForTimeout(250);
    const saved = await page.evaluate(() => ({ open: document.getElementById('renameDlg').open, name: window.__goop.game.state.tank.tanks[1].name, label: document.querySelector('#tankCount b').textContent, tab: document.querySelector('#tankTabs [data-tank="1"] b').textContent, focus: document.activeElement?.getAttribute('aria-label') }));
    assert.equal(saved.open, false);
    assert.equal(saved.name, 'Glow Garden', `${viewport.name}: Save renames the tank (spaces and angle brackets tidied)`);
    assert.equal(saved.label, 'Glow Garden');
    assert.equal(saved.tab, 'Glow Garden', `${viewport.name}: the tank's tab shows the new name`);
    assert.equal(saved.focus, 'Rename Glow Garden', `${viewport.name}: focus goes back to the pencil, which now says the new name`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#loader')?.classList.contains('gone') === true && window.__goop?.game, undefined, { timeout: 20000 });
    assert.equal(await page.evaluate(() => window.__goop.game.state.tank.tanks[1].name), 'Glow Garden', `${viewport.name}: the name is saved`);

    // the backdrop and the close button both cancel
    await page.evaluate(() => { location.hash = '#aquarium'; });
    await page.waitForTimeout(700);
    await page.evaluate(() => { document.querySelector('#tankTabs [data-tank="1"]').click(); });
    await page.waitForTimeout(200);
    await page.locator('#tankCount [data-rename]').click();
    await page.waitForTimeout(150);
    await page.locator('#renameDlg .close').click();
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.getElementById('renameDlg').open), false, `${viewport.name}: the close button cancels`);

    assert.deepEqual(pageErrors, [], `${viewport.name}: uncaught errors or browser pop-up boxes`);
    assert.deepEqual(failedRequests, [], `${viewport.name}: missing local assets`);
    assert.deepEqual(consoleErrors, [], `${viewport.name}: console errors`);
    console.log(`PASS ${viewport.name}: GoopDex locks on lures, Tackle Tuning and tanks; the rename sheet (focus, plaque, count, limit, empty name, Esc, ideas, save, reload)`);
    await context.close();
  }
} finally {
  if (browser) await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
