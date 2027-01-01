import { EXPAND_AFTER_MS, FileTreeDrag } from './file-tree-drag';
import { TreeRow } from '../rows/file-tree-rows';

const source = { path: '/p/a.ts', name: 'a.ts', isFolder: false };
const folder: TreeRow = {
  id: '/p/src',
  kind: 'folder',
  name: 'src',
  level: 1,
  position: 1,
  siblings: 2,
  expanded: false,
  ignored: false,
};

describe('FileTreeDrag', () => {
  let tree: HTMLElement;
  let row: HTMLElement;
  let under: Element | null;
  let dropped: string[];
  let expanded: string[];
  let drag: FileTreeDrag;

  beforeEach(() => {
    vi.useFakeTimers();
    tree = document.body.appendChild(document.createElement('div'));
    tree.setPointerCapture = () => undefined;
    row = tree.appendChild(document.createElement('div'));
    row.className = 'file-tree__row';
    row.id = 'file-tree-row-0';
    under = row;
    document.elementFromPoint = () => under;
    dropped = [];
    expanded = [];
    drag = new FileTreeDrag({
      tree: () => tree,
      root: () => '/p',
      rows: () => [folder],
      rowSize: () => 0,
      expand: (path) => expanded.push(path),
      drop: (entry, into) => dropped.push(`${entry.path} ${into}`),
    });
  });

  afterEach(() => {
    drag.cancel();
    tree.remove();
    vi.useRealTimers();
    delete (document as { elementFromPoint?: unknown }).elementFromPoint;
  });

  function pointer(type: string, x: number, target: EventTarget = window): void {
    const event = new MouseEvent(type, { clientX: x, clientY: 0, button: 0, bubbles: true });
    target.dispatchEvent(event);
  }

  function press(): void {
    drag.press({ button: 0, clientX: 0, clientY: 0 } as PointerEvent, source);
  }

  it('is a click until the pointer moves 5 px', () => {
    press();
    pointer('pointermove', 4);
    pointer('pointerup', 4);

    expect(drag.current()).toBeNull();
    expect(drag.consumeClick()).toBe(false);
    expect(dropped).toEqual([]);
  });

  it('drops in the folder under the pointer and does not count as a click', () => {
    press();
    pointer('pointermove', 9);
    expect(drag.current()?.folder).toBe('/p/src');

    pointer('pointerup', 9);

    expect(dropped).toEqual(['/p/a.ts /p/src']);
    expect(drag.consumeClick()).toBe(true);
    expect(drag.current()).toBeNull();
  });

  it('does nothing outside the tree', () => {
    press();
    under = document.body;
    pointer('pointermove', 9);
    pointer('pointerup', 9);

    expect(dropped).toEqual([]);
  });

  it('is cancelled with Escape', () => {
    press();
    pointer('pointermove', 9);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    pointer('pointerup', 9);

    expect(dropped).toEqual([]);
    expect(drag.consumeClick()).toBe(true);
  });

  it('unfolds a folder after resting on it', () => {
    press();
    pointer('pointermove', 9);

    vi.advanceTimersByTime(EXPAND_AFTER_MS + 100);

    expect(expanded).toContain('/p/src');
  });
});
