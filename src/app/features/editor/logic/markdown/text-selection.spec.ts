import { Schema } from '@milkdown/kit/prose/model';
import { EditorState, TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { textSelectionPlugin } from './text-selection';

const schema = new Schema({
  nodes: { doc: { content: 'p+' }, p: { content: 'text*', toDOM: () => ['p', 0] }, text: {} },
});

describe('textSelectionPlugin', () => {
  const painted = new Map<string, Set<Range>>();

  beforeEach(() => {
    painted.clear();
    vi.stubGlobal('CSS', { highlights: painted });
    vi.stubGlobal('Highlight', Set);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('paints only what is selected and forgets it when closed', () => {
    const doc = schema.node('doc', null, [schema.node('p', null, [schema.text('uno dos')])]);
    const view = new EditorView(document.createElement('div'), {
      state: EditorState.create({ doc, plugins: [textSelectionPlugin()] }),
    });
    const ranges = () => [...painted.get('nt-text-selection')!].map((range) => range.toString());

    expect(ranges()).toEqual([]);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, 5, 8)));
    expect(ranges()).toEqual(['dos']);
    expect(view.dom.classList).toContain('markdown-text-selection');
    view.destroy();
    expect(ranges()).toEqual([]);
  });
});
