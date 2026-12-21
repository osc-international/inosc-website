import dayjs from 'dayjs';

/** Converts the given date string to ISO8601 format. */
export const toISOString = (dateString: string): string => dayjs(dateString).toISOString();

/** Formats a date using dayjs's conventions: https://day.js.org/docs/en/display/format */
export const formatDate = (date: string | Date, format: string): string => dayjs(date).format(format);
