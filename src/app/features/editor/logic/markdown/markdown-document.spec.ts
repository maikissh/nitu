import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { createMarkdownDocument } from './markdown-document';

const SOURCE = [
  'Title',
  '=====',
  '',
  '## Closed ##',
  '',
  '+ one',
  '+ _two_',
  '',
  '|a|b|',
  '|-|:-:|',
  '|1|2|',
  '',
  '- [ ] task',
  '',
  'See [the link][ref].',
  '',
  '[ref]: https://example.com',
  '',
].join('\n');

describe('createMarkdownDocument', () => {
  it('writes nothing while the text is only being looked at', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const changes: string[] = [];

    const view = await createMarkdownDocument(root, SOURCE, 'a', (text) => changes.push(text));

    expect(changes.filter((text) => text !== SOURCE)).toEqual([]);
    await view.destroy();
    root.remove();
  });

  it('rewrites only the block that was edited', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    let written = SOURCE;
    const view = await createMarkdownDocument(root, SOURCE, 'a', (text) => (written = text));

    view.format('heading-3');

    expect(written).toBe(SOURCE.replace('Title\n=====', '### Title'));
    await view.destroy();
    root.remove();
  });

  it('turns a heading into a task', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const view = await createMarkdownDocument(root, '# Plan', 'a', () => {});

    view.format('task-list');

    expect(view.markdown()).toBe('* [ ] Plan\n');
    await view.destroy();
    root.remove();
  });

  it('marks an edit at once and writes it after a pause or when asked', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    const changes: string[] = [];
    let edits = 0;
    const view = await createMarkdownDocument(root, 'Title', 'a', (text) => changes.push(text), {
      delay: 60_000,
      edited: () => edits++,
    });

    view.format('heading-3');

    expect(edits).toBe(1);
    expect(changes).toEqual([]);
    expect(view.markdown()).toBe('### Title\n');

    view.flush();
    view.flush();

    expect(changes).toEqual(['### Title\n']);
    await view.destroy();
    root.remove();
  });

  const MARKED = ['# Plan', '', '- [✅] done **now**', '- [❌] failed', '- [ ] pending', '', 'End.', ''].join('\n');

  async function open(text: string) {
    const root = document.body.appendChild(document.createElement('div'));
    const changes: string[] = [];
    const view = await createMarkdownDocument(root, text, 'a', (changed) => changes.push(changed));
    const boxes = () => [...root.querySelectorAll<HTMLInputElement>('.milkdown-task-checkbox')];
    const marks = () => [...root.querySelectorAll('li')].map((item) => item.getAttribute('data-task-mark'));
    return {
      view,
      root,
      boxes,
      marks,
      written: () => changes.at(-1) ?? text,
      close: async () => {
        await view.destroy();
        root.remove();
      },
    };
  }

  it('pastes what Word leaves in the clipboard of Windows', async () => {
    const fragment = [
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>',
      '<!--StartFragment--><p class=MsoNormal><b>Hola</b> <span style="font-size:11pt">año<o:p></o:p></span></p>',
      '<p class=MsoNormal><span>adiós<o:p></o:p></span></p><!--EndFragment-->',
      '</body></html>',
    ].join('\r\n');
    let clipboard = { html: fragment, text: 'Hola año\r\nadiós' };
    vi.stubGlobal('ClipboardEvent', Event);
    mockIPC(() => clipboard);
    const { view, written, close } = await open('');

    await view.paste();
    view.flush();
    expect(written()).toBe('**Hola** año\n\nadiós\n');

    clipboard = { html: '', text: '\r\nuno\r\ndos' };
    await view.paste();
    view.flush();
    expect(written()).not.toContain('\r');
    expect(written()).toContain('dos');
    await close();
    clearMocks();
    vi.unstubAllGlobals();
  });

  it('shows ✅ and ❌ tasks as marked checkboxes without their brackets', async () => {
    const { root, boxes, marks, written, close } = await open(MARKED);

    expect(boxes().map((box) => box.checked)).toEqual([true, true, false]);
    expect(marks()).toEqual(['✅', '❌', null]);
    expect(root.textContent).not.toContain('[');
    expect(written()).toBe(MARKED);
    await close();
  });

  it('keeps the ✅ and ❌ marks when their list is written again', async () => {
    const { boxes, written, close } = await open(MARKED);

    boxes()[2].click();

    expect(written()).toBe(MARKED.replace('- [ ] pending', '- [x] pending'));
    await close();
  });

  it('keeps the mark of a task whose text is edited', async () => {
    const { root, written, close } = await open('- [✅] a\n- [❌] b\n');
    const paragraphs = root.querySelectorAll('li p');

    paragraphs[0].textContent = 'a more';
    paragraphs[1].textContent = 'b more';
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(written()).toBe('- [✅] a more\n- [❌] b more\n');
    await close();
  });

  it.each(['✅', '❌'])('leaves a %s task pending on a click and ✅ on the next one', async (mark) => {
    const { boxes, written, close } = await open(`- [${mark}] task\n`);

    boxes()[0].click();
    expect(written()).toBe('- [ ] task\n');

    boxes()[0].click();
    expect(written()).toBe('- [✅] task\n');
    await close();
  });
});

describe('createMarkdownDocument with an empty list', () => {
  it('writes it without a placeholder', async () => {
    const root = document.body.appendChild(document.createElement('div'));
    let written = '';
    const view = await createMarkdownDocument(root, '', 'a', (text) => (written = text));

    view.format('bullet-list');

    expect(written.trim()).toMatch(/^[-*]$/);
    await view.destroy();
    root.remove();
  });
});
