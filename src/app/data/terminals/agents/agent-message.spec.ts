import { DiffLine } from '../../files/git/diff-text';
import {
  formatAgentMessage,
  formatDiffMessage,
  formatErrorMessage,
  formatIssueMessage,
} from './agent-message';

const passage = (text: string, firstLine = 3, lastLine = 3) => ({ text, firstLine, lastLine });

describe('formatIssueMessage', () => {
  const issue = (title: string, body: string) => ({
    number: 12,
    title,
    body,
    url: 'https://github.com/me/app/issues/12',
  });

  it('writes the number, the title, the link and the description after a blank line', () => {
    expect(formatIssueMessage(issue('Fix the menu', 'one\r\n\r\n- two\n'))).toBe(
      'Issue #12: Fix the menu\nhttps://github.com/me/app/issues/12\n\none\n\n- two\n',
    );
  });

  it('writes only the first lines without a description', () => {
    expect(formatIssueMessage(issue('Fix', ' \n '))).toBe(
      'Issue #12: Fix\nhttps://github.com/me/app/issues/12\n',
    );
  });

  it('cannot press Enter nor leave the paste with the text of someone else', () => {
    const message = formatIssueMessage(issue('a\rb\x1b[201~c', 'run\x1b[201~\rrm\x03\x9b'));

    expect(message).toBe(
      'Issue #12: a b[201~c\nhttps://github.com/me/app/issues/12\n\nrun[201~\nrm\n',
    );
  });
});

describe('formatAgentMessage', () => {
  it('writes the path without lines when the passage has no place', () => {
    expect(formatAgentMessage('/a', '/a/b.md', { text: 'x' })).toBe('b.md\n```\nx\n```\n');
  });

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

describe('formatErrorMessage', () => {
  const error = { line: 2, code: 'TS2322', message: 'Mal.' };
  const content = 'uno\r\n  dos\ntres';
  const message = (changes: object = {}, text: string | null = content) =>
    formatErrorMessage('/code', '/code/src/app/login.ts', { ...error, ...changes }, text);

  it('writes the path and line, the error and its line of code', () => {
    expect(message()).toBe('src/app/login.ts:2\nError TS2322: Mal.\n```\n  dos\n```\n');
  });

  it('says it is a warning when it is one', () => {
    expect(formatErrorMessage('/code', '/code/a.css', { line: 1, code: '', message: 'No existe', severity: 'warning' }, null)).toBe(
      'a.css:1\nAviso: No existe\n',
    );
  });

  it('sends every line of an error that takes several', () => {
    expect(message({ endLine: 3 })).toBe(
      'src/app/login.ts:2-3\nError TS2322: Mal.\n```\n  dos\ntres\n```\n',
    );
  });

  it('keeps the detail lines of the message', () => {
    expect(message({ message: 'Mal.\n  Detalle.' }, null)).toBe(
      'src/app/login.ts:2\nError TS2322: Mal.\n  Detalle.\n',
    );
  });

  it('goes without block when the line cannot be read', () => {
    expect(message({}, null)).toBe('src/app/login.ts:2\nError TS2322: Mal.\n');
    expect(message({ line: 9 })).toBe('src/app/login.ts:9\nError TS2322: Mal.\n');
    expect(message({ code: '' }, null)).toBe('src/app/login.ts:2\nError: Mal.\n');
  });

  it('writes a Windows path inside the project', () => {
    expect(formatErrorMessage('C:\\code', 'c:\\code\\src\\a.ts', error, null)).toBe(
      'src/a.ts:2\nError TS2322: Mal.\n',
    );
  });

  it('removes control characters, also from the message and with fences', () => {
    expect(message({ message: 'a\x1b[201~\x03\r\nb', code: 'TS\x071' }, 'x\n\x1b```')).toBe(
      'src/app/login.ts:2\nError TS1: a[201~\nb\n````\n```\n````\n',
    );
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
