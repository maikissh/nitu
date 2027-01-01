import { linkedPath } from './linked-path';

describe('linkedPath', () => {
  const inDocs = (source: string) => linkedPath('/p', '/p/docs/a.md', source);

  it('starts at the folder of the file, or at the project with a leading slash', () => {
    expect(inDocs('img/a.png')).toBe('/p/docs/img/a.png');
    expect(inDocs('./a.png')).toBe('/p/docs/a.png');
    expect(inDocs('../raw/a.png')).toBe('/p/raw/a.png');
    expect(inDocs('/raw/a.png')).toBe('/p/raw/a.png');
  });

  it('reads escaped names and forgets what follows the path', () => {
    expect(inDocs('mi%20foto%231.png?raw=true#x')).toBe('/p/docs/mi foto#1.png');
    expect(inDocs('100%.png')).toBe('/p/docs/100%.png');
  });

  it('works with Windows paths', () => {
    expect(linkedPath('C:\\p', 'C:\\p\\docs\\a.md', '../raw/á b.png')).toBe('C:\\p\\raw\\á b.png');
    expect(linkedPath('C:\\p', 'C:\\p\\a.md', '..\\x.png')).toBeNull();
  });

  it('works with the root of a drive as the project', () => {
    const inDrive = (file: string, source: string) => linkedPath('D:\\', file, source);

    expect(inDrive('D:\\a.md', 'b%20c.md#uno')).toBe('D:\\b c.md');
    expect(inDrive('D:\\docs\\a.md', '../mi foto.png')).toBe('D:\\mi foto.png');
    expect(inDrive('D:\\docs\\a.md', '/raw/a.png')).toBe('D:\\raw\\a.png');
    expect(inDrive('D:\\a.md', '../../b.md')).toBe('D:\\b.md');
    expect(inDrive('D:\\a.md', 'C:/b.md')).toBeNull();
  });

  it('leaves out what is remote, outside the project or empty', () => {
    for (const source of [
      'https://x.y/a.png', 'HTTP://x.y/a.png', '//x.y/a.png', 'data:image/png;base64,AA', 'file:///p/a.png',
      '../../a.png', '../../../../etc/a.png', '%2e%2e/%2e%2e/a.png', '', '#x', '..',
    ]) {
      expect(inDocs(source)).toBeNull();
    }
  });
});
