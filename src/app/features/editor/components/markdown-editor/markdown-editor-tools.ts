import { IconName } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { FormatAction } from '../../logic/markdown/markdown-document';

export interface Tool {
  action: FormatAction;
  glyph?: string;
  icon?: IconName;
  starts?: boolean;
}

export const TOOLS: readonly Tool[] = [
  { action: 'paragraph', glyph: '¶' },
  { action: 'heading-1', glyph: 'H1' },
  { action: 'heading-2', glyph: 'H2' },
  { action: 'heading-3', glyph: 'H3' },
  { action: 'bold', starts: true },
  { action: 'italic' },
  { action: 'strike', glyph: 'S' },
  { action: 'code', icon: 'code' },
  { action: 'bullet-list', icon: 'list', starts: true },
  { action: 'ordered-list', icon: 'list-ordered' },
  { action: 'task-list', icon: 'square-check' },
  { action: 'quote', icon: 'quote', starts: true },
];

export function toolTexts(tool: Tool): Tool & { label: string; text?: string } {
  const { code, tools, boldGlyph, italicGlyph } = texts().editor;
  const label = tool.action === 'code' ? code : tools[tool.action];
  const glyphs: Partial<Record<FormatAction, string>> = { bold: boldGlyph, italic: italicGlyph };
  return { ...tool, label, text: tool.glyph ?? glyphs[tool.action] };
}
