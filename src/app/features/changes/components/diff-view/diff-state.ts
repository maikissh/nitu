import { untracked } from '@angular/core';
import { Language } from '@codemirror/language';
import {
  Compartment,
  EditorState,
  Extension,
  Prec,
  StateEffect,
  StateField,
  Text,
  TransactionSpec,
} from '@codemirror/state';
import {
  Decoration,
  DecorationSet,
  EditorView,
  GutterMarker,
  gutter,
  keymap,
} from '@codemirror/view';

import { DiffLine } from '../../../../data/files/git/diff-text';
import { texts } from '../../../../texts/texts';
import { Mark, highlightDiff } from './diff-highlight';
import { DiffRow, buildDiffRows, passageRows, rowChanges } from './diff-rows';

interface DiffModel {
  lines: readonly DiffLine[];
  marks: ReadonlyMap<DiffLine, readonly Mark[]>;
  expanded: ReadonlySet<string>;
  rows: readonly DiffRow[];
}

const SIGNS = { same: '', added: '+', removed: '−' };
const EMPTY: DiffModel = { lines: [], marks: new Map(), expanded: new Set(), rows: [] };

const setModel = StateEffect.define<DiffModel>();
const label = new Compartment();

const diffModel = StateField.define<DiffModel>({
  create: () => EMPTY,
  update: (model, transaction) =>
    transaction.effects.reduce((next, effect) => (effect.is(setModel) ? effect.value : next), model),
  provide: (field) => EditorView.decorations.from(field, decorate),
});

function buildModel(
  lines: readonly DiffLine[],
  language: Language | null,
  expanded: ReadonlySet<string>,
): DiffModel {
  const highlights = highlightDiff(lines, language);
  return {
    lines,
    marks: new Map(lines.map((line, index) => [line, highlights[index]])),
    expanded,
    rows: buildDiffRows(lines, expanded),
  };
}

function decorate({ rows, marks }: DiffModel): DecorationSet {
  let from = 0;
  const ranges = rows.flatMap((row) => {
    const start = from;
    from += row.text.length + 1;
    const type = row.line?.type;
    const line =
      type === undefined
        ? Decoration.line({
            class: 'cm-diff-fold',
            attributes: { title: untracked(texts).changes.unfoldHint },
          })
        : type === 'same'
          ? null
          : Decoration.line({ class: `cm-diff-${type}` });
    return [
      ...(line ? [line.range(start)] : []),
      ...(row.line ? (marks.get(row.line) ?? []) : []).map((mark) =>
        Decoration.mark({ class: mark.classes }).range(start + mark.from, start + mark.to),
      ),
    ];
  });
  return Decoration.set(ranges, true);
}

class DiffMarker extends GutterMarker {
  constructor(
    private readonly text: string,
    override readonly elementClass: string,
  ) {
    super();
  }

  override eq(other: DiffMarker): boolean {
    return other.text === this.text && other.elementClass === this.elementClass;
  }

  override toDOM(): Node {
    return document.createTextNode(this.text);
  }
}

function column(name: string, textOf: (line: DiffLine) => string, widest: (model: DiffModel) => string) {
  return gutter({
    class: `cm-diff-column cm-diff-column-${name}`,
    lineMarker: (view, block) => {
      const row = view.state.field(diffModel).rows[view.state.doc.lineAt(block.from).number - 1];
      const line = row?.line;
      if (!line) {
        return row && new DiffMarker(name === 'sign' ? '↕' : '', 'cm-diff-gutter-fold');
      }
      return new DiffMarker(textOf(line), line.type === 'same' ? '' : `cm-diff-gutter-${line.type}`);
    },
    lineMarkerChange: (update) =>
      update.startState.field(diffModel) !== update.state.field(diffModel),
    domEventHandlers: { click: (view, block) => unfoldAt(view, block.from) },
    initialSpacer: (view) => new DiffMarker(widest(view.state.field(diffModel)), ''),
    updateSpacer: (_spacer, update) => new DiffMarker(widest(update.state.field(diffModel)), ''),
  });
}

