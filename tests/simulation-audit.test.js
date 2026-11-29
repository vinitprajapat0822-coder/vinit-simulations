'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'catalog.js');
const catalogContext = {};
vm.runInNewContext(
  fs.readFileSync(CATALOG_PATH, 'utf8') + '\n;globalThis.__VSH_CATALOG__ = CATALOG;',
  catalogContext,
  { filename: 'catalog.js', timeout: 3000 }
);

const catalog = catalogContext.__VSH_CATALOG__;
const liveItems = catalog.filter(item => item && item.status === 'live');
const failures = [];
let checks = 0;

function check(name, fn) {
  try {
    fn();
    checks++;
    console.log('PASS:', name);
  } catch (error) {
    failures.push(name + ': ' + error.message);
    console.error('FAIL:', name, '-', error.message);
  }
}

function resolveLocalReference(reference, pageFile) {
  const raw = String(reference || '').trim();
  if (!raw || raw.startsWith('#') ||
      /^(?:[a-z]+:)?\/\//i.test(raw) ||
      /^(?:data:|javascript:|mailto:|tel|blob:)/i.test(raw)) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(raw, 'https://vsh.invalid/' + path.relative(ROOT, pageFile).split(path.sep).join('/'));
  } catch {
    return null;
  }

  if (parsed.origin !== 'https://vsh.invalid') return null;
  let pathname;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    throw new Error('invalid URL encoding: ' + reference);
  }

  const relative = pathname.replace(/^\/+/, '');
  const absolute = path.resolve(ROOT, relative || 'index.html');
  assert.ok(
    absolute === ROOT || absolute.startsWith(ROOT + path.sep),
    'reference escapes repository root: ' + reference
  );
  return absolute;
}

function getTagReferences(html) {
  const refs = [];
  const resourceTags = /<(script|link|img|iframe|source|audio|video|embed|object)\b([^>]*)>/gi;
  for (const match of html.matchAll(resourceTags)) {
    const tag = match[1].toLowerCase();
    const attrs = match[2];
    const attrPattern = tag === 'object' ? /\bdata=["']([^"']+)["']/gi : /\b(?:src|href|poster)=["']([^"']+)["']/gi;
    for (const attr of attrs.matchAll(attrPattern)) {
      const value = attr[1];
      if (tag === 'link' && !/\.css(?:[?#]|$)/i.test(value)) continue;
      refs.push({ tag, value });
    }
  }

  // Also audit navigational links to other local HTML documents.
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    const value = match[1];
    if (/\.html?(?:[?#]|$)/i.test(value)) refs.push({ tag: 'a', value });
  }
  return refs;
}

check('catalog exposes live simulations for audit', () => {
  assert.ok(Array.isArray(catalog) && liveItems.length > 0);
  console.log('INFO: ' + liveItems.length + ' live simulations discovered.');
});

check('live simulation IDs and URLs are unique', () => {
  const ids = liveItems.map(item => item.id);
  const urls = liveItems.map(item => item.url);
  assert.ok(ids.every(id => typeof id === 'string' && id.trim()));
  assert.equal(new Set(ids).size, ids.length, 'duplicate live simulation IDs');
  assert.ok(urls.every(url => typeof url === 'string' && url.trim()));
  const uniqueUrls = new Set(urls);
  console.log('INFO: ' + uniqueUrls.size + ' unique page URLs for ' + urls.length + ' live entries (' + (urls.length - uniqueUrls.size) + ' catalog aliases).');
});

const pageRecords = [];
for (const item of liveItems) {
  const parsed = new URL(item.url, 'https://vsh.invalid/');
  assert.equal(parsed.origin, 'https://vsh.invalid', 'external live URL: ' + item.id);
  const pageFile = path.resolve(ROOT, decodeURIComponent(parsed.pathname).replace(/^\/+/, ''));
  assert.ok(pageFile.startsWith(ROOT + path.sep), 'page escapes repository root: ' + item.url);
  assert.ok(fs.existsSync(pageFile) && fs.statSync(pageFile).isFile(), 'missing simulation page: ' + item.url);
  pageRecords.push({ item, pageFile, html: fs.readFileSync(pageFile, 'utf8') });
}

check('every live catalog entry resolves to a readable HTML page', () => {
  assert.equal(pageRecords.length, liveItems.length);
  for (const { item, html } of pageRecords) {
    assert.match(html, /<!doctype html|<html\b/i, 'invalid HTML document: ' + item.url);
    assert.match(html, /<title\b[^>]*>[\s\S]*?<\/title>/i, 'missing document title: ' + item.url);
  }
});

check('all local runtime assets and stylesheet dependencies exist', () => {
  const missing = [];
  for (const { item, pageFile, html } of pageRecords) {
    for (const ref of getTagReferences(html)) {
      const target = resolveLocalReference(ref.value, pageFile);
      if (!target) continue;
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        missing.push(item.url + ' -> ' + ref.tag + ' ' + ref.value);
      }
    }
  }
  assert.deepEqual(missing, [], missing.slice(0, 30).join('\n'));
});

check('all inline JavaScript in live simulation pages parses', () => {
  const syntaxErrors = [];
  for (const { item, pageFile, html } of pageRecords) {
    let scriptIndex = 0;
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      const attrs = match[1];
      const source = match[2].trim();
      if (!source || /\bsrc\s*=/.test(attrs)) continue;
      const type = (attrs.match(/\btype=["']([^"']+)["']/i) || [])[1] || 'text/javascript';
      if (!/(?:java|ecma)script|module/i.test(type)) continue;
      scriptIndex++;
      const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
        cwd: ROOT,
        input: source,
        encoding: 'utf8'
      });
      if (result.status !== 0) {
        syntaxErrors.push(path.relative(ROOT, pageFile) + ' inline script ' + scriptIndex +
          ': ' + (result.stderr || result.stdout).trim());
      }
    }
  }
  assert.deepEqual(syntaxErrors, [], syntaxErrors.slice(0, 20).join('\n'));
});

console.log('\n' + checks + ' simulation audit checks passed across ' + pageRecords.length + ' live pages.');
if (failures.length) {
  console.error('\n' + failures.length + ' audit check(s) failed:\n' + failures.join('\n'));
  process.exitCode = 1;
}
