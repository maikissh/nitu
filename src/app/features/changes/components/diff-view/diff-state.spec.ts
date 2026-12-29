import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { parseDiff } from '../../../../data/files/git/diff-text';
import { useLocale } from '../../../../texts/texts';
import {
  createDiffState,
  diffLabel,
  diffPassage,
  diffRelabel,
  diffUpdate,
  unfoldAt,
} from './diff-state';

function lines(count: number, added: Record<number, string> = {}) {
  const body = Array.from({ length: count }, (_, index) => [
    ...(added[index + 1] ? [`+${added[index + 1]}`] : []),
    ` line ${index + 1}`,
  ]).flat();
  return parseDiff(`@@ -1,${count} +1,${body.length} @@\n${body.join('\n')}\n`);
}

const shown = (state: EditorState) => state.doc.toString().split('\n');

function select(state: EditorState, from: string, to = from): EditorState {
  const text = state.doc.toString();
  const anchor = text.indexOf(from);
  const head = from === to ? anchor : text.indexOf(to) + to.length;
  return state.update({ selection: { anchor, head } }).state;
}

describe('createDiffState', () => {
  const state = createDiffState(lines(30, { 20: 'new' }), null, []);

  it('writes each line and each fold as a line of the document', () => {
    expect(shown(state)).toEqual([
      '16 líneas sin cambios',
      'line 17',
      'line 18',
      'line 19',
      'new',
      'line 20',
      'line 21',
      'line 22',
      '8 líneas sin cambios',
    ]);
  });

  it('cannot be edited', () => {
    expect(state.readOnly).toBe(true);
    expect(state.update({ changes: { from: 0, insert: 'x' } }).state.doc).toEqual(state.doc);
  });

  it('unfolds only the fold asked for', () => {
    const view = new EditorView({ state });

    expect(unfoldAt(view, view.state.doc.line(2).from)).toBe(false);
    expect(unfoldAt(view, 0)).toBe(true);
    expect(shown(view.state)).toHaveLength(24);
    expect(shown(view.state)[0]).toBe('line 1');
    expect(shown(view.state).at(-1)).toBe('8 líneas sin cambios');
    view.destroy();
  });

  it('keeps what is marked and unfolded when the file changes', () => {
    const view = new EditorView({ state });
    unfoldAt(view, 0);
    view.setState(select(view.state, 'line 18', 'new'));

    view.dispatch(diffUpdate(view.state, lines(30, { 2: 'early', 20: 'new' }), null));

    const { from, to } = view.state.selection.main;
    expect(view.state.sliceDoc(from, to)).toBe('line 18\nline 19\nnew');
    expect(shown(view.state).slice(0, 3)).toEqual(['line 1', 'early', 'line 2']);
    view.destroy();
  });

  it('rewrites the folds in the new language and keeps what is marked and unfolded', () => {
    const view = new EditorView({
      state: createDiffState(lines(30, { 20: 'new' }), null, diffLabel('a.ts')),
    });
    unfoldAt(view, 0);
    view.setState(select(view.state, 'line 18', 'new'));

    useLocale('en');
    view.dispatch(diffRelabel(view.state, 'a.ts'));

    const { from, to } = view.state.selection.main;
    expect(view.state.sliceDoc(from, to)).toBe('line 18\nline 19\nnew');
    expect(shown(view.state)).toHaveLength(24);
    expect(shown(view.state).at(-1)).toBe('8 unchanged lines');
    expect(view.contentDOM.getAttribute('aria-label')).toBe('Changes in a.ts');
    view.destroy();
    useLocale('es');
  });

  it('gives the marked lines, or the change nearest to the cursor', () => {
    expect(diffPassage(select(state, 'line 19', 'new')).map((line) => line?.text)).toEqual([
      'line 19',
      'new',
    ]);
    expect(diffPassage(select(state, 'line 22', '8 líneas')).map((line) => line?.text)).toEqual([
      'line 22',
      undefined,
    ]);
    expect(diffPassage(state).map((line) => line?.text)).toEqual(['new']);
  });
});
