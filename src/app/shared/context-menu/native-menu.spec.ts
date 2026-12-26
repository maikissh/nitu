import { keepsNativeMenu } from './native-menu';

describe('keepsNativeMenu', () => {
  const inside = (html: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    return host.querySelector('b') ?? host.firstElementChild;
  };

  it('keeps the menu only where it copies or pastes', () => {
    expect(keepsNativeMenu(inside('<input>'), '')).toBe(true);
    expect(keepsNativeMenu(inside('<div contenteditable="true"><b></b></div>'), '')).toBe(true);
    expect(keepsNativeMenu(inside('<div data-terminal="t"><b></b></div>'), '')).toBe(true);
    expect(keepsNativeMenu(inside('<section><b></b></section>'), '')).toBe(false);
    expect(keepsNativeMenu(inside('<section><b></b></section>'), 'texto')).toBe(true);
  });
});
