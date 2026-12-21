/**
 * Credits:
 * - © Andy Bell - https://buildexcellentwebsit.es/
 */

/**
 * Converts human readable tokens into tailwind config friendly ones
 *
 * @param {array} tokens {name: string, value: any}
 * @return {object} {key, value}
 */

import slugify from 'slugify';

interface NamedToken<T> {
  name: string;
  value: T;
}

export const tokensToTailwind = <T>(tokens: NamedToken<T>[]): Record<string, T> => {
  const nameSlug = (text: string): string => slugify(text, {lower: true});
  const response: Record<string, T> = {};

  tokens.forEach(({name, value}) => {
    response[nameSlug(name)] = value;
  });

  return response;
};
