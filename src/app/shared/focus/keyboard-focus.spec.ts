import { showFocusOnlyWithKeyboard } from './keyboard-focus';

describe('showFocusOnlyWithKeyboard', () => {
  const root = document.documentElement;
  let stop: () => void;

  beforeEach(() => (stop = showFocusOnlyWithKeyboard(root)));

  afterEach(() => {
    stop();
    document.body.replaceChildren();
  });

  function press(key: string, tag = 'div', init: KeyboardEventInit = {}): boolean {
    const element = document.body.appendChild(document.createElement(tag));
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
    return root.classList.contains('uses-keyboard');
  }

  it('starts without showing the focus', () => {
    expect(root.classList.contains('uses-keyboard')).toBe(false);
  });

  it.each(['Tab', 'ArrowDown', 'Home'])('shows it after %s, until the next click', (key) => {
    expect(press(key)).toBe(true);

    window.dispatchEvent(new Event('pointerdown'));

    expect(root.classList.contains('uses-keyboard')).toBe(false);
  });

  it('ignores typing, moving inside a text and switching tabs', () => {
    expect(press('a')).toBe(false);
    expect(press('Enter')).toBe(false);
    expect(press('ArrowDown', 'textarea')).toBe(false);
    expect(press('Tab', 'div', { ctrlKey: true })).toBe(false);
  });
});
