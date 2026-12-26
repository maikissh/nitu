import { bindComposition } from './terminal-composition';

describe('bindComposition', () => {
  let sent: string[];
  let seen: string[];
  let field: HTMLTextAreaElement;

  beforeEach(() => {
    sent = [];
    seen = [];
    const element = document.createElement('div');
    field = document.createElement('textarea');
    element.append(field);
    for (const type of ['keydown', 'compositionstart', 'compositionend', 'input']) {
      field.addEventListener(type, () => seen.push(type));
    }
    bindComposition(element, (data) => sent.push(data));
  });

  const key = (keyCode: number) =>
    field.dispatchEvent(new KeyboardEvent('keydown', { keyCode, bubbles: true }));
  const composition = (type: string) =>
    field.dispatchEvent(new CompositionEvent(type, { bubbles: true }));
  const input = (inputType: string, data: string | null) =>
    field.dispatchEvent(new InputEvent('input', { inputType, data, bubbles: true }));

  it('sends only the letter of a dead key, however much the field holds', () => {
    field.value = 'ah í';

    key(229);
    composition('compositionstart');
    input('insertCompositionText', '´');
    key(229);
    input('deleteCompositionText', null);
    composition('compositionend');
    key(229);
    input('insertText', 'í');

    expect(sent).toEqual(['í']);
    expect(field.value).toBe('');
    expect(seen).toEqual([]);
  });

  it('leaves the rest of the keys to the terminal', () => {
    key(32);
    input('insertText', ' ');

    expect(sent).toEqual([]);
    expect(seen).toEqual(['keydown', 'input']);
  });
});
