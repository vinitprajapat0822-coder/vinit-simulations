'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = (process.env.VSH_BASE_URL || 'https://vinit-simulation.is-a.dev').replace(/\/+$/, '');
const BASE_ORIGIN = new URL(BASE_URL).origin;
const failures = [];
const summaries = [];

function recordFailure(scope, error) {
  const message = scope + ': ' + (error && error.message ? error.message : String(error));
  failures.push(message);
  console.error('FAIL:', message);
}

function attachRuntimeMonitors(page, scope) {
  const pageErrors = [];
  const failedSameOrigin = [];

  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => {
    try {
      if (new URL(request.url()).origin === BASE_ORIGIN) {
        failedSameOrigin.push(request.url() + ' — ' + (request.failure()?.errorText || 'request failed'));
      }
    } catch {}
  });
  page.on('response', response => {
    try {
      if (new URL(response.url()).origin === BASE_ORIGIN && response.status() >= 400) {
        failedSameOrigin.push(response.url() + ' — HTTP ' + response.status());
      }
    } catch {}
  });

  return async function assertRuntimeClean() {
    assert.deepEqual(pageErrors, [], scope + ' uncaught JavaScript errors:\n' + pageErrors.join('\n'));
    assert.deepEqual(
      [...new Set(failedSameOrigin)],
      [],
      scope + ' failed same-origin requests:\n' + [...new Set(failedSameOrigin)].join('\n')
    );
  };
}

async function withPage(browser, label, options, run) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const assertRuntimeClean = attachRuntimeMonitors(page, label);

  try {
    await run(page, assertRuntimeClean);
  } finally {
    await context.close();
  }
}

