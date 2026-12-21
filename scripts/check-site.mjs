#!/usr/bin/env node
/**
 * Post-build sanity check: verifies that every local href/src/srcset resolves
 * to a file in dist/, that no anchor still points at the old WordPress site,
 * and that key generated files exist.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
// The deploy build prefixes root-relative URLs when hosted at a subpath.
const PATH_PREFIX = (process.env.PATH_PREFIX || '').replace(/\/+$/, '');

const stripPathPrefix = pathname => {
  if (!PATH_PREFIX) return pathname;
  if (pathname === PATH_PREFIX) return '/';
  if (pathname.startsWith(`${PATH_PREFIX}/`)) return pathname.slice(PATH_PREFIX.length);
  return pathname;
};

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const exists = async file => {
  try {
    const stat = await fs.stat(file);
    return stat.isFile();
  } catch {
    return false;
  }
};

const decodeEntities = value =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'");

const toUrlPath = (pageUrl, rawRef) => {
  const ref = rawRef.split('#')[0].split('?')[0];
  if (!ref) return null;
  try {
    return new URL(ref, `https://example.test${pageUrl}`).pathname;
  } catch {
    return null;
  }
};

const resolveLocal = async (pageUrl, ref) => {
  if (!ref) return true;
  if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(ref)) return true;
  if (ref.startsWith('#')) return true;

  const rawPathname = toUrlPath(pageUrl, ref);
  if (rawPathname === null) return false;

  const unprefixedPathname = stripPathPrefix(rawPathname);
  const encodedVariants = new Set([unprefixedPathname, encodeURI(unprefixedPathname)]);
  try {
    encodedVariants.add(decodeURIComponent(unprefixedPathname));
  } catch {
    // keep the encoded pathname if it is not valid percent-encoding
  }
  for (const variant of encodedVariants) {
    const relative = variant.replace(/^\/+/, '');
    const candidates = [path.join(DIST, relative)];
    if (path.extname(relative) === '' || relative.endsWith('/')) {
      candidates.push(path.join(DIST, relative, 'index.html'));
    }
    for (const candidate of candidates) {
      if (await exists(candidate)) return true;
    }
  }
  return false;
};

const files = await walk(DIST);
const htmlFiles = files.filter(file => file.endsWith('.html'));
const problems = [];
let checkedRefs = 0;

for (const file of htmlFiles) {
  const html = await fs.readFile(file, 'utf8');
  const relativeFile = path.relative(DIST, file);
  const pageUrl = `/${relativeFile.replace(/index\.html$/, '')}`;

  // Anchors must not point back at the retired WordPress site.
  for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    const href = decodeEntities(match[1]);
    if (/^(https?:)?\/\/(www\.)?osc-international\.com(\/|$)/i.test(href)) {
      problems.push(`${pageUrl}: anchor still points to the old site: ${href}`);
    }
  }

  const refs = [];
  for (const match of html.matchAll(/\b(?:href|src|poster)="([^"]+)"/gi)) {
    refs.push(decodeEntities(match[1]));
  }
  for (const match of html.matchAll(/\b(?:srcset|imagesrcset)="([^"]+)"/gi)) {
    for (const candidate of match[1].split(',')) {
      refs.push(candidate.trim().split(/\s+/)[0]);
    }
  }

  for (const ref of refs) {
    if (!ref || /^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(ref) || ref.startsWith('#')) {
      continue;
    }
    checkedRefs++;
    if (!(await resolveLocal(pageUrl, ref))) {
      problems.push(`${pageUrl}: missing local target: ${ref}`);
    }
  }
}

// Key generated files.
for (const required of [
  'index.html',
  '404.html',
  'sitemap.xml',
  'robots.txt',
  'feed.xml',
  'feed.json',
  'site.webmanifest',
  'inosc-news/index.html',
  'events/index.html'
]) {
  if (!(await exists(path.join(DIST, required)))) {
    problems.push(`Missing generated file: ${required}`);
  }
}

// Every sitemap URL must have a matching built page.
const sitemap = await fs.readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const url = decodeEntities(match[1]);
  const rawPathname = new URL(url).pathname;
  let decodedPathname = rawPathname;
  try {
    decodedPathname = decodeURIComponent(rawPathname);
  } catch {
    // keep the encoded pathname if it is not valid percent-encoding
  }
  const candidates = [];
  for (const variant of new Set([rawPathname, decodedPathname].map(stripPathPrefix))) {
    const target = path.join(DIST, variant.replace(/^\/+/, ''));
    candidates.push(target, path.join(target, 'index.html'));
  }
  if (!(await Promise.all(candidates.map(exists))).some(Boolean)) {
    problems.push(`Sitemap URL has no built page: ${url}`);
  }
}

if (problems.length) {
  console.error(`Site check failed with ${problems.length} problem(s):`);
  for (const problem of [...new Set(problems)].slice(0, 80)) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(`Site check passed: ${htmlFiles.length} HTML files, ${checkedRefs} local references verified.`);
