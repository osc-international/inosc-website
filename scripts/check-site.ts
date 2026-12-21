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
// Preview builds are served below a subpath; sitemap and link URLs include
// that prefix, but the files themselves live at the root of dist/.
const PATH_PREFIX = (process.env.PATH_PREFIX || '').replace(/\/+$/, '');

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const exists = async (file: string): Promise<boolean> => {
  try {
    const stat = await fs.stat(file);
    return stat.isFile();
  } catch {
    return false;
  }
};

const decodeEntities = (value: string): string =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'");

const toUrlPath = (pageUrl: string, rawRef: string): string | null => {
  const ref = rawRef.split('#')[0].split('?')[0];
  if (!ref) return null;
  try {
    return new URL(ref, `https://example.test${pageUrl}`).pathname;
  } catch {
    return null;
  }
};

// Files and links may disagree on percent-encoding case or whether a reserved
// character is escaped (some migrated slugs contain percent-encoded emoji).
const pathVariants = (pathname: string): Set<string> => {
  const variants = new Set([pathname]);
  try {
    const decoded = decodeURIComponent(pathname);
    variants.add(decoded);
    const encoded = encodeURI(decoded);
    variants.add(encoded);
    variants.add(encoded.replace(/%[0-9A-F]{2}/g, match => match.toLowerCase()));
  } catch {
    // Not valid percent-encoding; check the raw path only.
  }
  return variants;
};

const stripPrefix = (pathname: string): string | null => {
  if (!PATH_PREFIX) return pathname;
  if (pathname === PATH_PREFIX) return '/';
  if (pathname.startsWith(`${PATH_PREFIX}/`)) return pathname.slice(PATH_PREFIX.length);
  return null;
};

const resolveLocal = async (pageUrl: string, ref: string): Promise<boolean> => {
  if (!ref) return true;
  if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(ref)) return true;
  if (ref.startsWith('#')) return true;

  const rawPathname = toUrlPath(pageUrl, ref);
  if (rawPathname === null) return false;

  const relativePath = stripPrefix(rawPathname);
  if (relativePath === null) return false;

  for (const variant of pathVariants(relativePath)) {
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
const problems: string[] = [];
let checkedRefs = 0;

for (const file of htmlFiles) {
  const html = await fs.readFile(file, 'utf8');
  const relativeFile = path.relative(DIST, file);
  const pagePath = `/${relativeFile.replace(/index\.html$/, '')}`;
  const pageUrl = `${PATH_PREFIX}${pagePath}`;

  // Anchors must not point back at the retired WordPress site.
  for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    const href = decodeEntities(match[1]);
    if (/^(https?:)?\/\/(www\.)?osc-international\.com(\/|$)/i.test(href)) {
      problems.push(`${pageUrl}: anchor still points to the old site: ${href}`);
    }
  }

  const refs: string[] = [];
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
      const problem = /^\/(?!\/)/.test(ref) && PATH_PREFIX && !ref.startsWith(`${PATH_PREFIX}/`)
        ? `${pagePath}: local target is outside PATH_PREFIX ${PATH_PREFIX}: ${ref}`
        : `${pagePath}: missing local target: ${ref}`;
      problems.push(problem);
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
  const relativePath = stripPrefix(rawPathname);
  if (relativePath === null) {
    problems.push(`Sitemap URL is outside PATH_PREFIX ${PATH_PREFIX}: ${url}`);
    continue;
  }
  const candidates = [];
  for (const variant of pathVariants(relativePath)) {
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
