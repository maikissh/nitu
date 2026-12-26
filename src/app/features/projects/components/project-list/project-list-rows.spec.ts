import { Project } from '../../../../data/models';
import { buildProjectRows, dropIndex, filterProjectRows } from './project-list-rows';

function project(path: string): Project {
  return { path, tabs: [], activeTab: null };
}

describe('buildProjectRows', () => {
  const projects = [project('/code/web'), project('C:\\code\\Api')];
  const branches = new Map([['/code/web', 'develop']]);

  it('shows the name and branch of each project and marks the active one', () => {
    expect(buildProjectRows(projects, '/code/web', branches, new Set())).toEqual([
      { path: '/code/web', name: 'web', branch: 'develop', missing: false, selected: true, collapsed: false },
      { path: 'C:\\code\\Api', name: 'Api', branch: null, missing: false, selected: false, collapsed: false },
    ]);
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

describe('dropIndex', () => {
  it('counts the other projects above the pointer', () => {
    expect(dropIndex([10, 20, 30], 5)).toBe(0);
    expect(dropIndex([10, 20, 30], 25)).toBe(2);
    expect(dropIndex([10, 20, 30], 99)).toBe(3);
  });
});
