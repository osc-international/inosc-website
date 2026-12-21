import {toISOString, formatDate} from './filters/dates.js';
import {markdownFormat} from './filters/markdown-format.js';
import {striptags} from './filters/striptags.js';
import {slugifyString} from './filters/slugify.js';

export default {
  toISOString,
  formatDate,
  markdownFormat,
  striptags,
  slugifyString,
  isUpcoming
};

export function isUpcoming(items) {
  const now = new Date();
  return items.filter(item => new Date(item.date) >= now);
}
