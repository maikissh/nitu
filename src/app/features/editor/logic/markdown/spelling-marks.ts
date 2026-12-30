import { Node } from '@milkdown/kit/prose/model';
import { EditorState, Plugin, PluginKey, Transaction } from '@milkdown/kit/prose/state';
import { Decoration, DecorationSet, EditorView } from '@milkdown/kit/prose/view';
import { $prose } from '@milkdown/kit/utils';

import { SpelledWord, spelledWords } from './spelled-words';

export const SPELLING_PAUSE_MS = 500;

const MISTAKE_CLASS = 'spelling-mistake';

export interface Spelling {
  misspelled(words: readonly string[]): Promise<readonly string[]>;
}

interface Range {
  from: number;
  to: number;
}

interface SpellingState {
  spelling: Spelling | null;
  marks: DecorationSet;
  pending: readonly Range[];
  writing: number | null;
}

type SpellingChange =
  | { type: 'configure'; spelling: Spelling | null }
  | { type: 'checked'; blocks: readonly Range[]; mistakes: readonly Range[] }
  | { type: 'failed' }
  | { type: 'left' };

const key = new PluginKey<SpellingState>('spelling');

export function setSpelling(view: EditorView, spelling: Spelling | null): void {
  dispatch(view, { type: 'configure', spelling });
}

export function misspelledAt(view: EditorView, target?: EventTarget | null): SpelledWord | null {
  let position = view.state.selection.head;
  if (target) {
    const element = target instanceof Element ? target.closest(`.${MISTAKE_CLASS}`) : null;
    if (!element || !view.dom.contains(element)) {
      return null;
    }
    position = view.posAtDOM(element, 0);
  }
  const [mark] = key.getState(view.state)!.marks.find(position, position);
  return mark
    ? {
        text: view.state.doc.textBetween(mark.from, mark.to),
        from: mark.from,
        to: mark.to,
      }
    : null;
}

export function spellingPlugin(): Plugin<SpellingState> {
  return new Plugin<SpellingState>({
    key,
    state: {
      init: () => ({
        spelling: null,
        marks: DecorationSet.empty,
        pending: [],
        writing: null,
      }),
      apply(transaction, value, _, state) {
        const change = transaction.getMeta(key) as SpellingChange | undefined;
        if (change) {
          return applyChange(value, change, state.doc);
        }
        if (transaction.docChanged) {
          return applyEdit(value, transaction, state);
        }
        if (transaction.selectionSet && value.writing !== null) {
          return { ...value, writing: stillWriting(value.writing, state) };
        }
        return value;
      },
    },
    props: {
      decorations(state) {
        const { marks, writing } = key.getState(state)!;
        if (writing === null) {
          return marks;
        }
        return marks.remove(marks.find(writing, writing).filter(({ from }) => from < writing));
      },
      handleDOMEvents: {
        blur(view) {
          if (key.getState(view.state)!.writing !== null) {
            dispatch(view, { type: 'left' });
          }
          return false;
        },
      },
    },
    view: () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let destroyed = false;

      const schedule = (view: EditorView, delay: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => void check(view), delay);
      };

      const check = async (view: EditorView) => {
        const { spelling, pending } = key.getState(view.state)!;
        if (!spelling || !pending.length) {
          return;
        }
        if (view.composing) {
          schedule(view, SPELLING_PAUSE_MS);
          return;
        }
        const { doc } = view.state;
        const blocks = textblocksIn(doc, pending);
        const words = blocks.flatMap(({ from, to }) => spelledWords(doc, from, to));
        const outdated = () =>
          destroyed || view.state.doc !== doc || key.getState(view.state)!.spelling !== spelling;
        try {
          const wrong = new Set(await spelling.misspelled([...new Set(words.map(textOf))]));
          if (outdated()) {
            return;
          }
          if (view.composing) {
            schedule(view, SPELLING_PAUSE_MS);
            return;
          }
          const mistakes = words.filter((word) => wrong.has(word.text));
          dispatch(view, { type: 'checked', blocks, mistakes });
        } catch {
          if (!destroyed && key.getState(view.state)!.spelling === spelling) {
            dispatch(view, { type: 'failed' });
          }
        }
      };

      return {
        update(view, previous) {
          const now = key.getState(view.state)!;
          const before = key.getState(previous)!;
          if (now.pending !== before.pending) {
            clearTimeout(timer);
            if (now.pending.length) {
              schedule(view, now.spelling === before.spelling ? SPELLING_PAUSE_MS : 0);
            }
          }
        },
        destroy() {
          destroyed = true;
          clearTimeout(timer);
        },
      };
    },
  });
}

export const spellingMarks = $prose(spellingPlugin);

function dispatch(view: EditorView, change: SpellingChange): void {
  view.dispatch(view.state.tr.setMeta(key, change));
}

function applyChange(value: SpellingState, change: SpellingChange, doc: Node): SpellingState {
  switch (change.type) {
    case 'configure':
      return change.spelling
        ? {
            ...value,
            spelling: change.spelling,
            pending: [{ from: 0, to: doc.content.size }],
          }
        : {
            spelling: null,
            marks: DecorationSet.empty,
            pending: [],
            writing: value.writing,
          };
    case 'checked': {
      const old = change.blocks.flatMap(({ from, to }) => value.marks.find(from, to));
      const added = change.mistakes.map(({ from, to }) =>
        Decoration.inline(from, to, { class: MISTAKE_CLASS }),
      );
      return {
        ...value,
        marks: value.marks.remove(old).add(doc, added),
        pending: [],
      };
    }
    case 'failed':
      return { ...value, marks: DecorationSet.empty, pending: [] };
    case 'left':
      return { ...value, writing: null };
  }
}

function applyEdit(
  value: SpellingState,
  transaction: Transaction,
  state: EditorState,
): SpellingState {
  const { mapping } = transaction;
  const writing = state.selection.empty ? state.selection.head : null;
  if (!value.spelling) {
    return { ...value, writing };
  }
  const changed = changedRanges(transaction);
  const marks = value.marks.map(mapping, state.doc);
  const touched = changed.flatMap(({ from, to }) => marks.find(from, to));
  const waiting = value.pending.map(({ from, to }) => ({
    from: mapping.map(from, -1),
    to: mapping.map(to, 1),
  }));
  return {
    ...value,
    marks: marks.remove(touched),
    pending: [...waiting, ...changed],
    writing,
  };
}

function changedRanges({ steps, mapping }: Transaction): Range[] {
  return steps.flatMap((step, index) => {
    const { from, to } = step as { from?: number; to?: number };
    if (from === undefined || to === undefined) {
      return [];
    }
    const later = mapping.slice(index);
    return [{ from: later.map(from, -1), to: later.map(to, 1) }];
  });
}

function stillWriting(writing: number, { doc, selection }: EditorState): number | null {
  const word = spelledWords(doc, writing, writing).find(
    ({ from, to }) => from <= writing && writing <= to,
  );
  const { head, empty } = selection;
  return word && empty && head >= word.from && head <= word.to ? head : null;
}

function textblocksIn(doc: Node, ranges: readonly Range[]): Range[] {
  const blocks = new Map<number, Range>();
  for (const { from, to } of ranges) {
    doc.nodesBetween(from, to, (node, position) => {
      if (node.isTextblock) {
        blocks.set(position, { from: position, to: position + node.nodeSize });
      }
      return !node.isTextblock;
    });
  }
  return [...blocks.values()];
}

function textOf({ text }: SpelledWord): string {
  return text;
}