const widestNumber = ({ lines }: DiffModel) => String(lines.length);

const gutters: Extension = [
  column('before', (line) => String(line.before ?? ''), widestNumber),
  column('now', (line) => String(line.now ?? ''), widestNumber),
  column(
    'sign',
    (line) => SIGNS[line.type],
    () => SIGNS.added,
  ),
];

function rebuild(state: EditorState, model: DiffModel): TransactionSpec {
  const changes = rowChanges(state.field(diffModel).rows, model.rows).map(
    ({ from, to, insert }) => ({ from, to, insert: Text.of(insert) }),
  );
  return { changes, effects: setModel.of(model) };
}

export function unfoldAt(view: EditorView, position: number): boolean {
  const model = view.state.field(diffModel);
  const { number, from } = view.state.doc.lineAt(position);
  const row = model.rows[number - 1];
  if (!row || row.line) {
    return false;
  }
  const expanded = new Set([...model.expanded, ...row.keys]);
  const next = { ...model, expanded, rows: buildDiffRows(model.lines, expanded) };
  view.dispatch({ ...rebuild(view.state, next), selection: { anchor: from } });
  return true;
}

const unfolding: Extension = [
  Prec.high(
    keymap.of([{ key: 'Enter', run: (view) => unfoldAt(view, view.state.selection.main.head) }]),
  ),
  EditorView.domEventHandlers({
    click: (event, view) => {
      const fold = (event.target as Element).closest?.('.cm-diff-fold');
      return !!fold && view.state.selection.main.empty && unfoldAt(view, view.posAtDOM(fold));
    },
  }),
];

function labelFor(name: string): Extension {
  const text = untracked(texts).changes.diffOf(name);
  return EditorView.contentAttributes.of({ 'aria-label': text });
}

export function diffLabel(name: string): Extension {
  return label.of(labelFor(name));
}

export function diffRelabel(state: EditorState, name: string): TransactionSpec {
  const model = state.field(diffModel);
  const next = { ...model, rows: buildDiffRows(model.lines, model.expanded) };
  const { changes } = rebuild(state, next);
  return { changes, effects: [setModel.of(next), label.reconfigure(labelFor(name))] };
}

export function createDiffState(
  lines: readonly DiffLine[],
  language: Language | null,
  extensions: Extension,
): EditorState {
  const model = buildModel(lines, language, new Set());
  return EditorState.create({
    doc: Text.of(model.rows.length ? model.rows.map((row) => row.text) : ['']),
    extensions: [
      diffModel.init(() => model),
      unfolding,
      gutters,
      EditorState.readOnly.of(true),
      EditorState.changeFilter.of((transaction) =>
        transaction.effects.some((effect) => effect.is(setModel)),
      ),
      extensions,
    ],
  });
}

export function diffUpdate(
  state: EditorState,
  lines: readonly DiffLine[],
  language: Language | null,
): TransactionSpec {
  const { expanded, rows } = state.field(diffModel);
  const { from, to } = state.selection.main;
  const marked = from === to ? [] : rows.slice(rowAt(state, from), rowAt(state, to) + 1);
  const kept = new Set([...expanded, ...marked.filter((row) => row.line).map((row) => row.key)]);
  return rebuild(state, buildModel(lines, language, kept));
}

export function diffPassage(state: EditorState): (DiffLine | null)[] {
  const { rows } = state.field(diffModel);
  const { from, to, empty } = state.selection.main;
  const end = !empty && state.doc.lineAt(to).from === to ? to - 1 : to;
  return passageRows(rows, rowAt(state, from), rowAt(state, end), !empty).map((row) => row.line);
}

function rowAt(state: EditorState, position: number): number {
  return state.doc.lineAt(position).number - 1;
}
