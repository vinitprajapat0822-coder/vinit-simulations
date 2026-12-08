#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const CATALOG_FILE = path.join(ROOT, "catalog.js");
const INDEX_FILE = path.join(ROOT, "index.html");
const SITEMAP_FILE = path.join(ROOT, "sitemap.xml");
const CNAME_FILE = path.join(ROOT, "CNAME");

const START_MARKER = "<!-- SEO_LIVE_LABS_START -->";
const END_MARKER = "<!-- SEO_LIVE_LABS_END -->";

let SITE_URL_FOR_METADATA = "https://vinit-simulation.is-a.dev";

function fail(message) {
  throw new Error(message);
}

function getSiteUrl() {
  const configured = process.env.SITE_URL || fs.readFileSync(CNAME_FILE, "utf8").trim();
  let value = configured.replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(value)) value = "https://" + value;

  const parsed = new URL(value);
  if (parsed.protocol !== "https:") fail("SITE_URL must use HTTPS.");
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    fail("SITE_URL must be an origin only, without a path, query, or fragment.");
  }
  return parsed.origin;
}

/*
 * Extract only top-level object literals from the CATALOG array.
 * This intentionally avoids evaluating catalog.js or changing its runtime behavior.
 */
function extractCatalogObjects(source) {
  const declaration = /\bconst\s+CATALOG\s*=\s*\[/;
  const match = declaration.exec(source);
  if (!match) fail("Could not find CATALOG declaration.");

  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  let objectStart = -1;
  const objects = [];

  for (let i = match.index + match[0].length; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (lineComment) {
      if (ch === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === "*" && next === "/") { blockComment = false; i++; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === "/" && next === "/") { lineComment = true; i++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === "\x60") { quote = ch; continue; }

    if (ch === "{") {
      if (depth === 0) objectStart = i;
      depth++;
      continue;
    }
    if (ch === "}") {
      if (depth > 0) {
        depth--;
        if (depth === 0) {
          objects.push(source.slice(objectStart, i + 1));
          objectStart = -1;
        }
      }
      continue;
    }
    if (ch === "]" && depth === 0) return objects;
  }

  fail("CATALOG array is not properly closed.");
}

function readStringProperty(objectSource, property) {
  const expression = new RegExp("(?:^|,)\\s*" + property + "\\s*:\\s*(\"(?:\\\\.|[^\"\\\\])*\")");
  const match = expression.exec(objectSource);
  return match ? JSON.parse(match[1]) : null;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function collectLiveLabs(source, siteUrl) {
  const objects = extractCatalogObjects(source);
  const uniqueByUrl = new Map();
  let liveRecordCount = 0;

  for (const objectSource of objects) {
    const status = readStringProperty(objectSource, "status");
    if (status !== "live") continue;
    liveRecordCount++;

    const rawUrl = readStringProperty(objectSource, "url");
    const title = readStringProperty(objectSource, "title")
      || readStringProperty(objectSource, "id")
      || rawUrl;

    if (!rawUrl) fail("A live CATALOG record is missing its URL.");
    if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) || rawUrl.startsWith("//")) {
      fail("Expected a relative URL in CATALOG, received: " + rawUrl);
    }

    const cleanPath = rawUrl.replace(/^\.\//, "").replace(/^\/+/, "");
    const pathOnly = cleanPath.split(/[?#]/)[0];
    if (pathOnly.split("/").includes("..") || /[?#]/.test(cleanPath)) {
      fail("Unsafe or non-canonical live URL in CATALOG: " + rawUrl);
    }
    if (!/\.html$/i.test(cleanPath)) {
      fail("Live URL must point to an HTML page: " + rawUrl);
    }

    const absolute = new URL(cleanPath, siteUrl + "/");
    if (absolute.origin !== siteUrl) {
      fail("Live URL resolves outside SITE_URL: " + rawUrl);
    }

    const relativeFile = decodeURIComponent(absolute.pathname).replace(/^\/+/, "");
    const localFile = path.resolve(ROOT, relativeFile);
    const rootPrefix = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
    if (!localFile.startsWith(rootPrefix)) {
      fail("Live URL resolves outside the repository: " + rawUrl);
    }
    if (!fs.existsSync(localFile) || !fs.statSync(localFile).isFile()) {
      fail("Live catalog page does not exist: " + relativeFile);
    }

    const absoluteUrl = absolute.href;
    if (!uniqueByUrl.has(absoluteUrl)) {
      const description = readStringProperty(objectSource, "desc");
      const icon = readStringProperty(objectSource, "icon");
      if (!description) fail("Live catalog item is missing desc: " + rawUrl);
      if (!icon) fail("Live catalog item is missing icon: " + rawUrl);

      uniqueByUrl.set(absoluteUrl, {
        title: title || relativeFile,
        description: description.replace(/\s+/g, " ").trim().slice(0, 200),
        icon,
        path: absolute.pathname,
        absoluteUrl,
        relativeFile
      });
    }
  }

  if (!liveRecordCount) fail("No records with status live were found in CATALOG.");
  return { liveRecordCount, labs: Array.from(uniqueByUrl.values()) };
}

function renderLinkIndex(labs) {
  const rows = labs.map(function (lab) {
    return '      <li><a href="' + escapeHtml(lab.path) + '">' +
      escapeHtml(lab.title) + "</a></li>";
  });

  return [
    START_MARKER,
    "<noscript>",
    '  <section aria-labelledby="seo-live-labs-title">',
    '    <h2 id="seo-live-labs-title">Available interactive simulations</h2>',
    "    <ul>",
    ...rows,
    "    </ul>",
    "  </section>",
    "</noscript>",
    END_MARKER
  ].join("\n");
}

function updateIndex(indexSource, generatedLinks) {
  const startAt = indexSource.indexOf(START_MARKER);
  const endAt = indexSource.indexOf(END_MARKER);

  if ((startAt >= 0) !== (endAt >= 0)) {
    fail("Only one SEO link marker exists in index.html.");
  }

  if (startAt >= 0) {
    if (endAt < startAt) fail("SEO link markers are out of order in index.html.");
    return indexSource.slice(0, startAt) + generatedLinks +
      indexSource.slice(endAt + END_MARKER.length);
  }

  const anchor = '<div class="grid" id="project-grid"></div>';
  const first = indexSource.indexOf(anchor);
  if (first < 0 || indexSource.indexOf(anchor, first + anchor.length) >= 0) {
    fail("Could not find one unique project-grid insertion point in index.html.");
  }

  return indexSource.slice(0, first + anchor.length) + "\n\n      " +
    generatedLinks.replace(/\n/g, "\n      ") +
    indexSource.slice(first + anchor.length);
}


function getMetaAttribute(tag, attributeName) {
  const pattern = new RegExp(
    "\\b" + attributeName + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))",
    "i"
  );
  const match = tag.match(pattern);
  return match ? (match[1] || match[2] || match[3] || "") : "";
}

/*
 * Replace page-level SEO metadata only inside <head>. This is idempotent:
 * all existing target tags are removed before one canonical set is inserted.
 * Every static lab also receives the shared responsive layout and desktop help assets.
 * The 200-character description limit matches the existing lab-theme.js logic.
 */
function injectLabMetadata(html, lab) {
  const headMatch = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  if (!headMatch) fail("Lab page has no valid <head>: " + lab.relativeFile);

  let head = headMatch[0];

  // Remove the previous generated block before rebuilding it.
  head = head.replace(
    /<!-- STATIC_LAB_SEO_START -->[\s\S]*?<!-- STATIC_LAB_SEO_END -->/gi,
    ""
  );

  // Replace existing page-level values rather than creating duplicate tags.
  head = head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "");
  head = head.replace(/<meta\b[^>]*>/gi, function (tag) {
    const name = getMetaAttribute(tag, "name").toLowerCase();
    const property = getMetaAttribute(tag, "property").toLowerCase();
    const isTarget =
      name === "description" ||
      name === "twitter:card" ||
      property === "og:title" ||
      property === "og:description" ||
      property === "og:image" ||
      property === "og:image:alt";
    return isTarget ? "" : tag;
  });

  const pageTitle = lab.title + " | Vinit Simulation Hub";
  const imageAlt = lab.icon + " " + pageTitle;
  // Shared responsive layout and desktop keyboard help are published with every live lab.
  const tags = [
    "<title>" + escapeHtml(pageTitle) + "</title>",
    '<meta name="description" content="' + escapeHtml(lab.description) + '">',
    '<meta property="og:title" content="' + escapeHtml(pageTitle) + '">',
    '<meta property="og:description" content="' + escapeHtml(lab.description) + '">',
    '<meta property="og:image" content="' + escapeHtml(SITE_URL_FOR_METADATA + "/og-image.png") + '">',
    '<meta property="og:image:alt" content="' + escapeHtml(imageAlt) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="stylesheet" href="/vsh-responsive-system.css?v=2">',
    '<script defer src="/vsh-desktop-guide.js?v=3"></script>'
  ].join("\n");

  const openingHead = head.match(/^<head\b[^>]*>/i)[0];
  const closingHeadIndex = head.toLowerCase().lastIndexOf("</head>");
  if (closingHeadIndex < openingHead.length) {
    fail("Malformed <head> in lab page: " + lab.relativeFile);
  }

  // Normalize whitespace at the insertion point so repeated runs are byte-stable.
  const remainingHeadContent = head
    .slice(openingHead.length, closingHeadIndex)
    .replace(/^\s+/, "");
  const closingHead = head.slice(closingHeadIndex);
  const generatedBlock = [
    "<!-- STATIC_LAB_SEO_START -->",
    tags,
    "<!-- STATIC_LAB_SEO_END -->"
  ].join("\n");
  const cleanHead = openingHead + "\n" + generatedBlock +
    (remainingHeadContent ? "\n" + remainingHeadContent : "") + closingHead;

  return html.replace(headMatch[0], () => cleanHead);
}

function updateLabPages(labs, checkOnly) {
  let updated = 0;
  let stale = 0;

  for (const lab of labs) {
    const filePath = path.join(ROOT, lab.relativeFile);
    const original = fs.readFileSync(filePath, "utf8");
    const next = injectLabMetadata(original, lab);

    if (next !== original) {
      stale++;
      if (!checkOnly) {
        fs.writeFileSync(filePath, next, "utf8");
        updated++;
      }
    }
  }

  if (checkOnly && stale) {
    fail("Static lab SEO tags are stale in " + stale + " files. Run node generate-static-html.js.");
  }
  return { updated, checked: labs.length, stale };
}

function renderSitemap(siteUrl, labs) {
  const urls = [siteUrl + "/"].concat(labs.map(function (lab) {
    return lab.absoluteUrl;
  }));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(function (url) {
      return "  <url><loc>" + escapeXml(url) + "</loc></url>";
    }),
    "</urlset>",
    ""
  ].join("\n");
}

function writeIfChanged(filePath, content) {
  const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
  if (existing === content) return false;
  fs.writeFileSync(filePath, content, "utf8");
  return true;
}

function main() {
  const siteUrl = getSiteUrl();
  const catalogSource = fs.readFileSync(CATALOG_FILE, "utf8");
  const indexSource = fs.readFileSync(INDEX_FILE, "utf8");
  const result = collectLiveLabs(catalogSource, siteUrl);

  const generatedLinks = renderLinkIndex(result.labs);
  const updatedIndex = updateIndex(indexSource, generatedLinks);
  const sitemap = renderSitemap(siteUrl, result.labs);
  const checkOnly = process.argv.includes("--check");
  SITE_URL_FOR_METADATA = siteUrl;

  if (checkOnly) {
    const indexIsCurrent = fs.readFileSync(INDEX_FILE, "utf8") === updatedIndex;
    const sitemapIsCurrent = fs.existsSync(SITEMAP_FILE) &&
      fs.readFileSync(SITEMAP_FILE, "utf8") === sitemap;
    const labResult = updateLabPages(result.labs, true);

    if (!indexIsCurrent || !sitemapIsCurrent) {
      fail("Homepage SEO output is stale. Run node generate-static-html.js to regenerate it.");
    }
    console.log("SEO output is current: " + result.labs.length + " unique live lab URLs.");
    console.log("Lab pages checked: " + labResult.checked + "; stale: " + labResult.stale);
    return;
  }

  const indexChanged = writeIfChanged(INDEX_FILE, updatedIndex);
  const sitemapChanged = writeIfChanged(SITEMAP_FILE, sitemap);
  const labResult = updateLabPages(result.labs, false);

  console.log(
    "Generated SEO output from " + result.liveRecordCount + " live catalog records (" +
    result.labs.length + " unique lab URLs)."
  );
  console.log("Lab HTML files updated: " + labResult.updated + " / " + labResult.checked);
  console.log("index.html: " + (indexChanged ? "updated" : "unchanged"));
  console.log("sitemap.xml: " + (sitemapChanged ? "updated" : "unchanged"));
}

try {
  main();
} catch (error) {
  console.error("[SEO prerender] " + error.message);
  process.exitCode = 1;
}
