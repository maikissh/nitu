import { extendListItemSchemaForTask } from '@milkdown/kit/preset/gfm';
import { Plugin } from '@milkdown/kit/prose/state';
import { $prose, $remark } from '@milkdown/kit/utils';

interface MarkdownNode {
  type: string;
  value?: string;
  checked?: boolean | null;
  taskMark?: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: MarkdownNode[];
}

const DONE_MARK = '✅';
const FAILED_MARK = '❌';
const EMPTY_TASK = /^\[([ xX])\]$/;
const MARKED_TASK = new RegExp(`^\\[(${DONE_MARK}|${FAILED_MARK})\\](?:[ \\t]+|$)`);

function readTaskMarks(node: MarkdownNode): void {
  node.children?.forEach(readTaskMarks);
  if (node.type !== 'listItem' || typeof node.checked === 'boolean') {
    return;
  }
  const paragraph = node.children?.[0];
  const text = paragraph?.type === 'paragraph' ? paragraph.children?.[0] : undefined;
  const found = text?.type === 'text' ? MARKED_TASK.exec(text.value ?? '') : null;
  if (!found) {
    readEmptyTask(node);
    return;
  }
  text!.value = text!.value!.slice(found[0].length);
  if (!text!.value) {
    paragraph!.children!.shift();
  }
  node.checked = true;
  node.taskMark = found[1];
}

function readEmptyTask(node: MarkdownNode): void {
  const paragraph = node.children?.[0];
  if (paragraph?.type !== 'paragraph' || paragraph.children?.length !== 1) {
    return;
  }
  const [{ type, value = '', position }] = paragraph.children;
  const found = type === 'text' ? EMPTY_TASK.exec(value) : null;
  const written = (position?.end.offset ?? 0) - (position?.start.offset ?? 0);
  if (!found || written !== value.length) {
    return;
  }
  node.children!.shift();
  node.checked = found[1] !== ' ';
}

const markedTaskSyntax = $remark('markedTasks', () => () => (tree) => {
  readTaskMarks(tree as MarkdownNode);
});

const markedTaskSchema = extendListItemSchemaForTask.extendSchema((previous) => (ctx) => {
  const base = previous(ctx);
  return {
    ...base,
    attrs: { ...base.attrs, mark: { default: null, validate: 'string|null' } },
    parseDOM: base.parseDOM?.map((rule) => ({
      ...rule,
      getAttrs: (dom: HTMLElement) => {
        const attrs = rule.getAttrs?.(dom as HTMLElement & string);
        return attrs ? { ...attrs, mark: dom.getAttribute('data-task-mark') } : (attrs ?? null);
      },
    })),
    toDOM: (node) => {
      const element = base.toDOM!(node) as [string, Record<string, unknown>, number];
      const mark = node.attrs['mark'] as string | null;
      return mark ? [element[0], { ...element[1], 'data-task-mark': mark }, element[2]] : element;
    },
    parseMarkdown: {
      match: base.parseMarkdown.match,
      runner: (state, node, type) => {
        const mark = node['taskMark'] as string | undefined;
        if (!mark) {
          base.parseMarkdown.runner(state, node, type);
          return;
        }
        const label = node['label'] != null ? `${node['label']}.` : '•';
        const listType = node['label'] != null ? 'ordered' : 'bullet';
        const spread = node['spread'] ?? true;
        state.openNode(type, { label, listType, spread, checked: true, mark });
        state.next(node.children);
        state.closeNode();
      },
    },
    toMarkdown: {
      match: base.toMarkdown.match,
      runner: (state, node) => {
        const { mark, checked, label, listType, spread } = node.attrs;
        const first = node.firstChild;
        if (!mark || !checked || first?.type.name !== 'paragraph') {
          base.toMarkdown.runner(state, node);
          return;
        }
        state.openNode('listItem', undefined, { label, listType, spread });
        state.openNode('paragraph');
        state.addNode('html', undefined, first.childCount ? `[${mark}] ` : `[${mark}]`);
        state.next(first.content);
        state.closeNode();
        node.forEach((child, _, index) => {
          if (index > 0) {
            state.next(child);
          }
        });
        state.closeNode();
      },
    },
  };
});

const retriedTasks = $prose(
  () =>
    new Plugin({
      appendTransaction: (transactions, _, state) => {
        if (!transactions.some((transaction) => transaction.docChanged)) {
          return null;
        }
        const retried = state.tr;
        state.doc.descendants((node, position) => {
          if (node.attrs['mark'] === FAILED_MARK && node.attrs['checked'] === false) {
            retried.setNodeAttribute(position, 'mark', DONE_MARK);
          }
        });
        return retried.docChanged ? retried : null;
      },
    }),
);

export const markedTasks = [markedTaskSyntax, markedTaskSchema, retriedTasks].flat();
