import { pathToUri, uriToPath } from './file-uris';

describe('file uris', () => {
  it('writes a Linux path with spaces, accents and hashes', () => {
    const path = '/home/ana/mi código/#1 ?/a.ts';
    const uri = 'file:///home/ana/mi%20c%C3%B3digo/%231%20%3F/a.ts';

    expect(pathToUri(path)).toBe(uri);
    expect(uriToPath(uri)).toBe(path);
  });

  it('writes a Windows path with its drive or its server', () => {
    expect(pathToUri('C:\\Mi código\\a#.ts')).toBe('file:///C:/Mi%20c%C3%B3digo/a%23.ts');
    expect(uriToPath('file:///c%3A/Mi%20c%C3%B3digo/a%23.ts')).toBe('C:\\Mi código\\a#.ts');
    expect(pathToUri('\\\\server\\share\\a.ts')).toBe('file://server/share/a.ts');
    expect(uriToPath('file://server/share/a.ts')).toBe('\\\\server\\share\\a.ts');
  });

  it('keeps a backslash that is part of a Linux name', () => {
    expect(uriToPath(pathToUri('/code/a\\b.ts'))).toBe('/code/a\\b.ts');
  });

  it('gives no path for what is not a readable file address', () => {
    expect(uriToPath('untitled:1')).toBeNull();
    expect(uriToPath('file:///a%ZZ')).toBeNull();
  });
});
