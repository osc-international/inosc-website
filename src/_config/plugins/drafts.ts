import type UserConfig from '@11ty/eleventy/UserConfig';

interface DraftableData {
  draft?: boolean;
  permalink?: unknown;
  eleventyExcludeFromCollections?: boolean;
}

export const drafts = (eleventyConfig: UserConfig): void => {
  eleventyConfig.addGlobalData('eleventyComputed.permalink', function () {
    return (data: DraftableData) => {
      // Always skip during non-watch/serve builds
      if (data.draft && !process.env.BUILD_DRAFTS) {
        return false; // Ensure templates that use this handle it correctly
      }
      return data.permalink;
    };
  });

  // When `eleventyExcludeFromCollections` is true, the file is not included in any collections
  eleventyConfig.addGlobalData('eleventyComputed.eleventyExcludeFromCollections', function () {
    return (data: DraftableData) => {
      // Always exclude from non-watch/serve builds
      if (data.draft && !process.env.BUILD_DRAFTS) {
        return true;
      }

      return data.eleventyExcludeFromCollections ?? false;
    };
  });

  eleventyConfig.on('eleventy.before', ({runMode}: {runMode: string}) => {
    // Set the environment variable
    if (runMode === 'serve' || runMode === 'watch') {
      process.env.BUILD_DRAFTS = 'true';
    }
  });
};