async function checkHomeViewport(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    let response = null;
    let unlocked = false;

    // Wait until this push's homepage build marker is live. Allow for CDN propagation
    // and retry catalogue readiness without failing on the first transient timeout.
    for (let attempt = 0; attempt < 18; attempt++) {
      response = await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
      assert.ok(response && response.status() >= 200 && response.status() < 400,
        'homepage returned an unsuccessful HTTP response');

      try {
        await page.waitForFunction(() =>
          typeof CATALOG !== 'undefined' &&
          Array.isArray(CATALOG) &&
          CATALOG.length > 0 &&
          !!document.querySelector('link[href*="home-components.css?v=2"]') &&
          !!document.querySelector('link[href*="vsh-app-shell.css?v=1"]') &&
          !!document.querySelector('script[src*="vsh-app-shell.js?v=1"]'),
          null,
          { timeout: 8000 }
        );
      } catch (error) {
        if (attempt === 17) throw error;
        await page.waitForTimeout(2500);
        continue;
      }

      unlocked = await page.evaluate(() => !document.body.classList.contains('catalog-locked'));
      if (unlocked) break;
      if (attempt < 17) await page.waitForTimeout(2500);
    }

    assert.ok(unlocked, 'fresh production homepage still has the Activity Catalog locked');
    await page.waitForSelector('#experience-stage > *', { state: 'visible', timeout: 25000 });
    assert.ok(await page.locator('#simulations').evaluate(node => getComputedStyle(node).display === 'none'),
      'Activity Catalog should not appear as a second homepage Explore section');

    // VSH Home UX refinement: camera-aligned global search, one Experiences surface,
    // full-panel sidebar scroll, one Appearance & Ambient page and overflow Local Profile.
    const headerSearch = page.locator('#vsh-header-search-slot .catalog-search-control');
    await page.waitForSelector('#vsh-sidebar', { state: 'attached', timeout: 10000 });
    assert.ok(await headerSearch.isVisible(), 'global pill search is not visible in the header');
    const searchBox = await headerSearch.boundingBox();
    assert.ok(searchBox && searchBox.width >= 135, 'global search pill is too narrow');
    if (mobile) {
      assert.ok(searchBox.x >= viewport.width * 0.40,
        'mobile search should begin around the centred camera region');
      assert.ok(searchBox.x + searchBox.width <= viewport.width + 1,
        'mobile search extends beyond the right display edge');
    }

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'search',
      'opening the sidebar must not focus global search or summon the mobile keyboard');
    assert.notEqual(await page.locator('#vsh-sidebar .vsh-side-search input').evaluate(node => node === document.activeElement),
      true, 'opening the sidebar must not auto-focus its own search input');

    const sidePanel = page.locator('#vsh-sidebar');
    const sideMetrics = await sidePanel.evaluate(node => ({
      overflowY: getComputedStyle(node).overflowY,
      innerOverflowY: getComputedStyle(node.querySelector('.vsh-side-scroll')).overflowY
    }));
    assert.equal(sideMetrics.overflowY, 'auto', 'whole sidebar surface must own vertical scrolling');
    assert.equal(sideMetrics.innerOverflowY, 'visible', 'nested menu content must not create a smaller scroll-only strip');

    await page.locator('#vsh-sidebar [data-vsh-view="catalog"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    await page.waitForSelector('#vsh-view-root #project-grid .card', { state: 'visible', timeout: 15000 });
    assert.ok(await page.locator('#vsh-view-content #vsh-header-search-slot').isVisible(),
      'the single global search pill must move into the Catalog workspace');
    assert.equal(await page.locator('#vsh-view-root #search').count(), 1,
      'Catalog view must retain one global search input');
    const catalogSearch = page.locator('#search');
    await catalogSearch.fill('Projectile');
    await page.waitForFunction(() => {
      const cards = document.querySelectorAll('#vsh-view-root #project-grid .card');
      return cards.length > 0 && [...cards].some(card => /projectile/i.test(card.textContent));
    }, null, { timeout: 10000 });
    await catalogSearch.fill('');
    await page.waitForSelector('#vsh-view-root #project-grid .card', { state: 'visible', timeout: 10000 });

    const firstCatalogCard = page.locator('#vsh-view-root #project-grid .card').first();
    const savedTitle = await firstCatalogCard.locator('h3').innerText();
    const saveButton = firstCatalogCard.locator('.fav-btn[data-lab-id]');
    await saveButton.waitFor({ state: 'visible', timeout: 10000 });
    await saveButton.click();
    assert.equal(await saveButton.getAttribute('aria-pressed'), 'true',
      'shared Favorites control did not update its saved state');
    assert.equal(await page.locator('#vsh-view-root #project-grid .vsh-card-save').count(), 0,
      'duplicate Saved Labs star controls must not be injected');

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    await page.locator('#vsh-sidebar [data-vsh-view="appearance"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    assert.equal(await page.locator('#vsh-view-root .vsh-theme-choice').count(), 4,
      'unified settings page must show exactly four theme choices');
    assert.ok(await page.locator('#vsh-view-root #appearance-seg').isVisible(),
      'Daylight / Evening / Night controls are missing from unified settings');
    assert.ok(await page.locator('#vsh-view-root .ambient-settings-panel').isVisible(),
      'Ambient controls must be inside the same settings screen');
    assert.equal(await page.locator('#vsh-view-root .ambient-settings').evaluate(node => node.open), true,
      'Ambient settings should be expanded in the unified screen');
    assert.ok(await page.locator('#vsh-sidebar').evaluate(node => node.inert),
      'background sidebar must be inert while a workspace page is open');
    assert.equal(await page.locator('#vsh-view-root').evaluate(node => node.inert), false,
      'active workspace page must remain interactive');

    const experienceLayout = await page.locator('#experience-stage').evaluate(node =>
      node.firstElementChild ? node.firstElementChild.className : ''
    );
    for (const theme of ['holographic', 'control-room', 'constellation', 'terminal']) {
      await page.locator('#vsh-view-root [data-vsh-theme-choice="' + theme + '"]').click();
      await page.waitForFunction(value => document.body.dataset.theme === value, theme);
      const currentLayout = await page.locator('#experience-stage').evaluate(node =>
        node.firstElementChild ? node.firstElementChild.className : ''
      );
      assert.equal(currentLayout, experienceLayout,
        'Featured Experiences structure changed when selecting theme ' + theme);
    }
    await page.locator('#vsh-view-root #appearance-seg button[data-appearance="night"]').click();
    await page.waitForFunction(() => document.body.dataset.appearance === 'night');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    const moreButton = page.locator('.vsh-overflow-trigger');
    assert.ok(await moreButton.isVisible(), 'header three-dot menu is missing');
    await moreButton.click();
    assert.ok(await page.locator('.vsh-overflow-menu').isVisible(), 'three-dot menu did not open');
    assert.ok(await page.locator('.vsh-overflow-menu [data-vsh-overflow-profile]').isVisible(),
      'Local Profile is not available inside the three-dot menu');
    assert.equal(await page.locator('#vsh-sidebar [data-vsh-view="profile"]').count(), 0,
      'Local Profile should not be duplicated in sidebar navigation');
    await page.locator('.vsh-overflow-menu [data-vsh-overflow-profile]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    assert.ok(await page.locator('#vsh-view-root #vsh-local-profile-name').isVisible(),
      'Local Profile page did not open from the three-dot menu');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    await page.locator('#vsh-sidebar [data-vsh-view="saved"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    assert.ok(await page.locator('#vsh-view-root').getByText(savedTitle, { exact: true }).count(),
      'Saved Labs screen did not list the saved simulation: ' + savedTitle);
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.waitForFunction(() => {
      const liveCount = CATALOG.filter(item => item && item.status === 'live').length;
      const counter = document.getElementById('stat-live');
      // The homepage may intentionally show "100+" as a compact fallback.
      // The catalog itself is the authoritative count for this runtime smoke test.
      return liveCount >= 100 && counter && counter.textContent.trim().length > 0;
    }, null, { timeout: 20000 });

    const initial = await page.evaluate(() => ({
      total: CATALOG.length,
      live: CATALOG.filter(item => item && item.status === 'live').length,
      cards: document.querySelectorAll('#project-grid .card').length,
      title: document.title,
      subject: document.body.getAttribute('data-subject'),
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth
    }));

    assert.ok(initial.live >= 100, 'unexpected live catalog size: ' + initial.live);
    assert.ok(initial.cards > 0, 'homepage activity cards did not render');
    assert.ok(initial.title.includes('Vinit Simulation Hub'), 'unexpected homepage title');
    assert.ok(initial.width <= initial.viewport + 2,
      'homepage has horizontal overflow: ' + initial.width + 'px > ' + initial.viewport + 'px');

    await page.locator('.nav-toggle').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
    await page.locator('#vsh-sidebar [data-vsh-view="catalog"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open') && document.getElementById('vsh-view-root') && document.getElementById('vsh-view-root').classList.contains('is-open'));
    const chemistryButton = page.locator('#vsh-view-content #subject-seg button[data-subject="chemistry"]');
    const physicsButton = page.locator('#vsh-view-content #subject-seg button[data-subject="physics"]');
    await chemistryButton.click();
    await page.waitForFunction(() => document.body.getAttribute('data-subject') === 'chemistry');
    const chemistry = await page.evaluate(() => ({
      subject: document.body.getAttribute('data-subject'),
      cards: document.querySelectorAll('#project-grid .card').length
    }));
    assert.equal(chemistry.subject, 'chemistry');
    assert.ok(chemistry.cards > 0, 'Chemistry selection rendered no catalog cards');

    await physicsButton.click();
    await page.waitForFunction(() => document.body.getAttribute('data-subject') === 'physics');
    const physicsCards = await page.locator('#vsh-view-content #project-grid .card').count();
    assert.ok(physicsCards > 0, 'Physics selection rendered no catalog cards');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));

    await assertRuntimeClean();
    summaries.push({
      test: label,
      result: 'PASS',
      liveCatalogEntries: initial.live,
      totalCatalogEntries: initial.total,
      initialRenderedCards: initial.cards,
      chemistryCards: chemistry.cards,
      physicsCards,
      viewport: initial.viewport,
      documentWidth: initial.width
    });
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function auditAllProductionLinks(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const assertRuntimeClean = attachRuntimeMonitors(page, 'production-catalog-link-audit');

  try {
    await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() =>
      typeof CATALOG !== 'undefined' && Array.isArray(CATALOG) && CATALOG.length > 0,
      null,
      { timeout: 25000 }
    );

    const urls = await page.evaluate(() => [...new Set(
      CATALOG
        .filter(item => item && item.status === 'live' && item.url)
        .map(item => new URL(item.url, window.location.href).href)
    )]);

    assert.ok(urls.length >= 100, 'catalog returned too few unique live page URLs');
    for (const url of urls) {
      assert.equal(new URL(url).origin, BASE_ORIGIN, 'live catalog URL is external: ' + url);
    }

    const failuresForUrls = [];
    let nextIndex = 0;
    const worker = async () => {
      while (true) {
        const index = nextIndex++;
        if (index >= urls.length) return;
        const url = urls[index];
        try {
          const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25000) });
          const contentType = response.headers.get('content-type') || '';
          const body = await response.text();
          if (!response.ok || !contentType.toLowerCase().includes('text/html') ||
              !/<html\b|<!doctype html/i.test(body)) {
            failuresForUrls.push(url + ' — HTTP ' + response.status + ', content-type=' + contentType);
          }
        } catch (error) {
          failuresForUrls.push(url + ' — ' + error.message);
        }
      }
    };

    await Promise.all(Array.from({ length: 10 }, worker));
    assert.deepEqual(failuresForUrls, [], failuresForUrls.join('\n'));
    await assertRuntimeClean();

    summaries.push({
      test: 'all-live-production-links',
      result: 'PASS',
      uniquePagesChecked: urls.length,
      failedPages: 0
    });
    console.log('PASS: all-live-production-links', JSON.stringify(summaries[summaries.length - 1]));
  } finally {
    await context.close();
  }
}

