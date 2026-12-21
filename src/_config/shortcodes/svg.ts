/**
 * Inlines an SVG from src/assets/svg with optional accessibility and styling attributes.
 *
 * @param {string} svgName - path below src/assets/svg, without the .svg extension.
 * @param {string} [ariaName=''] - accessible label; when omitted the icon is aria-hidden.
 * @param {string} [className=''] - CSS class name(s).
 * @param {string} [styleName=''] - inline style.
 */
import {readFileSync} from 'node:fs';

export const svgShortcode = (
  svgName: string,
  ariaName = '',
  className = '',
  styleName = ''
): string => {
  const svgData = readFileSync(`./src/assets/svg/${svgName}.svg`, 'utf8');
  return svgData.replace(
    /<svg(.*?)>/,
    `<svg$1 ${ariaName ? `aria-label="${ariaName}"` : 'aria-hidden="true"'} ${className ? `class="${className}"` : ''} ${styleName ? `style="${styleName}"` : ''}>`
  );
};
