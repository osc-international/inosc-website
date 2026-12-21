// Ambient declarations for Eleventy packages that do not ship TypeScript types.

declare module '@11ty/eleventy' {
  export const EleventyRenderPlugin: unknown;
}

declare module '@11ty/eleventy-plugin-rss' {
  const plugin: unknown;
  export default plugin;
}

declare module '@11ty/eleventy-plugin-syntaxhighlight' {
  const plugin: unknown;
  export default plugin;
}

declare module '@11ty/eleventy-img' {
  interface ImageEntry {
    url: string;
    width: number;
    height: number;
    sourceType: string;
    srcset: string;
  }

  type ImageFunction = (
    src: string,
    options: Record<string, unknown>
  ) => Promise<Record<string, ImageEntry[]>>;

  const Image: ImageFunction;
  export default Image;
  export const eleventyImageTransformPlugin: unknown;
}

declare module '@11ty/eleventy/UserConfig' {
  export default interface UserConfig {
    ignores: {add(pattern: string): void};
    on(event: string, callback: (...args: any[]) => any): void;
    addWatchTarget(target: string): void;
    addLayoutAlias(alias: string, layout: string): void;
    addCollection(name: string, callback: (...args: any[]) => any): void;
    addPlugin(plugin: any, options?: any): void;
    addGlobalData(name: string, value: any): void;
    addTransform(name: string, callback: (...args: any[]) => any): void;
    addBundle(name: string, options?: any): void;
    setLibrary(name: string, library: any): void;
    addDataExtension(
      extension: string,
      parser:
        | ((...args: any[]) => any)
        | {
            parser: (...args: any[]) => any;
            read?: boolean;
          }
    ): void;
    addFilter(name: string, callback: (...args: any[]) => any): void;
    addShortcode(name: string, callback: (...args: any[]) => any): void;
    addPassthroughCopy(input: string | Record<string, string>): void;
  }
}
