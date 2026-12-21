#!/usr/bin/env node
/**
 * One-off / repeatable WordPress importer for INOSC.
 *
 * Source of truth: the public WordPress REST API (and, when given, a cached
 * JSON snapshot created from that API). Only the INOSC-category posts and the
 * central INOSC pages are imported; local OSC microsites, the member directory
 * and account pages are intentionally left out.
 *
 * Usage:
 *   npm run import:wordpress
 *   npm run import:wordpress --source /path/to/source.json
 *
 * Requires network access to osc-international.com and its media library.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import TurndownService from 'turndown';
import {gfm} from 'turndown-plugin-gfm';
import sharp from 'sharp';

interface WpRendered {
  rendered?: string;
}

interface WpMedia {
  source_url?: string;
  alt_text?: string;
}

interface WpCategory {
  id: number;
  name: string;
}

interface WpPost {
  link: string;
  slug: string;
  date: string;
  featured_media?: number;
  categories?: number[];
  title?: WpRendered;
  content?: WpRendered;
  excerpt?: WpRendered;
  _categories?: WpCategory[];
  _featured?: WpMedia | null;
}

interface WpPage {
  content?: WpRendered;
}

interface WpSource {
  pages: Record<string, WpPage>;
  posts: WpPost[];
  categories: Record<string, WpCategory>;
  media: Record<string, WpMedia>;
}

const ROOT = process.cwd();
const args = process.argv.slice(2);
const sourceArgIndex = args.indexOf('--source');
const SOURCE_PATH = sourceArgIndex !== -1 ? args[sourceArgIndex + 1] : process.env.WP_SOURCE;
const WP_BASE = 'https://osc-international.com/wp-json/wp/v2/';
const SITE_ORIGIN = 'https://osc-international.com';
const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const PAGE_IDS: Record<string, number> = {
  vision: 54,
  codeOfConduct: 137,
  start: 2492,
  privacy: 6659,
  terms: 1638
};

const KEPT_PAGE_PATHS: Record<string, string> = {
  '': '/',
  '/vision-mission': '/vision-mission/',
  '/start-your-own-osc': '/start-your-own-osc/',
  '/code-of-conduct': '/code-of-conduct/',
  '/code-of-conduct-2': '/code-of-conduct/',
  '/contact': '/contact/',
  '/inosc-privacy-statement': '/inosc-privacy-statement/',
  '/inosc-terms-and-conditions': '/inosc-terms-and-conditions/',
  '/inosc-board': '/inosc-board/',
  '/oscww': '/oscww/',
  '/inosc-news': '/inosc-news/',
  '/events': '/events/',
  '/my-calendar': '/events/',
  '/category/inosc': '/inosc-news/'
};

// Old INOSC-hosted OSC pages that have a confirmed independent home.
const EXTERNALIZED_OSC_PATHS: Record<string, string> = {
  '/osc-amsterdam': 'https://osc-amsterdam.codeberg.page/',
  '/osc-torino': 'https://osc.to/',
  '/osc-nl': 'https://osc-nl.com/',
  '/osc-the-netherlands': 'https://osc-nl.com/'
};

const log: {
  imagesDownloaded: number;
  imagesFailed: Array<{url: string; error: string}>;
  externalizedLinks: Set<string>;
  unwrappedInternalLinks: Set<string>;
  posts: number;
} = {
  imagesDownloaded: 0,
  imagesFailed: [],
  externalizedLinks: new Set(),
  unwrappedInternalLinks: new Set(),
  posts: 0
};

const normalizePathname = (pathname: string | null | undefined): string => {
  if (!pathname) return '';
  let p = pathname.replace(/\/+$/, '');
  if (!p.startsWith('/')) p = `/${p}`;
  return p === '/' ? '' : p;
};

async function fetchJson<T>(url: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, {headers: {'User-Agent': USER_AGENT}});
      if (response.status === 400) return [] as T;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw new Error(
    `Could not fetch ${url}: ${lastError instanceof Error ? lastError.message : String(lastError)}`
  );
}

async function fetchWordPressSource(): Promise<WpSource> {
  console.log('Fetching source from WordPress REST API…');
  const pages: Record<string, WpPage> = {};
  for (const [key, id] of Object.entries(PAGE_IDS)) {
    pages[key] = await fetchJson<WpPage>(`${WP_BASE}pages/${id}?context=view`);
  }

  const posts: WpPost[] = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await fetchJson<WpPost[]>(
      `${WP_BASE}posts?categories=1&per_page=100&page=${page}&orderby=date&order=desc`
    );
    if (!batch.length) break;
    posts.push(...batch);
  }

  const categories = await fetchJson<WpCategory[]>(`${WP_BASE}categories?per_page=100`);
  const categoryMap = Object.fromEntries(categories.map(c => [c.id, c])) as Record<string, WpCategory>;

  const mediaIds = [
    ...new Set(posts.map(p => p.featured_media).filter((id): id is number => Boolean(id)))
  ];
  const media: Record<string, WpMedia> = {};
  for (const id of mediaIds) {
    try {
      media[id] = await fetchJson<WpMedia>(`${WP_BASE}media/${id}`);
    } catch (error) {
      console.warn(
        `Could not fetch featured media ${id}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  for (const post of posts) {
    post._categories = (post.categories || [])
      .map(id => categoryMap[id])
      .filter((category): category is WpCategory => Boolean(category));
    post._featured = post.featured_media ? media[post.featured_media] : null;
  }

  return {pages, posts, categories: categoryMap, media};
}

const slugToFilename = (slug: string): string => {
  let clean = slug
    .normalize('NFKD')
    .replace(/[^\w-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!clean) clean = 'post';
  // Very long slugs are shortened with a stable hash rather than a plain
  // truncation, so two slugs that share a long prefix cannot collide.
  if (clean.length > 180) {
    clean = `${clean.slice(0, 160)}-${createHash('sha1').update(slug).digest('hex').slice(0, 10)}`;
  }
  return `${clean}.md`;
};

const cleanText = (input: unknown): string =>
  String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8230;|&hellip;/g, '…')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();

const truncate = (text: string, max = 190): string => {
  const clean = text.replace(/\s*\[…\]\s*$/, '').replace(/…\s*Continue reading.*$/i, '').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : max).replace(/[,.;:\s]+$/, '')}…`;
};

const escapeAlt = (value: unknown): string => String(value || '').replace(/[[\]\\]/g, '\\$&');

const safeFilename = (url: string, fallback: string): {stem: string; ext: string} => {
  try {
    const parsed = new URL(url);
    let base = decodeURIComponent(path.posix.basename(parsed.pathname));
    base = base
      .normalize('NFKD')
      .replace(/[^\w.\-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[.-]+|[.-]+$/g, '')
      .toLowerCase();
    if (!base) base = fallback;
    let ext = path.extname(base);
    const stem = path.basename(base, ext).slice(0, 80);
    if (!/\.[a-z0-9]{3,5}$/i.test(base)) ext = '.jpg';
    return {stem, ext: ext.toLowerCase()};
  } catch {
    return {stem: fallback, ext: '.jpg'};
  }
};

const FORMAT_EXTENSION: Record<string, string> = {jpeg: '.jpg', jpg: '.jpg', png: '.png', webp: '.webp', avif: '.avif', gif: '.gif'};

async function downloadOptimizedImage(
  url: string,
  destBase: string,
  maxWidth = 1400
): Promise<{file: string; path: string}> {
  const response = await fetch(url, {headers: {'User-Agent': USER_AGENT}});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const input = Buffer.from(await response.arrayBuffer());
  const image = sharp(input, {animated: false});
  const metadata = await image.metadata();
  let actualFormat: string | undefined = metadata.format === 'jpeg' ? 'jpeg' : metadata.format;
  const ext = (actualFormat && FORMAT_EXTENSION[actualFormat]) || '.jpg';
  const dest = `${destBase}${ext}`;

  let output;
  if (actualFormat === 'jpeg') {
    output = await sharp(input)
      .rotate()
      .resize({width: maxWidth, withoutEnlargement: true})
      .jpeg({quality: 82, mozjpeg: true})
      .toBuffer();
  } else if (actualFormat === 'png') {
    output = await sharp(input)
      .rotate()
      .resize({width: maxWidth, withoutEnlargement: true})
      .png({compressionLevel: 9})
      .toBuffer();
  } else if (actualFormat === 'webp') {
    output = await sharp(input)
      .rotate()
      .resize({width: maxWidth, withoutEnlargement: true})
      .webp({quality: 82})
      .toBuffer();
  } else if (actualFormat === 'avif') {
    output = await sharp(input)
      .rotate()
      .resize({width: maxWidth, withoutEnlargement: true})
      .avif({quality: 60})
      .toBuffer();
  } else if (actualFormat === 'gif') {
    output = input;
  } else {
    output = await sharp(input).rotate().resize({width: maxWidth, withoutEnlargement: true}).jpeg({quality: 82}).toBuffer();
    actualFormat = 'jpeg';
  }

  await fs.writeFile(dest, output);
  return {file: path.basename(dest), path: `/assets/images/${path.basename(path.dirname(dest))}/${path.basename(dest)}`};
}

function makeMarkdownConverter(
  imageMap: Map<string, string>,
  postLinkMap: Map<string, string>
): TurndownService {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    strongDelimiter: '**',
    linkStyle: 'inlined',
    br: '  '
  });
  turndown.use(gfm);

  const mapHref = (href: string | null): string | null => {
    if (!href) return null;
    if (href.startsWith('#')) return href;
    if (/^(mailto:|tel:)/i.test(href)) return href;

    let parsed;
    try {
      parsed = new URL(href, SITE_ORIGIN);
    } catch {
      return href;
    }
    if (!['osc-international.com', 'www.osc-international.com'].includes(parsed.hostname)) {
      return parsed.href;
    }

    const normalized = normalizePathname(parsed.pathname);
    if (postLinkMap.has(normalized)) return `${postLinkMap.get(normalized)}${parsed.hash || ''}`;
    if (KEPT_PAGE_PATHS[normalized]) return `${KEPT_PAGE_PATHS[normalized]}${parsed.hash || ''}`;
    if (EXTERNALIZED_OSC_PATHS[normalized]) {
      log.externalizedLinks.add(normalized);
      return `${EXTERNALIZED_OSC_PATHS[normalized]}${parsed.hash || ''}`;
    }
    log.unwrappedInternalLinks.add(normalized || '/');
    return null;
  };

  // Images: use locally downloaded files; drop lazy blobs and other unresolved media.
  turndown.addRule('localImage', {
    filter: 'img',
    replacement: (content, node) => {
      const src = node.getAttribute('src') || node.getAttribute('data-src') || '';
      const local = imageMap.get(src);
      if (!local) return '';
      const alt = escapeAlt(node.getAttribute('alt') || '');
      const title = (node.getAttribute('title') || '').replace(/"/g, '\\"');
      return `![${alt}](${local}${title ? ` "${title}"` : ''})`;
    }
  });

  turndown.addRule('figureWithImage', {
    filter: node => node.nodeName === 'FIGURE' && node.querySelector('img') && !node.querySelector('table'),
    replacement: (content, node) => {
      const image = node.querySelector('img');
      const src = image?.getAttribute('src') || '';
      const local = imageMap.get(src);
      if (!local) return '';
      const alt = escapeAlt(image.getAttribute('alt') || '');
      const caption = cleanText(node.querySelector('figcaption')?.textContent || '');
      return `\n\n![${alt}](${local})${caption ? `\n\n*${caption}*` : ''}\n\n`;
    }
  });

  turndown.addRule('localLink', {
    filter: 'a',
    replacement: (content, node) => {
      const mapped = mapHref(node.getAttribute('href'));
      const text = content.trim() || cleanText(node.textContent);
      if (!text && !node.querySelector('img')) return '';
      if (mapped === null) return content;
      return `[${content || text}](${mapped})`;
    }
  });

  turndown.addRule('underline', {
    filter: ['u', 'ins'],
    replacement: content => content
  });

  return turndown;
}

function preprocessHtml(html: string): string {
  let output = html || '';
  output = output.replace(/<pre\b[^>]*>/gi, '<p>').replace(/<\/pre>/gi, '</p>');
  // Drop image nodes with blob: URLs (they were browser-only placeholders in WordPress).
  output = output.replace(/<img\b[^>]*\bsrc=["']blob:[^"']*["'][^>]*>/gi, '');
  // Strip empty paragraphs created by the block editor.
  let previous;
  do {
    previous = output;
    output = output.replace(/<p\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '');
  } while (output !== previous);
  output = output.replace(/<!--\s*wp:[\s\S]*?-->/g, '');
  return output;
}

const cleanupMarkdown = (markdown: string): string =>
  markdown
    .replace(/\u00a0/g, ' ')
    // A colon inside bold immediately followed by text needs a space after the
    // closing delimiter for CommonMark to recognise the emphasis.
    .replace(/\*\*([^*\n]+?):\*\*(?=\S)/g, '**$1:** ')
    // A <br> just before </strong> becomes trailing spaces + a newline before
    // the closing delimiter; move it after the colon and close the bold first.
    .replace(/\*\*([^*\n]+?):[ \t]*\n[ \t]*\*\*(?=\S)/g, '**$1:** ')
    // Closing bold delimiter pushed to the start of the next line.
    .replace(/\*\*([^*\n]+):\n\s*\*\*(?=\S)/g, '**$1:** ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// Small, explicit corrections for formatting or dead links left by the
// WordPress HTML that cannot be inferred reliably by a generic converter.
const POST_PROCESSING: Record<string, (markdown: string) => string> = {
  openfest2023: markdown =>
    markdown.replace(
      '#### **Prof. Martin Paul Eve (**Crossref / Birkbeck, University of London)',
      '#### **Prof. Martin Paul Eve** (Crossref / Birkbeck, University of London)'
    ),
  'participe-do-lancamento-de-lancamento-da-comunidade-de-ciencia-aberta-pelotas': markdown =>
    markdown.replace(
      'Cadastre-se como membro: osc-international.com/osc-pelotas-register',
      'Cadastre-se como membro entrando em contato com a OSC Pelotas.'
    ),
  'launch-event-report-open-science-community-torino': markdown =>
    markdown.replace(
      'To join the Open Science Community Torino, go to [https://osc-international.com/osc-torino/](https://osc.to/)',
      'To join the Open Science Community Torino, go to [osc.to](https://osc.to/).'
    )
};

async function main(): Promise<void> {
  let source: WpSource;
  if (SOURCE_PATH) {
    console.log(`Reading cached WordPress source from ${SOURCE_PATH}`);
    source = JSON.parse(await fs.readFile(SOURCE_PATH, 'utf8')) as WpSource;
  } else {
    source = await fetchWordPressSource();
  }

  const posts = source.posts;
  const pages = source.pages;
  if (!posts?.length) throw new Error('No posts found in source.');

  const postLinkMap = new Map<string, string>(
    posts.map(
      post => [normalizePathname(new URL(post.link).pathname), `/inosc/${post.slug}/`] as const
    )
  );

  const newsImageDir = path.join(ROOT, 'src/assets/images/news');
  await fs.mkdir(newsImageDir, {recursive: true});

  // Collect all unique images used by the imported posts (featured + inline).
  const imageUrls = new Set<string>();
  for (const post of posts) {
    if (post._featured?.source_url) imageUrls.add(post._featured.source_url);
    const html = post.content?.rendered || '';
    for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
      const src = match[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
      if (src && !src.startsWith('blob:')) imageUrls.add(src);
    }
  }

  const imageMap = new Map<string, string>();
  const usedFileNames = new Set<string>();
  let imageIndex = 0;
  for (const url of imageUrls) {
    imageIndex++;
    const {stem, ext} = safeFilename(url, `image-${imageIndex}`);
    let base = stem;
    let candidate = `${base}${ext}`;
    let suffix = 1;
    while (usedFileNames.has(candidate)) {
      base = `${stem}-${++suffix}`;
      candidate = `${base}${ext}`;
    }
    usedFileNames.add(candidate);
    try {
      const downloaded = await downloadOptimizedImage(url, path.join(newsImageDir, base));
      imageMap.set(url, downloaded.path);
      log.imagesDownloaded++;
      console.log(`  image ${imageIndex}/${imageUrls.size}: ${downloaded.file}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log.imagesFailed.push({url, error: message});
      console.warn(`  image failed: ${url} (${message})`);
    }
  }

  const markdownConverter = makeMarkdownConverter(imageMap, postLinkMap);

  const newsDir = path.join(ROOT, 'src/content/news');
  await fs.mkdir(newsDir, {recursive: true});
  // We fully regenerate news Markdown; remove only .md files generated previously.
  for (const entry of await fs.readdir(newsDir)) {
    if (entry.endsWith('.md')) await fs.unlink(path.join(newsDir, entry));
  }

  const report: Array<{
    file: string;
    slug: string;
    title: string;
    date: string;
    image: string | null;
  }> = [];
  for (const post of posts) {
    const title = cleanText(post.title?.rendered || 'Untitled');
    const html = preprocessHtml(post.content?.rendered || '');
    let body = cleanupMarkdown(markdownConverter.turndown(html));
    if (POST_PROCESSING[post.slug]) body = POST_PROCESSING[post.slug](body);
    const rawExcerpt = cleanText(post.excerpt?.rendered || '');
    const description = truncate(rawExcerpt || cleanText(html).replace(/!\[[^\]]*\]\([^)]*\)/g, ''), 190);
    const featured = post._featured;
    const image = featured?.source_url ? imageMap.get(featured.source_url) : undefined;
    const imageAlt = image ? cleanText(featured?.alt_text || '') || title : '';
    const otherCategories = (post._categories || [])
      .map(category => cleanText(category.name))
      .filter(name => name && name.toLowerCase() !== 'inosc');

    const filename = slugToFilename(post.slug);
    const frontMatter = [
      '---',
      `title: ${JSON.stringify(title)}`,
      `date: ${JSON.stringify(post.date)}`,
      `permalink: ${JSON.stringify(`/inosc/${post.slug}/`)}`,
      `description: ${JSON.stringify(description)}`,
      ...(image ? [`image: ${JSON.stringify(image)}`, `imageAlt: ${JSON.stringify(imageAlt)}`] : []),
      'tags:',
      '  - news',
      'categories:',
      '  - INOSC',
      ...otherCategories.map(category => `  - ${JSON.stringify(category)}`),
      'layout: post.njk',
      '---',
      ''
    ].join('\n');

    await fs.writeFile(path.join(newsDir, filename), `${frontMatter}${body}\n`, 'utf8');
    log.posts++;
    report.push({file: filename, slug: post.slug, title, date: post.date, image: image || null});
    console.log(`  post: ${post.slug}`);
  }

  // Page drafts. These are generated as a starting point and reviewed in git.
  const pageDraftsDir = path.join(ROOT, 'scripts/page-drafts');
  await fs.mkdir(pageDraftsDir, {recursive: true});

  const makePageMarkdown = async (
    key: string,
    {stripLatestPosts = false, stripFromText = null}: {stripLatestPosts?: boolean; stripFromText?: string | null} = {}
  ): Promise<string> => {
    const pageData = pages[key] || pages[String(PAGE_IDS[key])];
    let html = pageData?.content?.rendered || '';
    if (stripFromText) {
      const index = html.indexOf(stripFromText);
      if (index !== -1) html = html.slice(0, index);
    }
    // Collect page inline images into a local map when needed.
    const localPageImages: Record<string, string> = {
      'https://osc-international.com/wp-content/uploads/2023/09/image-2-1024x492.png':
        '/assets/images/pages/starter-kit-steps.png'
    };
    if (stripLatestPosts) {
      html = html.replace(/<h1[^>]*>\s*INOSC News\s*<\/h1>[\s\S]*$/i, '');
    }
    const converter = makeMarkdownConverter(new Map(Object.entries(localPageImages)), postLinkMap);
    return cleanupMarkdown(converter.turndown(preprocessHtml(html)));
  };

  const drafts: Record<string, string> = {
    'vision-mission.md': await makePageMarkdown('vision', {stripLatestPosts: true}),
    'start-your-own-osc.md': await makePageMarkdown('start', {
      stripFromText: '<hr class="wp-block-separator has-alpha-channel-opacity is-style-wide"/>\n\n\n\n<div class="wp-block-group">'
    }),
    'code-of-conduct.md': await makePageMarkdown('codeOfConduct'),
    'inosc-privacy-statement.md': await makePageMarkdown('privacy'),
    'inosc-terms-and-conditions.md': await makePageMarkdown('terms')
  };

  for (const [filename, markdown] of Object.entries(drafts)) {
    await fs.writeFile(path.join(pageDraftsDir, filename), `${markdown}\n`, 'utf8');
  }

  const reportPath = path.join(ROOT, 'scripts/import-report.json');
  await fs.writeFile(
    reportPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        source: SOURCE_PATH || 'WordPress REST API',
        posts: report,
        images: {
          downloaded: log.imagesDownloaded,
          failed: log.imagesFailed,
          mapping: Object.fromEntries(imageMap)
        },
        links: {
          externalized: [...log.externalizedLinks].sort(),
          unwrapped: [...log.unwrappedInternalLinks].sort()
        }
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`\nImported ${log.posts} posts and ${log.imagesDownloaded} images.`);
  console.log(`Page drafts written to scripts/page-drafts/.`);
  if (log.imagesFailed.length) console.warn(`${log.imagesFailed.length} image(s) failed; see import-report.json`);
  if (log.unwrappedInternalLinks.size) {
    console.log(`Unwrapped ${log.unwrappedInternalLinks.size} obsolete internal link target(s):`);
    console.log([...log.unwrappedInternalLinks].sort().join('\n'));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
