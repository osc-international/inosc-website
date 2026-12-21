import slugify from 'slugify';

/** Converts string to a slug form. */
export const slugifyString = (str: string): string => {
  return slugify(str, {
    replacement: '-',
    remove: /[#,&,+()$~%.'":*¿?¡!<>{}]/g,
    lower: true
  });
};
