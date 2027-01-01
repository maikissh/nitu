import { Schema } from '@milkdown/kit/prose/model';
import { EditorState, TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { createMarkdownDocument } from '../markdown-document';
import {
  SPELLING_PAUSE_MS,
  Spelling,
  misspelledAt,
  setSpelling,
  spellingPlugin,
} from './spelling-marks';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*', toDOM: () => ['p', 0] },
    code_block: {
      group: 'block',
      content: 'text*',
      code: true,
      toDOM: () => ['pre', 0],
    },
    text: {},
  },
  marks: { code: { code: true, toDOM: () => ['code', 0] } },
});

describe('spelling marks', () => {
  let view: EditorView;

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    view.destroy();
    view.dom.remove();
    vi.useRealTimers();
  });

  function open(...lines: string[]): EditorView {
    const doc = schema.node(
      'doc',
      null,
      lines.map((line) => schema.node('paragraph', null, line ? schema.text(line) : [])),
    );
    view = new EditorView(document.body.appendChild(document.createElement('div')), {
      state: EditorState.create({ doc, plugins: [spellingPlugin()] }),
    });
    return view;
  }

  function checker(...wrong: string[]) {
    const misspelled = vi.fn(async (words: readonly string[]) =>
      words.filter((word) => wrong.includes(word)),
    );
    return { misspelled };
  }

  const marked = () =>
    [...view.dom.querySelectorAll('.spelling-mistake')].map((mark) => mark.textContent);
  const wait = (time = SPELLING_PAUSE_MS) => vi.advanceTimersByTimeAsync(time);

  async function turnOn(spelling: Spelling): Promise<void> {
    setSpelling(view, spelling);
    await wait(0);
  }

  function cursor(position: number): void {
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, position)));
  }

  function type(text: string): void {
    for (const letter of text) {
      view.dispatch(view.state.tr.insertText(letter));
    }
  }

  it('marks the whole document at once without changing it', async () => {
    open('uno vurro', 'dos baka');
    const { doc } = view.state;

    await turnOn(checker('vurro', 'baka'));

    expect(marked()).toEqual(['vurro', 'baka']);
    expect(view.state.doc).toBe(doc);
  });

  it('asks only for the changed blocks after a pause', async () => {
    open('uno dos', 'tres');
    const spelling = checker('vurro');
    await turnOn(spelling);
    cursor(view.state.doc.content.size - 1);

    type(' vurro ');
    await wait(SPELLING_PAUSE_MS - 1);
    expect(spelling.misspelled).toHaveBeenCalledTimes(1);
    await wait(1);

    expect(spelling.misspelled).toHaveBeenLastCalledWith(['tres', 'vurro']);
    expect(marked()).toEqual(['vurro']);
  });

  it('leaves the word being written until the cursor leaves it', async () => {
    open('', 'fin');
    await turnOn(checker('vurro'));
    cursor(1);

    type('vurro');
    await wait();
    expect(marked()).toEqual([]);
    cursor(3);
    expect(marked()).toEqual([]);
    expect(misspelledAt(view)).toEqual({ text: 'vurro', from: 1, to: 6 });
    cursor(view.state.doc.content.size - 1);

    expect(marked()).toEqual(['vurro']);
  });

  it('unmarks a word while it is edited', async () => {
    open('vurro baka');
    await turnOn(checker('vurro', 'baka'));

    cursor(6);
    type('s');

    expect(marked()).toEqual(['baka']);
  });

  it('keeps marks in their place when the text before them changes', async () => {
    open('uno', 'vurro');
    await turnOn(checker('vurro'));

    cursor(1);
    type('antes ');

    expect(marked()).toEqual(['vurro']);
  });

  it('rechecks a block whose format changes', async () => {
    open('uno vurro');
    await turnOn(checker('vurro'));

    view.dispatch(view.state.tr.addMark(5, 10, schema.marks['code'].create()));
    await wait();

    expect(marked()).toEqual([]);
  });

  it('ignores an answer for a text that has already changed', async () => {
    open('vurro');
    const answers: ((wrong: string[]) => void)[] = [];
    setSpelling(view, {
      misspelled: () => new Promise((resolve) => answers.push(resolve)),
    });
    await wait(0);

    cursor(1);
    type('a ');
    answers[0](['vurro']);
    await wait(0);
    expect(marked()).toEqual([]);
    await wait();
    answers[1](['vurro']);
    await wait(0);

    expect(marked()).toEqual(['vurro']);
  });

  it('updates what is open when the settings change', async () => {
    open('vurro baka');
    await turnOn(checker('vurro', 'baka'));

    await turnOn(checker('baka'));
    expect(marked()).toEqual(['baka']);
    setSpelling(view, null);

    expect(marked()).toEqual([]);
  });

  it('ignores an answer that arrives after turning it off', async () => {
    open('vurro');
    let answer: (wrong: string[]) => void = () => {};
    setSpelling(view, {
      misspelled: () => new Promise((resolve) => (answer = resolve)),
    });
    await wait(0);

    setSpelling(view, null);
    answer(['vurro']);
    await wait(0);

    expect(marked()).toEqual([]);
  });

  it('marks nothing and keeps writing when the checker fails', async () => {
    open('vurro');
    await turnOn(checker('vurro'));

    await turnOn({
      misspelled: () => Promise.reject(new Error('unavailable')),
    });
    cursor(6);
    type(' dos');
    await wait();

    expect(marked()).toEqual([]);
    expect(view.state.doc.textContent).toBe('vurro dos');
  });

  it('tells which marked word is at an element or at the cursor', async () => {
    open('uno vurro');
    await turnOn(checker('vurro'));
    const word = { text: 'vurro', from: 5, to: 10 };

    expect(misspelledAt(view, view.dom.querySelector('.spelling-mistake'))).toEqual(word);
    expect(misspelledAt(view, view.dom.querySelector('p'))).toBeNull();
    cursor(2);
    expect(misspelledAt(view)).toBeNull();
    cursor(7);
    expect(misspelledAt(view)).toEqual(word);
  });

  it('leaves the file and the undo alone in a Markdown document', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const changes: string[] = [];
    const markdown = await createMarkdownDocument(root, '# uno vurro\n', 'a', (text) =>
      changes.push(text),
    );
    open('');

    markdown.setSpelling(checker('vurro'));
    await wait(0);

    expect(root.querySelector('.spelling-mistake')?.textContent).toBe('vurro');
    expect(changes).toEqual([]);
    await markdown.destroy();
    root.remove();
  });
});
