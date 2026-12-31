import { pasteWithMiddleClickOnlyInText } from './middle-paste';

describe('pasteWithMiddleClickOnlyInText', () => {
  let stop: () => void;

  beforeEach(() => (stop = pasteWithMiddleClickOnlyInText(window)));

  afterEach(() => {
    stop();
    document.body.replaceChildren();
  });

  function release(html: string, button = 1): boolean {
    document.body.innerHTML = html;
    const target = document.body.querySelector('b') ?? document.body.firstElementChild!;
    const event = new MouseEvent('mouseup', { button, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it.each(['<button></button>', '<div role="tree"><b></b></div>', '<div contenteditable="false"><b></b></div>'])(
    'cancels the middle button outside text: %s',
    (html) => {
      expect(release(html)).toBe(true);
    },
  );

  it.each(['<input>', '<textarea></textarea>', '<div contenteditable="true"><b></b></div>', '<div data-terminal="t"><b></b></div>'])(
    'lets the middle button paste in %s',
    (html) => {
      expect(release(html)).toBe(false);
    },
  );

  it('leaves the other buttons alone', () => {
    expect(release('<button></button>', 0)).toBe(false);
    expect(release('<button></button>', 2)).toBe(false);
  });

  it('lets the event reach the element', () => {
    const element = document.body.appendChild(document.createElement('button'));
    const heard = vi.fn();
    element.addEventListener('mouseup', heard);

    element.dispatchEvent(new MouseEvent('mouseup', { button: 1, bubbles: true }));

    expect(heard).toHaveBeenCalled();
  });

  it('stops cancelling once removed', () => {
    stop();

    expect(release('<button></button>')).toBe(false);
  });
});
