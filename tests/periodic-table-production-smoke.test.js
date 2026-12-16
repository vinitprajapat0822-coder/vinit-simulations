'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = (process.env.VSH_BASE_URL || 'https://vinit-simulation.is-a.dev').replace(/\/+$/, '');
const BASE_ORIGIN = new URL(BASE_URL).origin;
const summaries = [];

function monitorPage(page, label) {
  const pageErrors = [];
  const failedRequests = [];
  page.on('pageerror', error => pageErrors.push(label + ' :: ' + error.message));
  page.on('requestfailed', request => {
    try {
      if (new URL(request.url()).origin !== BASE_ORIGIN) return;
      const reason = request.failure()?.errorText || 'request failed';
      if (reason !== 'net::ERR_ABORTED') failedRequests.push(request.url() + ' — ' + reason);
    } catch {}
  });
  page.on('response', response => {
    try {
      if (new URL(response.url()).origin === BASE_ORIGIN && response.status() >= 400) {
        failedRequests.push(response.url() + ' — HTTP ' + response.status());
      }
    } catch {}
  });
  return async function assertClean() {
    assert.deepEqual(pageErrors, [], 'uncaught production JavaScript errors: ' + pageErrors.join('\n'));
    assert.deepEqual([...new Set(failedRequests)], [],
      'failed same-origin production requests: ' + [...new Set(failedRequests)].join('\n'));
  };
}

async function withPage(browser, label, viewport, run) {
  const mobile = viewport.width <= 480;
  const context = await browser.newContext({
    viewport,
    // Keep the CSS viewport exact while enabling touch input for mobile-width checks.
    // Chromium's isMobile emulation can expand innerWidth on headless Linux runners.
    hasTouch: mobile,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  const assertClean = monitorPage(page, label);
  try {
    await run(page, assertClean);
  } finally {
    await context.close();
  }
}

async function openProductionPage(page, path, label) {
  const response = await page.goto(BASE_URL + path, {
    waitUntil: 'domcontentloaded',
    timeout: 45000
  });
  assert.ok(response && response.status() === 200,
    label + ' expected HTTP 200, got ' + (response ? response.status() : 'no response'));
  await page.waitForFunction(() => document.readyState !== 'loading', null, {timeout:10000});
}

async function assertNoHorizontalOverflow(page, label, viewport) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth
  }));
  assert.equal(dimensions.viewport, viewport.width,
    label + ' browser viewport does not match configured width: ' + JSON.stringify(dimensions));
  assert.ok(dimensions.documentWidth <= dimensions.viewport + 2,
    label + ' has horizontal page overflow: ' + JSON.stringify(dimensions));
}

