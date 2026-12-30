import {
  commonmark,
  headingSchema,
  wrapInHeadingInputRule,
} from '@milkdown/kit/preset/commonmark';
import { textblockTypeInputRule } from '@milkdown/kit/prose/inputrules';
import { $inputRule } from '@milkdown/kit/utils';

const writtenLevelRule = $inputRule((ctx) =>
  textblockTypeInputRule(/^(#{1,6})\s$/, headingSchema.type(ctx), (match) => ({
    level: match[1].length,
  })),
);

export const commonmarkWithWrittenHeadings = [
  ...commonmark.filter((plugin) => plugin !== wrapInHeadingInputRule),
  writtenLevelRule,
].flat();
