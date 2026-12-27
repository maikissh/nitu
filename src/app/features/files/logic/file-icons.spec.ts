import { fileIcon } from './file-icons';

describe('fileIcon', () => {
  it('chooses by the extension, whatever its case', () => {
    expect(fileIcon('app.TS')).toBe('file-code');
    expect(fileIcon('package.json')).toBe('file-braces');
    expect(fileIcon('README.md')).toBe('file-text');
    expect(fileIcon('Makefile')).toBe('file');
  });
});
