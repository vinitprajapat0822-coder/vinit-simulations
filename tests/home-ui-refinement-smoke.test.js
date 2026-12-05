'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = (process.env.VSH_BASE_URL || 'http://127.0.0.1:4173').replace(/\/+$/, '');
const failures = [];

function monitor(page, name) {
  const errors = [];
  const failed = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => {
    if (new URL(request.url()).origin === new URL(BASE_URL).origin) {
      failed.push(request.url() + ' ' + (request.failure()?.errorText || 'request failed'));
    }
  });
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(BASE_URL).origin && response.status() >= 400) {
      failed.push(response.url() + ' HTTP ' + response.status());
    }
  });
  return () => {
    assert.deepEqual(errors, [], name + ' JavaScript errors: ' + errors.join(' | '));
    assert.deepEqual([...new Set(failed)], [], name + ' failed resources: ' + [...new Set(failed)].join(' | '));
  };
}

async function ready(page) {
  const response = await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  assert.ok(response && response.ok(), 'homepage did not return HTTP 200');
  await page.waitForFunction(() =>
    typeof CATALOG !== 'undefined' &&
    Array.isArray(CATALOG) &&
    CATALOG.length > 0 &&
    !!document.getElementById('vsh-sidebar') &&
    !!document.querySelector('#experience-stage > *'),
  null, { timeout: 20000 });
  await page.waitForFunction(() => !document.body.classList.contains('catalog-locked'), null, { timeout: 15000 });
}

async function testWorkspace(browser, label, viewport, mobile) {
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  });
  const page = await context.newPage();
  const assertClean = monitor(page, label);
  try {
    await ready(page);
    assert.ok(await page.locator('#experience-deck').isVisible(), 'Featured Experiences must be on the homepage');
    assert.equal(await page.locator('#simulations').evaluate(node => getComputedStyle(node).display), 'none',
      'Activity Catalog must not be an extra homepage section');
    assert.ok(await page.locator('#vsh-header-search-slot .catalog-search-control').isVisible(),
      'global search pill must be visible in the app header');
    assert.equal(await page.locator('#vsh-sidebar [data-vsh-view="profile"]').count(), 0,
      'Local Profile must not be duplicated in the sidebar');

    const headerSearchBox = await page.locator('#vsh-header-search-slot .catalog-search-control').boundingBox();
    assert.ok(headerSearchBox && headerSearchBox.width >= 130, 'header search pill is too narrow');
    if (mobile) {
      assert.ok(headerSearchBox.x >= viewport.width * .40, 'mobile search should start around the centred camera');
      assert.ok(headerSearchBox.x + headerSearchBox.width <= viewport.width + 1, 'search pill overflows display edge');
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2),
      'homepage horizontal overflow detected');

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    assert.ok(await page.locator('.nav-toggle').evaluate(node => node === document.activeElement),
      'drawer opening should preserve the navigation toggle focus');
    assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'search');
    assert.notEqual(await page.locator('#vsh-sidebar .vsh-side-search input').evaluate(node => node === document.activeElement), true,
      'opening the drawer must not focus a text input');
    assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'search');
    assert.notEqual(await page.locator('#vsh-sidebar .vsh-side-search input').evaluate(node => node === document.activeElement), true,
      'sidebar search must not autofocus or open the keyboard');

    const panel = page.locator('#vsh-sidebar');
    assert.equal(await panel.evaluate(node => getComputedStyle(node).overflowY), 'auto',
      'the entire sidebar must be the vertical scroll container');
    assert.equal(await panel.locator('.vsh-side-scroll').evaluate(node => getComputedStyle(node).overflowY), 'visible',
      'inner menu content must not create a nested scroll-only strip');

    await page.locator('#vsh-sidebar [data-vsh-view="catalog"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    const searchDebug = await page.evaluate(() => {
      const slot = document.getElementById('vsh-header-search-slot');
      const view = document.getElementById('vsh-view-content');
      const chain = [];
      for (let node = slot; node && chain.length < 6; node = node.parentElement) {
        const style = getComputedStyle(node);
        chain.push({
          tag: node.tagName,
          id: node.id,
          className: String(node.className || ''),
          display: style.display,
          visibility: style.visibility,
          hidden: !!node.hidden,
          inert: !!node.inert,
          connected: node.isConnected
        });
      }
      return {
        slotExists: !!slot,
        parentIsView: !!(slot && view && slot.parentElement === view),
        rootOpen: !!document.getElementById('vsh-view-root')?.classList.contains('is-open'),
        chain
      };
    });
    assert.ok(await page.locator('#vsh-view-content #vsh-header-search-slot').isVisible(),
      'global search must move into the Catalog workspace: ' + JSON.stringify(searchDebug));
    const search = page.locator('#search');
    await search.fill('Projectile');
    await page.waitForFunction(() => [...document.querySelectorAll('#vsh-view-content #project-grid .card')]
      .some(card => /projectile/i.test(card.textContent)), null, { timeout: 10000 });
    await search.fill('');
    await page.waitForSelector('#vsh-view-content #project-grid .card', { state: 'visible', timeout: 10000 });

    const firstCard = page.locator('#vsh-view-content #project-grid .card').first();
    const title = await firstCard.locator('h3').innerText();
    const favorite = firstCard.locator('.fav-btn[data-lab-id]');
    await favorite.click();
    assert.equal(await favorite.getAttribute('aria-pressed'), 'true', 'shared Favorites star did not update');
    assert.equal(await page.locator('#vsh-view-content .vsh-card-save').count(), 0, 'duplicate save control detected');

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden' });

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    await page.locator('#vsh-sidebar [data-vsh-view="appearance"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    assert.equal(await page.locator('#vsh-view-root .vsh-theme-choice').count(), 4, 'four theme options must be present');
    assert.equal(await page.locator('#vsh-view-root #appearance-seg button').count(), 3, 'three appearance modes must be present');
    assert.ok(await page.locator('#vsh-view-root .ambient-settings-panel').isVisible(), 'ambient controls must be on this same screen');
    assert.equal(await page.locator('#vsh-view-root .ambient-settings').evaluate(node => node.open), true,
      'ambient panel should be expanded within Appearance & Ambient');
    assert.equal(await page.locator('#vsh-sidebar').evaluate(node => node.inert), true, 'background must be inert');
    assert.equal(await page.locator('#vsh-view-root').evaluate(node => node.inert), false, 'active screen must stay interactive');

    const experienceMarkup = await page.locator('#experience-stage').evaluate(node => node.firstElementChild?.className || '');
    for (const theme of ['holographic', 'control-room', 'constellation', 'terminal']) {
      await page.locator('#vsh-view-root [data-vsh-theme-choice="' + theme + '"]').click();
      await page.waitForFunction(value => document.body.dataset.theme === value, theme);
      const nextMarkup = await page.locator('#experience-stage').evaluate(node => node.firstElementChild?.className || '');
      assert.equal(nextMarkup, experienceMarkup, 'theme changed the Featured Experiences structure');
      assert.equal(await page.locator('#vsh-view-root .ambient-settings').evaluate(node => node.open), true,
        'Ambient controls must stay expanded while changing theme');
    }
    await page.locator('#vsh-view-root #appearance-seg button[data-appearance="night"]').click();
    await page.waitForFunction(() => document.body.dataset.appearance === 'night');
    assert.equal(await page.locator('#vsh-view-root .ambient-settings').evaluate(node => node.open), true,
      'Ambient controls must stay expanded while changing appearance mode');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden' });

    await page.locator('.vsh-overflow-trigger').click();
    assert.ok(await page.locator('.vsh-overflow-menu').isVisible(), 'three-dot menu must open');
    await page.locator('.vsh-overflow-menu [data-vsh-overflow-profile]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    await page.locator('#vsh-view-root #vsh-local-profile-name').fill('VSH Test Profile');
    await page.locator('#vsh-view-root button[type="submit"]').click();
    assert.ok(await page.locator('.vsh-overflow-menu [data-vsh-overflow-name]').textContent().then(t => t.includes('VSH Test Profile')),
      'Local Profile name was not updated in the overflow menu');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden' });

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    await page.locator('#vsh-sidebar [data-vsh-view="saved"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    assert.ok(await page.locator('#vsh-view-root').getByText(title, { exact: true }).count(),
      'Saved Labs did not read the existing Favorites storage');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));

    assertClean();
    console.log('PASS:', label);
  } finally {
    await context.close();
  }
}