async function checkProjectile(browser) {
  await withPage(browser, 'projectile-runtime-mobile', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(BASE_URL + '/projects/projectile.html', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    assert.ok(response && response.status() === 200, 'Projectile page did not return HTTP 200');
    await page.waitForSelector('#c', { state: 'visible', timeout: 20000 });

    // On mobile the shared VSH lab theme moves the control panel into a
    // collapsed bottom dock. Open it before asserting the native sliders are visible.
    const dockToggle = page.locator('#vsh-control-dock-toggle');
    if (await dockToggle.count() && await dockToggle.isVisible()) {
      if (await dockToggle.getAttribute('aria-expanded') !== 'true') {
        await dockToggle.click();
      }
      await page.waitForFunction(() => {
        const dock = document.getElementById('vsh-control-dock');
        return !!dock && dock.classList.contains('is-open');
      }, null, { timeout: 10000 });
    }

    for (const selector of ['#u', '#th', '#g', '#playBtn', '#resetBtn']) {
      await page.waitForSelector(selector, { state: 'visible', timeout: 10000 });
    }

    const startButton = page.locator('#startSimulationBtn');
    if (await startButton.count() && await startButton.isVisible()) {
      await startButton.click();
    }

    const launchSpeed = page.locator('#u');
    await launchSpeed.evaluate(element => {
      element.value = '32';
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await launchSpeed.inputValue(), '32');
    await page.locator('#resetBtn').click();
    await assertRuntimeClean();

    summaries.push({ test: 'projectile-interactive-mobile', result: 'PASS', canvas: true, controls: 5 });
    console.log('PASS: projectile-interactive-mobile');
  });
}

async function checkChemistry(browser) {
  await withPage(browser, 'chemistry-mole-concept-mobile', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(
      BASE_URL + '/simulations/chemistry/physical/mole-concept/index.html',
      { waitUntil: 'domcontentloaded', timeout: 45000 }
    );
    assert.ok(response && response.status() === 200, 'Mole Concept page did not return HTTP 200');
    await page.waitForSelector('#molecule-canvas', { state: 'visible', timeout: 20000 });
    await page.waitForSelector('#reaction-input', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('#moles-one', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('#simulate-button', { state: 'visible', timeout: 10000 });

    const range = page.locator('#moles-one');
    await range.evaluate(element => {
      element.value = '4';
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await range.inputValue(), '4');
    await page.locator('#simulate-button').click();

    const hubLink = await page.locator('header .mole-nav-links a.mole-nav-link').last().getAttribute('href');
    assert.ok(hubLink, 'Chemistry simulation has no Hub navigation link');
    const resolvedHubLink = new URL(hubLink, page.url());
    assert.equal(resolvedHubLink.pathname, '/index.html',
      'nested Chemistry Hub link does not resolve to the root homepage');

    await assertRuntimeClean();
    summaries.push({ test: 'chemistry-mole-concept-interactive-mobile', result: 'PASS', canvas: true, rangeControl: true });
    console.log('PASS: chemistry-mole-concept-interactive-mobile');
  });
}

async function checkOrganicChemistry(browser) {
  await withPage(browser, 'chemistry-organic-interactive-desktop', {
    viewport: { width: 1365, height: 900 }
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(BASE_URL + '/projects/organic-carbocation.html', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    assert.ok(response && response.status() === 200, 'Organic Chemistry page did not return HTTP 200');
    await page.waitForSelector('#c', { state: 'visible', timeout: 20000 });
    await page.waitForSelector('#kind', { state: 'visible', timeout: 10000 });

    const select = page.locator('#kind');
    const optionCount = await select.locator('option').count();
    assert.ok(optionCount >= 2, 'Organic Chemistry selector has fewer than two options');
    await select.selectOption({ index: 1 });
    await page.locator('#resetBtn').click();

    await assertRuntimeClean();
    summaries.push({ test: 'chemistry-organic-interactive-desktop', result: 'PASS', selectorOptions: optionCount });
    console.log('PASS: chemistry-organic-interactive-desktop');
  });
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    await checkHomeViewport(browser, 'homepage-desktop', { width: 1365, height: 900 }, false);
    await checkHomeViewport(browser, 'homepage-mobile', { width: 390, height: 844 }, true);
    await auditAllProductionLinks(browser);
    await checkProjectile(browser);
    await checkChemistry(browser);
    await checkOrganicChemistry(browser);
  } catch (error) {
    recordFailure('production-smoke-suite', error);
  } finally {
    if (browser) await browser.close();
  }

  console.log('\nProduction smoke summary:');
  console.log(JSON.stringify({ passed: summaries.length, failed: failures.length, summaries, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
})();
