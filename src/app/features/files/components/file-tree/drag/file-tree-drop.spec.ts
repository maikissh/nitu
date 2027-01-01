import { dropFolder, edgeStep, folderFor } from './file-tree-drop';
import { TreeRow } from '../rows/file-tree-rows';

const row = (kind: TreeRow['kind'], id: string): TreeRow => ({
  id,
  kind,
  name: id,
  level: 1,
  position: 1,
  siblings: 1,
  expanded: false,
  ignored: false,
});

describe('folderFor', () => {
  it('takes a folder, the folder of a file or of a message, and the root in the empty space', () => {
    expect(folderFor('/p', row('folder', '/p/src'))).toBe('/p/src');
    expect(folderFor('/p', row('file', '/p/src/a.ts'))).toBe('/p/src');
    expect(folderFor('/p', row('message', '/p/empty\u0000'))).toBe('/p/empty');
    expect(folderFor('/p', null)).toBe('/p');
    expect(folderFor('/p', row('draft', '/p\u0000draft'))).toBeNull();
  });
});

describe('dropFolder', () => {
  it('accepts another folder of the project', () => {
    expect(dropFolder('/p', '/p/src/a.ts', row('folder', '/p/raw'))).toBe('/p/raw');
    expect(dropFolder('/p', '/p/src/a.ts', null)).toBe('/p');
    expect(dropFolder('/p', '/p/src', row('folder', '/p/src-2'))).toBe('/p/src-2');
  });

  it('refuses its own folder, itself and what is inside it', () => {
    expect(dropFolder('/p', '/p/src/a.ts', row('file', '/p/src/b.ts'))).toBeNull();
    expect(dropFolder('/p', '/p/a.ts', null)).toBeNull();
    expect(dropFolder('/p', '/p/src', row('folder', '/p/src'))).toBeNull();
    expect(dropFolder('/p', '/p/src', row('file', '/p/src/app/b.ts'))).toBeNull();
  });
});

describe('edgeStep', () => {
  const edges = { top: 100, bottom: 500 };

  it('scrolls only near the top or the bottom', () => {
    expect(edgeStep(110, edges, 28)).toBe(-14);
    expect(edgeStep(490, edges, 28)).toBe(14);
    expect(edgeStep(300, edges, 28)).toBe(0);
  });
});
