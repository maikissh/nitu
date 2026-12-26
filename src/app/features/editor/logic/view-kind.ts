import { languageOf } from './editor-languages';

export type ViewKind = 'markdown' | 'html' | 'svg' | 'image' | 'pdf';

const IMAGE = /\.(avif|bmp|gif|ico|jpe?g|png|webp)$/i;
const PDF = /\.pdf$/i;
const SVG = /\.svg$/i;

export function viewKindOf(path: string): ViewKind | null {
  if (IMAGE.test(path)) {
    return 'image';
  }
  if (PDF.test(path)) {
    return 'pdf';
  }
  if (SVG.test(path)) {
    return 'svg';
  }
  const language = languageOf(path);
  if (language === 'markdown') {
    return 'markdown';
  }
  return language === 'angular' ? 'html' : null;
}
