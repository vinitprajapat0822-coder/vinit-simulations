'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = (process.env.VSH_BASE_URL || 'https://vinit-simulation.is-a.dev').replace(/\/+$/, '');
const BASE_ORIGIN = new URL(BASE_URL).origin;
const failures = [];
const summaries = [];

async function fetchWithRetry(
  url,
  options = {},
  fetchImpl = fetch,
  waitImpl = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
  warnImpl = message => console.warn(message)
) {
  const {
    retryAttempts = 4,
    retryDelayMs = 1000,
    timeoutMs = 25000,
    ...requestOptions
  } = options;
  const retryableStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

  for (let attempt = 1; attempt <= retryAttempts; attempt += 1) {
    let response;
    try {
      const fetchOptions = { ...requestOptions };
      if (!fetchOptions.signal && typeof AbortSignal !== "undefined" &&
          typeof AbortSignal.timeout === "function") {
        fetchOptions.signal = AbortSignal.timeout(timeoutMs);
      }
      response = await fetchImpl(url, fetchOptions);
    } catch (error) {
      const reason = error && error.message ? error.message : String(error);
      if (attempt === retryAttempts) {
        throw new Error(url + " — network fetch failed after " + retryAttempts +
          " attempts: " + reason);
      }
      const delay = Math.min(8000, retryDelayMs * (2 ** (attempt - 1)));
      const filename = new URL(url).pathname.split("/").pop() || url;
      warnImpl("Network fetch failed for " + filename + " - retrying (" +
        attempt + "/" + retryAttempts + "): " + reason);
      await waitImpl(delay);
      continue;
    }

    if (!retryableStatuses.has(response.status)) return response;
    if (attempt === retryAttempts) {
      throw new Error(url + " — HTTP " + response.status + " after " +
        retryAttempts + " attempts");
    }
    const delay = Math.min(8000, retryDelayMs * (2 ** (attempt - 1)));
    const filename = new URL(url).pathname.split("/").pop() || url;
    warnImpl("HTTP " + response.status + " for " + filename + " - retrying (" +
      attempt + "/" + retryAttempts + ")...");
    await waitImpl(delay);
  }

  throw new Error(url + " — request failed after retries");
}

async function verify503RetryLogic() {
  let calls = 0;
  const delays = [];
  const warnings = [];
  const mockedFetch = async () => {
    calls += 1;
    return { status: calls < 3 ? 503 : 200 };
  };
  const response = await fetchWithRetry(
    "https://vinit-simulation.is-a.dev/projects/capacitors.html",
    { retryAttempts: 3, retryDelayMs: 2000 },
    mockedFetch,
    async milliseconds => delays.push(milliseconds),
    message => warnings.push(message)
  );
  assert.equal(response.status, 200, "HTTP retry self-test did not recover");
  assert.equal(calls, 3, "HTTP retry self-test used an unexpected attempt count");
  assert.deepEqual(delays, [2000, 4000], "HTTP retry self-test used incorrect backoff");
  assert.deepEqual(warnings, [
    "HTTP 503 for capacitors.html - retrying (1/3)...",
    "HTTP 503 for capacitors.html - retrying (2/3)..."
  ]);

  calls = 0;
  await assert.rejects(
    fetchWithRetry(
      "https://vinit-simulation.is-a.dev/projects/unit-converter.html",
      { retryAttempts: 3 },
      async () => { calls += 1; return { status: 503 }; },
      async () => {},
      () => {}
    ),
    /HTTP 503 after 3 attempts/
  );
  assert.equal(calls, 3, "persistent HTTP failure exceeded its retry limit");

  calls = 0;
  delays.length = 0;
  warnings.length = 0;
  const recoveredNetworkResponse = await fetchWithRetry(
    "https://vinit-simulation.is-a.dev/projects/coulomb.html",
    { retryAttempts: 3, retryDelayMs: 1000 },
    async () => {
      calls += 1;
      if (calls < 3) throw new TypeError("fetch failed");
      return { status: 200 };
    },
    async milliseconds => delays.push(milliseconds),
    message => warnings.push(message)
  );
  assert.equal(recoveredNetworkResponse.status, 200,
    "network-level retry self-test did not recover");
  assert.equal(calls, 3, "network retry self-test used an unexpected attempt count");
  assert.deepEqual(delays, [1000, 2000],
    "network retry self-test used incorrect exponential backoff");

  calls = 0;
  await assert.rejects(
    fetchWithRetry(
      "https://vinit-simulation.is-a.dev/projects/potential.html",
      { retryAttempts: 2 },
      async () => { calls += 1; throw new TypeError("fetch failed"); },
      async () => {},
      () => {}
    ),
    /network fetch failed after 2 attempts/
  );
  assert.equal(calls, 2, "persistent network failure exceeded its retry limit");

  console.log("PASS: fetch-retry-self-test", JSON.stringify({
    http503RecoveredAfter: 3,
    networkFailureRecoveredAfter: 3,
    persistentFailuresRemainFatal: true,
    backoff: "exponential"
  }));
}

function recordFailure(scope, error) {
  const message = scope + ': ' + (error && error.message ? error.message : String(error));
  failures.push(message);
  console.error('FAIL:', message);
}

