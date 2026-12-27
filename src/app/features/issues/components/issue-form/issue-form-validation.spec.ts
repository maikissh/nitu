import { MAX_ISSUE_TITLE, validateIssueForm } from './issue-form-validation';

describe('validateIssueForm', () => {
  it('asks for a title', () => {
    for (const title of ['', '   ', '\t']) {
      expect(validateIssueForm({ title }).titleError).toBe('Escribe un título.');
    }
  });

  it('accepts up to the maximum, without counting the spaces around', () => {
    for (const title of ['-a "b"', ` ${'a'.repeat(MAX_ISSUE_TITLE)} `, '🙂'.repeat(MAX_ISSUE_TITLE)]) {
      expect(validateIssueForm({ title }).titleError).toBeNull();
    }
    expect(validateIssueForm({ title: 'a'.repeat(MAX_ISSUE_TITLE + 1) }).titleError).toContain('256');
  });
});
