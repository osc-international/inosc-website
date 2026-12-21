/**
 * Most adjustments must be made in `./src/_config/*`
 *
 * Hint VS Code for eleventyConfig autocompletion.
 * © Henry Desroches - https://gist.github.com/xdesro/69583b25d281d055cd12b144381123bf
 */

// register dotenv for process.env.* variables to pickup
import dotenv from 'dotenv';
dotenv.config();

// add yaml support
import * as yaml from 'js-yaml';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import type UserConfig from '@11ty/eleventy/UserConfig';

// config import
import {getNews, getEvents, showInSitemap} from './src/_config/collections.ts';
import events from './src/_config/events.ts';
import filters from './src/_config/filters.ts';
import plugins from './src/_config/plugins.ts';
import shortcodes from './src/_config/shortcodes.ts';

export default async function (eleventyConfig: UserConfig) {
  // --------------------- Events: before build
  eleventyConfig.on('eleventy.before', async () => {
    await events.buildAllCss();
    await events.buildAllJs();
  });

  // --------------------- custom watch targets
  eleventyConfig.addWatchTarget('./src/assets/**/*.{css,js,ts,svg,png,jpeg,jpg,webp}');
  eleventyConfig.addWatchTarget('./src/_includes/**/*.njk');

  // --------------------- layout aliases
  eleventyConfig.addLayoutAlias('base', 'base.njk');
  eleventyConfig.addLayoutAlias('page', 'page.njk');
  eleventyConfig.addLayoutAlias('post', 'post.njk');

  // --------------------- Collections
  eleventyConfig.addCollection('news', getNews);
  eleventyConfig.addCollection('events', getEvents);
  eleventyConfig.addCollection('showInSitemap', showInSitemap);

  // --------------------- Plugins
  eleventyConfig.addPlugin(plugins.htmlConfig);
  eleventyConfig.addPlugin(plugins.drafts);
  eleventyConfig.addPlugin(plugins.EleventyRenderPlugin);
  eleventyConfig.addPlugin(plugins.rss);
  eleventyConfig.addPlugin(plugins.syntaxHighlight);

  eleventyConfig.addPlugin(plugins.eleventyImageTransformPlugin, {
    formats: ['webp', 'jpeg'],
    widths: ['auto'],
    urlPath: '/assets/images/optimized/',
    outputDir: './dist/assets/images/optimized/',
    htmlOptions: {
      imgAttributes: {
        loading: 'lazy',
        decoding: 'async',
        sizes: 'auto'
      },
      pictureAttributes: {}
    }
  });

  // --------------------- bundle
  eleventyConfig.addBundle('css', {hoist: true});
  eleventyConfig.addBundle('js', {hoist: true});

  // --------------------- Library and Data
  eleventyConfig.setLibrary('md', plugins.markdownLib);
  eleventyConfig.addDataExtension('yaml', (contents: string) => yaml.load(contents));

  // Eleventy's built-in JS data loader only resolves .js/.mjs/.cjs. TS data
  // files are imported through the active tsx loader instead.
  eleventyConfig.addDataExtension('ts', {
    read: false,
    parser: async (filePath: string) => {
      const url = pathToFileURL(path.resolve(filePath));
      url.searchParams.set('_cache_bust', String(Date.now()));
      const imported = (await import(url.href)) as Record<string, unknown>;
      const keys = Object.keys(imported);
      if (keys.length === 1 && keys[0] === 'default') return imported.default;
      return {...imported};
    }
  });

  // --------------------- Filters
  eleventyConfig.addFilter('toIsoString', filters.toISOString);
  eleventyConfig.addFilter('formatDate', filters.formatDate);
  eleventyConfig.addFilter('markdownFormat', filters.markdownFormat);
  eleventyConfig.addFilter('striptags', filters.striptags);
  eleventyConfig.addFilter('slugify', filters.slugifyString);
  eleventyConfig.addFilter('isUpcoming', filters.isUpcoming);

  // --------------------- Shortcodes
  eleventyConfig.addShortcode('svg', shortcodes.svgShortcode);
  eleventyConfig.addShortcode('image', shortcodes.imageShortcode);
  eleventyConfig.addShortcode('imageKeys', shortcodes.imageKeysShortcode);
  eleventyConfig.addShortcode('year', () => `${new Date().getFullYear()}`);

  // --------------------- Passthrough File Copy

  // -- same path
  eleventyConfig.addPassthroughCopy('src/assets/fonts/');
  eleventyConfig.addPassthroughCopy('src/assets/images/template');
  // Mixed SVG/PNG community logos are served as supplied (no rasterising of SVGs).
  eleventyConfig.addPassthroughCopy('src/assets/images/osc-logos');

  eleventyConfig.addPassthroughCopy({
    // -- favicons and manifest icons to the site root
    'src/assets/images/favicon/*': '/',
    // -- files that are referenced outside HTML <img> pipelines:
    //    CSS background, Open Graph images, structured data and news feed images
    'src/assets/images/og/*': '/assets/images/og/',
    'src/assets/images/news/*': '/assets/images/news/',
    'src/assets/images/inosc-world.png': '/assets/images/inosc-world.png',
    'src/assets/images/inosc-logo.png': '/assets/images/inosc-logo.png'
  });

  // ---------------------- ignore test files
  if (process.env.ELEVENTY_ENV != 'test') {
    eleventyConfig.ignores.add('src/common/pa11y.njk');
  }

  // --------------------- general config
  return {
    markdownTemplateEngine: 'njk',

    dir: {
      output: 'dist',
      input: 'src',
      includes: '_includes',
      layouts: '_layouts'
    }
  };
}
