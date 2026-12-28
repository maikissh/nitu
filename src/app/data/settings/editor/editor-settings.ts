import { AppData, EditorSettings } from '../../models';
import { DEFAULT_FONT_SIZE, isFontSize } from '../appearance/font-sizes';

export const TAB_SIZES: readonly number[] = [2, 4, 8];

const DEFAULTS: EditorSettings = { fontSize: DEFAULT_FONT_SIZE, lineWrapping: true, tabSize: null };

export function isTabSize(value: unknown): value is number {
  return TAB_SIZES.includes(value as number);
}

export function editorSettings(data: AppData): EditorSettings {
  return { ...DEFAULTS, ...data.editor };
}

export function setEditorSettings(data: AppData, changes: Partial<EditorSettings>): AppData | null {
  const next = { ...editorSettings(data), ...changes };
  if (!isFontSize(next.fontSize) || (next.tabSize !== null && !isTabSize(next.tabSize))) {
    return null;
  }
  const editor = {
    ...(next.fontSize === DEFAULTS.fontSize ? {} : { fontSize: next.fontSize }),
    ...(next.lineWrapping ? {} : { lineWrapping: false }),
    ...(next.tabSize === null ? {} : { tabSize: next.tabSize }),
  };
  const { editor: _, ...rest } = data;
  return Object.keys(editor).length ? { ...rest, editor } : rest;
}
