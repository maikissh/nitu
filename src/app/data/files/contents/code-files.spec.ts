import { createInitialData } from '../../storage/initial-data';
import { isFileInCode, setFileInCode } from './code-files';

describe('setFileInCode', () => {
  it('remembers a file and forgets it again', () => {
    const data = createInitialData();
    const inCode = setFileInCode(data, '/web/a b.md', true)!;

    expect(isFileInCode(inCode.codeFiles!, '/web/a b.md')).toBe(true);
    expect(setFileInCode(inCode, '/web/a b.md', false)!.codeFiles).toEqual([]);
    expect(data.codeFiles).toBeUndefined();
  });

  it('returns null when nothing changes', () => {
    expect(setFileInCode(createInitialData(), '/web/a.md', false)).toBeNull();
    expect(setFileInCode(createInitialData(), '', true)).toBeNull();
  });
});
