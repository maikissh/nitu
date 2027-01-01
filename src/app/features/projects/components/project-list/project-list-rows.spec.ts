import { Project } from '../../../../data/models';
import { WorktreeCard } from '../../logic/worktrees/worktree-cards';
import { buildProjectRows, filterProjectRows } from './project-list-rows';

function project(path: string): Project {
  return { path, tabs: [], activeTab: null };
}

function card(path: string, changes: Partial<WorktreeCard> = {}): WorktreeCard {
  return {
    path,
    branch: null,
    commit: null,
    main: true,
    open: true,
    locked: null,
    missing: false,
    ...changes,
  };
}

describe('buildProjectRows', () => {
  const projects = [project('/code/web'), project('C:\\code\\Api')];
  const cards = new Map([
    ['/code/web', [card('/code/web', { branch: 'develop' })]],
    ['C:\\code\\Api', [card('C:\\code\\Api')]],
  ]);

  it('shows the name and branch of each project and marks the active one', () => {
    const [web, api] = buildProjectRows(projects, '/code/web', cards);

    expect(web).toMatchObject({ name: 'web', icon: 'folder', colorVar: null, selected: true, collapsed: false, missing: false });
    expect(web.cards).toEqual([
      { path: '/code/web', folder: 'web', head: 'develop', original: true, linked: false, open: true, missing: false, selected: true },
    ]);
    expect(api).toMatchObject({ name: 'Api', selected: false });
    expect(api.cards[0]).toMatchObject({ folder: 'Api', head: null, original: false });
  });

  it('shows the chosen icon and color, also when folded', () => {
    const chosen: Project = { ...project('/code/web'), icon: 'rocket', color: 'blue', collapsed: true };

    expect(buildProjectRows([chosen], null, cards)[0]).toMatchObject({
      icon: 'rocket',
      colorVar: 'var(--nt-sys-color-project-blue)',
      collapsed: true,
    });
  });

  it('shows one row per project with a card per worktree, the house only in the original', () => {
    const original: Project = { ...project('/code/web'), name: 'Web' };
    const fix: Project = { ...project('/code/web-fix'), worktreeOf: '/code/web' };
    const rows = buildProjectRows([original, fix], fix.path, new Map([
      ['/code/web', [
        card('/code/web', { branch: 'develop' }),
        card('/code/web-fix', { main: false, commit: '1a2b3c4' }),
        card('/code/web-new', { main: false, open: false, branch: 'new' }),
      ]],
    ]));

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Web', selected: true });
    expect(rows[0].cards.map((item) => [item.head, item.original, item.open, item.selected])).toEqual([
      ['develop', true, true, false],
      ['1a2b3c4', false, true, true],
      ['new', false, false, false],
    ]);
  });

  it('shows no branch nor house for a folder that is gone', () => {
    const [row] = buildProjectRows([project('/code/web')], null, new Map([
      ['/code/web', [card('/code/web', { branch: 'develop', missing: true })]],
    ]));

    expect(row.missing).toBe(true);
    expect(row.cards[0]).toMatchObject({ missing: true, head: null, original: false });
  });
});

describe('filterProjectRows', () => {
  const rows = buildProjectRows([project('/code/web'), project('/code/Api')], null, new Map());

  it('keeps the projects whose name contains what is written, ignoring case', () => {
    expect(filterProjectRows(rows, ' ap ').map((row) => row.name)).toEqual(['Api']);
  });

  it('keeps every project without a query and none without a match', () => {
    expect(filterProjectRows(rows, '')).toHaveLength(2);
    expect(filterProjectRows(rows, 'code')).toEqual([]);
  });
});
