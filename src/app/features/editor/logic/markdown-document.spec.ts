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
});
