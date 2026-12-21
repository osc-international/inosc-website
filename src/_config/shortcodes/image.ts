import Image from '@11ty/eleventy-img';
import path from 'node:path';

interface ImageOptions {
  src: string;
  alt?: string;
  caption?: string;
  loading?: string;
  containerClass?: string;
  imageClass?: string;
  widths?: number[];
  sizes?: string;
  formats?: string[];
}

type ImageAttributeValue = string | number | undefined;

const stringifyAttributes = (attributeMap: Record<string, ImageAttributeValue>): string => {
  return Object.entries(attributeMap)
    .map(([attribute, value]) => {
      if (typeof value === 'undefined') return '';
      return `${attribute}="${value}"`;
    })
    .join(' ');
};

const errorSrcRequired = (shortcodeName: string): never => {
  throw new Error(`src parameter is required for {% ${shortcodeName} %} shortcode`);
};

// Handles image processing
const processImage = async (options: ImageOptions): Promise<string> => {
  let {
    src,
    alt = '',
    caption = '',
    loading = 'lazy',
    containerClass,
    imageClass,
    widths = [650, 1200],
    sizes = 'auto',
    formats = ['webp', 'jpeg']
  } = options;

  // Prepend "./src" if not present
  if (!src.startsWith('./src')) {
    src = `./src${src}`;
  }

  const metadata = await Image(src, {
    widths: [...widths],
    formats: [...formats],
    transformOnRequest: process.env.ELEVENTY_RUN_MODE === 'serve',
    urlPath: '/assets/images/',
    outputDir: './dist/assets/images/',
    filenameFormat: (id: string, src: string, width: number, format: string, options: unknown) => {
      const extension = path.extname(src);
      const name = path.basename(src, extension);
      return `${name}-${width}w.${format}`;
    }
  });

  const lowsrc = metadata.jpeg[metadata.jpeg.length - 1];

  const imageSources = Object.values(metadata)
    .map(imageFormat => {
      return `  <source type="${imageFormat[0].sourceType}" srcset="${imageFormat
        .map(entry => entry.srcset)
        .join(', ')}" sizes="${sizes}">`;
    })
    .join('\n');

  const imageAttributes = stringifyAttributes({
    'src': lowsrc.url,
    'width': lowsrc.width,
    'height': lowsrc.height,
    alt,
    loading,
    'decoding': loading === 'eager' ? 'sync' : 'async',
    ...(imageClass && {class: imageClass}),
    'eleventy:ignore': ''
  });

  const pictureElement = `<picture> ${imageSources}<img ${imageAttributes}></picture>`;

  return caption
    ? `<figure slot="image"${containerClass ? ` class="${containerClass}"` : ''}>${pictureElement}<figcaption>${caption}</figcaption></figure>`
    : `<picture slot="image"${containerClass ? ` class="${containerClass}"` : ''}>${imageSources}<img ${imageAttributes}></picture>`;
};

// Positional parameters (legacy)
export const imageShortcode = async (
  src: string,
  alt?: string,
  caption?: string,
  loading?: string,
  containerClass?: string,
  imageClass?: string,
  widths?: number[],
  sizes?: string,
  formats?: string[]
): Promise<string> => {
  if (!src) {
    errorSrcRequired('image');
  }
  return processImage({
    src,
    alt,
    caption,
    loading,
    containerClass,
    imageClass,
    widths,
    sizes,
    formats
  });
};

// Named parameters
export const imageKeysShortcode = async (options: Partial<ImageOptions> = {}): Promise<string> => {
  if (!options.src) {
    errorSrcRequired('imageKeys');
  }
  return processImage(options as ImageOptions);
};