async function testWholePanelSwipe(browser) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 560 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const assertClean = monitor(page, 'sidebar-whole-panel-scroll');
  try {
    await ready(page);
    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    const panel = page.locator('#vsh-sidebar');
    const metrics = await panel.evaluate(node => ({
      scrollHeight: node.scrollHeight,
      clientHeight: node.clientHeight
    }));
    assert.ok(metrics.scrollHeight > metrics.clientHeight, 'short viewport should make sidebar content scrollable');

    const box = await panel.boundingBox();
    // Use Chromium touch input on the blank right-side padding, not the inner
    // navigation list or the narrow scrollbar gutter.
    const touchX = Math.round(box.x + box.width - 24);
    const startY = Math.round(box.y + box.height * .72);
    const endY = Math.max(Math.round(box.y + box.height * .28), startY - 190);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: touchX, y: startY, id: 1, radiusX: 3, radiusY: 3, force: 1 }]
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: touchX, y: endY, id: 1, radiusX: 3, radiusY: 3, force: 1 }]
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(150);
    const touchMetrics = await panel.evaluate((node, point) => ({
      scrollTop: node.scrollTop,
      overflowY: getComputedStyle(node).overflowY,
      touchAction: getComputedStyle(node).touchAction,
      pointTarget: document.elementFromPoint(point.x, point.y)?.id || ''
    }), { x: touchX, y: endY });
    assert.ok(touchMetrics.scrollTop > 0,
      'touch swipe from the full-panel padding should scroll the sidebar: ' + JSON.stringify(touchMetrics));
    assertClean();
    await cdp.detach();
    console.log('PASS: sidebar whole-panel scroll');
  } finally {
    await context.close();
  }
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    await testWorkspace(browser, 'homepage-desktop', { width: 1365, height: 900 }, false);
    await testWorkspace(browser, 'homepage-mobile', { width: 390, height: 844 }, true);
    await testWholePanelSwipe(browser);
  } catch (error) {
    failures.push(error.message);
    console.error('FAIL:', error.stack || error.message);
  } finally {
    if (browser) await browser.close();
  }
  console.log('\\nVSH Home UX refinement summary');
  console.log(JSON.stringify({ passed: failures.length ? 0 : 3, failed: failures.length, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
})();
