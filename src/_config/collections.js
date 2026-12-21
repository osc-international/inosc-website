/** News collection, newest first. */
export const getNews = collection =>
  collection.getFilteredByTag('news').sort((a, b) => b.date - a.date);

/** Events collection, soonest first. */
export const getEvents = collection =>
  collection.getFilteredByTag('events').sort((a, b) => a.date - b.date);

/** All pages that should be considered for sitemap.xml and pa11y. */
export const showInSitemap = collection => {
  return collection.getFilteredByGlob('./src/**/*.{md,njk}');
};
