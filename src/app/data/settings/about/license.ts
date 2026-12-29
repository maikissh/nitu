import license from '../../../../../LICENSE' with { loader: 'text' };
import notice from '../../../../../NOTICE' with { loader: 'text' };

export interface LicenseBlock {
  kind: 'heading' | 'text' | 'item';
  text: string;
}

const CENTERED = /^ {10,}/;
const SECTION = /^  \d+\. [^\n]+$/;
const INDENTED = /^ {4}/;

export const LICENSE_BLOCKS: LicenseBlock[] = [notice, license].flatMap((document) =>
  document
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim())
    .map((paragraph) => ({
      kind: kindOf(paragraph.replace(/^\n+|\s+$/g, '')),
      text: paragraph.replace(/\s*\n\s*/g, ' ').trim(),
    })),
);

function kindOf(paragraph: string): LicenseBlock['kind'] {
  if (CENTERED.test(paragraph) || SECTION.test(paragraph)) {
    return 'heading';
  }
  return INDENTED.test(paragraph) ? 'item' : 'text';
}
