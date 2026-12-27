import { DiffLine } from '../files/diff-text';
import { formatAgentMessage, formatDiffMessage } from './agent-message';

const passage = (text: string, firstLine = 3, lastLine = 3) => ({ text, firstLine, lastLine });

describe('formatAgentMessage', () => {
  it('writes the path inside the project, the lines and the fenced text', () => {
    expect(formatAgentMessage('/code/a', '/code/a/src/b.ts', passage('one\ntwo', 3, 4))).toBe(
      'src/b.ts:3-4\n```\none\ntwo\n```\n',
    );
    expect(formatAgentMessage('C:\\code', 'c:/code/my src/b.ts', passage('x'))).toBe(
      'my src/b.ts:3\n```\nx\n```\n',
    );
  });

  it('uses a longer fence than any in the text', () => {
    expect(formatAgentMessage('/a', '/a/b.md', passage('```ts\n````'))).toBe(
      'b.md:3\n`````\n```ts\n````\n`````\n',
    );
  });

  it('removes what could end the paste or run in the terminal', () => {
    const message = formatAgentMessage(
      '/a',
      '/a/x\n\x1by.ts',
      passage('a\r\nb\rc\x1b[201~\x03\x00\x7f\x9bd\te'),
    );

    expect(message).toBe('x y.ts:3\n```\na\nb\nc[201~d\te\n```\n');
  });
});

describe('formatDiffMessage', () => {
  const same = (number: number, text: string): DiffLine => ({
    type: 'same',
    before: number,
    now: number,
    text,
  });
  const added = (now: number, text: string): DiffLine => ({ type: 'added', before: null, now, text });
  const removed = (before: number, text: string): DiffLine => ({
    type: 'removed',
    before,
    now: null,
    text,
  });
  const message = (...lines: (DiffLine | null)[]) =>
    formatDiffMessage('/code', '/code/src/app/login.ts', lines);

  it('says the lines of the current file of added ones', () => {
    expect(message(added(12, 'a'), added(13, 'b'))).toBe(
      'src/app/login.ts:12-13 (diff)\n```diff\n+a\n+b\n```\n',
    );
    expect(message(added(12, 'a'))).toBe('src/app/login.ts:12 (diff)\n```diff\n+a\n```\n');
  });

  it('says the lines of before when only removed ones are sent', () => {
    expect(message(removed(12, 'a'), removed(14, 'b'))).toBe(
      'src/app/login.ts (diff, líneas borradas 12-14)\n```diff\n-a\n-b\n```\n',
    );
    expect(message(removed(12, 'a'))).toBe(
      'src/app/login.ts (diff, línea borrada 12)\n```diff\n-a\n```\n',
    );
  });

  it('marks each line of a mix and what is folded', () => {
    expect(message(same(12, 'x'), removed(13, 'old'), added(13, 'new'), null, same(20, 'y'))).toBe(
      'src/app/login.ts:12-20 (diff)\n```diff\n x\n-old\n+new\n…\n y\n```\n',
    );
  });

  it('uses a longer fence and removes control characters, also in Windows', () => {
    expect(formatDiffMessage('C:\\code', 'C:\\code\\a.md', [added(1, '```\x1b[201~')])).toBe(
      'a.md:1 (diff)\n````diff\n+```[201~\n````\n',
    );
  });
});
