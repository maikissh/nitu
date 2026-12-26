import { createInitialData } from '../storage/initial-data';
import { isFileFormatted, setFileFormatted } from './formatted-files';

describe('setFileFormatted', () => {
  it('remembers a file and forgets it again', () => {
    const data = createInitialData();
    const formatted = setFileFormatted(data, '/web/a b.md', true)!;

    expect(isFileFormatted(formatted.formattedFiles!, '/web/a b.md')).toBe(true);
    expect(setFileFormatted(formatted, '/web/a b.md', false)!.formattedFiles).toEqual([]);
    expect(data.formattedFiles).toBeUndefined();
  });

  it('returns null when nothing changes', () => {
    expect(setFileFormatted(createInitialData(), '/web/a.md', false)).toBeNull();
    expect(setFileFormatted(createInitialData(), '', true)).toBeNull();
  });
});
