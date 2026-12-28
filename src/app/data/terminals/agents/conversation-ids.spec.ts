import { isConversationId } from './conversation-ids';

describe('isConversationId', () => {
  it('admits what the agents use as the id of a conversation', () => {
    for (const id of ['ses_abc', '0199a213-81c0-7800-8aa1-bbab2a035a53', '/tmp/a b/session.jsonl']) {
      expect(isConversationId(id)).toBe(true);
    }
  });

  it('rejects what could be read as an option or carries control characters', () => {
    for (const id of ['', '-x', '--settings', 'a\nb', 'a\u0000', '\x1b[0m', 3, undefined]) {
      expect(isConversationId(id)).toBe(false);
    }
  });
});
