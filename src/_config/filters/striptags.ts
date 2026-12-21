export const striptags = (string: string): string => {
  return string.replace(/<[^>]*>?/gm, '');
};
