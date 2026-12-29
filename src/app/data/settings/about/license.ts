import license from '../../../../../LICENSE' with { loader: 'text' };
import notice from '../../../../../NOTICE' with { loader: 'text' };

export interface LicenseBlock {
  kind: 'heading' | 'section' | 'text' | 'item' | 'code';
  marker: string;
  text: string;
}

const CENTERED = /^ {10,}/;
const SECTION = /^  \d+\. [^\n]+$/;
const ITEM = /^(?: {4})?([a-z]\)|\d+\.)\s+/;
const CODE = /^ {4}/;
const SHORT_LINE = 50;

export const LICENSE_DOCUMENTS: LicenseBlock[][] = [notice, license].map((document) =>
  document
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim())
    .map((paragraph) => blockOf(paragraph.replace(/^\n+|\s+$/g, ''))),
);

function blockOf(paragraph: string): LicenseBlock {
  if (CENTERED.test(paragraph)) {
    return { kind: 'heading', marker: '', text: linesOf(paragraph).join('\n') };
  }
  if (SECTION.test(paragraph)) {
    return { kind: 'section', marker: '', text: paragraph.trim() };
  }
  const item = ITEM.exec(paragraph);
  if (item) {
    return { kind: 'item', marker: item[1], text: linesOf(paragraph.slice(item[0].length)).join(' ') };
  }
  if (CODE.test(paragraph)) {
    return { kind: 'code', marker: '', text: paragraph.replace(/^ {4}/gm, '') };
  }
  const lines = linesOf(paragraph);
  const isWrapped = lines.slice(0, -1).some((line) => line.length >= SHORT_LINE);
  return { kind: 'text', marker: '', text: lines.join(isWrapped ? ' ' : '\n') };
}

function linesOf(paragraph: string): string[] {
  return paragraph.split('\n').map((line) => line.trim());
}
