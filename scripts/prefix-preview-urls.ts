// Previews are served from a subpath (e.g. /pages@123/), but the site emits
// root-relative URLs. Prefix them after the build when PATH_PREFIX is set.
// Without PATH_PREFIX this script does nothing, so production builds are
// unaffected.
import {readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const rawPrefix = process.env.PATH_PREFIX || '';
const prefix = rawPrefix.replace(/\/+$/, '');

if (!prefix) {
  process.exit(0);
}

const root = process.argv[2] || 'dist';
const base = `${prefix}/`;
const prefixPath = base.slice(1);

// Leave protocol-relative URLs (//host/…) and URLs that are already prefixed.
function needsPrefix(rest: string): boolean {
  return !rest.startsWith('/') && !rest.startsWith(prefixPath);
}

function rewriteUrls(content: string, file: string): string {
  let output = content.replace(
    /(\s(?:href|src|poster|content)=")\//g,
    (match: string, attribute: string, offset: number, string: string) => {
      const rest = string.slice(offset + match.length);
      return needsPrefix(rest) ? `${attribute}${base}` : match;
    }
  );

  // Every candidate in srcset / imagesrcset.
  output = output.replace(/(\s(?:srcset|imagesrcset)=")([^"]*)"/g, (match: string, attribute: string, value: string) => {
    const rewritten = value.replace(/(^|,\s*)\//g, (candidate: string, leading: string, offset: number, string: string) => {
      const rest = string.slice(offset + candidate.length);
      return needsPrefix(rest) ? `${leading}${base}` : candidate;
    });
    return `${attribute}${rewritten}"`;
  });

  // Meta refresh targets: content="0; url=/events/".
  output = output.replace(/(\scontent=")([^"]*)"/g, (match: string, attribute: string, value: string) => {
    const rewritten = value.replace(/(\burl=)\//g, (urlMatch: string, lead: string, offset: number, string: string) => {
      const rest = string.slice(offset + urlMatch.length);
      return needsPrefix(rest) ? `${lead}${base}` : urlMatch;
    });
    return `${attribute}${rewritten}"`;
  });

  if (file.endsWith('.html')) {
    // Script redirects used by the legacy URL redirect pages.
    output = output.replace(/(window\.location\.replace\(\s*)(["'])\//g, (match: string, call: string, quote: string, offset: number, string: string) => {
      const rest = string.slice(offset + match.length);
      return needsPrefix(rest) ? `${call}${quote}${base}` : match;
    });

    // url(/…) in the inlined production CSS.
    output = output.replace(/url\(\//g, (match: string, offset: number, string: string) => {
      const rest = string.slice(offset + match.length);
      return needsPrefix(rest) ? `url(${base}` : match;
    });
  }

  // url(/…) in standalone stylesheets, if any are emitted.
  if (file.endsWith('.css')) {
    output = output.replace(/url\(\//g, (match: string, offset: number, string: string) => {
      const rest = string.slice(offset + match.length);
      return needsPrefix(rest) ? `url(${base}` : match;
    });
  }

  return output;
}

async function* walk(directory: string): AsyncGenerator<string> {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* walk(fullPath);
    } else {
      yield fullPath;
    }
  }
}

for await (const file of walk(root)) {
  if (!/\.(html|css)$/.test(file)) continue;

  const content = await readFile(file, 'utf8');
  const output = rewriteUrls(content, file);

  if (output !== content) {
    await writeFile(file, output);
  }
}
