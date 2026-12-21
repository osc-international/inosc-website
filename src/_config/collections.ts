interface CollectionItem {
  date: number;
}

interface CollectionApi {
  getFilteredByTag(tag: string): CollectionItem[];
  getFilteredByGlob(glob: string): unknown[];
}

/** News collection, newest first. */
export const getNews = (collection: CollectionApi) =>
  collection.getFilteredByTag('news').sort((a, b) => b.date - a.date);

/** Events collection, soonest first. */
export const getEvents = (collection: CollectionApi) =>
  collection.getFilteredByTag('events').sort((a, b) => a.date - b.date);

/** All pages that should be considered for sitemap.xml and pa11y. */
export const showInSitemap = (collection: CollectionApi) => {
  return collection.getFilteredByGlob('./src/**/*.{md,njk}');
};
