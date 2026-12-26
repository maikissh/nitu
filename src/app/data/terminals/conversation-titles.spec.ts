import { normalizeConversationTitle } from './conversation-titles';

describe('normalizeConversationTitle', () => {
  it('removes the marks in front of the title and limits its length', () => {
    expect(normalizeConversationTitle('✳ Arreglar el menú ')).toBe('Arreglar el menú');
    expect(normalizeConversationTitle('OC | Ángulos')).toBe('Ángulos');
    expect(normalizeConversationTitle('a'.repeat(200))).toHaveLength(80);
  });

  it('has no title when the program only says its name', () => {
    for (const title of ['', '✳ ', 'Claude', '✳ Claude Code', 'OpenCode', 'OC', 'New session - 2026']) {
      expect(normalizeConversationTitle(title)).toBeNull();
    }
    expect(normalizeConversationTitle('Claude y yo')).toBe('Claude y yo');
  });
});
