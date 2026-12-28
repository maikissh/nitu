import { Project } from '../../../../data/models';
import { buildProjectRows, filterProjectRows } from './project-list-rows';

function project(path: string): Project {
  return { path, tabs: [], activeTab: null };
}

describe('buildProjectRows', () => {
  const projects = [project('/code/web'), project('C:\\code\\Api')];
  const branches = new Map([['/code/web', 'develop']]);

  it('shows the name and branch of each project and marks the active one', () => {
    expect(buildProjectRows(projects, '/code/web', branches, new Set())).toEqual([
      { path: '/code/web', name: 'web', folder: 'web', icon: 'folder', colorVar: null, branch: 'develop', missing: false, selected: true, collapsed: false },
      { path: 'C:\\code\\Api', name: 'Api', folder: 'Api', icon: 'folder', colorVar: null, branch: null, missing: false, selected: false, collapsed: false },
    ]);
  });

  it('shows the chosen icon and color, also when folded', () => {
    const chosen: Project = { ...project('/code/web'), icon: 'rocket', color: 'blue', collapsed: true };

    expect(buildProjectRows([chosen], null, branches, new Set())[0]).toMatchObject({
      icon: 'rocket',
      colorVar: 'var(--nt-sys-color-project-blue)',
    });
  });

  it('shows no branch for a folder that is gone', () => {
    const [row] = buildProjectRows(projects, null, branches, new Set(['/code/web']));

    expect(row).toMatchObject({ missing: true, branch: null, selected: false });
  });
});

describe('filterProjectRows', () => {
  const rows = buildProjectRows([project('/code/web'), project('/code/Api')], null, new Map(), new Set());

  it('keeps the projects whose name contains what is written, ignoring case', () => {
    expect(filterProjectRows(rows, ' ap ').map((row) => row.name)).toEqual(['Api']);
  });

  it('keeps every project without a query and none without a match', () => {
    expect(filterProjectRows(rows, '')).toHaveLength(2);
    expect(filterProjectRows(rows, 'code')).toEqual([]);
  });
});
