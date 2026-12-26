import { formatAgentMessage } from './agent-message';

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
