import { formatEditorProblem } from './code-editor-problem';

describe('formatEditorProblem', () => {
  it('says nothing while loading or ready', () => {
    expect(formatEditorProblem('loading')).toBeNull();
    expect(formatEditorProblem('ready')).toBeNull();
  });

  it('gives a different reason for each problem', () => {
    const messages = (
      ['notText', 'notUtf8', 'tooLarge', 'missing', 'denied', 'failed'] as const
    ).map(formatEditorProblem);
    expect(new Set(messages).size).toBe(messages.length);
    for (const message of messages) {
      expect(message).toContain('Este archivo no se puede mostrar. ');
    }
  });
});
