'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = String(process.env.VSH_BASE_URL || 'https://vinit-simulation.is-a.dev')
  .replace(/\/+$/, '');

(async () => {
  let browser;
  let context;
  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const response = await page.goto(BASE_URL + '/projects/rolling.html', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    assert.ok(response && response.status() === 200,
      'Rolling Motion route did not return HTTP 200');

    const shape = page.locator('#roll-shape');
    await shape.waitFor({ state: 'attached', timeout: 10000 });
    assert.equal(await shape.isVisible(), false,
      'mobile rolling controls should start collapsed inside the control dock');

    const toggle = page.locator('#vsh-control-dock-toggle');
    await toggle.waitFor({ state: 'visible', timeout: 10000 });
    await toggle.click();
    await page.waitForFunction(() => {
      const dock = document.getElementById('vsh-control-dock');
      return !!dock && dock.classList.contains('is-open');
    }, null, { timeout: 5000 });
    await shape.waitFor({ state: 'visible', timeout: 5000 });

    await page.waitForFunction(() => {
      return document.getElementById('roll-inertia')?.textContent.includes('0.1225');
    }, null, { timeout: 10000 });

    await shape.selectOption('hoop');
    const setSlider = async (id, value) => page.locator('#' + id).evaluate((node, next) => {
      node.value = String(next);
      node.dispatchEvent(new Event('input', { bubbles: true }));
      node.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
    await setSlider('roll-mass', 3);
    await setSlider('roll-radius', 0.5);
    await page.waitForFunction(() => {
      return document.getElementById('roll-inertia')?.textContent.includes('0.7500');
    }, null, { timeout: 5000 });

    assert.equal(await shape.inputValue(), 'hoop');
    assert.ok(await page.locator('#roll-play').isVisible(),
      'mobile control dock should expose rolling preview controls when open');
    assert.deepEqual(pageErrors, [], 'Rolling Motion raised uncaught browser errors');

    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth
    }));
    assert.ok(dimensions.documentWidth <= dimensions.viewport + 2,
      'Rolling Motion mobile layout has horizontal overflow: ' + JSON.stringify(dimensions));

    console.log('PASS: rolling-mobile-control-dock', JSON.stringify({
      route: '/projects/rolling.html',
      dockOpened: true,
      hiddenControlBecameVisible: true,
      shapeSelection: 'hoop',
      liveMomentOfInertia: '0.7500 kg·m²',
      viewport: dimensions.viewport,
      documentWidth: dimensions.documentWidth
    }));
  } catch (error) {
    console.error('FAIL: rolling-mobile-control-dock:', error.message);
    process.exitCode = 1;
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
})();
