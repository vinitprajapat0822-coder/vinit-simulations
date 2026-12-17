'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const CATALOG_PATH = path.join(ROOT, 'catalog.js');
let checks = 0;

function check(name, fn) {
  try {
    fn();
    checks++;
    console.log('PASS:', name);
  } catch (error) {
    console.error('FAIL:', name, '-', error.message);
    process.exitCode = 1;
  }
}

function walk(dir, extension, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, extension, found);
    else if (entry.isFile() && full.endsWith(extension)) found.push(full);
  }
  return found;
}

const indexHtml = fs.readFileSync(INDEX_PATH, 'utf8');
const catalogSource = fs.readFileSync(CATALOG_PATH, 'utf8');
const catalogContext = {};
vm.runInNewContext(
  catalogSource + '\n;globalThis.__VSH_CATALOG__ = CATALOG;',
  catalogContext,
  { filename: 'catalog.js', timeout: 3000 }
);
const catalog = catalogContext.__VSH_CATALOG__;

check('catalog exports a non-empty array', () => {
  assert.ok(Array.isArray(catalog));
  assert.ok(catalog.length > 0);
});

check('catalog and category data are explicitly exported for browser controllers', () => {
  const browserContext = { window: {} };
  vm.runInNewContext(
    catalogSource + '\n;globalThis.__catalog = CATALOG; globalThis.__categories = CATEGORIES;',
    browserContext,
    { filename: 'catalog-browser-export.js', timeout: 3000 }
  );
  assert.strictEqual(browserContext.window.CATALOG, browserContext.__catalog);
  assert.strictEqual(browserContext.window.CATEGORIES, browserContext.__categories);
  assert.ok(browserContext.window.CATALOG.length > 0);
  assert.ok(browserContext.window.CATEGORIES.length > 0);
});

check('catalog IDs are present and unique', () => {
  const ids = catalog.map(item => item && item.id);
  assert.ok(ids.every(id => typeof id === 'string' && id.trim()));
  assert.equal(new Set(ids).size, ids.length, 'duplicate catalog IDs detected');
});

check('catalog statuses and required metadata are valid', () => {
  for (const item of catalog) {
    assert.ok(item && typeof item.title === 'string' && item.title.trim(), 'missing title');
    assert.ok(typeof item.category === 'string' && item.category.trim(), 'missing category');
    assert.ok(['live', 'coming-soon'].includes(item.status), 'invalid status for ' + item.id);
    if (item.status === 'live') {
      assert.ok(typeof item.url === 'string' && item.url.trim(), 'live lab has no URL: ' + item.id);
    }
  }
});

check('every live catalog URL resolves to a local HTML file', () => {
  const liveItems = catalog.filter(item => item.status === 'live');
  assert.ok(liveItems.length > 0);
  for (const item of liveItems) {
    const parsed = new URL(item.url, 'https://vsh.invalid/');
    assert.equal(parsed.origin, 'https://vsh.invalid', 'external URL is not allowed for live lab ' + item.id);
    assert.match(parsed.pathname, /\.html$/i, 'live URL must target an HTML document: ' + item.id);
    const relative = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
    const absolute = path.resolve(ROOT, relative);
    assert.ok(absolute.startsWith(ROOT + path.sep), 'URL escapes repository root: ' + item.url);
    assert.ok(fs.existsSync(absolute) && fs.statSync(absolute).isFile(), 'missing live page: ' + item.url);
  }
});

check('catalog contains both Physics and Chemistry live labs', () => {
  const live = catalog.filter(item => item.status === 'live');
  assert.ok(live.some(item => !String(item.category).startsWith('chem-')));
  assert.ok(live.some(item => String(item.category).startsWith('chem-')));
});

