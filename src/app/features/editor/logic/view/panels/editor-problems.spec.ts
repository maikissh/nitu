import { undo } from '@codemirror/commands';
import { forEachDiagnostic } from '@codemirror/lint';
import { EditorState, Text } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { editorExtensions } from '../setup/editor-extensions';
import {
  SEND_PROBLEM_EVENT,
  problemLines,
  problemMarks,
  problemsSpec,
  shownProblems,
} from './editor-problems';

describe('editor problems', () => {
  const create = (doc: string) =>
    EditorState.create({
      doc,
      extensions: editorExtensions({ lineWrapping: true, tabSize: null }),
    });
  const problem = { from: 4, to: 7, code: 'TS2322', message: 'Mal', severity: 'error' as const };
  const show = (state: EditorState, ...problems: (typeof problem)[]) =>
    state.update(problemsSpec(state, problems)!).state;

  it('keeps the problems with their text while it is edited, outside the undo', () => {
    const marked = show(create('uno dos'), problem);
    let state = marked.update({ changes: { from: 0, insert: 'xx ' } }).state;

    expect(shownProblems(state)).toEqual([{ ...problem, from: 7, to: 10 }]);
    undo({ state, dispatch: (transaction) => (state = transaction.state) });
    expect(state.doc.toString()).toBe('uno dos');
    expect(shownProblems(state)).toEqual([problem]);
  });

  it('does nothing when they are the ones already shown', () => {
    const state = show(create('uno dos'), problem);

    expect(problemsSpec(state, [problem])).toBeNull();
    expect(problemsSpec(state, [{ ...problem, message: 'Otro' }])).not.toBeNull();
    expect(problemsSpec(create('uno'), [])).toBeNull();
  });

  it('shows one past the end of the text or on an empty line', () => {
    const state = show(
      create('a\n\nb'),
      { ...problem, from: 2, to: 2 },
      { ...problem, from: 99, to: 120 },
    );

    expect(shownProblems(state).map(({ from, to }) => [from, to])).toEqual([
      [2, 2],
      [4, 4],
    ]);
  });

  it('says the lines a problem takes', () => {
    const text = Text.of(['ab', 'cd', 'ef']);

    expect(problemLines(text, 3, 4)).toEqual({ line: 2 });
    expect(problemLines(text, 1, 7)).toEqual({ line: 1, endLine: 3 });
    expect(problemLines(text, 0, 3)).toEqual({ line: 1 });
    expect(problemLines(text, 3, 3)).toEqual({ line: 2 });
  });

  it('gives each problem a button that asks to send it where it is now', () => {
    const view = new EditorView({ doc: 'uno dos', extensions: [problemMarks] });
    view.dispatch(problemsSpec(view.state, [problem, { ...problem, message: 'Otro' }])!);
    view.dispatch({ changes: { from: 0, insert: 'xx ' } });
    const sent: unknown[] = [];
    view.dom.addEventListener(SEND_PROBLEM_EVENT, (event) => sent.push((event as CustomEvent).detail));
    forEachDiagnostic(view.state, (diagnostic) => {
      const content = diagnostic.renderMessage!(view);
      view.dom.append(content);
    });
    view.dom.querySelectorAll('button').forEach((button) => button.click());

    expect(sent).toEqual([
      { ...problem, from: 7, to: 10 },
      { ...problem, from: 7, to: 10, message: 'Otro' },
    ]);
    view.destroy();
  });
});
