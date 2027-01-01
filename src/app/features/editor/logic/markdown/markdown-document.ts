import {
  Editor,
  commandsCtx,
  defaultValueCtx,
  documentSerializerCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  markdownSourceKey,
  preserveSourceCtx,
  rootCtx,
} from '@milkdown/kit/core';
import { history } from '@milkdown/kit/plugin/history';
import {
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/kit/preset/commonmark';
import { gfm, taskCheckboxPlugin, toggleStrikethroughCommand } from '@milkdown/kit/preset/gfm';
import { EditorView } from '@milkdown/kit/prose/view';
import { $prose } from '@milkdown/kit/utils';

import { editReports } from './editing/edit-reports';

import { centeredContent } from './blocks/centered-blocks';
import { cleanEmptyBlocks, emptyBlocks } from './blocks/empty-items';
import { commonmarkWithWrittenHeadings } from './blocks/heading-rule';
import { listKeys } from './editing/list-keys';
import { readMarkedBlocks } from './blocks/marked-blocks';
import { MarkedBlocks } from './selection/marked-passage';
import { markedTasks } from './editing/marked-tasks';
import {
  cursorPlace,
  moveCursorOutOfSelection,
  pasteClipboard,
  takeSelection,
  wordUnder,
} from './editing/pointer-and-clipboard';
import { ImageAddress, shownImages } from './resources/shown-images';
import { SpelledWord } from './spelling/spelled-words';
import { Spelling, misspelledAt, setSpelling, spellingMarks } from './spelling/spelling-marks';
import { holdsWord, replaceWord } from './editing/word-replacement';
import { textSelectionPlugin } from './selection/text-selection';

export type FormatAction =
  | 'paragraph'
  | 'heading-1'
  | 'heading-2'
  | 'heading-3'
  | 'bold'
  | 'italic'
  | 'strike'
  | 'code'
  | 'bullet-list'
  | 'ordered-list'
  | 'task-list'
  | 'quote';

export interface MarkdownDocument {
  format(action: FormatAction): void;
  focus(): void;
  cursorPlace(): { x: number; y: number };
  moveCursorOutOfSelection(x: number, y: number): void;
  takeSelection(action: 'cut' | 'copy'): void;
  paste(): Promise<void>;
  markedBlocks(): MarkedBlocks;
  setSpelling(spelling: Spelling | null): void;
  misspelledAt(target?: EventTarget | null): SpelledWord | null;
  wordUnder(point?: { x: number; y: number }): SpelledWord | null;
  holdsWord(word: SpelledWord): boolean;
  replaceWord(word: SpelledWord, replacement: string): void;
  setLabel(label: string): void;
  markdown(): string;
  imagesSettled(): Promise<unknown>;
  flush(): void;
  destroy(): Promise<unknown>;
}

export async function createMarkdownDocument(
  root: HTMLElement,
  text: string,
  label: string,
  onChange: (text: string) => void,
  later: { delay: number; edited: () => void } = { delay: 0, edited: () => {} },
  addressOf: ImageAddress = async () => null,
): Promise<MarkdownDocument> {
  const markdown = (): string =>
    editor.action((ctx) => {
      const { state } = ctx.get(editorViewCtx);
      const serialize = ctx.get(documentSerializerCtx);
      return cleanEmptyBlocks(serialize(state.doc, markdownSourceKey.getState(state)));
    });
  const reports = editReports(() => onChange(markdown()), later.delay, later.edited);
  const images = shownImages(addressOf);
  const editor: Editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, text);
      ctx.set(preserveSourceCtx, true);
      ctx.update(editorViewOptionsCtx, (options) => ({
        ...options,
        attributes: attributesFor(label),
      }));
    })
    .use(commonmarkWithWrittenHeadings)
    .use(gfm)
    .use(emptyBlocks)
    .use(markedTasks)
    .use(listKeys)
    .use(centeredContent)
    .use(spellingMarks)
    .use(taskCheckboxPlugin)
    .use(history)
    .use($prose(textSelectionPlugin))
    .use($prose(() => reports.plugin))
    .use($prose(() => images.plugin))
    .create();

  const toTaskList = () =>
    editor.action((ctx) => {
      const commands = ctx.get(commandsCtx);
      const view = ctx.get(editorViewCtx);
      if (view.state.selection.$from.parent.type.name === 'heading') {
        commands.call(turnIntoTextCommand.key);
      }
      commands.call(wrapInBulletListCommand.key);
      const { $from } = view.state.selection;
      for (let depth = $from.depth; depth > 0; depth--) {
        if ($from.node(depth).type.name === 'list_item') {
          view.dispatch(view.state.tr.setNodeAttribute($from.before(depth), 'checked', false));
          return;
        }
      }
    });

  const run = (action: Exclude<FormatAction, 'task-list'>) =>
    editor.action((ctx) => {
      const commands = ctx.get(commandsCtx);
      const actions = {
        paragraph: () => commands.call(turnIntoTextCommand.key),
        'heading-1': () => commands.call(wrapInHeadingCommand.key, 1),
        'heading-2': () => commands.call(wrapInHeadingCommand.key, 2),
        'heading-3': () => commands.call(wrapInHeadingCommand.key, 3),
        bold: () => commands.call(toggleStrongCommand.key),
        italic: () => commands.call(toggleEmphasisCommand.key),
        strike: () => commands.call(toggleStrikethroughCommand.key),
        code: () => commands.call(toggleInlineCodeCommand.key),
        'bullet-list': () => commands.call(wrapInBulletListCommand.key),
        'ordered-list': () => commands.call(wrapInOrderedListCommand.key),
        quote: () => commands.call(wrapInBlockquoteCommand.key),
      };
      actions[action]();
    });

  const inView = <T>(act: (view: EditorView) => T): T =>
    editor.action((ctx) => act(ctx.get(editorViewCtx)));

  return {
    format(action) {
      if (action === 'task-list') {
        toTaskList();
      } else {
        run(action);
      }
      inView((view) => view.focus());
    },
    focus: () => inView((view) => view.focus()),
    cursorPlace: () => inView(cursorPlace),
    moveCursorOutOfSelection: (x, y) => inView((view) => moveCursorOutOfSelection(view, x, y)),
    takeSelection: (action) => inView((view) => takeSelection(view, action)),
    paste: () => inView(pasteClipboard),
    markedBlocks: () => editor.action(readMarkedBlocks),
    setSpelling: (spelling) => inView((view) => setSpelling(view, spelling)),
    misspelledAt: (target) => inView((view) => misspelledAt(view, target)),
    wordUnder: (point) => inView((view) => wordUnder(view, point)),
    holdsWord: (word) => inView((view) => holdsWord(view.state.doc, word)),
    replaceWord: (word, replacement) => inView((view) => replaceWord(view, word, replacement)),
    setLabel(next) {
      editor.action((ctx) => ctx.get(editorViewCtx).setProps({ attributes: attributesFor(next) }));
    },
    markdown,
    imagesSettled: images.settled,
    flush: reports.flush,
    destroy: () => {
      reports.cancel();
      return editor.destroy();
    },
  };
}

function attributesFor(label: string): Record<string, string> {
  return { 'aria-label': label, spellcheck: 'false' };
}