check('homepage local script and stylesheet references exist', () => {
  const refs = [];
  for (const match of indexHtml.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    refs.push(match[1]);
  }
  for (const match of indexHtml.matchAll(/<link\b[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi)) {
    refs.push(match[1]);
  }

  for (const ref of refs) {
    if (/^(?:[a-z]+:)?\/\//i.test(ref) || /^(?:data:|javascript:|mailto:|tel:|#)/i.test(ref)) continue;
    const parsed = new URL(ref, 'https://vsh.invalid/');
    if (parsed.origin !== 'https://vsh.invalid') continue;
    const relative = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
    const absolute = path.resolve(ROOT, relative);
    assert.ok(absolute.startsWith(ROOT + path.sep), 'asset path escapes repository root: ' + ref);
    assert.ok(fs.existsSync(absolute), 'missing homepage asset: ' + ref);
  }
});

check('homepage premium status badge is integrated with isolated local assets', () => {
  assert.match(indexHtml, /components\/premium-ui\/status-badge\.css\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/status-badge\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/home-integration\.js\?v=2/);
  assert.match(indexHtml, /data-pui-status-badge[^>]*data-state=[\"']ready[\"'][^>]*>Saved locally/);
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/status-badge.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/status-badge.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/home-integration.js')));
  assert.doesNotMatch(indexHtml, /components\/premium-ui\/premium-ui\.css/,
    'do not import the un-namespaced global component stylesheet on the homepage');
});

check('all eight Premium UI components are integrated into the intended VSH surfaces', () => {
  assert.match(indexHtml, /components\/premium-ui\/home-components\.css\?v=2/);
  assert.match(indexHtml, /components\/premium-ui\/focus-glow-input\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/glass-simulation-card\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/magnetic-glow-button\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/thinking-state\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/success-state-button\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/hold-to-confirm-button\.js\?v=1/);
  assert.match(indexHtml, /components\/premium-ui\/index\.js\?v=1/);
  assert.match(indexHtml, /id="search"[^>]*type="search"/);
  assert.match(indexHtml, /id="experience-deck"/);
  assert.match(indexHtml, /id="experience-stage"/);
  assert.match(indexHtml, /hub-experiences\.css\?v=23/);
  assert.match(indexHtml, /hub-experiences\.js\?v=45/);
  assert.match(indexHtml, /id="ambient-reset-defaults"[^>]*aria-describedby="ambient-reset-help"/);
  assert.match(indexHtml, /class="dashboard-card mastery-card"/);
  assert.match(indexHtml, /id="daily-quiz-options"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/home-components.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/home-integration.js')));
});

check('Saved Labs removal uses split confirmation and existing magnetic feedback', () => {
  const scriptPath = path.join(ROOT, 'components/premium-ui/vsh-microinteractions.js');
  const stylePath = path.join(ROOT, 'components/premium-ui/vsh-microinteractions.css');
  const script = fs.readFileSync(scriptPath, 'utf8');
  const styles = fs.readFileSync(stylePath, 'utf8');

  assert.ok(indexHtml.includes('components/premium-ui/vsh-microinteractions.css?v=1'));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-microinteractions.js?v=1'));
  assert.ok(indexHtml.indexOf('vsh-app-shell.js') < indexHtml.indexOf('vsh-microinteractions.js'),
    'microinteractions must initialize after the VSH app shell');
  assert.ok(script.includes('new UI.MagneticGlowButton'));
  assert.ok(script.includes('data-vsh-remove-saved'));
  assert.ok(script.includes('data-vsh-split-cancel'));
  assert.ok(script.includes('__vshSplitApproved'));
  assert.ok(script.includes('stopImmediatePropagation'));
  assert.ok(styles.includes('.vsh-split-confirm'));
  assert.ok(styles.includes('prefers-reduced-motion'));
  assert.ok(fs.existsSync(scriptPath));
  assert.ok(fs.existsSync(stylePath));
});

check('Projectile Motion uses the Premium UI slider and startup thinking integrations', () => {
  const projectile = fs.readFileSync(path.join(ROOT, 'projects/projectile.html'), 'utf8');
  assert.match(projectile, /lab-components\.css\?v=1/);
  assert.match(projectile, /advanced-parameter-slider\.js\?v=1/);
  assert.match(projectile, /lab-integration\.js\?v=1/);
  assert.equal((projectile.match(/data-pui-slider/g) || []).length, 5);
  assert.match(projectile, /id="simulation-thinking-state"/);
  assert.match(projectile, /vsh-simulation-ready/);
  assert.match(projectile, /core\/ProjectileModel\.js\?v=1/);
  assert.match(projectile, /id="u" min="0" max="1000"/);
  assert.match(projectile, /id="air-resistance"/);
  assert.match(projectile, /id="view-3d"/);
  assert.match(projectile, /id="time-scrubber"/);
  assert.match(projectile, /id="graph-canvas"/);
  assert.match(projectile, /id="custom-object-controls"/);
  assert.match(projectile, /id="target-solver"/);
  assert.match(projectile, /id="solve-target"/);
  assert.match(projectile, /ProjectilePhysics\.minimumSpeedToTarget/);
  assert.match(projectile, /ProjectilePhysics\.launchAnglesToTarget/);
  assert.equal((projectile.match(/id="motionInsight"/g) || []).length, 1);
  assert.equal((projectile.match(/id="res"/g) || []).length, 1);
  assert.ok(fs.existsSync(path.join(ROOT, 'core/ProjectileModel.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'tests/projectile-model.test.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/lab-components.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/lab-integration.js')));
});

check('hold confirmation is required for ambient reset and success feedback preserves child nodes', () => {
  const ambientSource = fs.readFileSync(path.join(ROOT, 'vsh-ambient-engine.js'), 'utf8');
  const holdSource = fs.readFileSync(path.join(ROOT, 'components/premium-ui/hold-to-confirm-button.js'), 'utf8');
  const successSource = fs.readFileSync(path.join(ROOT, 'components/premium-ui/success-state-button.js'), 'utf8');
  assert.match(ambientSource, /resetButton\.addEventListener\("holdconfirm"/);
  assert.doesNotMatch(ambientSource, /resetButton\.addEventListener\("click"/);
  assert.match(holdSource, /stopImmediatePropagation/);
  assert.match(holdSource, /dispatchEvent\(new global\.CustomEvent\("holdconfirm"/);
  assert.match(successSource, /originalChildren/);
  assert.match(successSource, /replaceChildren/);
  assert.doesNotMatch(successSource, /element\.innerHTML\s*=/);
});

check('homepage IDs are unique', () => {
  const ids = [...indexHtml.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual([...new Set(duplicates)], []);
});

check('Physics and Chemistry subject controls are present', () => {
  assert.match(indexHtml, /data-subject=["']physics["']/);
  assert.match(indexHtml, /data-subject=["']chemistry["']/);
  assert.match(indexHtml, /vsh-subject-change/);
});

check('all four interface themes and appearance events are wired', () => {
  for (const theme of ['control-room', 'constellation', 'holographic', 'terminal']) {
    assert.ok(indexHtml.includes('value="' + theme + '"'), 'missing theme: ' + theme);
  }
  assert.ok(indexHtml.includes('vsh-theme-change'));
  assert.ok(indexHtml.includes('vsh-ambient-change'));
  assert.ok(indexHtml.includes('vsh-performance-change'));
});

check('favorites and recent storage guards remain in place', () => {
  const source = fs.readFileSync(path.join(ROOT, 'hub-features.js'), 'utf8');
  assert.match(source, /function loadArray\(key\)/);
  assert.match(source, /if \(!Array\.isArray\(value\)\) return \[\];/);
  assert.match(source, /typeof entry\.id === "string" && typeof entry\.url === "string"/);
  assert.match(source, /new Set\(visited\.filter/);
  assert.match(source, /window\.addEventListener\("storage"/);
});

check('progress uses validated completion records and cross-tab updates', () => {
  const source = fs.readFileSync(path.join(ROOT, 'vsh-progress.js'), 'utf8');
  assert.match(source, /function readArray\(key\)/);
  assert.match(source, /Array\.isArray\(parsed\)/);
  assert.match(source, /COMPLETED_KEY/);
  assert.match(source, /window\.addEventListener\("storage"/);
});

check('all repository JavaScript files pass Node syntax parsing', () => {
  const files = walk(ROOT, '.js');
  assert.ok(files.length > 0);
  const failures = [];
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      cwd: ROOT,
      input: fs.readFileSync(file, 'utf8'),
      encoding: 'utf8'
    });
    if (result.status !== 0) {
      failures.push(path.relative(ROOT, file) + ': ' + (result.stderr || result.stdout).trim());
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

check('all HTML inline JavaScript passes syntax parsing', () => {
  const failures = [];
  const htmlFiles = walk(ROOT, '.html');
  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, 'utf8');
    let index = 0;
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      const attributes = match[1];
      const source = match[2].trim();
      if (!source || /\bsrc\s*=/.test(attributes)) continue;
      const type = (attributes.match(/\btype=["']([^"']+)["']/i) || [])[1] || 'text/javascript';
      if (!/(?:java|ecma)script|module/i.test(type)) continue;
      index++;
      const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
        cwd: ROOT,
        input: source,
        encoding: 'utf8'
      });
      if (result.status !== 0) {
        failures.push(path.relative(ROOT, htmlFile) + ' inline script ' + index + ': ' + (result.stderr || result.stdout).trim());
      }
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});


check('VSH V2.1 app shell assets and safe-area viewport are integrated once', () => {
  assert.ok(indexHtml.includes('viewport-fit=cover'));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-app-shell.css?v=12'));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-app-shell.js?v=19'));
  assert.ok(indexHtml.includes('vsh-learn.css?v=1'));
  assert.ok(indexHtml.includes('vsh-learn.js?v=1'));
  assert.ok(indexHtml.indexOf('src="vsh-learn.js?v=1"') < indexHtml.indexOf('src="components/premium-ui/vsh-app-shell.js?v=19"'), 'Learn runtime must load before the app shell');
  assert.equal((indexHtml.match(/id="search"/g) || []).length, 1, 'global catalog search must remain a single input');
  assert.ok(indexHtml.includes('aria-controls="vsh-sidebar"'));
  assert.ok(!indexHtml.includes('vsh-mobile-menu-v2'), 'legacy mobile menu controller must not remain active');
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js')));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-liquid-physics.js?v=1'));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/vsh-liquid-physics.js')));
});

check('VSH V2.1 default UI exposes the Learning Dashboard and six workspace destinations', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  const shellCss = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css'), 'utf8');
  assert.doesNotMatch(indexHtml, /data-vsh-default-view=/,
    'homepage must not configure an automatically opened workspace');
  assert.ok(shell.includes('if (requestedView) openView(requestedView);'),
    'only an explicit workspace hash may auto-open a route');
  assert.doesNotMatch(shell, /requestedView\s*\|\|\s*body\.getAttribute\("data-vsh-default-view"\)/,
    'app shell must not fall back to the Learning Dashboard on initial homepage entry');
  assert.match(indexHtml, /data-vsh-workspace="physics"/);
  for (const destination of ['dashboard', 'physics', 'chemistry', 'math', 'practice', 'profile', 'settings']) {
    assert.ok(shell.includes('data-vsh-view="' + destination + '"'), 'missing workspace route: ' + destination);
  }
  assert.ok(!shell.includes('data-vsh-classic-view'));
  assert.ok(!shell.includes('Classic View · Full Catalog'));
  assert.ok(shell.includes('function updateSidebarActive(key)'));
  assert.ok(shell.includes('var search = element("input", "vsh-settings-search")'));
  assert.ok(shell.includes('event.key === "/"'));
  assert.ok(shell.includes('event.code === "Slash"'));
  assert.ok(shell.includes('window.addEventListener("keydown"'));
  assert.ok(shell.includes('if (document.querySelector(".vsh-intro-overlay")) return;'),
    'app-shell Escape must yield while the V-AI intro is mounted');
  assert.ok(shell.includes('var sidebarVisible = !!(sidebar && window.getComputedStyle(sidebar).visibility === "visible")'));
  assert.ok(!shell.includes('sidebar.focus({ preventScroll: true })'));
  assert.doesNotMatch(shell, /showClassicView/);
  assert.ok(shell.includes('document.activeElement === active'), 'delayed view focus must not override user focus');
  assert.ok(shellCss.includes('body.vsh-shell-pinned > main'));
  assert.ok(shell.includes('body.classList.remove("vsh-shell-pinned")'), 'sidebar must not start permanently docked');
  assert.ok(shell.includes('vsh-sidebar-launcher'), 'mobile three-dot launcher is missing');
  assert.ok(shell.includes('THEME CATALOG'), 'four-theme sidebar catalog is missing');
  assert.ok(shell.includes('sidebarGrip.addEventListener("pointermove"'), 'mobile sidebar drag-resize handler is missing');
  assert.ok(shellCss.includes('overflow-y: auto'), 'sidebar vertical scrolling is missing');
  assert.ok(shellCss.includes('body.vsh-view-open > main'), 'legacy landing surface must be hidden beneath active workspaces');
  assert.ok(shellCss.includes('Cormorant Garamond'));
  assert.ok(shellCss.includes('Playfair Display'));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-app-shell.css?v=12'));
  assert.ok(indexHtml.includes('components/premium-ui/vsh-app-shell.js?v=19'));
  assert.ok(indexHtml.includes('Cormorant+Garamond'));
  assert.ok(indexHtml.includes('Playfair+Display'));
});



check('VSH V2.1 navigation exposes full-screen workspace destinations', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  for (const destination of ['dashboard', 'physics', 'chemistry', 'math', 'settings', 'practice', 'profile']) {
    assert.ok(shell.includes('data-vsh-view="' + destination + '"'), 'missing sidebar destination: ' + destination);
  }
  assert.ok(shell.includes('aria-modal'));
  assert.ok(shell.includes('setWorkspaceBackgroundInert()'));
  assert.ok(shell.includes('setModalBackgroundInert()'));
  assert.ok(shell.includes('vsh-view-open'));
  assert.ok(shell.includes('history.pushState'));
});

check('VSH sidebar and subpages preserve the active interactive layer and inert background state', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  assert.ok(shell.includes('function inertSnapshotFor(node)'));
  assert.ok(shell.includes('function restoreInertSnapshot(snapshot)'));
  assert.ok(shell.includes('var lockBackground = viewIsOpen || sidebarIsOpen;'));
  assert.ok(shell.includes('activeLayers.indexOf(node) < 0'));
  assert.ok(shell.includes('document.querySelector("body > main")'));
  assert.ok(shell.includes('node.setAttribute("inert", "")'));
  assert.ok(shell.includes('node.setAttribute("aria-hidden", "true")'));
  assert.ok(shell.includes('if (node === workspaceMain && viewIsOpen) shouldInert = true'));
  assert.ok(shell.includes('snapshot.node.removeAttribute("inert")'));
  assert.ok(shell.includes('snapshot.node.removeAttribute("aria-hidden")'));
  assert.ok(shell.includes('sidebarBackdrop.addEventListener("click"'));
  assert.ok(shell.includes('focusable'));
});

check('global search remains in the header with liquid pill and mobile camera-safe layout', () => {
  const shellCss = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css'), 'utf8');
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  assert.ok(shell.includes('slot.appendChild(searchRow)'));
  assert.ok(shellCss.includes('border-radius: 999px !important'));
  assert.ok(shellCss.includes('vsh-liquid-search-flow'));
  assert.ok(shellCss.includes('env(safe-area-inset-top'));
  assert.ok(shellCss.includes('flex: 0 0 50%'));
  assert.ok(shellCss.includes('is-scroll-hidden'));
  assert.ok(shell.includes('data-vsh-suggestion'));
  assert.ok(!shell.includes('sidebar.focus({ preventScroll: true })'));
  assert.doesNotMatch(shell, /showClassicView/);
  assert.ok(shell.includes('document.activeElement === active'), 'delayed view focus must not override user focus');
  assert.ok(shell.includes('event.key === "/"'));
  assert.ok(shell.includes('event.code === "Slash"'));
  assert.ok(shell.includes('window.addEventListener("keydown"'));
  assert.ok(shell.includes('var sidebarVisible = !!(sidebar && window.getComputedStyle(sidebar).visibility === "visible")'));
  assert.ok(shell.includes('vsh-settings-search'));
  assert.doesNotMatch(shell, /menuSearch\.focus\(/);
});

check('all four visual themes power the primary lab catalogue and legacy browse block is hidden', () => {
  const experienceCss = fs.readFileSync(path.join(ROOT, 'hub-experiences.css'), 'utf8');
  const experienceJs = fs.readFileSync(path.join(ROOT, 'hub-experiences.js'), 'utf8');
  const features = fs.readFileSync(path.join(ROOT, 'hub-features.js'), 'utf8');
  assert.ok(indexHtml.includes('id="project-grid"'), 'legacy data engine must remain mounted');
  assert.ok(indexHtml.includes('id="experience-deck"') && indexHtml.includes('id="experience-stage"'));
  for (const renderer of ['controlRoom()', 'constellation()', 'terminal()', 'holographic()']) {
    assert.ok(experienceJs.includes(renderer), 'missing theme renderer: ' + renderer);
  }
  assert.ok(experienceJs.includes('searchInput.addEventListener("input"'));
  assert.ok(experienceJs.includes('localStorage.getItem("vsh-favorites-v1")'), 'Theme catalog must share the app-shell Favorites store');
  assert.ok(experienceCss.includes('#simulations > #filters'));
  assert.ok(experienceCss.includes('#simulations > #project-grid'));
  assert.ok(features.includes('allLiveCount'), 'Live Now counter must use the global catalog count');
});

check('liquid glass interactions use a damped spring model for touch and keyboard input', () => {
  const liquid = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-liquid-physics.js'), 'utf8');
  const shellCss = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css'), 'utf8');
  assert.ok(liquid.includes('data-liquid-physics'));
  assert.ok(liquid.includes('positionStiffness'));
  assert.ok(liquid.includes('positionDamping'));
  assert.ok(liquid.includes('requestAnimationFrame'));
  assert.ok(liquid.includes('prefers-reduced-motion'));
  assert.ok(shellCss.includes('.subject-seg .subject-pill::after'));
  assert.ok(shellCss.includes('.catalog-search-control::after'));
  assert.ok(shellCss.includes('var(--lg-accent'));
});

check('Physics and Chemistry have four subject-aware visual palettes', () => {
  const shellCss = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css'), 'utf8');
  for (const theme of ['holographic', 'control-room', 'constellation', 'terminal']) {
    assert.ok(shellCss.includes('body[data-subject="physics"][data-theme="' + theme + '"]'));
    assert.ok(shellCss.includes('body[data-subject="chemistry"][data-theme="' + theme + '"]'));
  }
  assert.ok(shellCss.includes('--lg-accent: #2dd4bf'));
  assert.ok(shellCss.includes('--lg-accent: #0f9d8a'));
  assert.ok(shellCss.includes('--lg-accent: #34d399'));
  assert.ok(shellCss.includes('--lg-accent: #84cc16'));
  assert.ok(shellCss.includes('prefers-reduced-motion'));
});

check('Saved Labs and Local Profile are explicitly device-local', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  assert.ok(shell.includes('vsh-favorites-v1'));
  assert.ok(shell.includes('vsh-recent-activity-v1'));
  assert.ok(shell.includes('vsh-local-profile-v1'));
  assert.ok(shell.includes('vsh-local-profile-avatar-v1'));
  assert.ok(shell.includes('initialsFromName'));
  assert.ok(shell.includes('canvas.toDataURL("image/webp", 0.78)'));
  assert.ok(shell.includes('data-vsh-view="settings"'));
  assert.ok(shell.includes('renderUnifiedSettings'));
  assert.ok(shell.includes('This is not a sign-in or cloud account'));
  assert.ok(shell.includes('data-vsh-save-lab'));
  assert.ok(shell.includes('renderSavedLabs'));
});

check('duplicate Hero mastery injection is removed while completion and streak storage remain', () => {
  const source = fs.readFileSync(path.join(ROOT, 'vsh-progress.js'), 'utf8');
  assert.ok(!source.includes('ensureMasteryCard'));
  assert.ok(source.includes('vsh-mastery-completed-v1'));
  assert.ok(source.includes('vsh-daily-streak-v1'));
  assert.ok(source.includes('updateDailyStreak()'));
  assert.ok(indexHtml.includes('class="dashboard-card mastery-card"'));
});

check('PYQ bank and mobile-first practice module retain per-question subjects', () => {
  const bank = fs.readFileSync(path.join(ROOT, 'vsh-pyq-bank.js'), 'utf8');
  const module = fs.readFileSync(path.join(ROOT, 'vsh-pyq-practice.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'vsh-pyq-practice.css'), 'utf8');
  const social = fs.readFileSync(path.join(ROOT, 'vsh-pyq-social.js'), 'utf8');
  const serviceWorker = fs.readFileSync(path.join(ROOT, 'vsh-pyq-sw.js'), 'utf8');
  assert.ok(indexHtml.includes('vsh-pyq-config.js?v=2'));
  assert.ok(indexHtml.includes('vsh-pyq-practice.js?v=11'));
  assert.ok(indexHtml.includes('vsh-pyq-practice.css?v=5'));
  assert.ok(indexHtml.includes('vsh-pyq-social.js?v=3'));
  assert.ok(indexHtml.includes('vsh-pyq-social.css?v=2'));
  assert.ok(indexHtml.includes('vsh-pyq-config.js?v=2'));
  assert.match(social, /pyq_verified_questions/);
  assert.match(social, /check_pyq_answer/);
  assert.match(social, /report_pyq_issue/);
  assert.match(module, /multiple-mcq/);
  assert.match(module, /checkPublishedAnswer/);
  assert.match(module, /reportPublishedIssue/);
  assert.match(serviceWorker, /vsh-pyq-core-v40/);
  assert.ok(serviceWorker.includes('"./components/premium-ui/vsh-app-shell.js?v=19"'));
  assert.ok(serviceWorker.includes('"/components/premium-ui/vsh-app-shell.js"'));
  assert.match(serviceWorker, /NETWORK_FIRST_ASSETS/);
  assert.match(serviceWorker, /cache: "no-store"/);
  assert.match(bank, /p26a2q28/);
  assert.match(bank, /p25j23-com-disc/);
  assert.match(bank, /p24j31q33-kinematics/);
  assert.match(bank, /question\.subject = question\.subject \|\| "Physics"/);
  assert.match(bank, /nta-jm26-02apr-s1-math-q1/);
  assert.ok((bank.match(/"id":"p/g) || []).length >= 20, 'expected at least 20 stable Physics question IDs');
  assert.doesNotMatch(bank, /<img|data:image|https?:\/\/[^\s"']+\.(?:png|jpe?g|webp)/i);
  assert.match(module, /questionPool/);
  assert.match(module, /Math\.random/);
  assert.match(module, /Multi-conceptual/);
  assert.match(module, /vsh-pyq-practiced-v1/);
  assert.match(module, /state\.mode === "practice"/);
  assert.match(module, /state\.mode === "test"/);
  assert.match(styles, /@media\(max-width:680px\)/);
});

check('Minimum Speed to Hit a Target lab uses its dedicated stable model and responsive interface', () => {
  const targetPage = fs.readFileSync(path.join(ROOT, 'projects/min-speed-target.html'), 'utf8');
  const targetScript = fs.readFileSync(path.join(ROOT, 'projects/min-speed-target.js'), 'utf8');
  const targetCss = fs.readFileSync(path.join(ROOT, 'projects/min-speed-target.css'), 'utf8');
  const targetModel = fs.readFileSync(path.join(ROOT, 'core/TargetMotionModel.js'), 'utf8');
  assert.ok(targetPage.includes('core/TargetMotionModel.js'));
  assert.ok(targetPage.includes('min-speed-target.js?v=1'));
  assert.ok(targetPage.includes('min-speed-target.css?v=1'));
  assert.ok(targetPage.includes('id="target-canvas"'));
  assert.ok(targetPage.includes('id="target-y-number"'));
  assert.ok(targetPage.includes('id="gravity-preset"'));
  assert.ok(targetPage.includes('data-chart-mode="height-time"'));
  assert.ok(targetScript.includes('window.VSHMinSpeedTarget'));
  assert.ok(targetScript.indexOf('let engine = null;') < targetScript.indexOf('new CanvasManager('),
    'simulation state must be initialized before the synchronous canvas resize callback');
  assert.ok(targetScript.includes('data-chart-mode'));
  assert.ok(targetScript.includes('prefers-reduced-motion') === false || targetCss.includes('prefers-reduced-motion'));
  assert.ok(targetCss.includes('@media (max-width: 680px)'));
  assert.ok(targetModel.includes('const q = (x + root) / 2'));
  assert.ok(targetModel.includes('const heightTerm = y >= 0'));
  assert.ok(targetModel.includes('solutionCount'));
});


check('1D Motion Graphs lab loads shared engines before its application and exposes JEE motion analysis', () => {
  const page = fs.readFileSync(path.join(ROOT, 'projects/kinematics-1d.html'), 'utf8');
  const script = fs.readFileSync(path.join(ROOT, 'projects/kinematics-1d.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'projects/kinematics-1d.css'), 'utf8');
  const model = fs.readFileSync(path.join(ROOT, 'core/Kinematics1DModel.js'), 'utf8');
  const modelScript = page.indexOf('../core/Kinematics1DModel.js?v=1');
  const canvasScript = page.indexOf('../core/CanvasManager.js');
  const engineScript = page.indexOf('../core/SimulationEngine.js');
  const appScript = page.indexOf('kinematics-1d.js?v=1');
  assert.ok(modelScript >= 0 && modelScript < canvasScript && canvasScript < engineScript && engineScript < appScript,
    'the model, CanvasManager and SimulationEngine must load before the 1D lab app');
  for (const id of ['motionTrack', 'graphPosition', 'graphVelocity', 'graphAcceleration',
    'timeScrubber', 'presetSelect', 'solver-target-position', 'solve-position-btn',
    'rDistance', 'motionInsight']) {
    assert.ok(page.includes('id="' + id + '"'), 'missing 1D motion lab element: ' + id);
  }
  assert.ok(script.includes('window.VSHKinematics1D'));
  assert.ok(script.includes('Motion.timesAtPosition'));
  assert.ok(script.includes('state.distance'));
  assert.ok(script.includes('new CanvasManager'));
  assert.ok(script.includes('new SimulationEngine'));
  assert.ok(model.includes('function distanceTravelled'));
  assert.ok(model.includes('function timesAtPosition'));
  assert.ok(styles.includes('@media(max-width:600px)'));
  assert.ok(styles.includes('prefers-reduced-motion'));
  assert.ok(fs.existsSync(path.join(ROOT, 'tests/kinematics-1d.test.js')));
});


check('VSH mobile sidebar handle is safe-area anchored at the top-left and the drawer supports viewport-based resizing', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'components/premium-ui/vsh-app-shell.css'), 'utf8');
  assert.ok(shell.includes('sidebarLauncher.innerHTML = \'<span aria-hidden="true"></span><span aria-hidden="true"></span>\';'));
  assert.ok(shell.includes('sidebarGrip.addEventListener("pointermove"'));
  assert.ok(shell.includes('--vsh-sidebar-height'));
  assert.ok(shell.includes('toFixed(2) + "dvh"'));
  assert.ok(styles.includes('top: max(8px, calc(env(safe-area-inset-top, 0px) + 8px))'));
  assert.ok(styles.includes('left: max(0px, env(safe-area-inset-left, 0px))'));
  assert.ok(styles.includes('width: clamp(30px, 8vw, 38px)'));
  assert.ok(styles.includes('height: var(--vsh-sidebar-height, min(68dvh, 620px))'));
  assert.ok(styles.includes('width: min(100vw, 560px) !important'));
  assert.ok(styles.includes('prefers-reduced-motion'));
});

check('Free Fall lab loads the dedicated stable model before its shared engines and exposes synchronized JEE analysis', () => {
  const page = fs.readFileSync(path.join(ROOT, 'projects/free-fall.html'), 'utf8');
  const script = fs.readFileSync(path.join(ROOT, 'projects/free-fall.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'projects/free-fall.css'), 'utf8');
  const model = fs.readFileSync(path.join(ROOT, 'core/FreeFallModel.js'), 'utf8');
  const modelScript = page.indexOf('../core/FreeFallModel.js?v=1');
  const canvasScript = page.indexOf('../core/CanvasManager.js');
  const engineScript = page.indexOf('../core/SimulationEngine.js');
  const appScript = page.indexOf('free-fall.js?v=1');
  assert.ok(modelScript >= 0 && modelScript < canvasScript && canvasScript < engineScript && engineScript < appScript,
    'free-fall model and shared engines must load before the lab runtime');
  for (const id of ['ff-scene', 'ff-height-graph', 'ff-velocity-graph', 'ff-acceleration-graph',
    'ff-scrubber', 'ff-gravity-preset', 'ff-target-height', 'ff-solve', 'ff-distance',
    'ff-total-energy', 'ff-start']) {
    assert.ok(page.includes('id="' + id + '"'), 'missing free-fall interface element: ' + id);
  }
  assert.ok(page.includes('no air resistance'));
  assert.ok(script.includes('window.VSHFreeFall'));
  assert.ok(script.includes('Fall.timesAtHeight'));
  assert.ok(script.includes('state.mechanicalSpecific'));
  assert.ok(script.includes('new CanvasManager'));
  assert.ok(script.includes('new SimulationEngine'));
  assert.ok(model.includes('(2 * p.h) / (root - p.u)'));
  assert.ok(model.includes('function timesAtHeight'));
  assert.ok(model.includes('mechanicalSpecific'));
  assert.ok(styles.includes('@media(max-width:680px)'));
  assert.ok(styles.includes('prefers-reduced-motion'));
  assert.ok(fs.existsSync(path.join(ROOT, 'tests/free-fall.test.js')));
});

check('The next 20 Physics labs are wired to their individual live JEE analysis profiles', () => {
  const labs = [
    ['relative-motion.html', 'relative'], ['vectors-2d.html', 'vectors'],
    ['uniform-accel.html', 'uniform'], ['projectile-3d.html', 'projectile3d'],
    ['motion-on-incline.html', 'incline'], ['3d-incline.html', 'incline3d'],
    ['circular-motion-intro.html', 'circular'], ['position-time.html', 'position'],
    ['velocity-time.html', 'velocity'], ['river-boat.html', 'river'],
    ['projectile-air.html', 'air'], ['multi-stage.html', 'multi'],
    ['newtons-laws.html', 'newton'], ['friction-lab.html', 'friction'],
    ['inclined-plane-force.html', 'inclineforce'], ['atwood.html', 'atwood'],
    ['spring-force.html', 'spring'], ['tension-systems.html', 'tension'],
    ['pseudo-force.html', 'pseudo'], ['force-equilibrium.html', 'equilibrium']
  ];
  const ui = fs.readFileSync(path.join(ROOT, 'core/LabIntelligence.js'), 'utf8');
  const model = fs.readFileSync(path.join(ROOT, 'core/LabIntelligenceModel.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'core/lab-intelligence.css'), 'utf8');
  for (const [file, id] of labs) {
    const page = fs.readFileSync(path.join(ROOT, 'projects', file), 'utf8');
    assert.ok(page.includes('data-vsh-jee-lab="' + id + '"'), file + ' has the wrong Lab Intelligence profile');
    const modelVersion = file === "vectors-2d.html" ? "v=2" : "v=1";
    assert.ok(page.includes('../core/LabIntelligenceModel.js?' + modelVersion), file + ' does not load the independent physics calculations');
    const panelVersion = file === "vectors-2d.html" ? "v=2" : "v=1";
    assert.ok(page.includes('../core/LabIntelligence.js?' + panelVersion), file + ' does not load the live JEE analysis panel');
    assert.ok(page.includes('../core/lab-intelligence.css?v=1'), file + ' is missing responsive JEE panel styling');
    if (file === 'projectile-3d.html') {
      assert.ok(page.includes('.wrap{box-sizing:border-box;'), '3D Projectile wrapper must include its padding inside viewport width');
    }
    assert.ok(model.includes(id + ': {'), 'missing independent physics model for ' + id);
    assert.ok(ui.includes(id + ': ['), 'missing UI input mapping for ' + id);
  }
  assert.equal(labs.length, 20);
  assert.ok(styles.includes('@media(max-width:760px)'));
  assert.ok(ui.includes('requestAnimationFrame(update)'));
});

check('The next 20 Physics labs use 20 distinct lab-specific advanced modules, not the shared analysis panel', () => {
  const labs = [
    ['work-energy.html', 'work-energy-advanced.js', 'Work Decomposition & Energy Check'],
    ['potential-energy.html', 'potential-energy-advanced.js', 'Gravitational + Elastic Potential Energy'],
    ['momentum.html', 'momentum-advanced.js', 'Collision Outcome & Energy Loss'],
    ['momentum-2d.html', 'momentum-2d-advanced.js', 'Two-Body Collision Vector Solver'],
    ['impulse.html', 'impulse-advanced.js', 'Pulse Shape Laboratory'],
    ['power.html', 'power-advanced.js', 'Output, Input & Losses'],
    ['energy-conservation.html', 'energy-conservation-advanced.js', 'Energy Transfer at Any Height'],
    ['rocket-momentum.html', 'rocket-momentum-advanced.js', 'Burn Duration & Mass-Ratio Analysis'],
    ['shm.html', 'shm-advanced.js', 'Oscillator State Explorer'],
    ['pendulum.html', 'pendulum-advanced.js', 'Small-Angle vs Exact Pendulum Period'],
    ['3d-pendulum.html', '3d-pendulum-advanced.js', 'Finite-Amplitude Bob Diagnostics'],
    ['wave-on-string.html', 'wave-on-string-advanced.js', 'Wave Speed, Wavelength & Power Flow'],
    ['superposition.html', 'superposition-advanced.js', 'Resultant Amplitude & Interference Map'],
    ['standing-waves.html', 'standing-waves-advanced.js', 'Node, Antinode & Mode-Spacing Mapper'],
    ['beats.html', 'beats-advanced.js', 'Beat Envelope & Listening Window'],
    ['doppler.html', 'doppler-advanced.js', 'Approach / Recede Direction Audit'],
    ['sound-waves.html', 'sound-waves-advanced.js', 'Wavelength, Period & Sound-Level Explorer'],
    ['resonance.html', 'resonance-advanced.js', 'Damped Resonance Response'],
    ['organ-pipe.html', 'organ-pipe-advanced.js', 'Effective Length & Harmonic Spectrum'],
    ['string-harmonics.html', 'string-harmonics-advanced.js', 'Harmonic Spectrum & String Tuning']
  ];
  const uniqueSources = new Set();
  for (const [file, moduleFile, heading] of labs) {
    const page = fs.readFileSync(path.join(ROOT, 'projects', file), 'utf8');
    const module = fs.readFileSync(path.join(ROOT, 'projects', moduleFile), 'utf8');
    assert.ok(page.includes('next20-labs.css?v=1'), file + ' missing the responsive advanced-lab style');
    assert.ok(page.includes(moduleFile + '?v=1'), file + ' missing its dedicated upgrade module');
    assert.ok(module.includes('next-lab-module'), moduleFile + ' missing its own UI panel');
    assert.ok(module.includes(heading), moduleFile + ' missing its lab-specific feature heading');
    assert.ok(module.includes('nlm-grid'), moduleFile + ' missing live numerical outputs');
    uniqueSources.add(module);
  }
  assert.equal(labs.length, 20);
  assert.equal(uniqueSources.size, 20, 'all 20 source modules must be distinct');
  const css = fs.readFileSync(path.join(ROOT, 'core/next20-labs.css'), 'utf8');
  assert.ok(css.includes('@media(max-width:700px)'));
  assert.ok(css.includes('prefers-reduced-motion'));

  const resonance = fs.readFileSync(path.join(ROOT, 'projects/resonance.html'), 'utf8');
  assert.ok(resonance.includes('(2*z*rr)**2'), "resonance main frequency-response plot must include damping");
  const standing = fs.readFileSync(path.join(ROOT, 'projects/standing-waves.html'), 'utf8');
  const string = fs.readFileSync(path.join(ROOT, 'projects/string-harmonics.html'), 'utf8');
  assert.ok(standing.includes('document.getElementById("sw-mu")'), 'standing-wave core must read adjustable linear density');
  assert.ok(string.includes('document.getElementById("sh-mu")'), 'string-harmonic core must read adjustable linear density');
});
check('Relative Velocity lab uses an individual vector encounter engine and integrated 1D/2D renderer', () => {
  const page = fs.readFileSync(path.join(ROOT, 'projects/relative-motion.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'projects/relative-motion-app.js'), 'utf8');
  const model = fs.readFileSync(path.join(ROOT, 'projects/relative-motion-engine.js'), 'utf8');
  const style = fs.readFileSync(path.join(ROOT, 'projects/relative-motion.css'), 'utf8');
  const unitTest = fs.readFileSync(path.join(ROOT, 'tests/relative-motion.test.js'), 'utf8');
  assert.ok(page.includes('data-vsh-jee-lab="relative"'));
  assert.ok(page.includes('../projects/relative-motion-engine.js?v=1'));
  assert.ok(page.includes('../projects/relative-motion-app.js?v=1'));
  assert.ok(page.includes('../projects/relative-motion.css?v=1'));
  assert.ok(page.indexOf('../projects/relative-motion-engine.js?v=1') < page.indexOf('../projects/relative-motion-app.js?v=1'));
  for (const id of ['rm-mode', 'rm-preset', 'rm-ax', 'rm-avx', 'rm-bx', 'rm-bvx', 'rm-radius', 'rm-canvas', 'rm-separation-graph', 'rm-results', 'rm-play', 'rm-step']) {
    assert.ok(page.includes('id="' + id + '"'), 'missing relative-motion control or output: ' + id);
  }
  assert.ok(model.includes('function analyze(input)'));
  assert.ok(model.includes('timeToCPA'));
  assert.ok(model.includes('contactTime'));
  assert.ok(model.includes('radialSpeed'));
  assert.ok(app.includes('new CanvasManager'));
  assert.ok(app.includes('new SimulationEngine'));
  assert.ok(app.includes('Model.analyze'));
  assert.ok(app.includes('drawGraph'));
  assert.ok(style.includes('@media(max-width:600px)'));
  assert.ok(style.includes('prefers-reduced-motion'));
  for (const phrase of ['head-on motion', 'overtaking motion', 'two-dimensional crossing', 'near-miss geometry', 'equal velocities']) {
    assert.ok(unitTest.toLowerCase().includes(phrase), 'missing relative-motion validation case: ' + phrase);
  }
});
check('2D Vector Lab uses its own component engine, shared rendering engines and regression tests', () => {
  const page = fs.readFileSync(path.join(ROOT, 'projects/vectors-2d.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'projects/vectors-2d-advanced.js'), 'utf8');
  const model = fs.readFileSync(path.join(ROOT, 'core/Vector2DModel.js'), 'utf8');
  const style = fs.readFileSync(path.join(ROOT, 'projects/vectors-2d-advanced.css'), 'utf8');
  const unit = fs.readFileSync(path.join(ROOT, 'tests/vector-2d-model.test.js'), 'utf8');
  assert.ok(page.includes('Vector2DModel.js?v=1'));
  assert.ok(page.includes('vectors-2d-advanced.js?v=1'));
  assert.ok(page.includes('vectors-2d-advanced.css?v=1'));
  assert.ok(page.indexOf('Vector2DModel.js?v=1') < page.indexOf('LabIntelligenceModel.js?v=2'));
  assert.ok(page.indexOf('vectors-2d-advanced.js?v=1') < page.indexOf('LabIntelligence.js?v=2'));
  for (const id of ['v2-ax','v2-ay','v2-bx','v2-by','v2-operation','v2-preset','v2-canvas','v2-results']) {
    assert.ok(app.includes('id="' + id + '"'), 'missing vector control: ' + id);
  }
  assert.ok(app.includes('new CanvasManager'));
  assert.ok(app.includes('new SimulationEngine'));
  assert.ok(app.includes('Model.analyze'));
  assert.ok(model.includes('function projection'));
  assert.ok(model.includes('function angleBetween'));
  assert.ok(style.includes('@media(max-width:600px)'));
  assert.ok(unit.includes('perpendicular vectors'));
});

check('Moment of Inertia Lab uses an isolated axis-aware model and responsive runtime',()=>{
  const page=fs.readFileSync(path.join(ROOT,'projects/moment-of-inertia.html'),'utf8');
  const model=fs.readFileSync(path.join(ROOT,'projects/moment-of-inertia-model.js'),'utf8');
  const app=fs.readFileSync(path.join(ROOT,'projects/moment-of-inertia-lab.js'),'utf8');
  const css=fs.readFileSync(path.join(ROOT,'projects/moment-of-inertia-lab.css'),'utf8');
  const unit=fs.readFileSync(path.join(ROOT,'tests/moment-of-inertia.test.js'),'utf8');
  assert.ok(page.includes('/vsh-responsive-system.css?v=3'));
  assert.ok(page.includes('moment-of-inertia-model.js?v=1'));
  assert.ok(page.includes('moment-of-inertia-lab.js?v=1'));
  assert.ok(page.indexOf('moment-of-inertia-model.js?v=1')<page.indexOf('moment-of-inertia-lab.js?v=1'));
  assert.ok(page.includes('moment-of-inertia-lab.css?v=1'));
  for(const id of ['mi-shape','mi-mass','mi-dimension','mi-axis-mode','mi-offset','mi-torque','mi-omega','mi-canvas','mi-results']){
    assert.ok(page.includes('id="'+id+'"'),'missing Moment of Inertia control/output: '+id);
  }
  for(const relationship of ['mass*dimension*dimension','iCM+shiftAddition','torque/inertia','.5*inertia*omega*omega']){
    assert.ok(model.replace(/\\s/g,'').includes(relationship),'missing analytical relationship: '+relationship);
  }
  assert.ok(app.includes('new CanvasManager'));assert.ok(app.includes('new SimulationEngine'));
  assert.ok(app.includes('prefers-reduced-motion'));assert.ok(app.includes('engine.destroy()'));
  assert.ok(css.includes('@media(max-width:620px)'));assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(unit.includes('parallel-axis theorem'));
});
check('Rolling Motion lab uses an isolated rolling model, energy analysis and static-friction threshold',()=>{
  const page=fs.readFileSync(path.join(ROOT,'projects/rolling.html'),'utf8');
  const model=fs.readFileSync(path.join(ROOT,'projects/rolling-motion-model.js'),'utf8');
  const app=fs.readFileSync(path.join(ROOT,'projects/rolling-motion-lab.js'),'utf8');
  const css=fs.readFileSync(path.join(ROOT,'projects/rolling-motion-lab.css'),'utf8');
  const unit=fs.readFileSync(path.join(ROOT,'tests/rolling-motion.test.js'),'utf8');
  assert.ok(page.includes('/vsh-responsive-system.css?v=3'));
  assert.ok(page.includes('rolling-motion-model.js?v=1'));
  assert.ok(page.includes('rolling-motion-lab.js?v=1'));
  assert.ok(page.indexOf('rolling-motion-model.js?v=1')<page.indexOf('rolling-motion-lab.js?v=1'));
  assert.ok(page.includes('rolling-motion-lab.css?v=1'));
  for(const id of ['roll-shape','roll-mass','roll-radius','roll-speed','roll-omega','roll-angle','roll-mus','roll-height','roll-canvas','roll-results']){
    if(id==='roll-results')assert.ok(page.includes('class="roll-metric-grid'));
    else assert.ok(page.includes('id="'+id+'"'),'missing Rolling Motion control: '+id);
  }
  const compact=model.replace(/\\s/g,'');
  for(const relationship of ['beta*mass*radius*radius','speed-radius*omega','.5*mass*speed*speed','.5*inertia*omega*omega','gravity*sin/(1+beta)','beta/(1+beta)*mass*gravity*sin','Math.sqrt(2*gravity*height/(1+beta))']){
    assert.ok(compact.includes(relationship),'missing rolling relationship: '+relationship);
  }
  assert.ok(app.includes('new CanvasManager'));assert.ok(app.includes('new SimulationEngine'));
  assert.ok(app.includes('prefers-reduced-motion'));assert.ok(app.includes('engine.destroy()'));
  assert.ok(css.includes('@media(max-width:620px)'));assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(unit.includes('minimum static friction threshold'));
});
check('VSH frontend architect skill is discoverable and respects repository constraints', () => {
  const instructionsPath = path.join(ROOT, 'AGENTS.md');
  const skillDir = path.join(ROOT, '.agents/skills/vsh-frontend-architect');
  const skillPath = path.join(skillDir, 'SKILL.md');
  const referenceNames = [
    'vsh-architecture-contract.md',
    'design-research-and-tokens.md',
    'motion-3d-and-performance.md',
    'visual-qa-and-accessibility.md'
  ];

  assert.ok(fs.existsSync(instructionsPath), 'root AGENTS.md is required');
  assert.ok(fs.existsSync(skillPath), 'VSH frontend skill entry point is required');
  const instructions = fs.readFileSync(instructionsPath, 'utf8');
  const skill = fs.readFileSync(skillPath, 'utf8');
  assert.match(skill, /^---\r?\n/);
  assert.match(skill, /^name:\s*vsh-frontend-architect\s*$/m);
  assert.match(skill, /^description:\s*>/m);
  assert.match(skill, /vanilla HTML\/CSS\/JavaScript architecture/i);
  assert.match(skill, /prefers-reduced-motion/);
  assert.match(skill, /WebGL/i);
  assert.match(skill, /Canvas2D|Canvas\/SVG/i);
  assert.match(skill, /evals\/evals\.json/);
  assert.match(instructions, /\.agents\/skills\/vsh-frontend-architect\/SKILL\.md/);
  assert.match(instructions, /catalog\.js/);
  assert.match(instructions, /Supabase/);
  assert.match(instructions, /localStorage/i);

  for (const name of referenceNames) {
    const pathName = path.join(skillDir, 'references', name);
    assert.ok(fs.existsSync(pathName), 'missing skill reference: ' + name);
    assert.ok(skill.includes(name), 'SKILL.md must link ' + name);
  }

  const evalsPath = path.join(skillDir, 'evals/evals.json');
  assert.ok(fs.existsSync(evalsPath), 'skill evals are required');
  const evals = JSON.parse(fs.readFileSync(evalsPath, 'utf8'));
  assert.equal(evals.skill_name, 'vsh-frontend-architect');
  assert.ok(Array.isArray(evals.cases) && evals.cases.length >= 4);
  const ids = evals.cases.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length, 'skill eval IDs must be unique');
  for (const item of evals.cases) {
    assert.ok(item.prompt && item.expected && item.assertions.length >= 4,
      'each eval requires a prompt, expected result, and assertions');
  }

  const systemDoc = fs.readFileSync(path.join(ROOT, 'docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md'), 'utf8');
  const sourceDoc = fs.readFileSync(path.join(ROOT, 'docs/AI_FRONTEND_SKILL_SOURCES.md'), 'utf8');
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.match(systemDoc, /P-01/);
  assert.match(systemDoc, /T-01/);
  assert.match(systemDoc, /No independent agent/i);
  assert.match(sourceDoc, /3d-website-skill/);
  assert.match(sourceDoc, /all rights reserved/i);
  assert.match(readme, /AI-assisted frontend development/);
});


check('homepage exposes a single consistent Google site-name identity', () => {
  const schemas = [...indexHtml.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)];
  assert.equal(schemas.length, 1, 'homepage must have exactly one JSON-LD block for site identity');
  const website = JSON.parse(schemas[0][1]);
  assert.equal(website['@context'], 'https://schema.org');
  assert.equal(website['@type'], 'WebSite');
  assert.equal(website.name, 'Vinit Simulation Hub');
  assert.deepEqual(Array.from(website.alternateName), ['VSH', 'vinit-simulation.is-a.dev']);
  assert.equal(website.url, 'https://vinit-simulation.is-a.dev/');
  assert.equal((indexHtml.match(/property=["']og:site_name["']/gi) || []).length, 1);
  assert.ok(indexHtml.includes('<meta property="og:site_name" content="Vinit Simulation Hub">'));
  assert.ok(indexHtml.includes('<meta name="application-name" content="Vinit Simulation Hub">'));
  const canonical = indexHtml.match(/<link rel=["']canonical["'] href=["']([^"']+)["']/i);
  assert.ok(canonical, 'homepage canonical URL is required');
  assert.equal(canonical[1], website.url, 'WebSite.url must match the canonical homepage URL');
  assert.match(indexHtml, /<title>Vinit Simulation Hub \|/);
  assert.ok(indexHtml.includes('<h1>Vinit <span>Simulation Hub</span></h1>'));
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'Vinit Simulation Hub');
  assert.equal(manifest.short_name, 'Vinit Hub');
});

console.log('\n' + checks + ' quality checks passed.');
if (process.exitCode) process.exit(process.exitCode);
