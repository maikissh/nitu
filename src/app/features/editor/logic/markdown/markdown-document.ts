import {
  Editor,
  commandsCtx,
  defaultValueCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  preserveSourceCtx,
  rootCtx,
} from '@milkdown/kit/core';
import { history } from '@milkdown/kit/plugin/history';
import { listener, listenerConfigCtx, listenerCtx } from '@milkdown/kit/plugin/listener';
import {
  commonmark,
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

import { bareEmptyItems } from './empty-items';
import { markedTasks } from './marked-tasks';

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
  setLabel(label: string): void;
  destroy(): Promise<unknown>;
}

export async function createMarkdownDocument(
  root: HTMLElement,
  text: string,
  label: string,
  onChange: (text: string) => void,
): Promise<MarkdownDocument> {
  const editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, text);
      ctx.set(preserveSourceCtx, true);
      ctx.set(listenerConfigCtx, { debounce: 0 });
      ctx.get(listenerCtx).markdownUpdated((_, markdown) =>
        onChange(bareEmptyItems(markdown)),
      );
      ctx.update(editorViewOptionsCtx, (options) => ({
        ...options,
        attributes: attributesFor(label),
      }));
    })
    .use(commonmark)
    .use(gfm)
    .use(markedTasks)
    .use(taskCheckboxPlugin)
    .use(history)
    .use(listener)
    .create();

  const toTaskList = () =>
    editor.action((ctx) => {
      ctx.get(commandsCtx).call(wrapInBulletListCommand.key);
      const view = ctx.get(editorViewCtx);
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

  return {
    format(action) {
      if (action === 'task-list') {
        toTaskList();
      } else {
        run(action);
      }
      editor.action((ctx) => ctx.get(editorViewCtx).focus());
    },
    setLabel(next) {
      editor.action((ctx) => ctx.get(editorViewCtx).setProps({ attributes: attributesFor(next) }));
    },
    destroy: () => editor.destroy(),
  };
}

function attributesFor(label: string): Record<string, string> {
  return { 'aria-label': label, spellcheck: 'false' };
}
