import { indentMore } from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { editorBehaviourEffects, editorExtensions } from './editor-extensions';

describe('editorExtensions', () => {
  const state = (lineWrapping: boolean, tabSize: number | null) =>
    EditorState.create({ doc: 'uno', extensions: editorExtensions({ lineWrapping, tabSize }) });

  const wraps = (current: EditorState) =>
    current.facet(EditorView.contentAttributes).some(
      (attributes) => typeof attributes === 'object' && attributes['class'] === 'cm-lineWrapping',
    );

  function indented(current: EditorState): string {
    let result = current;
    indentMore({ state: current, dispatch: (transaction) => (result = transaction.state) });
    return result.doc.toString();
  }

  it('leaves the tabs as they have always been by default', () => {
    const current = state(true, null);

    expect(current.tabSize).toBe(4);
    expect(current.facet(indentUnit)).toBe('  ');
    expect(indented(current)).toBe('  uno');
  });

  it.each([2, 4, 8])('shows and inserts %i spaces', (tabSize) => {
    const current = state(true, tabSize);

    expect(current.tabSize).toBe(tabSize);
    expect(indented(current)).toBe(`${' '.repeat(tabSize)}uno`);
  });

  it('wraps the long lines only when asked to', () => {
    expect(wraps(state(true, null))).toBe(true);
    expect(wraps(state(false, null))).toBe(false);
  });

  it('changes a state that already exists', () => {
    const changed = state(true, 8).update({
      effects: editorBehaviourEffects({ lineWrapping: false, tabSize: null }),
    }).state;

    expect(wraps(changed)).toBe(false);
    expect(changed.tabSize).toBe(4);
    expect(changed.facet(indentUnit)).toBe('  ');
  });
});