async function checkPeriodicTable(browser, label, viewport) {
  await withPage(browser, label, viewport, async (page, assertClean) => {
    await openProductionPage(page, '/simulations/chemistry/periodic-table/index.html', label);
    await page.waitForFunction(() =>
      document.getElementById('element-count')?.textContent.trim() === '118' &&
      document.querySelectorAll('.element-tile').length === 118 &&
      !document.querySelector('.load-error'),
      null, {timeout:30000}
    );

    await page.locator('.element-tile[data-atomic-number="8"]').click();
    await page.waitForFunction(() =>
      /Oxygen/.test(document.getElementById('element-detail')?.innerText || ''),
      null, {timeout:7000}
    );

    await page.locator('#element-search').fill('Oxygen');
    await page.waitForFunction(() =>
      document.getElementById('result-count')?.textContent.includes('1 / 118') &&
      document.querySelectorAll('.element-tile:not(.is-dimmed)').length === 1,
      null, {timeout:7000}
    );
    await page.locator('#clear-filters').click();

    await page.locator('#block-filter').selectOption('p');
    await page.waitForFunction(() => {
      const text = document.getElementById('result-count')?.textContent || '';
      const match = text.match(/Showing\s+(\d+)\s+\/\s+118/);
      return !!match && Number(match[1]) > 0 && Number(match[1]) < 118;
    }, null, {timeout:7000});

    await page.locator('#trend-property').selectOption('ionizationEnergyEv');
    await page.waitForFunction(() =>
      /ionization/i.test(document.getElementById('trend-title')?.textContent || '') &&
      /values available/.test(document.getElementById('trend-coverage')?.textContent || ''),
      null, {timeout:7000}
    );

    await page.locator('#compound-module').selectOption('group16-hydrides');
    await page.waitForFunction(() => {
      const text = document.getElementById('compound-panel')?.innerText || '';
      return text.length > 80 && !/Loading compound/i.test(text);
    }, null, {timeout:10000});

    await page.locator('#slater-element').selectOption('26');
    await page.waitForFunction(() =>
      /Zeff\s*=/.test(document.getElementById('slater-summary')?.innerText || '') &&
      document.querySelectorAll('#slater-orbital option').length > 0,
      null, {timeout:7000}
    );

    await page.locator('#fajans-charge').selectOption('3');
    await page.waitForFunction(() =>
      /3\+ charge/.test(document.getElementById('fajans-caption')?.textContent || ''),
      null, {timeout:5000}
    );

    const chart = await page.locator('#trend-chart').evaluate(canvas => {
      const rect = canvas.getBoundingClientRect();
      return {width:rect.width,height:rect.height,pixelWidth:canvas.width,pixelHeight:canvas.height};
    });
    assert.ok(chart.width > 0 && chart.height > 0 && chart.pixelWidth > 0 && chart.pixelHeight > 0,
      label + ' trend chart did not initialise: ' + JSON.stringify(chart));

    await assertNoHorizontalOverflow(page, label, viewport);
    await assertClean();
    summaries.push({test:label,result:'PASS',route:'periodic-table',elements:118,
      checks:'element selection, search, block filter, trend chart, compound module, Slater and Fajans'});
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkMolecularStudio(browser, label, viewport) {
  await withPage(browser, label, viewport, async (page, assertClean) => {
    await openProductionPage(page, '/simulations/chemistry/periodic-table/molecular-studio.html', label);
    await page.waitForFunction(() =>
      document.querySelectorAll('#molecule-select option').length === 3 &&
      !/Loading molecular data/i.test(document.getElementById('molecule-description')?.textContent || '') &&
      !/INITIALISING VIEWPORT/i.test(document.getElementById('renderer-status')?.textContent || ''),
      null, {timeout:30000}
    );

    await page.locator('#molecule-select').selectOption('ammonia');
    await page.waitForFunction(() =>
      document.getElementById('molecule-formula')?.textContent.trim() === 'NH₃' &&
      Number(document.getElementById('atom-bond-count')?.textContent.split('/')[0].trim()) === 4,
      null, {timeout:7000}
    );
    assert.ok(await page.locator('#mode-select option').count() >= 3,
      label + ' ammonia vibrational modes were not populated');
    await page.locator('#mode-select').selectOption({index:1});
    await page.waitForFunction(() =>
      /NIST selected wavenumber/.test(document.getElementById('mode-info')?.innerText || ''),
      null, {timeout:5000}
    );
    await page.locator('#visual-quality').selectOption('battery');
    assert.ok((await page.locator('#quality-status').innerText()).trim().length > 0,
      label + ' quality profile did not report its active state');
    const state = (await page.locator('#renderer-status').innerText()).trim();
    assert.ok(/WEBGL|CANVAS|FALLBACK/i.test(state),
      label + ' renderer did not report WebGL or its Canvas fallback: ' + state);

    await assertNoHorizontalOverflow(page, label, viewport);
    await assertClean();
    summaries.push({test:label,result:'PASS',route:'molecular-studio',
      checks:'molecule switch, vibrational mode switch, quality profile and renderer state',renderer:state});
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkSolidStateStudio(browser, label, viewport) {
  await withPage(browser, label, viewport, async (page, assertClean) => {
    await openProductionPage(page, '/simulations/chemistry/periodic-table/solid-state-studio.html', label);
    await page.waitForFunction(() =>
      document.querySelectorAll('#structure-select option').length === 4 &&
      document.querySelectorAll('#spectrum-select option').length === 2 &&
      document.getElementById('render-status')?.dataset.state !== 'loading',
      null, {timeout:30000}
    );
    const initialStatus = await page.locator('#render-status').innerText();
    assert.ok(!/ERROR/i.test(initialStatus), label + ' renderer/data initialisation failed: ' + initialStatus);

    await page.locator('#structure-select').selectOption('hexagonal-graphite');
    await page.waitForFunction(() =>
      /Graphite/i.test(document.getElementById('info-title')?.textContent || '') &&
      /COD/.test(document.getElementById('scene-caption')?.textContent || ''),
      null, {timeout:7000}
    );

    await page.locator('button[data-mode="orbital"]').click();
    await page.locator('#orbital-select').waitFor({state:'visible',timeout:5000});
    await page.locator('#orbital-select').selectOption('3d-xy');
    await page.waitForFunction(() =>
      /3dₓᵧ|3d-xy/i.test(document.getElementById('info-title')?.textContent || '') &&
      /density samples/i.test(document.getElementById('scene-caption')?.textContent || ''),
      null, {timeout:10000}
    );

    await page.locator('button[data-mode="spectrum"]').click();
    await page.locator('#audio-box').waitFor({state:'visible',timeout:5000});
    await page.waitForFunction(() => document.querySelectorAll('#line-list li').length > 0,
      null, {timeout:7000});
    await page.locator('#spectrum-select').selectOption('sodium-neutral-nai');
    await page.waitForFunction(() =>
      /Sodium/i.test(document.getElementById('info-title')?.textContent || '') &&
      document.querySelectorAll('#line-list li').length >= 2,
      null, {timeout:7000}
    );
    await page.locator('#visual-quality').selectOption('battery');

    const status = await page.locator('#render-status').innerText();
    assert.ok(/WEBGL2?|THREE\.JS|CANVAS 2D/i.test(status),
      label + ' renderer did not report a supported rendering path: ' + status);
    await assertNoHorizontalOverflow(page, label, viewport);
    await assertClean();
    summaries.push({test:label,result:'PASS',route:'solid-state-studio',
      checks:'four crystal records, graphite selection, orbital switch, NIST spectrum and quality profile',renderer:status});
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkXrdStudio(browser, label, viewport) {
  await withPage(browser, label, viewport, async (page, assertClean) => {
    await openProductionPage(page, '/simulations/chemistry/periodic-table/xrd-studio.html', label);
    await page.waitForFunction(() =>
      document.querySelectorAll('#material option').length === 4 &&
      document.querySelectorAll('#rows button.reflection-select').length > 0 &&
      /SOURCE-LINKED/i.test(document.getElementById('status')?.textContent || ''),
      null, {timeout:30000}
    );

    await page.locator('#material').selectOption('hexagonal-graphite');
    await page.waitForFunction(() =>
      /Hexagonal/i.test(document.getElementById('system')?.textContent || '') &&
      Number(document.getElementById('peak-count')?.textContent) > 0,
      null, {timeout:7000}
    );
    await page.locator('#wavelength').evaluate(node => {
      node.value = '1.8';
      node.dispatchEvent(new Event('input', {bubbles:true}));
      node.dispatchEvent(new Event('change', {bubbles:true}));
    });
    await page.waitForFunction(() =>
      (document.getElementById('lambda-value')?.textContent || '').includes('1.8000'),
      null, {timeout:7000}
    );
    await page.locator('#rows button.reflection-select').first().click();
    await page.waitForFunction(() =>
      /Miller indices/.test(document.getElementById('selected-title')?.textContent || '') &&
      (document.getElementById('spacing')?.textContent || '—') !== '—',
      null, {timeout:5000}
    );

    await assertNoHorizontalOverflow(page, label, viewport);
    await assertClean();
    summaries.push({test:label,result:'PASS',route:'xrd-studio',
      checks:'four crystal data, graphite pattern, wavelength adjustment, reflection selection and Bragg readout'});
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkIonSolutionLab(browser, label, viewport) {
  await withPage(browser, label, viewport, async (page, assertClean) => {
    await openProductionPage(page, '/simulations/chemistry/periodic-table/ion-properties-lab.html', label);
    await page.waitForFunction(() =>
      document.querySelectorAll('#radius-select option').length > 10 &&
      document.querySelectorAll('#ie-element option').length > 50 &&
      document.querySelectorAll('#conductivity-select option').length === 13 &&
      document.querySelectorAll('#abundance-column option').length === 13 &&
      !/Loading abundance/i.test(document.getElementById('abundance-coverage')?.textContent || ''),
      null, {timeout:30000}
    );

    assert.ok((await page.locator('#radius-value').innerText()).trim() !== '—',
      label + ' ionic-radius value was not populated');
    await page.locator('#radius-search').fill('Na');
    await page.waitForFunction(() =>
      document.querySelectorAll('#radius-select option').length > 0 &&
      !/No matching/i.test(document.querySelector('#radius-select option')?.textContent || ''),
      null, {timeout:7000}
    );
    await page.locator('#radius-select').selectOption({index:0});
    await page.waitForFunction(() =>
      document.querySelectorAll('#radius-context .context-item').length === 6 &&
      (document.getElementById('radius-value')?.textContent || '').trim() !== '—',
      null, {timeout:5000}
    );
    assert.ok(/ion/i.test(await page.locator('#radius-context').innerText()),
      label + ' ionic-radius context did not render');

    const hasIron = await page.locator('#ie-element option').evaluateAll(options =>
      options.some(option => option.value === 'Fe')
    );
    await page.locator('#ie-element').selectOption(hasIron ? 'Fe' : {index:0});
    await page.waitForFunction(() => document.querySelectorAll('#ie-table tr').length > 0,
      null, {timeout:7000}
    );

    await page.locator('#conductivity-select').selectOption({index:0});
    assert.ok((await page.locator('#conductivity-value').innerText()).trim() !== '—',
      label + ' limiting conductivity did not render');
    await page.locator('#abundance-column').selectOption('C1');
    await page.waitForFunction(() =>
      /source values/.test(document.getElementById('abundance-coverage')?.textContent || '') &&
      document.querySelectorAll('#abundance-table tr').length > 0,
      null, {timeout:7000}
    );
    await page.locator('#abundance-search').fill('Fe');
    await page.waitForFunction(() => document.querySelectorAll('#abundance-table tr').length > 0,
      null, {timeout:5000});

    await assertNoHorizontalOverflow(page, label, viewport);
    await assertClean();
    summaries.push({test:label,result:'PASS',route:'ion-properties-lab',
      checks:'Shannon-radius search, NIST ionisation data, limiting conductivity and abundance filters'});
    console.log('PASS:', label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({headless:true});
    const viewports = [
      {name:'desktop',viewport:{width:1365,height:900}},
      {name:'mobile',viewport:{width:390,height:844}}
    ];
    for (const item of viewports) {
      const suffix = item.name;
      await checkPeriodicTable(browser, 'observatory-periodic-table-' + suffix, item.viewport);
      await checkMolecularStudio(browser, 'observatory-molecular-studio-' + suffix, item.viewport);
      await checkSolidStateStudio(browser, 'observatory-solid-state-studio-' + suffix, item.viewport);
      await checkXrdStudio(browser, 'observatory-xrd-studio-' + suffix, item.viewport);
      await checkIonSolutionLab(browser, 'observatory-ion-solution-lab-' + suffix, item.viewport);
    }
  } catch (error) {
    console.error('FAIL: Observatory production smoke:', error && error.stack ? error.stack : error);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
  console.log('\nObservatory production smoke summary:');
  console.log(JSON.stringify({
    passed: summaries.length,
    expected: 10,
    failed: Math.max(0, 10 - summaries.length),
    summaries
  }, null, 2));
  if (summaries.length !== 10) process.exitCode = 1;
})();
