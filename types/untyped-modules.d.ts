// Ambient declarations for third-party Node-side dependencies without types.

declare module '@toycode/markdown-it-class' {
  import type MarkdownIt from 'markdown-it';
  const plugin: MarkdownIt.PluginSimple;
  export default plugin;
}

declare module 'markdown-it-abbr' {
  import type MarkdownIt from 'markdown-it';
  const plugin: MarkdownIt.PluginSimple;
  export default plugin;
}

declare module 'markdown-it-emoji' {
  import type MarkdownIt from 'markdown-it';
  export const full: MarkdownIt.PluginSimple;
}

declare module 'markdown-it-footnote' {
  import type MarkdownIt from 'markdown-it';
  const plugin: MarkdownIt.PluginSimple;
  export default plugin;
}

declare module 'markdown-it-link-attributes' {
  import type MarkdownIt from 'markdown-it';
  interface LinkAttributesOptions {
    matcher?: (href: string) => boolean;
    attrs?: Record<string, string>;
  }
  const plugin: MarkdownIt.PluginWithOptions<LinkAttributesOptions[]>;
  export default plugin;
}

declare module 'markdown-it-mark' {
  import type MarkdownIt from 'markdown-it';
  const plugin: MarkdownIt.PluginSimple;
  export default plugin;
}

declare module 'postcss-import' {
  import type {Plugin} from 'postcss';
  const plugin: Plugin;
  export default plugin;
}

declare module 'postcss-import-ext-glob' {
  import type {Plugin} from 'postcss';
  const plugin: Plugin;
  export default plugin;
}

declare module 'postcss-js' {
  import type {Root} from 'postcss';
  import type {CSSRuleObject} from 'tailwindcss/types/config';
  const postcssJs: {
    objectify(root: Root): CSSRuleObject;
  };
  export default postcssJs;
}

declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown';
  export const gfm: TurndownService.Plugin;
}
