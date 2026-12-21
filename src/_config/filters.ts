import {toISOString, formatDate} from './filters/dates.ts';
import {markdownFormat} from './filters/markdown-format.ts';
import {striptags} from './filters/striptags.ts';
import {slugifyString} from './filters/slugify.ts';

interface DatedItem {
  date: string | Date;
}

export default {
  toISOString,
  formatDate,
  markdownFormat,
  striptags,
  slugifyString,
  isUpcoming
};

export function isUpcoming<T extends DatedItem>(items: T[]): T[] {
  const now = new Date();
  return items.filter(item => new Date(item.date) >= now);
}
