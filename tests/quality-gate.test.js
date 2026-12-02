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
  assert.match(indexHtml, /components\/premium-ui\/home-integration\.js\?v=1/);
  assert.match(indexHtml, /data-pui-status-badge[^>]*data-state=[\"']ready[\"'][^>]*>Saved locally/);
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/status-badge.css')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/status-badge.js')));
  assert.ok(fs.existsSync(path.join(ROOT, 'components/premium-ui/home-integration.js')));
  assert.doesNotMatch(indexHtml, /components\/premium-ui\/premium-ui\.css/,
    'do not import the un-namespaced global component stylesheet on the homepage');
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

console.log('\n' + checks + ' quality checks passed.');
if (process.exitCode) process.exit(process.exitCode);
