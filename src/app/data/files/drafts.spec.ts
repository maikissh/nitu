import { findDraft, hasProjectDrafts, putDraft, removeDraft } from './drafts';

const draft = (project: string, path: string, text = '') => ({ project, path, text });
const outer = draft('/code', '/code/web/a.ts', 'outer');
const inner = draft('/code/web', '/code/web/a.ts', 'inner');
const windows = draft('C:\\code', 'C:\\code\\a.ts', 'windows');
const drafts = Object.freeze([outer, inner, windows]);

describe('findDraft', () => {
  it('tells apart two projects with the same file', () => {
    expect(findDraft(drafts, '/code', '/code/web/a.ts')).toBe(outer);
    expect(findDraft(drafts, '/code/web/', '/code/web/a.ts')).toBe(inner);
    expect(findDraft(drafts, '/code', '/code/web/b.ts')).toBeNull();
    expect(findDraft(drafts, 'c:/CODE', 'c:/code/A.ts')).toBe(windows);
  });
});

describe('putDraft', () => {
  it('adds a new draft', () => {
    const added = draft('/b', '/b/x');

    expect(putDraft(drafts, added)).toEqual([...drafts, added]);
  });

  it('replaces only that project, keeping the paths as first written', () => {
    expect(putDraft(drafts, draft('c:/code', 'c:/code/a.ts', 'new'))).toEqual([
      outer,
      inner,
      { ...windows, text: 'new' },
    ]);
  });
});

describe('removeDraft', () => {
  it('removes only the draft of that project', () => {
    expect(removeDraft(drafts, '/code', '/code/web/a.ts')).toEqual([inner, windows]);
    expect(removeDraft([], '/code', '/code/web/a.ts')).toEqual([]);
  });
});

describe('hasProjectDrafts', () => {
  it('says whether a project has any draft', () => {
    expect(hasProjectDrafts(drafts, 'c:/code')).toBe(true);
    expect(hasProjectDrafts(drafts, '/code/other')).toBe(false);
  });
});