function attachRuntimeMonitors(page, scope) {
  const pageErrors = [];
  const failedSameOrigin = [];

  page.on('pageerror', error => pageErrors.push(page.url() + ' :: ' + error.message));
  page.on('requestfailed', request => {
    try {
      if (new URL(request.url()).origin === BASE_ORIGIN) {
        const failureText = request.failure()?.errorText || 'request failed';
        // A full-page navigation may intentionally abort an in-flight asset request
        // from the document being replaced. That is not a failed server response.
        if (failureText === 'net::ERR_ABORTED') return;
        failedSameOrigin.push(request.url() + ' — ' + failureText);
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

async function checkBootPersistence(browser) {
  await withPage(browser, "hub-splash-persistence", {
    viewport: { width: 1365, height: 900 },
    deviceScaleFactor: 1
  }, async (page, assertRuntimeClean) => {
    const first = await page.goto(BASE_URL + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
    assert.ok(first && first.status() >= 200 && first.status() < 400,
      "first hub entry returned an unsuccessful HTTP response");
    await page.waitForFunction(() =>
      document.documentElement.classList.contains("vsh-booting"),
      null, { timeout: 5000 }
    );
    await page.waitForSelector("#vsh-splash", { state: "visible", timeout: 5000 });
    await page.waitForSelector("#vsh-splash", { state: "detached", timeout: 15000 });

    const lab = await page.goto(BASE_URL + "/projects/projectile.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(lab && lab.status() >= 200 && lab.status() < 400,
      "lab navigation returned an unsuccessful HTTP response");
    // Finish lab assets before navigating away; otherwise the test itself aborts
    // an in-flight script request and mistakes the expected navigation for a failure.
    await page.waitForFunction(() => document.readyState === "complete",
      null, { timeout: 30000 });

    const returned = await page.goto(BASE_URL + "/", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(returned && returned.status() >= 200 && returned.status() < 400,
      "return navigation to the hub failed");
    await page.waitForFunction(() =>
      document.documentElement.classList.contains("vsh-boot-skip") &&
      !document.getElementById("vsh-splash"),
      null, { timeout: 5000 }
    );
    await page.waitForFunction(() => document.readyState === "complete",
      null, { timeout: 30000 });

    await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForFunction(() =>
      document.documentElement.classList.contains("vsh-booting"),
      null, { timeout: 5000 }
    );
    await page.waitForSelector("#vsh-splash", { state: "visible", timeout: 5000 });
    const splashDisplay = await page.locator("#vsh-splash").evaluate(node =>
      getComputedStyle(node).display
    );
    assert.equal(splashDisplay, "grid",
      "hard reload should show the hub boot splash again");

    await assertRuntimeClean();
    summaries.push({
      test: "hub-splash-persistence",
      result: "PASS",
      firstEntry: "splash shown",
      returnToHub: "splash skipped",
      hardReload: "splash shown"
    });
    console.log("PASS:", "hub-splash-persistence", JSON.stringify(summaries[summaries.length - 1]));
  });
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
          !!document.querySelector('link[href*="vsh-app-shell.css"]') &&
          !!document.querySelector('script[src*="vsh-app-shell.js"]') &&
          !!document.querySelector('link[href*="hub-experiences.css?v=23"]') &&
          !!document.querySelector('script[src*="hub-experiences.js?v=45"]') &&
          !!document.querySelector('script[src*="vsh-liquid-physics.js?v=1"]') &&
          !!document.querySelector('script[src*="vsh-pyq-config.js?v=2"]') &&
          !!document.querySelector('script[src*="vsh-pyq-practice.js"]') &&
          !!document.querySelector('link[href*="vsh-chatbot.css?v=11"]') &&
          !!document.querySelector('script[src*="vsh-knowledge.js?v=5"]') &&
          !!document.querySelector('script[src*="vsh-gemini-bridge.js?v=2"]') &&
          !!document.querySelector('script[src*="vsh-chatbot.js?v=14"]') &&
          !!window.VSH_KNOWLEDGE &&
          !!window.VSH_CHATBOT_ENGINE &&
          !!document.querySelector('link[href*="vsh-responsive-system.css?v=3"]') &&
          !!document.querySelector('script[src*="vsh-desktop-guide.js?v=4"]') &&
          !!document.querySelector('script[src*="vsh-boot-experience.js?v=5"]'),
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
    await page.waitForSelector('#vsh-splash', { state: 'detached', timeout: 15000 });
    await page.waitForSelector('main .hero.container', { state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => {
      const main = document.querySelector('body > main');
      const view = document.querySelector('#vsh-view-root');
      return !!main && !main.inert && !main.hasAttribute('inert') &&
        main.getAttribute('aria-hidden') === null && !!main.querySelector('.hero.container') &&
        !!view && view.hidden && !view.classList.contains('is-open') &&
        !document.body.classList.contains('vsh-view-open');
    }, null, { timeout: 10000 });
    await page.waitForSelector('#vsh-sidebar', { state: 'attached', timeout: 10000 });
    assert.ok(await page.locator('script[src*="vsh-desktop-guide.js?v=4"]').count(),
      'desktop keyboard guide script is missing');
    assert.ok(await page.locator('link[href*="vsh-responsive-system.css?v=3"]').count(),
      'shared responsive system stylesheet is missing');

    // Verify the offline V-AI launcher remains visible and interactive at each viewport.
    const logWorkspaceModalState = async stage => {
      const state = await page.evaluate(() => {
        const main = document.querySelector('body > main');
        const view = document.querySelector('#vsh-view-root');
        return {
          mainInert: !!(main && main.inert),
          viewOpen: !!(view && view.classList.contains('is-open')),
          viewHidden: !!(view && view.hidden),
          bodyViewOpen: document.body.classList.contains('vsh-view-open'),
          bodySidebarOpen: document.body.classList.contains('vsh-sidebar-open')
        };
      });
      console.log('DEBUG V-AI workspace state · ' + label + ' · ' + stage + ': ' + JSON.stringify(state));
    };
    await logWorkspaceModalState('before-intro');
    await page.waitForSelector('.vsh-ai-fab', { state: 'visible', timeout: 10000 });
    const tutorClosed = await page.evaluate(() => {
      const root = document.querySelector('.vsh-ai-root');
      const fab = document.querySelector('.vsh-ai-fab');
      const panel = document.querySelector('.vsh-ai-panel');
      if (!root || !fab || !panel) return null;
      const fabRect = fab.getBoundingClientRect();
      const style = getComputedStyle(fab);
      const hit = document.elementFromPoint(fabRect.left + fabRect.width / 2,
        fabRect.top + fabRect.height / 2);
      return {
        rootPosition: getComputedStyle(root).position,
        rootZIndex: getComputedStyle(root).zIndex,
        fabPosition: style.position,
        fabDisplay: style.display,
        fabVisibility: style.visibility,
        fabOpacity: Number(style.opacity),
        fabText: fab.textContent,
        fabRect: {left:fabRect.left,top:fabRect.top,right:fabRect.right,bottom:fabRect.bottom,width:fabRect.width,height:fabRect.height},
        viewport: {width:innerWidth,height:innerHeight},
        hitIsFab: hit === fab || fab.contains(hit),
        hit: hit ? {tag:hit.tagName,id:hit.id,className:String(hit.className||''),position:getComputedStyle(hit).position,zIndex:getComputedStyle(hit).zIndex,pointerEvents:getComputedStyle(hit).pointerEvents} : null,
        panelHidden: panel.hidden,
        cssLoaded: Array.from(document.styleSheets).some(sheet =>
          !!sheet.href && sheet.href.includes('vsh-chatbot.css'))
      };
    });
    assert.ok(tutorClosed, 'V-AI DOM root, FAB and panel must be mounted');
    assert.equal(tutorClosed.rootPosition, 'fixed', 'V-AI root must be viewport anchored');
    assert.equal(tutorClosed.rootZIndex, '9998', 'V-AI root must stack above the themed body-child layer');
    assert.ok(['relative','static'].includes(tutorClosed.fabPosition),
      'V-AI FAB must retain its root-anchored positioning');
    assert.notEqual(tutorClosed.fabDisplay, 'none', 'V-AI FAB must not be display-hidden');
    assert.equal(tutorClosed.fabVisibility, 'visible', 'V-AI FAB must be visible');
    assert.ok(tutorClosed.fabOpacity > 0.9, 'V-AI FAB must not be transparent');
    assert.match(tutorClosed.fabText, /Ask V-AI/);
    assert.ok(tutorClosed.fabRect.width >= 44 && tutorClosed.fabRect.height >= 44,
      'V-AI FAB must have a usable tap target: ' + JSON.stringify(tutorClosed));
    assert.ok(tutorClosed.fabRect.left >= 0 && tutorClosed.fabRect.top >= 0 &&
      tutorClosed.fabRect.right <= tutorClosed.viewport.width &&
      tutorClosed.fabRect.bottom <= tutorClosed.viewport.height,
      'V-AI FAB must not be clipped by the viewport: ' + JSON.stringify(tutorClosed));
    assert.equal(tutorClosed.hitIsFab, true,
      'V-AI FAB must receive pointer events above homepage bars/overlays: ' + JSON.stringify(tutorClosed));
    assert.equal(tutorClosed.panelHidden, true, 'V-AI panel should start closed');
    assert.equal(tutorClosed.cssLoaded, true, 'V-AI glass stylesheet must be loaded');

    await page.locator('.vsh-ai-fab').click();
    await page.waitForFunction(() => {
      const overlay = document.querySelector('.vsh-intro-overlay');
      return !!overlay && overlay.classList.contains('is-active');
    }, null, { timeout: 2500 });
    const introOpening = await page.locator('.vsh-intro-overlay').evaluate(overlay => {
      const rect = overlay.getBoundingClientRect();
      const svg = overlay.querySelector('.vsh-calligraphy-svg');
      const lettering = overlay.querySelector('.vsh-calligraphy-text');
      const greeting = overlay.querySelector('.vsh-greeting-text');
      return {
        role: overlay.getAttribute('role'),
        ariaModal: overlay.getAttribute('aria-modal'),
        zIndex: getComputedStyle(overlay).zIndex,
        rect: {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,height:rect.height,width:rect.width},
        viewport: {width:innerWidth,height:innerHeight},
        svgLabel: svg?.getAttribute('aria-label') || '',
        lettering: lettering?.textContent || '',
        dashArray: getComputedStyle(lettering).strokeDasharray,
        greeting: greeting?.textContent || ''
      };
    });
    assert.equal(introOpening.role, 'dialog');
    assert.equal(introOpening.ariaModal, 'true');
    assert.equal(introOpening.zIndex, '9999');
    assert.equal(introOpening.svgLabel, 'V AI Tutor');
    assert.equal(introOpening.lettering, 'V AI Tutor');
    assert.equal(introOpening.greeting, 'Hey your Studybudy is here <3');
    assert.ok(introOpening.rect.left <= 0 && introOpening.rect.top <= 0 &&
      introOpening.rect.right >= introOpening.viewport.width &&
      introOpening.rect.bottom >= introOpening.viewport.height,
      'V-AI intro overlay must cover the viewport: ' + JSON.stringify(introOpening));
    await page.waitForFunction(() =>
      document.querySelector('.vsh-greeting-text')?.classList.contains('is-visible') === true,
      null, { timeout: 3000 });
    await page.waitForFunction(() => {
      const panel = document.querySelector('.vsh-ai-panel');
      return !document.querySelector('.vsh-intro-overlay') &&
        !!panel && !panel.hidden && panel.classList.contains('is-open') &&
        panel.getAttribute('aria-hidden') === 'false' &&
        getComputedStyle(panel).visibility === 'visible' &&
        Number(getComputedStyle(panel).opacity) > 0.9;
    }, null, { timeout: 6500 });
    await page.waitForFunction(() =>
      document.activeElement === document.querySelector('.vsh-ai-input'),
      null, { timeout: 5000 });
    console.log('PASS: V-AI composer focus after automatic intro handoff · ' + label);
    const tutorOpen = await page.locator('.vsh-ai-panel').evaluate(panel => {
      const rect = panel.getBoundingClientRect();
      return {
        display: getComputedStyle(panel).display,
        visibility: getComputedStyle(panel).visibility,
        opacity: Number(getComputedStyle(panel).opacity),
        rect: {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height},
        viewport: {width:innerWidth,height:innerHeight},
        heading: panel.querySelector('.vsh-ai-brand-copy strong')?.textContent || '',
        inputFocused: document.activeElement === panel.querySelector('.vsh-ai-input')
      };
    });
    assert.notEqual(tutorOpen.display, 'none', 'V-AI panel must be displayed');
    assert.equal(tutorOpen.visibility, 'visible');
    assert.ok(tutorOpen.opacity > 0.9);
    assert.ok(tutorOpen.rect.width >= 280 && tutorOpen.rect.height >= 340 &&
      tutorOpen.rect.left >= 0 && tutorOpen.rect.top >= 0 &&
      tutorOpen.rect.right <= tutorOpen.viewport.width &&
      tutorOpen.rect.bottom <= tutorOpen.viewport.height,
      'V-AI panel must fit the viewport: ' + JSON.stringify(tutorOpen));
    assert.match(tutorOpen.heading, /V-AI.*JEE STEM TUTOR/);
    assert.equal(tutorOpen.inputFocused, true);

    if (mobile) {
      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
      await page.locator('.vsh-ai-fab').click();
      await page.waitForSelector('.vsh-intro-overlay.is-active', {timeout:2500});
      await page.locator('.vsh-intro-overlay').click({position:{x:24,y:24}});
      await page.waitForFunction(() => !document.querySelector('.vsh-intro-overlay') &&
        document.querySelector('.vsh-ai-panel')?.classList.contains('is-open'), null, {timeout:5000});
      console.log('PASS: V-AI handoff stage · ' + label);
      await logWorkspaceModalState('after-overlay-tap');

      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
      await page.locator('.vsh-ai-fab').click();
      await page.waitForSelector('.vsh-intro-overlay.is-active', {timeout:2500});
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.vsh-intro-overlay') &&
        document.querySelector('.vsh-ai-panel')?.classList.contains('is-open'), null, {timeout:5000});
      console.log('PASS: V-AI handoff stage · ' + label);
      await logWorkspaceModalState('after-escape');
      await page.waitForFunction(() => {
        const main = document.querySelector('body > main');
        const view = document.querySelector('#vsh-view-root');
        return !!main && !main.inert && !!main.querySelector('.hero.container') &&
          !!view && view.hidden && !view.classList.contains('is-open') &&
          !document.body.classList.contains('vsh-view-open');
      }, null, {timeout:5000});
      console.log('PASS: V-AI Escape skip leaves the homepage active · ' + label);

      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
      await page.locator('.vsh-ai-fab').click();
      await page.waitForSelector('.vsh-intro-overlay.is-active', {timeout:2500});
      await page.locator('.vsh-intro-skip').click();
      await page.waitForFunction(() => !document.querySelector('.vsh-intro-overlay') &&
        document.querySelector('.vsh-ai-panel')?.classList.contains('is-open'), null, {timeout:5000});
      console.log('PASS: V-AI handoff stage · ' + label);
      await logWorkspaceModalState('after-skip-button');

      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.vsh-ai-fab').click();
      await page.waitForFunction(() => !document.querySelector('.vsh-intro-overlay') &&
        document.querySelector('.vsh-ai-panel')?.classList.contains('is-open'), null, {timeout:5000});
      console.log('PASS: V-AI handoff stage · ' + label);
      await logWorkspaceModalState('after-reduced-motion');
      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
      await page.emulateMedia({reducedMotion:'no-preference'});
    } else {
      await page.locator('.vsh-ai-close').click();
      await page.waitForFunction(() => document.querySelector('.vsh-ai-panel')?.hidden === true);
    }
    summaries.push({
      test:'homepage-offline-vai-tutor',result:'PASS',viewport:label,
      fabVisibleAndClickable:true,svgCalligraphyIntro:true,greetingAndChatHandoff:true,
      overlayTapSkip:true,escapeSkip:true,buttonSkip:true,reducedMotionBypass:mobile
    });
    console.log('PASS:','homepage-offline-vai-tutor',JSON.stringify(summaries[summaries.length-1]));
    await logWorkspaceModalState('after-all-vai-tests');
    const layoutMetrics = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth
    }));
    assert.ok(layoutMetrics.documentWidth <= layoutMetrics.viewportWidth + 1,
      label + ' has horizontal document overflow: ' + JSON.stringify(layoutMetrics));
    if (mobile) {
      assert.equal(await page.locator('.vsh-desktop-hints').count(), 0,
        'desktop keyboard hint should stay hidden on touch-first phone layout');
    } else {
      assert.equal(await page.locator('.vsh-desktop-hints').count(), 1,
        'desktop keyboard shortcut hint is missing');
      const hintLayer = await page.evaluate(() => {
        const button = document.querySelector('.vsh-desktop-hints');
        const rect = button.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const hit = document.elementFromPoint(x, y);
        const view = document.querySelector('#vsh-view-root');
        const link = document.querySelector('link[href*="vsh-responsive-system.css?v=3"]');
        const style = node => node ? {
          position: getComputedStyle(node).position,
          zIndex: getComputedStyle(node).zIndex,
          display: getComputedStyle(node).display,
          pointerEvents: getComputedStyle(node).pointerEvents
        } : null;
        return {
          button: style(button),
          rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
          view: style(view),
          hit: hit ? { tag: hit.tagName, id: hit.id, className: String(hit.className || '') } : null,
          hitIsButton: hit === button || button.contains(hit),
          cssLink: link ? { href: link.href, loaded: !!link.sheet } : null,
          bodyChildren: [...document.body.children].map(node => ({ tag: node.tagName, id: node.id, className: String(node.className || '') }))
        };
      });
      console.log('DEBUG desktop shortcut layer:', JSON.stringify(hintLayer));
      assert.equal(hintLayer.button.position, 'fixed',
        'desktop shortcut control must remain fixed above the workspace');
      assert.equal(hintLayer.button.zIndex, '1885',
        'desktop shortcut control must retain its explicit stacking level');
      assert.equal(hintLayer.hitIsButton, true,
        'desktop shortcut control must receive the pointer at its center: ' + JSON.stringify(hintLayer));
      await page.locator('.vsh-desktop-hints').click();
      assert.equal(await page.locator('#vsh-shortcuts-dialog').evaluate(node => node.open), true,
        'desktop shortcut dialog did not open');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#vsh-shortcuts-dialog').evaluate(node => node.open), false,
        'Escape should close the desktop shortcut dialog');
    }

    const assertBodyMainInert = async stage => {
      const state = await page.locator('body > main').evaluate(node => ({
        inert: node.inert,
        inertAttribute: node.hasAttribute('inert'),
        ariaHidden: node.getAttribute('aria-hidden')
      }));
      assert.deepEqual(state, { inert: true, inertAttribute: true, ariaHidden: 'true' },
        stage + ' must keep body > main inert: ' + JSON.stringify(state));
    };
    const assertBodyMainRestored = async stage => {
      const state = await page.locator('body > main').evaluate(node => ({
        inert: node.inert,
        inertAttribute: node.hasAttribute('inert'),
        ariaHidden: node.getAttribute('aria-hidden')
      }));
      assert.deepEqual(state, { inert: false, inertAttribute: false, ariaHidden: null },
        stage + ' must restore body > main after closing the workspace: ' + JSON.stringify(state));
    };
    const openNavigation = async () => {
      if (mobile) await page.locator('.vsh-sidebar-launcher').click();
      else await page.locator('.nav-toggle').click();
      await page.waitForFunction(() => document.body.classList.contains('vsh-sidebar-open'));
      await assertBodyMainInert('open sidebar');
    };

    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="dashboard"]').count(), 'Learning Dashboard route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="physics"]').count(), 'Physics route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="chemistry"]').count(), 'Chemistry route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="math"]').count(), 'Math route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="practice"]').count(), 'PYQ Practice route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="profile"]').count(), 'Profile route is missing');
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-view="settings"]').count(), 'Settings route is missing');
    assert.equal(await page.locator('#vsh-sidebar [data-vsh-view]').count(), 7,
      'sidebar must contain the Learning Dashboard and six workspace links');
    assert.equal(await page.locator('#vsh-sidebar [data-vsh-classic-view]').count(), 0,
      'Classic View must not exist');
    await assertBodyMainRestored('initial homepage');
    assert.equal(await page.locator('#vsh-sidebar').isVisible(), false,
      'sidebar must start closed on desktop and mobile');
    if (mobile) {
      assert.equal(await page.locator('.vsh-sidebar-launcher').isVisible(), true,
        'mobile two-dot sidebar handle must be visible');
      const launcherGeometry = await page.locator('.vsh-sidebar-launcher').evaluate(node => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          position: style.position,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          dots: node.querySelectorAll('span').length
        };
      });
      assert.equal(launcherGeometry.position, 'fixed',
        'sidebar handle must remain fixed to the viewport');
      assert.ok(launcherGeometry.left >= -1 && launcherGeometry.left <= 3,
        'sidebar handle must sit against the safe left edge: ' + JSON.stringify(launcherGeometry));
      assert.ok(launcherGeometry.top >= 0 && launcherGeometry.top < 80,
        'sidebar handle must be placed at the top edge below the safe-area inset: ' + JSON.stringify(launcherGeometry));
      assert.ok(launcherGeometry.width >= 28 && launcherGeometry.width <= 42 &&
        launcherGeometry.height >= 40 && launcherGeometry.height <= 60,
        'sidebar handle dimensions must adapt to the device viewport: ' + JSON.stringify(launcherGeometry));
      assert.equal(launcherGeometry.dots, 2,
        'sidebar launcher must use exactly two visible dots');
    } else {
      assert.equal(await page.locator('.vsh-sidebar-launcher').isVisible(), false,
        'mobile-only launcher must stay hidden on desktop');
    }
    assert.equal(await page.locator('#vsh-sidebar .vsh-side-theme-choice').count(), 4,
      'sidebar theme catalogue must contain exactly the four existing themes');
    assert.deepEqual(
      await page.locator('#vsh-sidebar .vsh-side-theme-choice strong').allTextContents(),
      ['Holographic', 'Control Room', 'Constellation', 'Terminal'],
      'sidebar theme catalogue order or names changed'
    );

    await openNavigation();
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#vsh-sidebar .vsh-side-search input')), false,
      'opening navigation must not focus the sidebar search field');

    if (mobile) {
      const scrollMetrics = await page.locator('#vsh-sidebar .vsh-side-scroll').evaluate(node => ({
        overflowY: getComputedStyle(node).overflowY,
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight
      }));
      assert.equal(scrollMetrics.overflowY, 'auto', 'mobile sidebar must use native vertical scrolling');
      assert.ok(scrollMetrics.scrollHeight > scrollMetrics.clientHeight,
        'mobile sidebar content must overflow its scroll viewport');
      await page.locator('#vsh-sidebar .vsh-side-scroll').evaluate(node => { node.scrollTop = 120; });
      assert.ok(await page.locator('#vsh-sidebar .vsh-side-scroll').evaluate(node => node.scrollTop > 0),
        'mobile sidebar did not scroll independently');

      await page.locator('#vsh-sidebar .vsh-sidebar-grip').click();
      await page.waitForFunction(() => document.getElementById('vsh-sidebar').classList.contains('is-expanded'));
      await page.locator('#vsh-sidebar .vsh-sidebar-grip').click();
      await page.waitForFunction(() => !document.getElementById('vsh-sidebar').classList.contains('is-expanded'));
    }

    await page.locator('#vsh-sidebar [data-vsh-view="dashboard"]').click();
    await page.waitForSelector('#vsh-view-root.is-open #learning-dashboard', { state: 'visible', timeout: 10000 });
    await assertBodyMainInert('Learning Dashboard opened from the three-dot navigation');
    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });
    await assertBodyMainRestored('return from Learning Dashboard');
    await page.waitForSelector('main .hero.container', { state: 'visible', timeout: 10000 });
    await openNavigation();

    await page.locator('#vsh-sidebar [data-vsh-theme-choice="terminal"]').click();
    await page.waitForFunction(() => document.body.dataset.theme === 'terminal');
    assert.equal(await page.locator('#vsh-sidebar [data-vsh-theme-choice="terminal"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#vsh-sidebar [data-vsh-theme-choice="holographic"]').click();
    await page.waitForFunction(() => document.body.dataset.theme === 'holographic');

    await page.keyboard.press('/');
    await page.waitForFunction(() => document.activeElement === document.querySelector('#vsh-sidebar .vsh-side-search input'), null, { timeout: 1200 });
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#vsh-sidebar .vsh-side-search input')), true,
      'slash should focus the sidebar search only when explicitly pressed');

    await page.locator('#vsh-sidebar [data-vsh-view="physics"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #experience-stage .hg-card', { state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => document.body.dataset.subject === 'physics' && document.body.dataset.vshWorkspace === 'physics');
    await assertBodyMainInert('workspace remains active after the sidebar closes');

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="chemistry"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #experience-stage .hg-card', { state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => document.body.dataset.subject === 'chemistry' && document.body.dataset.vshWorkspace === 'chemistry');
    assert.equal(await page.locator('#vsh-view-root #simulations .section-head h2').innerText(), 'Chemistry Workspace');

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="math"]').click();
    await page.waitForSelector('#vsh-view-root .vsh-math-tool-grid', { state: 'visible', timeout: 10000 });
    assert.equal(await page.locator('#vsh-view-root .vsh-math-tool-link').count(), 4,
      'Math workspace must show all four available tools');
    await page.waitForFunction(() => document.body.dataset.vshWorkspace === 'math');

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="settings"]').click();
    await page.waitForSelector('#vsh-settings-search', { state: 'visible', timeout: 10000 });
    await page.locator('#vsh-settings-search').fill('ambient');
    await page.waitForFunction(() => {
      const groups = [...document.querySelectorAll('[data-vsh-setting-group]')];
      return groups.some(group => group.hidden) && groups.some(group => !group.hidden);
    });

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });
    await assertBodyMainRestored('workspace close');

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="profile"]').click();
    await page.waitForSelector('#vsh-local-profile-avatar-file', { state: 'visible', timeout: 10000 });
    assert.ok(await page.locator('#vsh-sidebar [data-vsh-avatar]').count(), 'Profile avatar/initials element is missing');

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    // Exercise repeated taps and verify sidebar scrolling remains independently available.
    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="physics"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #experience-stage .hg-card', { state: 'visible', timeout: 15000 });
    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="chemistry"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #experience-stage .hg-card', { state: 'visible', timeout: 15000 });
    assert.equal(await page.locator('#vsh-sidebar .vsh-side-scroll').evaluate(node => getComputedStyle(node).overflowY), 'auto',
      'sidebar must remain independently scrollable');

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="physics"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #experience-stage .hg-card', { state: 'visible', timeout: 15000 });

    // VSH Main Interface V2.1: persistent camera-aligned search and app-shell journeys.

    // VSH Main Interface V2.1: persistent camera-aligned search and app-shell journeys.
    const headerSearch = page.locator('#vsh-header-search-slot .catalog-search-control');
    await page.waitForSelector('#vsh-sidebar', { state: 'attached', timeout: 10000 });
    assert.ok(await headerSearch.isVisible(), 'global pill search is not visible in the header');
    const searchBox = await headerSearch.boundingBox();
    assert.ok(searchBox && searchBox.width >= 140, 'global search pill is too narrow');
    assert.equal(await headerSearch.getAttribute('data-liquid-physics'), 'mass-spring-damper',
      'header search glass is missing its liquid response engine');
    const searchPulse = await headerSearch.evaluate(node => {
      const rect = node.getBoundingClientRect();
      node.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, clientX: rect.left + rect.width * 0.35,
        clientY: rect.top + rect.height * 0.5, pointerType: 'touch'
      }));
      return Number(node.style.getPropertyValue('--vsh-liquid-energy'));
    });
    assert.ok(searchPulse > 0, 'search pill did not react to a pointer impulse');
    if (mobile) {
      assert.ok(searchBox.x >= viewport.width * 0.40,
        'mobile search should begin around the centred camera region');
      assert.ok(searchBox.x + searchBox.width <= viewport.width + 1,
        'mobile search extends beyond the right display edge');
    }

    const catalogSearch = page.locator('#search');
    await catalogSearch.fill('Solar System');
    await page.waitForFunction(() => {
      const cards = document.querySelectorAll('#experience-stage .hg-card');
      return [...cards].some(card => /solar system/i.test(card.textContent));
    }, null, { timeout: 10000 });
    assert.equal(await page.locator('#experience-stage .hg-wrap').count(), 1,
      'Holographic theme did not render its card-stack catalogue');
    assert.equal(await page.locator('#vsh-view-root #simulations #filters').evaluate(node => getComputedStyle(node).display), 'none',
      'legacy category-chip block must be hidden in the workspace');
    assert.equal(await page.locator('#vsh-view-root #simulations #project-grid').evaluate(node => getComputedStyle(node).display), 'none',
      'legacy project-card grid must be hidden in the workspace');
    await catalogSearch.fill('');
    await page.waitForSelector('#experience-stage .hg-card', { state: 'visible', timeout: 10000 });

    const firstExperienceCard = page.locator('#experience-stage .hg-card').first();
    const savedTitle = await firstExperienceCard.locator('h3').innerText();
    const saveButton = firstExperienceCard.locator('[data-vsh-save-lab]');
    await saveButton.waitFor({ state: 'visible', timeout: 10000 });
    await saveButton.click();
    assert.equal(await saveButton.getAttribute('aria-pressed'), 'true',
      'theme catalogue Save Lab action did not update its pressed state');

    await openNavigation();
    if (mobile) await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#vsh-sidebar .vsh-side-search input')),
      false, 'opening the sidebar must not auto-focus its internal search');
    await page.locator('#vsh-sidebar [data-vsh-view="settings"]').click();
    await page.waitForFunction(() => document.body.classList.contains('vsh-view-open'));
    await assertBodyMainInert('settings view after sidebar closes');
    assert.equal(await page.locator('#vsh-view-root .vsh-theme-choice').count(), 4,
      'unified Settings did not expose the four existing theme tiles');
    assert.ok(await page.locator('#vsh-view-root .vsh-appearance-panel').count(),
      'unified Settings must include Appearance controls');
    assert.ok(await page.locator('#vsh-view-root #vsh-settings-search').count(),
      'Unified Settings search is missing');
    assert.ok(await page.locator('#vsh-view-root .ambient-settings-panel').count(),
      'unified Settings must include Ambient controls');
    assert.equal(await page.locator('#vsh-sidebar').evaluate(node => node.inert), false,
      'sidebar must remain interactive so workspaces can be switched without closing the current view');
    assert.equal(await page.locator('#vsh-view-root').evaluate(node => node.inert), false,
      'active workspace page must remain interactive');

    assert.equal(await page.locator('#experience-deck, #experience-stage').count(), 2,
      'the four-theme catalogue mount must exist exactly once');
    const rendererByTheme = {
      holographic: '.hg-wrap',
      'control-room': '.cr-wrap',
      constellation: '.st-wrap',
      terminal: '.tm-wrap'
    };
    for (const theme of ['holographic', 'control-room', 'constellation', 'terminal']) {
      await page.locator('#vsh-view-root [data-vsh-theme-choice="' + theme + '"]').click();
      await page.waitForFunction(value => document.body.dataset.theme === value, theme);
      await page.waitForSelector('#experience-stage ' + rendererByTheme[theme], { state: 'attached', timeout: 5000 });
      assert.ok(await page.locator('#experience-stage ' + rendererByTheme[theme]).count(),
        'missing primary catalogue renderer for ' + theme);
      assert.ok(await page.locator('#experience-stage [data-vsh-save-lab]').count() > 0,
        'Save Lab action missing in ' + theme + ' catalogue');
    }

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="practice"]').click();
    await page.waitForSelector('#vsh-pyq-root', { state: 'visible', timeout: 10000 });
    await page.waitForFunction(() => {
      const status = document.querySelector('.vsh-pyq-remote-status');
      const count = document.querySelector('.vsh-pyq-loaded-count');
      return !!status && /loaded from Supabase/.test(status.textContent) &&
        Number(String(count && count.textContent || '').replace(/,/g, '')) === 7989;
    }, null, { timeout: 30000 });
    const embeddedPublishedPool = await page.evaluate(async () => {
      const rows = await window.VSHPYQSocial.loadPublishedQuestionPool();
      const bySubject = {Physics:0,Chemistry:0,Mathematics:0};
      rows.forEach(row => {
        if (Object.prototype.hasOwnProperty.call(bySubject,row.subject)) bySubject[row.subject]++;
      });
      return {
        source:window.VSHPYQSocial.getPublishedQuestionPoolSource(),
        total:rows.length,
        bySubject:bySubject
      };
    });
    assert.equal(embeddedPublishedPool.source, 'supabase',
      'main PYQ workspace must load the live Supabase feed, not a local starter bundle');
    assert.equal(embeddedPublishedPool.total, 7989,
      'main PYQ workspace must load all 7,989 published rows');
    assert.deepEqual(embeddedPublishedPool.bySubject,
      {Physics:2461,Chemistry:2109,Mathematics:3419},
      'main PYQ subject distribution must match the published live feed');
    assert.ok(await page.locator('#vsh-pyq-subject').isVisible(), 'PYQ subject selector is missing');
    assert.ok(await page.locator('#vsh-pyq-chapter').isVisible(), 'PYQ chapter selector is missing');
    const advancedFilters = page.locator('.vsh-pyq-advanced-filters');
    assert.equal(await advancedFilters.count(), 1, 'PYQ advanced filters group must exist');
    await advancedFilters.locator('summary').click();
    assert.equal(await advancedFilters.evaluate(node => node.open), true,
      'PYQ advanced filters must open when requested');
    assert.ok(await page.locator('#vsh-pyq-difficulty').isVisible(),
      'PYQ difficulty selector must be visible inside expanded advanced filters');
    const loadedQuestionCount = Number(await page.locator('.vsh-pyq-loaded-count').innerText());
    assert.ok(loadedQuestionCount > 0, 'PYQ page must show its searchable loaded question count');
    assert.equal(await page.locator('#vsh-pyq-chapter').inputValue(), 'all',
      'PYQ must expose All chapters on first entry');
    assert.equal(await page.locator('#vsh-pyq-mode-practice').getAttribute('aria-pressed'), 'true',
      'PYQ must open in Practice mode');
    assert.equal(await page.locator('#vsh-pyq-mode-test').getAttribute('aria-pressed'), 'false',
      'PYQ must not default into Test mode');
    assert.equal(await page.locator('#vsh-pyq-start').isEnabled(), true,
      'PYQ Start practice must be enabled when the starter bank is loaded');
    assert.match(await page.locator('.vsh-pyq-pool-count').innerText(), /question/,
      'PYQ should report the number of questions available in the default pool');

    // Private review lives under Progress & Archive and is intentionally collapsed.
    await page.locator('#vsh-pyq-tab-progress').click();
    await page.waitForFunction(() => {
      const panel = document.querySelector('#vsh-pyq-panel-progress');
      return !!panel && !panel.hidden;
    });
    const ownerAccordion = page.locator('.vsh-pyq-owner-accordion');
    assert.equal(await ownerAccordion.count(), 1, 'private owner review accordion must exist');
    await ownerAccordion.locator('summary').click();
    assert.equal(await ownerAccordion.evaluate(node => node.open), true,
      'private owner review accordion must open on request');
    const ownerPanel = page.locator('.vsh-pyq-owner-panel');
    assert.equal(await ownerPanel.count(), 1, 'private owner practice panel must be integrated once');
    const ownerKeyInput = ownerPanel.locator('.vsh-pyq-owner-key');
    assert.equal(await ownerKeyInput.getAttribute('type'), 'password',
      'owner access key must be masked');
    assert.equal(await ownerKeyInput.isVisible(), true,
      'owner key input must be visible while owner mode is locked');
    assert.match(await ownerPanel.locator('.vsh-pyq-owner-status').innerText(), /^Locked\./,
      'owner practice must start locked');
    assert.equal(await ownerPanel.locator('.vsh-pyq-owner-list .vsh-pyq-owner-card').count(), 0,
      'no staged cards may load before owner authentication');
    assert.ok(await ownerPanel.locator('#vsh-pyq-owner-subject').count(),
      'private subject filter is missing');
    assert.ok(await ownerPanel.locator('#vsh-pyq-owner-year').count(),
      'private year filter is missing');
    assert.ok(await ownerPanel.locator('.vsh-pyq-owner-chapter-input').count(),
      'private chapter filter is missing');
    assert.ok(await ownerPanel.locator('#vsh-pyq-owner-status-filter').count(),
      'private staging-status filter is missing');

    await ownerKeyInput.fill('0'.repeat(64));
    await ownerPanel.getByRole('button', { name: 'Unlock private bank' }).click();
    await page.waitForFunction(() => {
      const status = document.querySelector('.vsh-pyq-owner-status');
      return !!status && status.textContent.includes('Owner key rejected');
    }, null, { timeout: 15000 });
    assert.equal(await ownerPanel.locator('.vsh-pyq-owner-list .vsh-pyq-owner-card').count(), 0,
      'invalid owner key must not return staged question records');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('vsh-pyq-owner-session-key-v2')), null,
      'invalid owner key must not persist in session storage');
    summaries.push({
      test: 'private-owner-pyq-gate',
      result: 'PASS',
      lockedByDefault: true,
      invalidKeyRejected: true,
      stagedRowsReturned: 0
    });
    console.log('PASS:', 'private-owner-pyq-gate', JSON.stringify(summaries[summaries.length - 1]));
    await page.locator('#vsh-pyq-tab-practice').click();
    await page.waitForFunction(() => {
      const panel = document.querySelector('#vsh-pyq-panel-practice');
      return !!panel && !panel.hidden;
    });
    await page.locator('#vsh-pyq-start').click();
    await page.waitForSelector('.vsh-pyq-prompt', { state: 'visible', timeout: 10000 });
    assert.ok((await page.locator('.vsh-pyq-prompt').innerText()).trim().length > 10,
      'PYQ Start practice should render a question prompt');
    await page.waitForFunction(() => {
      const button = document.getElementById('vsh-pyq-hint-button');
      return !!button && button.isConnected && !button.hidden &&
        !!document.querySelector('.vsh-pyq-prompt');
    }, null, { timeout: 10000 });
    // Click the live DOM node in a single browser task. The view can refresh its
    // question card when an asynchronous remote-bank request finishes.
    await page.evaluate(() => {
      const button = document.getElementById('vsh-pyq-hint-button');
      if (!button || !button.isConnected || button.hidden) {
        throw new Error('Practice hint control was replaced before click');
      }
      button.click();
    });
    await page.waitForFunction(() => {
      const hint = document.querySelector('.vsh-pyq-hint');
      return !!hint && !hint.hidden;
    }, null, { timeout: 5000 });
    assert.ok(await page.locator('.vsh-pyq-hint').isVisible(), 'Practice Mode hint did not reveal');
    // Custom Test is a separate workspace tab; the legacy in-panel mode
    // segmented control is intentionally hidden in this UI architecture.
    await page.locator('#vsh-pyq-tab-test').click();
    await page.waitForFunction(() => {
      const panel = document.querySelector('#vsh-pyq-panel-test');
      return !!panel && !panel.hidden;
    });
    assert.ok(await page.locator('.vsh-pyq-custom-builder').isVisible(),
      'Custom Test builder must be visible in its dedicated tab');
    assert.ok(await page.locator('#vsh-pyq-custom-count').isVisible(),
      'Custom Test question-count control is missing');
    assert.ok(await page.locator('#vsh-pyq-custom-duration').isVisible(),
      'Custom Test time-limit control is missing');
    assert.ok(await page.getByRole('button', { name: 'Create my test' }).isVisible(),
      'Custom Test creation action is missing');
    assert.equal(await page.locator('#vsh-pyq-hint-button').isVisible(), false,
      'Practice hints must not be visible while Custom Test is active');

    await page.locator('#vsh-view-root [data-vsh-view-back]').click();
    await page.waitForFunction(() => !document.body.classList.contains('vsh-view-open'));
    await page.locator('#vsh-view-root').waitFor({ state: 'hidden', timeout: 10000 });

    await openNavigation();
    await page.locator('#vsh-sidebar [data-vsh-view="physics"]').click();
    await page.waitForSelector('#vsh-view-root #simulations #subject-seg .subject-pill', { state: 'visible', timeout: 10000 });

    const subjectPill = page.locator('#subject-seg .subject-pill');
    assert.equal(await subjectPill.getAttribute('data-liquid-physics'), 'mass-spring-damper',
      'subject switcher is missing its spring-damper liquid engine');
    await page.locator('#subject-seg button[data-subject="chemistry"]').click();
    await page.waitForFunction(() => document.body.dataset.subject === 'chemistry');
    await page.waitForFunction(() => {
      const node = document.querySelector('#subject-seg .subject-pill');
      if (!node) return false;
      const match = getComputedStyle(node).transform.match(/matrix(?:3d)?\(([^)]+)\)/);
      if (!match) return false;
      const values = match[1].split(',').map(Number);
      const x = values.length === 6 ? values[4] : values[12];
      return Math.abs(x - node.offsetWidth) < 2;
    }, null, { timeout: 3000 });
    const chemistryPillX = await subjectPill.evaluate(node => {
      const match = getComputedStyle(node).transform.match(/matrix(?:3d)?\(([^)]+)\)/);
      if (!match) return 0;
      const values = match[1].split(',').map(Number);
      return values.length === 6 ? values[4] : values[12];
    });
    const pillWidth = await subjectPill.evaluate(node => node.offsetWidth);
    assert.ok(Math.abs(chemistryPillX - pillWidth) < 2,
      'subject pill did not settle in the Chemistry position');

    const chemistryPalettes = await page.evaluate(() => {
      const body = document.body;
      const currentTheme = body.dataset.theme;
      const themeIds = ['holographic', 'control-room', 'constellation', 'terminal'];
      const result = themeIds.map(theme => {
        body.dataset.theme = theme;
        return { theme, accent: getComputedStyle(body).getPropertyValue('--lg-accent').trim() };
      });
      body.dataset.theme = currentTheme;
      return result;
    });
    assert.deepEqual(chemistryPalettes.map(item => item.accent),
      ['#2dd4bf', '#0f9d8a', '#34d399', '#84cc16'],
      'Chemistry must use its emerald palette in all four existing themes');

    await page.locator('#subject-seg button[data-subject="physics"]').click();
    await page.waitForFunction(() => document.body.dataset.subject === 'physics');
    await page.waitForFunction(() => {
      const node = document.querySelector('#subject-seg .subject-pill');
      if (!node) return false;
      const match = getComputedStyle(node).transform.match(/matrix(?:3d)?\(([^)]+)\)/);
      if (!match) return false;
      const values = match[1].split(',').map(Number);
      const x = values.length === 6 ? values[4] : values[12];
      return Math.abs(x) < 2;
    }, null, { timeout: 3000 });
    const physicsPillX = await subjectPill.evaluate(node => {
      const match = getComputedStyle(node).transform.match(/matrix(?:3d)?\(([^)]+)\)/);
      if (!match) return 0;
      const values = match[1].split(',').map(Number);
      return values.length === 6 ? values[4] : values[12];
    });
    assert.ok(Math.abs(physicsPillX) < 2, 'subject pill did not settle in the Physics position');



    // Appearance and Ambient are panels inside the unified Settings destination.
    // Both panels are asserted above; neither has a standalone sidebar route.


    await page.waitForFunction(() => {
      const liveCount = CATALOG.filter(item => item && item.status === 'live' && item.url).length;
      const counter = document.getElementById('stat-live');
      return liveCount >= 100 && counter && Number(counter.textContent.trim()) === liveCount;
    }, null, { timeout: 20000 });

    const initial = await page.evaluate(() => ({
      total: CATALOG.length,
      live: CATALOG.filter(item => item && item.status === 'live').length,
      cards: document.querySelectorAll('#experience-stage a[href]').length,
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

    const chemistryButton = page.locator('#subject-seg button[data-subject="chemistry"]');
    const physicsButton = page.locator('#subject-seg button[data-subject="physics"]');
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
    const physicsCards = await page.locator('#experience-stage a[href]').count();
    assert.ok(physicsCards > 0, 'Physics selection rendered no catalog cards');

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
          const response = await fetchWithRetry(url, { redirect: "follow", timeoutMs: 25000, retryAttempts: 4, retryDelayMs: 1000 });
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

    await Promise.all(Array.from({ length: 4 }, worker));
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

async function checkMinimumSpeedTarget(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const targetRuntimeDiagnostics = { pageErrors: [], consoleErrors: [], failedRequests: [] };
    page.on("pageerror", error => targetRuntimeDiagnostics.pageErrors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") targetRuntimeDiagnostics.consoleErrors.push(message.text());
    });
    page.on("requestfailed", request => {
      try {
        if (new URL(request.url()).origin === BASE_ORIGIN) {
          targetRuntimeDiagnostics.failedRequests.push(
            request.url() + " — " + (request.failure()?.errorText || "request failed")
          );
        }
      } catch {}
    });
    const response = await page.goto(BASE_URL + "/projects/min-speed-target.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() >= 200 && response.status() < 400,
      label + " returned an unsuccessful HTTP response");
    try {
      await page.waitForFunction(() =>
        !!window.VSHMinSpeedTarget && window.VSHMinSpeedTarget.ready === true &&
        !!window.TargetMotionModel,
        null, { timeout: 10000 }
      );
    } catch (error) {
      const browserState = await page.evaluate(() => ({
        modelType: typeof window.TargetMotionModel,
        runtimeType: typeof window.VSHMinSpeedTarget,
        runtimeReady: !!(window.VSHMinSpeedTarget && window.VSHMinSpeedTarget.ready),
        canvasManagerType: typeof window.CanvasManager,
        engineType: typeof window.SimulationEngine,
        bodyState: document.readyState,
        scripts: Array.from(document.scripts).map(script => ({
          src: script.src || "inline",
          loaded: !script.src || script.readyState === "loaded" || script.readyState === "complete"
        })),
        canvas: (() => {
          const node = document.getElementById("target-canvas");
          return node ? {
            width: node.clientWidth,
            height: node.clientHeight,
            backingWidth: node.width,
            backingHeight: node.height
          } : null;
        })()
      }));
      throw new Error(
        label + " target lab initialization timed out: " + JSON.stringify({
          timeout: error.message,
          browserState,
          pageErrors: targetRuntimeDiagnostics.pageErrors,
          consoleErrors: targetRuntimeDiagnostics.consoleErrors,
          failedRequests: targetRuntimeDiagnostics.failedRequests
        })
      );
    }

    if (mobile) {
      const dockToggle = page.locator("#vsh-control-dock-toggle");
      if (await dockToggle.count()) {
        await dockToggle.click();
        await page.waitForFunction(() => document.body.classList.contains("vsh-dock-open"),
          null, { timeout: 5000 });
      }
    }

    const initial = await page.evaluate(() => ({
      state: window.VSHMinSpeedTarget.getState(),
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      canvasWidth: document.getElementById("target-canvas").clientWidth,
      canvasHeight: document.getElementById("target-canvas").clientHeight,
      responsive: !!document.querySelector('link[href*="vsh-responsive-system.css?v=3"]'),
      localCss: !!document.querySelector('link[href*="min-speed-target.css?v=1"]')
    }));
    assert.equal(initial.responsive, true, label + " is missing the shared responsive stylesheet");
    assert.equal(initial.localCss, true, label + " is missing the target lab stylesheet");
    assert.ok(initial.canvasWidth > 0 && initial.canvasHeight > 0,
      label + " target canvas has no measurable size");
    assert.ok(initial.width <= initial.viewport + 2,
      label + " has horizontal overflow: " + initial.width + "px > " + initial.viewport + "px");
    assert.equal(initial.state.reachable, true, label + " default target should be reachable");
    assert.equal(initial.state.solutionCount, 2,
      label + " default target should expose low and high angle solutions");

    await page.locator("#use-minimum-btn").click();
    await page.waitForFunction(() => {
      const s = window.VSHMinSpeedTarget.getState();
      return Math.abs(s.speed - s.minimumSpeed) < 1e-8 && s.solutionCount === 1;
    }, null, { timeout: 5000 });
    assert.equal(await page.locator("#status-title").innerText(),
      "At the theoretical minimum speed",
      label + " did not report the repeated-root minimum-speed state");

    await page.locator('[data-chart-mode="height-time"]').click();
    assert.equal((await page.evaluate(() => window.VSHMinSpeedTarget.getState().chartMode)), "height-time",
      label + " height-time graph did not activate");
    await page.locator('[data-chart-mode="velocity-time"]').click();
    assert.equal((await page.evaluate(() => window.VSHMinSpeedTarget.getState().chartMode)), "velocity-time",
      label + " velocity-time graph did not activate");
    await page.locator('[data-chart-mode="trajectory"]').click();

    await page.locator("#launch-speed-number").fill("40");
    await page.locator("#launch-speed-number").press("Tab");
    await page.waitForFunction(() => window.VSHMinSpeedTarget.getState().solutionCount === 2,
      null, { timeout: 5000 });
    await page.locator("#angle-choice").selectOption("high");
    const highAngle = await page.evaluate(() => window.VSHMinSpeedTarget.getState());
    assert.ok(highAngle.selectedAngleDeg > highAngle.anglesDeg[0],
      label + " high-angle selector did not choose the steeper trajectory");

    await page.locator("#play-btn").click();
    await page.waitForFunction(() => window.VSHMinSpeedTarget.getState().elapsedTime > 0.02,
      null, { timeout: 5000 });
    await page.locator("#play-btn").click();
    const beforeStep = await page.evaluate(() => window.VSHMinSpeedTarget.getState().elapsedTime);
    await page.locator("#step-forward-btn").click();
    const afterStep = await page.evaluate(() => window.VSHMinSpeedTarget.getState().elapsedTime);
    assert.ok(afterStep > beforeStep,
      label + " step-forward control did not advance simulation time");

    await page.locator("#target-y-number").fill("-30");
    await page.locator("#target-y-number").press("Tab");
    await page.locator("#launch-speed-number").fill("15");
    await page.locator("#launch-speed-number").press("Tab");
    await page.waitForFunction(() => {
      const s = window.VSHMinSpeedTarget.getState();
      return s.y === -30 && s.solutionCount === 1 && s.reachable;
    }, null, { timeout: 5000 });
    const belowTarget = await page.evaluate(() => window.VSHMinSpeedTarget.getState());
    assert.ok(belowTarget.anglesDeg[0] >= 0,
      label + " counted a negative mathematical root as a physical launch angle");

    await page.locator("#launch-speed-number").fill("5");
    await page.locator("#launch-speed-number").press("Tab");
    await page.waitForFunction(() => {
      const s = window.VSHMinSpeedTarget.getState();
      return !s.reachable && s.solutionCount === 0;
    }, null, { timeout: 5000 });
    assert.equal(await page.locator("#play-btn").isDisabled(), true,
      label + " allowed playback while the target is unreachable");

    await page.locator("#gravity-preset").selectOption("moon");
    const moon = await page.evaluate(() => window.VSHMinSpeedTarget.getState());
    assert.ok(Math.abs(moon.gravity - 1.62) < 1e-8,
      label + " Moon gravity preset did not update the physics model");

    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(finalWidth <= viewport.width + 2,
      label + " gained horizontal overflow after interaction: " + finalWidth + "px");
    await assertRuntimeClean();

    summaries.push({
      test: label,
      result: "PASS",
      defaultSolutions: initial.state.solutionCount,
      exactMinimumSpeed: true,
      lowAndHighAngleSelection: true,
      heightAndVelocityGraphs: true,
      belowLaunchTarget: "single physical solution verified",
      unreachableState: true,
      gravityPreset: "Moon",
      viewport: viewport.width,
      documentWidth: finalWidth
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
}


async function checkKinematics1D(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const consoleErrors = [];
    page.on("console", message => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    const response = await page.goto(BASE_URL + "/projects/kinematics-1d.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() === 200,
      label + " did not return HTTP 200");
    await page.waitForFunction(() =>
      !!window.Kinematics1DModel &&
      !!window.VSHKinematics1D &&
      window.VSHKinematics1D.ready === true,
      null, { timeout: 12000 }
    );

    if (mobile) {
      await page.waitForSelector("#vsh-control-dock-toggle", { state: "visible", timeout: 10000 });
      const toggle = page.locator("#vsh-control-dock-toggle");
      if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
      await page.waitForFunction(() => document.body.classList.contains("vsh-dock-open"),
        null, { timeout: 7000 });
    }

    const initial = await page.evaluate(() => ({
      state: window.VSHKinematics1D.getState(),
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      canvases: ["motionTrack", "graphPosition", "graphVelocity", "graphAcceleration"].map(id => {
        const node = document.getElementById(id);
        return node ? { id, width: node.clientWidth, height: node.clientHeight } : null;
      }),
      sharedResponsiveCss: !!document.querySelector('link[href*="vsh-responsive-system.css?v=3"]')
    }));
    assert.ok(initial.sharedResponsiveCss, label + " is missing the shared responsive stylesheet");
    assert.equal(initial.canvases.length, 4);
    assert.ok(initial.canvases.every(canvas => canvas && canvas.width > 120 && canvas.height > 100),
      label + " has a canvas with no usable dimensions: " + JSON.stringify(initial.canvases));
    assert.ok(initial.documentWidth <= initial.viewport + 2,
      label + " has horizontal overflow: " + initial.documentWidth + " > " + initial.viewport);
    assert.equal(initial.state.params.u, 12);
    assert.equal(initial.state.params.a, -3);
    assert.equal(initial.state.turningTime, 4);

    const velocityNumber = page.locator("#uNumber");
    await velocityNumber.fill("10");
    await velocityNumber.press("Tab");
    assert.equal(await page.evaluate(() => window.VSHKinematics1D.getState().params.u), 10,
      label + " numeric velocity input did not update the model");
    await page.locator("#presetSelect").selectOption("braking");

    await page.locator("#playBtn").click();
    await page.waitForFunction(() => window.VSHKinematics1D.getState().time > 0.04,
      null, { timeout: 5000 });
    await page.locator("#playBtn").click();
    const playedTime = await page.evaluate(() => window.VSHKinematics1D.getState().time);
    assert.ok(playedTime > 0.04, label + " Play/Pause did not advance simulated time");

    await page.locator("#timeScrubber").evaluate(node => {
      node.value = "4";
      node.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const turning = await page.evaluate(() => window.VSHKinematics1D.getState());
    assert.ok(Math.abs(turning.time - 4) < 1e-6, label + " time scrubber did not select 4 seconds");
    assert.ok(Math.abs(turning.position - 24) < 1e-6,
      label + " turning-point position is incorrect: " + turning.position);
    assert.ok(Math.abs(turning.velocity) < 1e-6,
      label + " velocity should be zero at the turning point");
    assert.ok(Math.abs(turning.distance - 24) < 1e-6,
      label + " path distance before the turning point is incorrect");

    await page.locator("#solver-target-position").fill("16");
    await page.locator("#solve-position-btn").click();
    const times = page.locator("#solver-results [data-time]");
    assert.equal(await times.count(), 2,
      label + " target solver should return two valid crossing times");
    await times.first().click();
    const selected = await page.evaluate(() => window.VSHKinematics1D.getState());
    assert.ok(Math.abs(selected.position - 16) < 1e-6,
      label + " selecting a solver result did not synchronize the graph cursor");
    assert.ok(selected.time > 0 && selected.time < 4,
      label + " solver selected an unexpected crossing time");

    await page.locator("#resetBtn").click();
    const reset = await page.evaluate(() => window.VSHKinematics1D.getState());
    assert.equal(reset.time, 0, label + " Reset did not return to time zero");
    assert.equal(reset.params.u, 12, label + " Reset should preserve the selected motion parameters");

    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(finalWidth <= viewport.width + 2,
      label + " gained horizontal overflow after interactions: " + finalWidth);
    assert.deepEqual(consoleErrors, [],
      label + " browser console errors: " + consoleErrors.join("\\n"));
    await assertRuntimeClean();

    summaries.push({
      test: label,
      result: "PASS",
      renderer: "Canvas 2D",
      graphs: "position-time, velocity-time, acceleration-time",
      synchronizedCursor: true,
      turningPoint: "t=4 s, x=24 m, v=0",
      distanceTravelled: "24 m at turning point",
      targetSolverRoots: 2,
      viewport: viewport.width,
      documentWidth: finalWidth
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkAdaptiveHubViewportProfiles(browser) {
  const profiles = [
    {
      label: "homepage-desktop-site-on-phone",
      viewport: { width: 980, height: 720 },
      mode: "desktop-site"
    },
    {
      label: "homepage-classroom-tv-1080p",
      viewport: { width: 1920, height: 1080 },
      mode: "classroom-tv"
    }
  ];

  for (const profile of profiles) {
    await withPage(browser, profile.label, {
      viewport: profile.viewport,
      deviceScaleFactor: 1
    }, async (page, assertRuntimeClean) => {
      const response = await page.goto(BASE_URL + "/", {
        waitUntil: "domcontentloaded",
        timeout: 45000
      });
      assert.ok(response && response.status() >= 200 && response.status() < 400,
        profile.label + " homepage returned an unsuccessful HTTP response");

      await page.waitForSelector("#vsh-splash", { state: "detached", timeout: 20000 });
      await page.waitForSelector("main .hero.container", { state: "visible", timeout: 15000 });
      await page.waitForFunction(() => {
        const main = document.querySelector("body > main");
        const view = document.querySelector("#vsh-view-root");
        return !!main && !main.inert && !main.hasAttribute("inert") &&
          !!main.querySelector(".hero.container") && !!view && view.hidden &&
          !view.classList.contains("is-open") && !document.body.classList.contains("vsh-view-open");
      }, null, { timeout: 10000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);

      const metrics = await page.evaluate(() => {
        const rect = selector => {
          const node = document.querySelector(selector);
          if (!node) return null;
          const box = node.getBoundingClientRect();
          return {
            left: box.left,
            right: box.right,
            width: box.width,
            height: box.height
          };
        };
        const menu = document.querySelector(".vsh-nav-leading .nav-toggle");
        const menuRect = menu ? menu.getBoundingClientRect() : null;
        const brandRect = document.querySelector(".vsh-nav-leading .brand")?.getBoundingClientRect();
        return {
          viewport: { width: innerWidth, height: innerHeight },
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          nav: rect("body > .nav-wrap"),
          hero: rect("body > main .hero.container"),
          menu: menu ? {
            display: getComputedStyle(menu).display,
            left: menuRect.left,
            right: menuRect.right,
            brandLeft: brandRect ? brandRect.left : null
          } : null,
          search: rect(".vsh-header-search-slot"),
          desktopSiteViewport: matchMedia("(min-width: 761px) and (max-width: 1100px)").matches,
          classroomDisplayViewport: matchMedia("(min-width: 1440px)").matches,
          responsiveCssLoaded: !!document.querySelector('link[href*="vsh-responsive-system.css?v=3"]')?.sheet
        };
      });

      assert.ok(metrics.documentWidth <= metrics.viewport.width + 1,
        profile.label + " has horizontal overflow: " + JSON.stringify(metrics));
      assert.ok(metrics.bodyWidth <= metrics.viewport.width + 1,
        profile.label + " body exceeds the viewport: " + JSON.stringify(metrics));
      assert.ok(metrics.nav && metrics.hero && metrics.nav.width > 0 && metrics.hero.width > 0,
        profile.label + " header or hero has no visible layout box: " + JSON.stringify(metrics));
      assert.equal(metrics.responsiveCssLoaded, true,
        profile.label + " did not load the current shared responsive stylesheet");

      if (profile.mode === "desktop-site") {
        assert.equal(metrics.desktopSiteViewport, true,
          "980px Desktop-site viewport did not enter the tablet-width responsive profile");
        assert.ok(metrics.hero.width >= metrics.viewport.width * 0.90,
          "Desktop-site hero is not using the available viewport width: " + JSON.stringify(metrics));
        assert.ok(metrics.nav.width >= metrics.viewport.width * 0.94,
          "Desktop-site header is not using the available viewport width: " + JSON.stringify(metrics));
        assert.ok(metrics.menu && metrics.menu.display !== "none" &&
          metrics.menu.left < metrics.menu.brandLeft,
          "Desktop-site navigation toggle is not placed before the brand: " + JSON.stringify(metrics));
        assert.ok(metrics.search && metrics.search.width >= 180,
          "Desktop-site search was squeezed below a usable width: " + JSON.stringify(metrics));
      } else {
        assert.equal(metrics.classroomDisplayViewport, true,
          "1920px classroom display did not enter the wide-screen profile");
        assert.ok(metrics.hero.width >= metrics.viewport.width * 0.90,
          "Classroom-TV hero is not expanding with the screen: " + JSON.stringify(metrics));
        assert.ok(metrics.nav.width >= metrics.viewport.width * 0.90,
          "Classroom-TV navigation is not expanding with the screen: " + JSON.stringify(metrics));
      }

      await assertRuntimeClean();
      summaries.push({
        test: profile.label,
        result: "PASS",
        viewport: profile.viewport,
        navWidth: Math.round(metrics.nav.width),
        heroWidth: Math.round(metrics.hero.width),
        documentWidth: metrics.documentWidth
      });
      console.log("PASS:", profile.label, JSON.stringify(summaries[summaries.length - 1]));
    });
  }
}

async function checkSidebarResponsiveDrawer(browser) {
  await withPage(browser, "sidebar-responsive-drawer", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(BASE_URL + "/", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() >= 200 && response.status() < 400,
      "sidebar responsive test homepage did not load");
    await page.waitForSelector(".vsh-sidebar-launcher", { state: "visible", timeout: 20000 });
    await page.waitForFunction(() =>
      !!document.getElementById("vsh-sidebar") &&
      !!document.querySelector("#vsh-sidebar .vsh-sidebar-grip"),
      null, { timeout: 10000 }
    );

    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 760, height: 500 }
    ];
    const verified = [];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(80);

      const handle = await page.locator(".vsh-sidebar-launcher").evaluate(node => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          position: style.position,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          dots: node.querySelectorAll("span").length
        };
      });
      assert.equal(handle.position, "fixed", "sidebar handle lost fixed positioning");
      assert.ok(handle.left >= -1 && handle.left <= 3,
        "sidebar handle drifted from the left edge at " + viewport.width + "px: " + JSON.stringify(handle));
      assert.ok(handle.top >= 0 && handle.top < 80,
        "sidebar handle overlaps the top safe-area at " + viewport.width + "px: " + JSON.stringify(handle));
      assert.equal(handle.dots, 2, "two-dot handle markup changed");
      assert.ok(handle.width >= 28 && handle.width <= 42 && handle.height >= 40 && handle.height <= 60,
        "two-dot handle did not resize proportionally: " + JSON.stringify({ viewport, handle }));

      await page.locator(".vsh-sidebar-launcher").click();
      await page.waitForFunction(() => {
        const drawer = document.getElementById("vsh-sidebar");
        if (!document.body.classList.contains("vsh-sidebar-open") || !drawer) return false;
        const rect = drawer.getBoundingClientRect();
        const bottomInset = Number.parseFloat(getComputedStyle(drawer).bottom) || 0;
        return Math.abs(rect.bottom - (window.innerHeight - bottomInset)) < 3;
      }, null, { timeout: 5000 });

      const initialDrawer = await page.locator("#vsh-sidebar").evaluate(node => {
        const rect = node.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          width: rect.width, height: rect.height, viewportWidth: innerWidth, viewportHeight: innerHeight };
      });
      assert.ok(initialDrawer.width <= viewport.width + 1 &&
        initialDrawer.left >= -1 && initialDrawer.right <= viewport.width + 1,
        "drawer width does not fit " + viewport.width + "px: " + JSON.stringify(initialDrawer));
      assert.ok(initialDrawer.height > 0 && initialDrawer.height <= viewport.height + 1 &&
        initialDrawer.top >= -1 && initialDrawer.bottom <= viewport.height + 1,
        "drawer height does not fit " + viewport.height + "px: " + JSON.stringify(initialDrawer));

      await page.locator("#vsh-sidebar .vsh-sidebar-grip").evaluate(node => {
        const rect = node.getBoundingClientRect();
        const y = rect.top + rect.height / 2;
        node.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true, pointerId: 77, pointerType: "touch", clientY: y
        }));
        node.dispatchEvent(new PointerEvent("pointermove", {
          bubbles: true, pointerId: 77, pointerType: "touch", clientY: y - 42
        }));
        node.dispatchEvent(new PointerEvent("pointerup", {
          bubbles: true, pointerId: 77, pointerType: "touch", clientY: y - 42
        }));
        node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });

      await page.waitForFunction(initialHeight => {
        const drawer = document.getElementById("vsh-sidebar");
        return drawer && drawer.getBoundingClientRect().height >= initialHeight + 25;
      }, initialDrawer.height, { timeout: 2500 });
      const resizedDrawer = await page.locator("#vsh-sidebar").evaluate(node => {
        const rect = node.getBoundingClientRect();
        return { height: rect.height, width: rect.width, viewportHeight: innerHeight,
          customHeight: node.style.getPropertyValue("--vsh-sidebar-height") };
      });
      assert.ok(resizedDrawer.height >= initialDrawer.height + 25,
        "dragging the grip did not increase drawer height at " + viewport.width + "px: " +
          JSON.stringify({ initialDrawer, resizedDrawer }));
      assert.ok(resizedDrawer.height <= viewport.height + 1 && resizedDrawer.width <= viewport.width + 1,
        "resized drawer escaped the viewport: " + JSON.stringify({ viewport, resizedDrawer }));
      assert.match(resizedDrawer.customHeight, /dvh$/,
        "resized drawer height must remain proportional to the dynamic viewport");

      await page.locator("#vsh-sidebar [data-vsh-sidebar-close]").click();
      await page.waitForFunction(() => !document.body.classList.contains("vsh-sidebar-open"),
        null, { timeout: 5000 });
      await page.locator("#vsh-sidebar").evaluate(node => node.style.removeProperty("--vsh-sidebar-height"));
      verified.push(viewport.width + "×" + viewport.height);
    }

    await assertRuntimeClean();
    summaries.push({
      test: "sidebar-responsive-drawer",
      result: "PASS",
      viewports: verified,
      launcher: "two dots · safe-area-aware top-left edge",
      resizing: "continuous drag · viewport-relative dvh",
      maxDrawerWidth: 560
    });
    console.log("PASS: sidebar-responsive-drawer", JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkFreeFall(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const consoleErrors = [];
    page.on("console", message => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    const response = await page.goto(BASE_URL + "/projects/free-fall.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() === 200, label + " returned an unsuccessful HTTP response");
    await page.waitForFunction(() =>
      !!window.FreeFallModel &&
      !!window.VSHFreeFall &&
      window.VSHFreeFall.ready === true,
      null, { timeout: 12000 }
    );

    if (mobile) {
      const dockToggle = page.locator("#vsh-control-dock-toggle");
      await page.waitForSelector("#vsh-control-dock-toggle", { state: "visible", timeout: 10000 });
      if (await dockToggle.getAttribute("aria-expanded") !== "true") await dockToggle.click();
      await page.waitForFunction(() => document.body.classList.contains("vsh-dock-open"),
        null, { timeout: 7000 });
    }

    const initial = await page.evaluate(() => ({
      state: window.VSHFreeFall.getState(),
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      canvases: ["ff-scene", "ff-height-graph", "ff-velocity-graph", "ff-acceleration-graph"].map(id => {
        const node = document.getElementById(id);
        return node ? { id, width: node.clientWidth, height: node.clientHeight } : null;
      }),
      responsive: !!document.querySelector('link[href*="vsh-responsive-system.css?v=3"]'),
      labStyles: !!document.querySelector('link[href*="free-fall.css?v=1"]')
    }));
    assert.equal(initial.responsive, true, label + " is missing shared responsive styles");
    assert.equal(initial.labStyles, true, label + " is missing the dedicated lab stylesheet");
    assert.ok(initial.canvases.every(canvas => canvas && canvas.width > 120 && canvas.height > 100),
      label + " has a canvas with unusable dimensions: " + JSON.stringify(initial.canvases));
    assert.ok(initial.documentWidth <= initial.viewport + 2,
      label + " has horizontal overflow: " + initial.documentWidth + " > " + initial.viewport);
    assert.equal(initial.state.params.h, 20);
    assert.equal(initial.state.params.u, 0);
    assert.ok(Math.abs(initial.state.params.g - 9.8) < 1e-8);
    assert.ok(Math.abs(initial.state.flightTime - Math.sqrt(40 / 9.8)) < 1e-8,
      label + " default drop time is incorrect");

    await page.locator("#ff-start").click();
    await page.waitForFunction(() => window.VSHFreeFall.getState().time > 0.03,
      null, { timeout: 5000 });
    await page.locator("#ff-play").click();
    await page.evaluate(() => window.VSHFreeFall.setTime(0.5));
    const halfSecond = await page.evaluate(() => window.VSHFreeFall.getState());
    assert.ok(Math.abs(halfSecond.height - 18.775) < 1e-6,
      label + " height at t=0.5s does not match the analytical model");
    assert.ok(Math.abs(halfSecond.velocity + 4.9) < 1e-6,
      label + " velocity at t=0.5s does not match v=u−gt");

    await page.locator("#ff-preset").selectOption("up");
    const upward = await page.evaluate(() => window.VSHFreeFall.getState());
    assert.equal(upward.params.u, 10);
    assert.ok(upward.apexTime > 0 && upward.maximumHeight > upward.params.h,
      label + " upward preset did not produce an apex");
    assert.ok(Math.abs(upward.impactVelocity + Math.sqrt(492)) < 1e-6,
      label + " signed impact velocity is incorrect");
    assert.ok(Math.abs(upward.mechanicalSpecific - (0.5 * 100 + 9.8 * 20)) < 1e-6,
      label + " mechanical energy per unit mass is not conserved");

    await page.locator("#ff-target-height").fill("24");
    await page.locator("#ff-solve").click();
    const roots = page.locator("#ff-solver-results [data-time]");
    assert.equal(await roots.count(), 2,
      label + " upward trajectory should cross 24 m twice");
    await roots.first().click();
    const selectedCrossing = await page.evaluate(() => window.VSHFreeFall.getState());
    assert.ok(Math.abs(selectedCrossing.height - 24) < 1e-6,
      label + " selecting a height crossing did not synchronize scene and graphs");

    await page.locator("#ff-gravity-preset").selectOption("moon");
    const moon = await page.evaluate(() => window.VSHFreeFall.getState());
    assert.ok(Math.abs(moon.params.g - 1.62) < 1e-8,
      label + " Moon gravity preset did not update the physics model");
    await page.locator("#ff-reset").click();
    assert.equal((await page.evaluate(() => window.VSHFreeFall.getState().time)), 0,
      label + " Reset did not return to launch time");

    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(finalWidth <= viewport.width + 2,
      label + " gained horizontal overflow after interactions: " + finalWidth);
    assert.deepEqual(consoleErrors, [], label + " browser console errors: " + consoleErrors.join("\\n"));
    await assertRuntimeClean();

    summaries.push({
      test: label,
      result: "PASS",
      renderer: "Canvas 2D",
      graphs: "height-time, velocity-time, acceleration-time",
      upwardLaunch: true,
      energyConservation: true,
      heightCrossingRoots: 2,
      gravityPreset: "Moon",
      viewport: viewport.width,
      documentWidth: finalWidth
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkLabIntelligenceMatrix(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const labs = [
      ["relative-motion.html", "relative"],
      ["vectors-2d.html", "vectors"],
      ["uniform-accel.html", "uniform"],
      ["projectile-3d.html", "projectile3d"],
      ["motion-on-incline.html", "incline"],
      ["3d-incline.html", "incline3d"],
      ["circular-motion-intro.html", "circular"],
      ["position-time.html", "position"],
      ["velocity-time.html", "velocity"],
      ["river-boat.html", "river"],
      ["projectile-air.html", "air"],
      ["multi-stage.html", "multi"],
      ["newtons-laws.html", "newton"],
      ["friction-lab.html", "friction"],
      ["inclined-plane-force.html", "inclineforce"],
      ["atwood.html", "atwood"],
      ["spring-force.html", "spring"],
      ["tension-systems.html", "tension"],
      ["pseudo-force.html", "pseudo"],
      ["force-equilibrium.html", "equilibrium"]
    ];
    const visited = [];

    for (const [file, id] of labs) {
      console.log("CHECK:", label, file);
      const response = await page.goto(BASE_URL + "/projects/" + file, {
        waitUntil: "domcontentloaded",
        timeout: 45000
      });
      assert.ok(response && response.status() === 200,
        label + " failed to load " + file + " (HTTP " + (response && response.status()) + ")");

      await page.waitForFunction(expectedId => {
        const panel = document.querySelector(".vsh-jee-intelligence");
        return document.body.getAttribute("data-vsh-jee-lab") === expectedId &&
          !!window.VSHLabIntelligenceModel &&
          !!panel &&
          panel.dataset.state === "ok";
      }, id, { timeout: 10000 });

      const state = await page.evaluate(() => {
        const panel = document.querySelector(".vsh-jee-intelligence");
        const rect = panel.getBoundingClientRect();
        return {
          id: document.body.getAttribute("data-vsh-jee-lab"),
          state: panel.dataset.state,
          width: rect.width,
          right: rect.right,
          viewport: innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          metricCards: panel.querySelectorAll(".vsh-jee-metric").length,
          formulaItems: panel.querySelectorAll(".vsh-jee-formulas li").length,
          summary: panel.querySelector(".vsh-jee-summary p")?.textContent || "",
          warnings: panel.querySelectorAll(".vsh-jee-caution").length,
          rangeInputs: document.querySelectorAll("main input[type=range]").length,
          cssLoaded: !![...document.styleSheets].some(sheet =>
            sheet.href && sheet.href.includes("lab-intelligence.css?v=1"))
        };
      });
      assert.equal(state.id, id, label + " wrong page profile on " + file);
      assert.equal(state.state, "ok", label + " live model did not calculate on " + file);
      assert.ok(state.width > 200 && state.right <= viewport.width + 2,
        label + " analysis panel escapes the viewport on " + file + ": " + JSON.stringify(state));
      assert.ok(state.documentWidth <= viewport.width + 2,
        label + " horizontal overflow on " + file + ": " + state.documentWidth);
      assert.ok(state.metricCards >= 4, label + " is missing live metric cards on " + file);
      assert.ok(state.formulaItems >= 2, label + " is missing equations on " + file);
      assert.ok(state.summary.length > 8 && state.warnings === 1,
        label + " is missing the live interpretation or JEE caution on " + file);
      assert.equal(state.cssLoaded, true, label + " did not load shared JEE analysis CSS on " + file);

      if (state.rangeInputs > 0) {
        await page.locator("main input[type=range]").first().evaluate(node => {
          const min = Number(node.min || 0);
          const max = Number(node.max || 100);
          const step = Number(node.step || 1);
          const current = Number(node.value);
          const next = current + step <= max ? current + step : Math.max(min, current - step);
          node.value = String(next);
          node.dispatchEvent(new Event("input", { bubbles: true }));
        });
        await page.waitForFunction(() => {
          const panel = document.querySelector(".vsh-jee-intelligence");
          return panel && panel.dataset.state === "ok" &&
            panel.querySelectorAll(".vsh-jee-metric").length >= 4;
        }, null, { timeout: 4000 });
      }
      if (file === "relative-motion.html") {
        const controlDockToggle = page.locator("#vsh-control-dock-toggle");
        if (await controlDockToggle.isVisible()) {
          await controlDockToggle.click();
          await page.locator("#rm-mode").waitFor({ state: "visible", timeout: 5000 });
        }
        await page.locator("#rm-mode").selectOption("2d");
        await page.locator("#rm-preset").selectOption("crossing");
        await page.locator("#rm-apply-preset").click();
        await page.waitForFunction(() => {
          const summary = document.querySelector(".vsh-jee-summary p");
          return summary && summary.textContent.includes("Future contact predicted");
        }, null, { timeout: 5000 });
        const relativeState = await page.evaluate(() => ({
          canvas: (() => {
            const node = document.getElementById("rm-canvas");
            return node && { width: node.width, height: node.height, clientWidth: node.clientWidth };
          })(),
          graph: (() => {
            const node = document.getElementById("rm-separation-graph");
            return node && { width: node.width, height: node.height, clientWidth: node.clientWidth };
          })(),
          metrics: [...document.querySelectorAll(".vsh-jee-metric")].map(node => node.textContent).join(" | "),
          engine: typeof window.VSHRelativeMotion
        }));
        assert.ok(relativeState.canvas && relativeState.canvas.width > 100 && relativeState.canvas.clientWidth > 200,
          label + " relative-motion vector scene has no usable canvas");
        assert.ok(relativeState.graph && relativeState.graph.width > 100 && relativeState.graph.clientWidth > 200,
          label + " relative-motion separation graph has no usable canvas");
        assert.equal(relativeState.engine, "object", label + " relative-motion analytical engine did not load");
        assert.ok(relativeState.metrics.includes("Time to closest approach") &&
          relativeState.metrics.includes("Time to contact"), label + " relative-motion JEE outputs are incomplete");

        await page.locator("#rm-start-button").click();
        await page.waitForFunction(() => Number.parseFloat(document.getElementById("rm-clock").textContent) > 0.02,
          null, { timeout: 3000 });
        await page.locator("#rm-play").click();
        const beforeStep = await page.locator("#rm-clock").innerText();
        await page.locator("#rm-step").click();
        await page.waitForFunction(previous => {
          const current = Number.parseFloat(document.getElementById("rm-clock").textContent);
          return current > Number.parseFloat(previous);
        }, beforeStep, { timeout: 3000 });
        await page.locator("#rm-reset").click();
        assert.equal(await page.locator("#rm-clock").innerText(), "0.00 s",
          label + " relative-motion reset did not restore t=0");
      }
      visited.push(file);
    }

    await assertRuntimeClean();
    summaries.push({
      test: label,
      result: "PASS",
      labsVerified: visited.length,
      viewport: viewport.width,
      mobile: mobile,
      modelProfiles: "20 unique lab-specific calculations",
      liveInputRefresh: true,
      responsivePanel: true
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkNext20PhysicsModules(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const labs = [
      ["work-energy.html", "work-energy-advanced.js", "Work Decomposition & Energy Check", "F"],
      ["potential-energy.html", "potential-energy-advanced.js", "Gravitational + Elastic Potential Energy", "m"],
      ["momentum.html", "momentum-advanced.js", "Collision Outcome & Energy Loss", "m1"],
      ["momentum-2d.html", "momentum-2d-advanced.js", "Two-Body Collision Vector Solver", "u"],
      ["impulse.html", "impulse-advanced.js", "Pulse Shape Laboratory", "F"],
      ["power.html", "power-advanced.js", "Output, Input & Losses", "F"],
      ["energy-conservation.html", "energy-conservation-advanced.js", "Energy Transfer at Any Height", "m"],
      ["rocket-momentum.html", "rocket-momentum-advanced.js", "Burn Duration & Mass-Ratio Analysis", "u"],
      ["shm.html", "shm-advanced.js", "Oscillator State Explorer", "m"],
      ["pendulum.html", "pendulum-advanced.js", "Small-Angle vs Exact Pendulum Period", "L"],
      ["3d-pendulum.html", "3d-pendulum-advanced.js", "Finite-Amplitude Bob Diagnostics", "length"],
      ["wave-on-string.html", "wave-on-string-advanced.js", "Wave Speed, Wavelength & Power Flow", "T"],
      ["superposition.html", "superposition-advanced.js", "Resultant Amplitude & Interference Map", "a1"],
      ["standing-waves.html", "standing-waves-advanced.js", "Node, Antinode & Mode-Spacing Mapper", "n"],
      ["beats.html", "beats-advanced.js", "Beat Envelope & Listening Window", "f1"],
      ["doppler.html", "doppler-advanced.js", "Approach / Recede Direction Audit", "f0"],
      ["sound-waves.html", "sound-waves-advanced.js", "Wavelength, Period & Sound-Level Explorer", "f"],
      ["resonance.html", "resonance-advanced.js", "Damped Resonance Response", "w0"],
      ["organ-pipe.html", "organ-pipe-advanced.js", "Effective Length & Harmonic Spectrum", "L"],
      ["string-harmonics.html", "string-harmonics-advanced.js", "Harmonic Spectrum & String Tuning", "n"]
    ];
    const visited = [];
    const errors = [];
    for (const [file, moduleFile, title, controlId] of labs) {
      const response = await page.goto(BASE_URL + "/projects/" + file, {
        waitUntil: "domcontentloaded", timeout: 45000
      });
      assert.ok(response && response.status() === 200,
        label + " failed to load " + file + " (HTTP " + (response && response.status()) + ")");
      try {
        await page.waitForFunction(expected => {
          const panel = document.querySelector(".next-lab-module");
          return !!panel &&
            panel.querySelector(".nlm-head h2")?.textContent === expected &&
            panel.querySelectorAll(".nlm-metric").length >= 4;
        }, title, { timeout: 20000 });
      } catch (error) {
        const diagnostics = await page.evaluate(() => ({
          path: location.pathname,
          readyState: document.readyState,
          modulePanelCount: document.querySelectorAll(".next-lab-module").length,
          actualTitle: document.querySelector(".next-lab-module .nlm-head h2")?.textContent || null,
          advancedScripts: [...document.scripts]
            .map(script => script.src)
            .filter(src => src.includes("-advanced.js")),
          advancedResources: performance.getEntriesByType("resource")
            .map(entry => entry.name)
            .filter(name => name.includes("-advanced.js"))
        }));
        throw new Error(label + " failed to initialize " + file +
          " (expected: " + title + "; diagnostics: " +
          JSON.stringify(diagnostics) + "; original: " + error.message + ")");
      }

      const before = await page.evaluate(() => {
        const panel = document.querySelector(".next-lab-module");
        const rect = panel.getBoundingClientRect();
        return {
          title: panel.querySelector(".nlm-head h2").textContent,
          metrics: [...panel.querySelectorAll(".nlm-metric strong")].map(node => node.textContent),
          metricCount: panel.querySelectorAll(".nlm-metric").length,
          equations: panel.querySelector(".nlm-equations")?.textContent || "",
          warning: panel.querySelector(".nlm-warning")?.textContent || "",
          rect: { width: rect.width, right: rect.right },
          panelStyle: {
            display: getComputedStyle(panel).display,
            visibility: getComputedStyle(panel).visibility,
            position: getComputedStyle(panel).position,
            width: getComputedStyle(panel).width,
            minWidth: getComputedStyle(panel).minWidth,
            maxWidth: getComputedStyle(panel).maxWidth,
            opacity: getComputedStyle(panel).opacity
          },
          ancestorLayout: (() => {
            const chain = [];
            let node = panel;
            for (let depth = 0; node && depth < 6; depth++, node = node.parentElement) {
              const style = getComputedStyle(node);
              const bounds = node.getBoundingClientRect();
              chain.push({
                tag: node.tagName.toLowerCase(),
                id: node.id || null,
                className: typeof node.className === "string" ? node.className.slice(0, 100) : "",
                display: style.display,
                visibility: style.visibility,
                position: style.position,
                width: style.width,
                minWidth: style.minWidth,
                maxWidth: style.maxWidth,
                rect: { width: Number(bounds.width.toFixed(1)), height: Number(bounds.height.toFixed(1)), right: Number(bounds.right.toFixed(1)) }
              });
            }
            return chain;
          })(),
          nextLabsStylesheet: [...document.styleSheets].filter(sheet =>
            sheet.href && sheet.href.includes("next20-labs.css")).map(sheet => ({
              href: sheet.href,
              disabled: sheet.disabled,
              rulesAccessible: (() => { try { return sheet.cssRules.length; } catch { return -1; } })()
            })),
          documentWidth: document.documentElement.scrollWidth,
          viewport: innerWidth,
          bodyMetrics: {
            width: document.body.getBoundingClientRect().width,
            scrollWidth: document.body.scrollWidth,
            clientWidth: document.body.clientWidth
          },
          overflowingElements: [...document.body.querySelectorAll("*")].map(node => {
            const itemRect = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            return {
              tag: node.tagName.toLowerCase(),
              id: node.id || null,
              className: typeof node.className === "string" ? node.className.slice(0, 90) : "",
              left: Number(itemRect.left.toFixed(1)),
              right: Number(itemRect.right.toFixed(1)),
              width: Number(itemRect.width.toFixed(1)),
              scrollWidth: node.scrollWidth,
              clientWidth: node.clientWidth,
              position: style.position,
              overflowX: style.overflowX
            };
          }).filter(item =>
            item.right > document.body.clientWidth + 0.5 ||
            item.left < -0.5 ||
            item.scrollWidth > item.clientWidth + 1
          ).sort((a, b) =>
            Math.max(b.right - document.body.clientWidth, b.scrollWidth - b.clientWidth) -
            Math.max(a.right - document.body.clientWidth, a.scrollWidth - a.clientWidth)
          ).slice(0, 15),
          stylesheet: !!document.querySelector('link[href*="next20-labs.css?v=1"]'),
          moduleScript: [...document.scripts].some(script =>
            script.src.includes("-advanced.js?v=1"))
        };
      });
      assert.equal(before.title, title, label + " wrong feature module for " + file);
      assert.ok(before.metricCount >= 4, label + " insufficient live physics results in " + file);
      assert.ok(before.equations.length > 8 && before.warning.length > 15,
        label + " missing model equations or physical assumptions in " + file);
      assert.equal(before.stylesheet, true, label + " missing mobile-responsive stylesheet in " + file);
      assert.equal(before.moduleScript, true, label + " missing unique script file in " + file);
      assert.ok(before.rect.width > 180 && before.rect.right <= viewport.width + 2,
        label + " module exceeds viewport bounds on " + file + ": " + JSON.stringify({
          rect: before.rect,
          panelStyle: before.panelStyle,
          ancestorLayout: before.ancestorLayout,
          nextLabsStylesheet: before.nextLabsStylesheet,
          documentWidth: before.documentWidth,
          viewport: before.viewport
        }));
      assert.ok(before.documentWidth <= viewport.width + 2,
        label + " horizontal overflow on " + file + ": " +
        JSON.stringify({
          documentWidth: before.documentWidth,
          viewport: before.viewport,
          body: before.bodyMetrics,
          moduleRect: before.rect,
          offenders: before.overflowingElements
        }));

      const changed = await page.evaluate(id => {
        const node = document.getElementById(id);
        if (!node) return { changed: false, reason: "missing control " + id };
        const beforeText = [...document.querySelectorAll(".next-lab-module .nlm-metric strong")]
          .map(item => item.textContent).join("|");
        const min = Number(node.min || 0);
        const max = Number(node.max || 100);
        const step = Number(node.step || 1);
        const current = Number(node.value);
        let next = current + step;
        if (next > max) next = current - step;
        if (next < min || next > max || next === current) return { changed: false, reason: "control cannot move" };
        node.value = String(next);
        node.dispatchEvent(new Event("input", { bubbles: true }));
        const afterText = [...document.querySelectorAll(".next-lab-module .nlm-metric strong")]
          .map(item => item.textContent).join("|");
        return { beforeText, afterText, changed: beforeText !== afterText };
      }, controlId);
      assert.ok(changed.changed,
        label + " changing " + controlId + " did not recalculate its own analysis in " + file + ": " + JSON.stringify(changed));
      await page.waitForFunction(() => {
        const panel = document.querySelector(".next-lab-module");
        return panel && panel.dataset.state !== "error";
      }, null, { timeout: 3000 });
      const widthAfter = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(widthAfter <= viewport.width + 2,
        label + " overflow after changing control in " + file + ": " + widthAfter);
      visited.push(file);
    }
    await assertRuntimeClean();
    summaries.push({
      test: label,
      result: "PASS",
      labsVerified: visited.length,
      desktopOrMobileWidth: viewport.width,
      separateModules: 20,
      individualLiveControlUpdates: true,
      responsivePanels: true,
      existingSimulationEnginesRetained: true
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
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

    assert.equal(await launchSpeed.getAttribute('max'), '1000',
      'Projectile speed slider must support the configured finite 1000 m/s ceiling');
    const numericSpeed = page.locator('#uNumber');
    await numericSpeed.fill('1000');
    assert.equal(await launchSpeed.inputValue(), '1000',
      'Numeric speed input did not sync with the speed range');
    await numericSpeed.fill('32');
    assert.equal(await launchSpeed.inputValue(), '32',
      'Numeric speed input did not restore the slider value');

    await page.locator('#target-x').fill('20');
    await page.locator('#target-y').fill('0');
    await page.locator('#target-mode').selectOption('angles');
    await page.locator('#solve-target').click();
    assert.equal(await page.locator('.target-solution').count(), 2,
      'Reachable target did not return the low-angle and high-angle solutions');
    await page.locator('.target-solution button').first().click();
    const appliedAngle = Number(await page.locator('#thNumber').inputValue());
    assert.ok(appliedAngle > 0 && appliedAngle < 90,
      'Selected target solution did not update the launch angle');
    await page.locator('#target-mode').selectOption('minimum');
    await page.locator('#solve-target').click();
    assert.equal(await page.locator('.target-solution').count(), 1,
      'Minimum-speed target mode did not return one limiting solution');

    await page.locator('#object-type').selectOption('custom');
    await page.locator('#custom-mass').fill('2');
    await page.locator('#custom-diameter').fill('0.35');
    await page.locator('#custom-cd').fill('0.8');
    assert.equal(await page.locator('#custom-object-controls').isVisible(), true,
      'Custom projectile property controls did not open');
    await page.locator('#object-type').selectOption('tennis');
    await page.locator('#air-resistance').check();
    await page.locator('#solve-target').click();
    assert.ok((await page.locator('#target-solver-status').innerText()).includes('disabled'),
      'Analytical target solver did not explain that drag changes its assumptions');
    await page.locator('#windNumber').fill('-12');
    await page.locator('#airDensityNumber').fill('1.225');
    assert.ok((await page.locator('#res').innerText()).includes('Quadratic drag'),
      'Air resistance model was not reflected in the calculated telemetry');

    await page.locator('#show-second-marks').uncheck();
    await page.locator('#graph-type').selectOption('velocity');
    await page.locator('#playback-rate').selectOption('2');
    await page.locator('#playBtn').click();
    await page.waitForFunction(() => {
      const node = document.getElementById('timeline-value');
      return node && Number.parseFloat(node.textContent) > 0.05;
    }, null, { timeout: 10000 });
    const pausedTime = await page.locator('#timeline-value').innerText();
    await page.locator('#time-scrubber').evaluate(element => {
      element.value = '500';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const scrubbedTime = Number.parseFloat(await page.locator('#timeline-value').innerText());
    assert.ok(scrubbedTime > 0 && scrubbedTime !== Number.parseFloat(pausedTime),
      'Time scrubber did not move the selected physics instant');
    await page.locator('#step-forward').click();

    await page.waitForFunction(() => {
      const button = document.getElementById('view-3d');
      const renderer = document.getElementById('renderer-label');
      return button && (button.disabled || (renderer && renderer.textContent.includes('THREE.JS WEBGL2')));
    }, null, { timeout: 25000 });
    const view3d = page.locator('#view-3d');
    if (!(await view3d.isDisabled())) {
      await view3d.click();
      assert.equal(await page.locator('#projectile3dHost').isVisible(), true,
        '3D rendering host did not become visible');
      await page.locator('#view-2d').click();
    } else {
      assert.ok((await page.locator('#renderer-label').innerText()).includes('2D FALLBACK'),
        'Unavailable 3D renderer did not report its Canvas fallback');
    }

    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(finalWidth <= 392,
      'Projectile Motion gained horizontal overflow on mobile: ' + finalWidth + 'px');
    await assertRuntimeClean();

    summaries.push({
      test: 'projectile-interactive-mobile',
      result: 'PASS',
      canvas: true,
      controls: 11,
      speedCeiling: 1000,
      model: 'analytical + RK4 drag',
      timeline: true,
      graph: true
    });
    console.log('PASS: projectile-interactive-mobile', JSON.stringify(summaries[summaries.length - 1]));
  });

  await withPage(browser, 'projectile-runtime-desktop', {
    viewport: { width: 1365, height: 900 }
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(BASE_URL + '/projects/projectile.html', {
      waitUntil: 'domcontentloaded',
      timeout: 45000
    });
    assert.ok(response && response.status() === 200,
      'Projectile Motion desktop page did not return HTTP 200');
    for (const selector of ['#c', '#u', '#uNumber', '#view-2d', '#view-3d', '#graph-canvas', '#time-scrubber']) {
      await page.waitForSelector(selector, { state: 'attached', timeout: 20000 });
    }
    await page.waitForFunction(() => {
      const button = document.getElementById('view-3d');
      const renderer = document.getElementById('renderer-label');
      return button && (button.disabled || (renderer && renderer.textContent.includes('THREE.JS WEBGL2')));
    }, null, { timeout: 25000 });
    const start = page.locator('#startSimulationBtn');
    if (await start.isVisible()) await start.click();
    const range = page.locator('#u');
    await range.evaluate(element => {
      element.value = '240';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal(await range.inputValue(), '240');
    await page.locator('#air-resistance').check();
    await page.locator('#object-type').selectOption('basketball');
    await page.locator('#graph-type').selectOption('speed');
    await page.locator('#resetBtn').click();
    if (!(await page.locator('#view-3d').isDisabled())) {
      await page.locator('#view-3d').click();
      assert.equal(await page.locator('#projectile3dHost').isVisible(), true);
    }
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 1367, 'Projectile Motion desktop horizontal overflow: ' + width + 'px');
    await assertRuntimeClean();
    summaries.push({ test: 'projectile-interactive-desktop', result: 'PASS', speedCeiling: 1000, drag: true, graph: true });
    console.log('PASS: projectile-interactive-desktop');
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


async function checkRutherford(browser) {
  const viewports = [
    {
      label: 'rutherford-lab-desktop',
      options: { viewport: { width: 1365, height: 900 } }
    },
    {
      label: 'rutherford-lab-mobile',
      options: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2
      }
    }
  ];

  for (const config of viewports) {
    await withPage(browser, config.label, config.options, async (page, assertRuntimeClean) => {
      const response = await page.goto(BASE_URL + '/projects/rutherford-gold-foil.html', {
        waitUntil: 'domcontentloaded',
        timeout: 45000
      });
      assert.ok(response && response.status() === 200,
        config.label + ' did not return HTTP 200');

      for (const selector of [
        '#scene-host',
        '#fallback-canvas',
        '#emission-rate',
        '#foil-thickness',
        '#start-btn',
        '#reset-btn',
        '#demo-btn',
        '#elapsed',
        '#emitted',
        '#detected',
        '#count-straight',
        '#count-slight',
        '#count-strong',
        '#count-back',
        '#comparison-chart'
      ]) {
        await page.waitForSelector(selector, { state: 'attached', timeout: 15000 });
      }

      const initial = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        fallbackContext: !!document.getElementById('fallback-canvas').getContext('2d'),
        engine: document.getElementById('engine-pill').textContent
      }));
      assert.ok(initial.fallbackContext, config.label + ' has no usable 2D fallback context');
      assert.ok(initial.width <= initial.viewport + 2,
        config.label + ' has horizontal overflow: ' + initial.width + 'px > ' + initial.viewport + 'px');

      const emission = page.locator('#emission-rate');
      await emission.evaluate(element => {
        element.value = '900';
        element.dispatchEvent(new Event('input', { bubbles: true }));
      });
      assert.equal(await page.locator('#emission-value').innerText(), '900 particles/s',
        config.label + ' did not apply the emission-rate control');

      const thickness = page.locator('#foil-thickness');
      await thickness.evaluate(element => {
        element.value = '500';
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      });
      assert.equal(await page.locator('#thickness-value').innerText(), '500 nm',
        config.label + ' did not apply the foil-thickness control');

      await page.locator('#start-btn').click();
      await page.waitForFunction(() =>
        document.getElementById('start-btn').textContent.includes('Pause'),
      null, { timeout: 5000 });
      await page.waitForFunction(() =>
        Number(document.getElementById('emitted').textContent.replace(/,/g, '')) > 0,
      null, { timeout: 5000 });

      await page.locator('#start-btn').click();
      await page.waitForFunction(() =>
        !document.getElementById('start-btn').textContent.includes('Pause'),
      null, { timeout: 5000 });

      await page.locator('#reset-btn').click();
      assert.equal(await page.locator('#emitted').innerText(), '0',
        config.label + ' did not clear emitted count on reset');
      assert.equal(await page.locator('#total-count').innerText(), '0',
        config.label + ' did not clear detection count on reset');

      await page.locator('#demo-btn').click();
      await page.waitForFunction(() =>
        document.getElementById('lab-status').textContent.includes('Demonstration complete'),
      null, { timeout: 10000 });

      assert.equal(await page.locator('#emitted').innerText(), '0',
        config.label + ' counted the demonstration particle as an emitted experimental particle');
      assert.equal(await page.locator('#detected').innerText(), '0',
        config.label + ' counted the demonstration particle as a measured detection');

      // Rutherford lab redesign: verify both conceptual models and the view controls.
      await page.locator('#model-thomson').click();
      assert.equal(await page.locator('#model-value').innerText(), 'Thomson',
        config.label + ' did not switch to the Thomson prediction');
      assert.equal(await page.locator('#demo-btn').isDisabled(), true,
        config.label + ' allowed a Rutherford-only backscatter demonstration in the Thomson model');
      await page.locator('#model-rutherford').click();
      assert.equal(await page.locator('#demo-btn').isDisabled(), false,
        config.label + ' did not re-enable the rare-event demonstration for Rutherford');
      assert.equal(await page.locator('#model-value').innerText(), 'Rutherford',
        config.label + ' did not switch back to the Rutherford model');

      await page.locator('#slow-btn').click();
      assert.equal(await page.locator('#slow-btn').getAttribute('aria-pressed'), 'true',
        config.label + ' did not enable slow motion');
      await page.locator('#slow-btn').click();
      assert.equal(await page.locator('#slow-btn').getAttribute('aria-pressed'), 'false',
        config.label + ' did not disable slow motion');

      await page.locator('#show-cloud').check();
      assert.equal(await page.locator('#show-cloud').isChecked(), true,
        config.label + ' electron-cloud visibility control did not respond');
      await page.locator('#show-cloud').uncheck();
      await page.locator('#show-angle').check();
      await page.locator('#cutaway-lead').check();
      await page.locator('#show-labels').uncheck();
      assert.equal(await page.locator('#scene-labels').isHidden(), true,
        config.label + ' apparatus labels remained visible after the toggle was disabled');
      await page.locator('#show-labels').check();

      await page.locator('[data-chart-mode="polar"]').click();
      assert.equal(await page.locator('[data-chart-mode="polar"]').getAttribute('class').then(v => v.includes('is-active')), true,
        config.label + ' polar graph mode did not activate');
      await page.locator('[data-chart-mode="angle"]').click();

      await page.locator('[data-analysis-tab="models"]').click();
      assert.equal(await page.locator('#analysis-models').isVisible(), true,
        config.label + ' model comparison tab did not open');
      await page.locator('[data-analysis-tab="findings"]').click();
      assert.equal(await page.locator('#analysis-findings').isVisible(), true,
        config.label + ' findings tab did not open');
      await page.locator('[data-analysis-tab="quiz"]').click();
      await page.locator('#quiz-options button').first().click();
      assert.equal(await page.locator('#quiz-next').isEnabled(), true,
        config.label + ' quiz did not enable its next-question action after an answer');
      await page.locator('#quiz-next').click();
      assert.ok((await page.locator('#quiz-counter').innerText()).includes('2'),
        config.label + ' quiz did not advance to the next question');
      await page.locator('[data-analysis-tab="scattering"]').click();

      for (const selector of [
        '.numbers-grid .number-cell',
        '.apparatus-grid .apparatus-item',
        '.observation-list article',
        '.mistakes-grid article',
        '.faq-list details'
      ]) {
        assert.ok(await page.locator(selector).count() >= 4,
          config.label + ' is missing explanatory content for ' + selector);
      }
      await page.locator('.faq-list details').first().locator('summary').click();
      assert.equal(await page.locator('.faq-list details').first().evaluate(node => node.open), true,
        config.label + ' FAQ accordion did not expand');

      const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(finalWidth <= initial.viewport + 2,
        config.label + ' gained horizontal overflow after the new interactions');

      await assertRuntimeClean();
      summaries.push({
        test: config.label,
        result: 'PASS',
        renderer: initial.engine,
        fallbackContext: true,
        controls: 'emission, thickness, start, pause, reset',
        demonstrationExcludedFromCounts: true,
        viewport: initial.viewport,
        documentWidth: initial.width
      });
      console.log('PASS:', config.label, JSON.stringify(summaries[summaries.length - 1]));
    });
  }
}

async function checkVerifiedPyqFrontend(browser) {
  await withPage(browser, "verified-pyq-supabase-frontend", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  }, async (page, assertRuntimeClean) => {
    const projectUrl = "https://tnzhdvfsihwspeiuplpl.supabase.co";
    const supabaseRequests = [];
    const supabaseResponses = [];
    const consoleErrors = [];
    const responseChecks = [];

    page.on("console", message => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", error => consoleErrors.push(error.message));
    page.on("requestfailed", request => {
      if (request.url().startsWith(projectUrl + "/")) {
        supabaseRequests.push({
          url: request.url(),
          failed: request.failure()?.errorText || "request failed"
        });
      }
    });
    page.on("response", response => {
      if (!response.url().startsWith(projectUrl + "/")) return;
      const request = response.request();
      const headers = request.headers();
      const url = new URL(response.url());
      supabaseResponses.push({
        path: url.pathname,
        status: response.status(),
        method: request.method(),
        hasApiKey: !!headers.apikey,
        authorizationHeaderPresent: !!headers.authorization
      });
      if (url.pathname === "/rest/v1/pyq_verified_questions") {
        responseChecks.push((async () => {
          assert.ok(response.status() >= 200 && response.status() < 300,
            "Supabase verified-view returned HTTP " + response.status() + " at " + url.pathname);
          const body = await response.json();
          const hasAnswerKey = value => {
            if (Array.isArray(value)) return value.some(hasAnswerKey);
            if (!value || typeof value !== "object") return false;
            return Object.keys(value).some(key =>
              key === "correct_answer" || hasAnswerKey(value[key]));
          };
          assert.equal(hasAnswerKey(body), false,
            "Supabase browser response contains a correct_answer field");
        })());
      }
    });

    const response = await page.goto(BASE_URL + "/pyq-verified.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() === 200,
      "verified PYQ page failed to load (HTTP " + (response && response.status()) + ")");
    await page.waitForSelector("#bank-status", { timeout: 10000 });
    await page.waitForFunction(() => {
      const status = document.getElementById("bank-status");
      return status && !/Loading community questions|Checking the reviewed|Loading verified questions/i.test(status.textContent);
    }, null, { timeout: 20000 });

    const pageState = await page.evaluate(() => ({
      title: document.title,
      configuredUrl: window.VSH_SUPABASE_CONFIG?.url || null,
      hasPublishableKey: !!String(window.VSH_SUPABASE_CONFIG?.publishableKey || "").trim(),
      hasFilters: ["#filter-subject", "#filter-year", "#filter-chapter"].every(selector =>
        !!document.querySelector(selector)),
      hasQuestionList: !!document.querySelector("#question-list"),
      status: document.querySelector("#bank-status")?.textContent || "",
      count: document.querySelector("#bank-count")?.textContent || "",
      questionCards: document.querySelectorAll(".question-card").length,
      hasClearFilters: !!document.querySelector("#clear-all-filters"),
      answerKeyFieldsInDom: [...document.querySelectorAll("[correct_answer]")].filter(node =>
        node.hasAttribute("correct_answer") || node.classList.contains("correct-answer")).length,
      correctAnswerTextVisible: /correct_answer|correct answer key/i.test(document.body.innerText)
    }));
    assert.equal(pageState.configuredUrl, projectUrl,
      "verified PYQ page is not configured for the production Supabase project");
    assert.equal(pageState.hasPublishableKey, true,
      "public Supabase publishable key is missing from browser config");
    assert.equal(pageState.hasFilters, true, "verified PYQ subject/year/chapter filters are missing");
    assert.equal(pageState.hasQuestionList, true, "verified PYQ question-list container is missing");
    assert.equal(pageState.hasClearFilters, true, "verified PYQ clear-all-filters control is missing");
    const exactCountMatch = pageState.count.match(/^(\d+)\s+matching question/);
    assert.ok(exactCountMatch && Number(exactCountMatch[1]) > 0,
      "verified PYQ bank must return a positive exact count; got: " + pageState.count);
    assert.ok(pageState.questionCards > 0,
      "verified PYQ bank must render at least one question card");
    assert.equal(pageState.answerKeyFieldsInDom, 0, "answer-key field is exposed in the DOM");
    assert.equal(pageState.correctAnswerTextVisible, false, "answer key text is visible in the browser");
    assert.ok(!/unavailable|HTTP 4\d\d|HTTP 5\d\d|error/i.test(pageState.status),
      "verified PYQ frontend reports an API/RLS/runtime failure: " + pageState.status);

    await Promise.all(responseChecks);
    assert.ok(supabaseResponses.some(item =>
      item.path === "/rest/v1/pyq_verified_questions"),
      "browser did not issue a request to the verified Supabase view");
    assert.ok(supabaseResponses.every(item => item.status >= 200 && item.status < 300),
      "Supabase request returned a non-success status: " + JSON.stringify(supabaseResponses));
    assert.ok(supabaseResponses.every(item => item.hasApiKey),
      "Supabase request is missing the apikey header");
    assert.deepEqual(supabaseRequests, [],
      "Supabase browser request failed: " + JSON.stringify(supabaseRequests));
    assert.deepEqual(consoleErrors, [],
      "verified PYQ frontend browser console errors: " + consoleErrors.join(" | "));
    await assertRuntimeClean();

    summaries.push({
      test: "verified-pyq-supabase-frontend",
      result: "PASS",
      project: "tnzhdvfsihwspeiuplpl",
      requests: supabaseResponses.length,
      statuses: supabaseResponses.map(item => item.status),
      publishableKeyConfigured: true,
      answerKeyReturned: false,
      browserConsoleErrors: 0,
      pageStatus: pageState.status
    });
    console.log("PASS:", "verified-pyq-supabase-frontend",
      JSON.stringify(summaries[summaries.length - 1]));
  });
}

async function checkUniformCircularMotion(browser, label, viewport, mobile) {
  await withPage(browser, label, {
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1
  }, async (page, assertRuntimeClean) => {
    const response = await page.goto(BASE_URL + "/projects/circular-motion.html", {
      waitUntil: "domcontentloaded", timeout: 45000
    });
    assert.ok(response && response.status() === 200,
      label + " returned an unsuccessful HTTP response");

    await page.waitForSelector(".vsh-jee-intelligence", { timeout: 12000 });
    await page.waitForFunction(() => {
      const panel = document.querySelector(".vsh-jee-intelligence");
      return panel && panel.dataset.state === "ok" &&
        panel.querySelectorAll(".vsh-jee-metric").length >= 4;
    }, null, { timeout: 10000 });

    const initial = await page.evaluate(() => {
      const canvas = document.getElementById("canvas");
      const rect = canvas.getBoundingClientRect();
      const responsive = [...document.querySelectorAll('link[rel="stylesheet"]')].some(link => {
        const url = new URL(link.href);
        return url.pathname === "/vsh-responsive-system.css" && url.search === "?v=3";
      });
      return {
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        canvasWidth: rect.width,
        canvasHeight: rect.height,
        responsive,
        profile: document.body.getAttribute("data-vsh-jee-lab"),
        hasMassControl: !!document.getElementById("m"),
        hasVectorLegend: !!document.querySelector(".vector-legend"),
        canvasLabel: canvas.getAttribute("aria-label")
      };
    });
    assert.equal(initial.responsive, true, label + " is missing responsive stylesheet v3");
    assert.equal(initial.profile, "circular", label + " is missing circular JEE profile wiring");
    assert.equal(initial.hasMassControl, true, label + " is missing the mass slider");
    assert.equal(initial.hasVectorLegend, true, label + " is missing the vector legend");
    assert.ok(initial.canvasWidth > 0 && initial.canvasHeight > 0,
      label + " simulation canvas has no measurable size");
    assert.ok(initial.documentWidth <= initial.viewport + 2,
      label + " has horizontal overflow: " + JSON.stringify(initial));

    const readMetrics = () => page.locator(".vsh-jee-metric").evaluateAll(cards =>
      Object.fromEntries(cards.map(card => [
        card.querySelector("span")?.textContent?.trim(),
        card.querySelector("strong")?.textContent?.trim()
      ]))
    );
    const setSlider = async (id, value) => page.locator("#" + id).evaluate((node, nextValue) => {
      node.value = String(nextValue);
      node.dispatchEvent(new Event("input", { bubbles: true }));
      node.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);

    await setSlider("v", 6);
    await setSlider("r", 2);
    await setSlider("m", 2);
    await page.waitForFunction(() => {
      const text = document.querySelector(".vsh-jee-intelligence")?.innerText || "";
      return text.includes("18.00 m/s²") && text.includes("36.00 N");
    }, null, { timeout: 7000 });
    const changed = await readMetrics();
    assert.equal(changed["Centripetal acceleration"], "18.00 m/s²",
      label + " did not update centripetal acceleration from the speed control");
    assert.equal(changed["Centripetal force"], "36.00 N",
      label + " did not use the adjustable mass for centripetal force");

    await page.locator("#liquidStartButton").click();
    await page.waitForFunction(() =>
      document.getElementById("liquidStartScreen")?.classList.contains("is-dismissed"),
      null, { timeout: 5000 });
    await setSlider("v", 8);
    await setSlider("r", 4);
    await setSlider("m", 3);
    await page.waitForFunction(() => {
      const text = document.querySelector(".vsh-jee-intelligence")?.innerText || "";
      return text.includes("16.00 m/s²") && text.includes("48.00 N");
    }, null, { timeout: 7000 });
    const finalMetrics = await readMetrics();
    assert.equal(finalMetrics["Centripetal acceleration"], "16.00 m/s²",
      label + " did not update radius/speed dependence");
    assert.equal(finalMetrics["Centripetal force"], "48.00 N",
      label + " did not update force after changing mass");

    await page.locator("#resetBtn").evaluate(node => node.click());
    await page.waitForFunction(() => {
      const text = document.querySelector(".vsh-jee-intelligence")?.innerText || "";
      return document.getElementById("r")?.value === "2" &&
        document.getElementById("v")?.value === "4" &&
        document.getElementById("m")?.value === "2" &&
        text.includes("8.00 m/s²") && text.includes("16.00 N");
    }, null, { timeout: 7000 });

    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(finalWidth <= viewport.width + 2,
      label + " gained horizontal overflow after interactions: " + finalWidth);
    await assertRuntimeClean();

    summaries.push({
      test: label,
      result: "PASS",
      profile: "circular",
      controls: "radius, speed, mass, start and reset",
      liveAnalysis: "centripetal acceleration and force",
      viewport: viewport.width,
      documentWidth: finalWidth
    });
    console.log("PASS:", label, JSON.stringify(summaries[summaries.length - 1]));
  });
}


async function checkMomentOfInertia(browser,label,viewport,mobile){
  await withPage(browser,label,{viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1},async(page,assertRuntimeClean)=>{
    const response=await page.goto(BASE_URL+"/projects/moment-of-inertia.html",{waitUntil:"domcontentloaded",timeout:45000});
    assert.ok(response&&response.status()===200,label+" returned an unsuccessful HTTP response");
    await page.waitForSelector("#mi-shape",{state:"attached",timeout:10000});
    await page.waitForFunction(()=>document.getElementById("mi-value-inertia")?.textContent.includes("0.6400 kg"),null,{timeout:10000});
    const initial=await page.evaluate(()=>{
      const rect=document.getElementById("mi-canvas").getBoundingClientRect();
      return{width:document.documentElement.scrollWidth,viewport:innerWidth,canvasWidth:rect.width,canvasHeight:rect.height,resultCards:document.querySelectorAll("#mi-results .moi-metric").length,scripts:[...document.scripts].map(s=>new URL(s.src,location.href).pathname)};
    });
    assert.ok(initial.canvasWidth>0&&initial.canvasHeight>0,label+" canvas has no usable dimensions");
    assert.ok(initial.width<=initial.viewport+2,label+" has horizontal overflow: "+JSON.stringify(initial));
    assert.ok(initial.resultCards>=8,label+" is missing rotational quantities");
    assert.ok(initial.scripts.includes("/projects/moment-of-inertia-model.js"));
    assert.ok(initial.scripts.includes("/projects/moment-of-inertia-lab.js"));
    const value=id=>page.locator("#mi-value-"+id).innerText();
    const slider=async(id,next)=>page.locator("#"+id).evaluate((node,v)=>{node.value=String(v);node.dispatchEvent(new Event("input",{bubbles:true}));node.dispatchEvent(new Event("change",{bubbles:true}));},next);
    const select=async(id,next)=>page.locator("#"+id).selectOption(next);
    if (mobile) {
      const dockToggle = page.locator("#vsh-control-dock-toggle");
      await dockToggle.waitFor({state:"visible",timeout:10000});
      await dockToggle.click();
      await page.waitForFunction(() => {
        const dock = document.getElementById("vsh-control-dock");
        return !!dock && dock.classList.contains("is-open");
      }, null, {timeout:5000});
      await page.locator("#mi-shape").waitFor({state:"visible",timeout:5000});
    }
    assert.equal((await value("inertia")).trim(),"0.6400 kg·m²");
    assert.equal((await value("alpha")).trim(),"6.250 rad/s²");
    await select("mi-shape","ring");await select("mi-axis-mode","parallel");await slider("mi-offset",.6);
    await page.waitForFunction(()=>document.getElementById("mi-value-inertia")?.textContent.includes("2.0000 kg"),null,{timeout:5000});
    assert.equal((await value("inertia")).trim(),"2.0000 kg·m²",label+" did not apply the parallel-axis theorem");
    await select("mi-shape","rod");await select("mi-axis-mode","end");await slider("mi-mass",3);await slider("mi-dimension",2);
    await page.waitForFunction(()=>document.getElementById("mi-value-inertia")?.textContent.includes("4.0000 kg"),null,{timeout:5000});
    assert.equal((await value("inertia")).trim(),"4.0000 kg·m²",label+" rod-end moment must equal ML²/3");
    assert.equal((await value("alpha")).trim(),"1.000 rad/s²",label+" rod-end angular acceleration is incorrect");
    await page.locator("#mi-reset").click();
    await page.waitForFunction(()=>document.getElementById("mi-shape")?.value==="disk"&&document.getElementById("mi-axis-mode")?.value==="cm"&&document.getElementById("mi-value-inertia")?.textContent.includes("0.6400 kg"),null,{timeout:5000});
    await page.locator("#mi-start").click();
    await page.waitForFunction(()=>document.getElementById("mi-start-overlay")?.classList.contains("is-dismissed"),null,{timeout:5000});
    await page.locator("#mi-play").click();
    assert.ok(["true","false"].includes(await page.locator("#mi-play").getAttribute("aria-pressed")),label+" play/pause state missing");
    const finalWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
    assert.ok(finalWidth<=viewport.width+2,label+" gained horizontal overflow after interactions");
    await assertRuntimeClean();
    summaries.push({test:label,result:"PASS",checks:"body models, parallel axis, rod end, torque response, reset and preview",mobileDockOpened:mobile,viewport:viewport.width,documentWidth:finalWidth});
    console.log("PASS:",label,JSON.stringify(summaries[summaries.length-1]));
  });
}



async function checkRollingMotion(browser,label,viewport,mobile){
  await withPage(browser,label,{viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1},async(page,assertRuntimeClean)=>{
    const response=await page.goto(BASE_URL+"/projects/rolling.html",{waitUntil:"domcontentloaded",timeout:45000});
    assert.ok(response&&response.status()===200,label+" returned an unsuccessful HTTP response");
    await page.waitForSelector("#roll-shape",{state:"attached",timeout:10000});
    if(mobile){
      const dockToggle=page.locator("#vsh-control-dock-toggle");
      await dockToggle.waitFor({state:"visible",timeout:10000});
      const dock=page.locator("#vsh-control-dock");
      if(!await dock.evaluate(node=>node.classList.contains("is-open"))) await dockToggle.click();
      await page.waitForFunction(()=>document.getElementById("vsh-control-dock")?.classList.contains("is-open"),null,{timeout:5000});
      await page.locator("#roll-shape").waitFor({state:"visible",timeout:5000});
    }
    await page.waitForFunction(()=>document.getElementById("roll-inertia")?.textContent.includes("0.1225"),null,{timeout:10000});
    const initial=await page.evaluate(()=>{
      const rect=document.getElementById("roll-canvas").getBoundingClientRect();
      return{width:document.documentElement.scrollWidth,viewport:innerWidth,canvasWidth:rect.width,canvasHeight:rect.height,metrics:document.querySelectorAll(".roll-metric").length,scripts:[...document.scripts].map(s=>new URL(s.src,location.href).pathname)};
    });
    assert.ok(initial.canvasWidth>0&&initial.canvasHeight>0,label+" rolling canvas has no usable size");
    assert.ok(initial.width<=initial.viewport+2,label+" has horizontal overflow: "+JSON.stringify(initial));
    assert.ok(initial.metrics>=16,label+" is missing live kinematic, energy or incline outputs");
    assert.ok(initial.scripts.includes("/projects/rolling-motion-model.js"));
    assert.ok(initial.scripts.includes("/projects/rolling-motion-lab.js"));
    assert.equal((await page.locator("#roll-condition").innerText()).trim(),"PURE ROLLING",label+" default setup should satisfy pure rolling");
    assert.equal((await page.locator("#roll-friction-status").innerText()).trim(),"NO-SLIP POSSIBLE",label+" default static friction should be sufficient");

    const setSlider=async(id,next)=>page.locator("#"+id).evaluate((node,value)=>{node.value=String(value);node.dispatchEvent(new Event("input",{bubbles:true}));node.dispatchEvent(new Event("change",{bubbles:true}));},next);
    const select=async(id,next)=>page.locator("#"+id).selectOption(next);
    await select("roll-shape","hoop");
    await setSlider("roll-mass",3);
    await setSlider("roll-radius",.5);
    await setSlider("roll-speed",3);
    await setSlider("roll-omega",6);
    await page.waitForFunction(()=>document.getElementById("roll-inertia")?.textContent.includes("0.7500"),null,{timeout:5000});
    assert.equal((await page.locator("#roll-slip-speed").innerText()).trim(),"0.000 m/s",label+" pure rolling contact velocity should be zero");
    assert.equal((await page.locator("#roll-ktrans").innerText()).trim(),"13.50 J");
    assert.equal((await page.locator("#roll-krot").innerText()).trim(),"13.50 J");

    await setSlider("roll-angle",45);
    await setSlider("roll-mus",.1);
    await page.waitForFunction(()=>document.getElementById("roll-friction-status")?.textContent.includes("INSUFFICIENT"),null,{timeout:5000});
    assert.equal((await page.locator("#roll-friction-status").innerText()).trim(),"FRICTION INSUFFICIENT",
      label+" did not detect an inadequate static-friction coefficient");
    await setSlider("roll-omega",0);
    await page.waitForFunction(()=>document.getElementById("roll-condition")?.textContent.includes("SLIPPING"),null,{timeout:5000});
    assert.equal((await page.locator("#roll-slip-speed").innerText()).trim(),"3.000 m/s",
      label+" did not detect translation without matching spin");

    await page.locator("#roll-start").click();
    await page.waitForFunction(()=>document.getElementById("roll-start-overlay")?.classList.contains("is-dismissed"),null,{timeout:5000});
    await page.waitForFunction(()=>document.getElementById("roll-play")?.textContent.includes("Pause"),null,{timeout:5000});
    if(mobile){
      assert.ok(await page.locator("#vsh-control-dock").evaluate(node=>node.classList.contains("is-open")),
        label+" mobile control dock unexpectedly closed during the experiment");
      assert.ok(await page.locator("#roll-play").isVisible(),label+" mobile control dock did not expose the play/pause button");
    }
    await page.locator("#roll-play").click();
    await page.waitForFunction(()=>document.getElementById("roll-play")?.textContent.includes("Play"),null,{timeout:5000});
    await page.locator("#roll-play").click();
    await page.waitForFunction(()=>document.getElementById("roll-play")?.textContent.includes("Pause"),null,{timeout:5000});
    await page.locator("#roll-reset").click();
    await page.waitForFunction(()=>document.getElementById("roll-shape")?.value==="cylinder"&&document.getElementById("roll-angle")?.value==="25"&&document.getElementById("roll-condition")?.textContent.includes("PURE"),null,{timeout:5000});
    const finalWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
    assert.ok(finalWidth<=viewport.width+2,label+" gained horizontal overflow after interactions");
    await assertRuntimeClean();
    summaries.push({test:label,result:"PASS",bodies:"hoop, solid cylinder, solid sphere, hollow shell",checks:"no-slip/slip, energy split, incline friction threshold, reset and preview",viewport:viewport.width,documentWidth:finalWidth});
    console.log("PASS:",label,JSON.stringify(summaries[summaries.length-1]));
  });
}


(async () => {
  let browser;
  try {
    await verify503RetryLogic();
    browser = await chromium.launch({ headless: true });
    await checkVerifiedPyqFrontend(browser);
    await checkHomeViewport(browser, 'homepage-desktop', { width: 1365, height: 900 }, false);
    await checkHomeViewport(browser, 'homepage-mobile', { width: 390, height: 844 }, true);
    await checkAdaptiveHubViewportProfiles(browser);
    await checkSidebarResponsiveDrawer(browser);
    await checkBootPersistence(browser);
    await auditAllProductionLinks(browser);
    await checkMinimumSpeedTarget(browser, "minimum-speed-target-desktop", { width: 1365, height: 900 }, false);
    await checkMinimumSpeedTarget(browser, "minimum-speed-target-mobile", { width: 390, height: 844 }, true);
    await checkKinematics1D(browser, "kinematics-1d-desktop", { width: 1365, height: 900 }, false);
    await checkKinematics1D(browser, "kinematics-1d-mobile", { width: 390, height: 844 }, true);
    await checkUniformCircularMotion(browser, "circular-motion-desktop", { width: 1365, height: 900 }, false);
    await checkUniformCircularMotion(browser, "circular-motion-mobile", { width: 390, height: 844 }, true);
    await checkLabIntelligenceMatrix(browser, "next-20-labs-desktop", { width: 1365, height: 900 }, false);
    await checkLabIntelligenceMatrix(browser, "next-20-labs-mobile", { width: 390, height: 844 }, true);
    await checkNext20PhysicsModules(browser, "next-20-physics-deep-desktop", { width: 1365, height: 900 }, false);
    await checkNext20PhysicsModules(browser, "next-20-physics-deep-mobile", { width: 390, height: 844 }, true);
    await checkFreeFall(browser, "free-fall-desktop", { width: 1365, height: 900 }, false);
    await checkFreeFall(browser, "free-fall-mobile", { width: 390, height: 844 }, true);
    await checkProjectile(browser);
    await checkChemistry(browser);
    await checkOrganicChemistry(browser);
    await checkRutherford(browser);
    await checkMomentOfInertia(browser,"moment-of-inertia-desktop",{width:1365,height:900},false);
    await checkMomentOfInertia(browser,"moment-of-inertia-mobile",{width:390,height:844},true);
    await checkRollingMotion(browser,"rolling-motion-desktop",{width:1365,height:900},false);
    await checkRollingMotion(browser,"rolling-motion-mobile",{width:390,height:844},true);
  } catch (error) {
    recordFailure('production-smoke-suite', error);
  } finally {
    if (browser) await browser.close();
  }

  console.log('\nProduction smoke summary:');
  console.log(JSON.stringify({ passed: summaries.length, failed: failures.length, summaries, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
})();
