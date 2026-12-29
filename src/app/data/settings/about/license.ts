import license from '../../../../../LICENSE' with { loader: 'text' };

export const LICENSE_PARAGRAPHS: string[] = license
  .trim()
  .split(/\n\s*\n/)
  .map((paragraph) => paragraph.replace(/\s*\n/g, ' '));
