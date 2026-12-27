import { errorFileContent } from './errors-list-content';

describe('errorFileContent', () => {
  const disk = () => Promise.resolve({ kind: 'text' as const, text: 'a\r\ndisco', fingerprint: 'f' });

  it('prefers what the editor holds, saved or not', async () => {
    expect(await errorFileContent('editor', 'borrador', disk)).toBe('editor');
    expect(await errorFileContent('', 'borrador', disk)).toBe('');
    expect(await errorFileContent(null, '\uFEFFa\r\nborrador', disk)).toBe('a\nborrador');
  });

  it('reads the disk of a file that is not open, and gives nothing if it cannot', async () => {
    expect(await errorFileContent(null, null, disk)).toBe('a\ndisco');
    expect(
      await errorFileContent(null, null, () =>
        Promise.resolve({ kind: 'unreadable', reason: 'missing' }),
      ),
    ).toBeNull();
    expect(await errorFileContent(null, null, () => Promise.reject(new Error()))).toBeNull();
  });
});
