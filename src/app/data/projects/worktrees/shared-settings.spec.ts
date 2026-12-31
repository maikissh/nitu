import { setIssueBoard } from '../../issues/issue-board';
import { AppData, Project, QuickCommand } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { saveQuickCommand, visibleQuickCommands } from '../../terminals/session/quick-commands';
import { setErrorCheck } from '../list/error-check';
import { setProjectAppearance } from '../list/project-appearance';
import { setProjectName } from '../list/project-name';
import { setProjectCollapsed } from '../list/projects';
import { originalProject } from './original-project';
import { joinWorktree } from './worktrees';

const original: Project = { path: '/code/a', tabs: [], activeTab: null };
const fix: Project = { path: '/code/a-fix', worktreeOf: '/code/a', tabs: [], activeTab: null };
const board = { id: 'i', title: 'b', todo: '1', doing: '2', done: '3' };

function command(id: string, project: string | null, label = id): QuickCommand {
  return { id, label, command: 'npm start', enter: true, project };
}

describe('the settings of a worktree', () => {
  const data: AppData = { ...createInitialData(), projects: [original, fix] };

  it('are changed in its original', () => {
    const changes = [
      setProjectName(data, fix.path, 'Web'),
      setProjectAppearance(data, fix.path, { color: 'red' }),
      setErrorCheck(data, fix.path, true),
      setIssueBoard(data, fix.path, board),
      setProjectCollapsed(data, fix.path, true),
    ];
    const expected = [
      { name: 'Web' },
      { color: 'red' },
      { checkErrors: true },
      { issueBoard: board },
      { collapsed: true },
    ];

    changes.forEach((changed, index) => {
      expect(changed?.projects).toEqual([{ ...original, ...expected[index] }, fix]);
    });
  });

  it('keep a quick command of only this project in the original', () => {
    const saved = saveQuickCommand(data, command('one', fix.path))!;

    expect(saved.quickCommands).toEqual([command('one', original.path)]);
    expect(visibleQuickCommands(saved.quickCommands!, originalProject(saved.projects, fix.path)!.path))
      .toHaveLength(1);
  });
});

describe('joining a loose project with quick commands', () => {
  const loose: Project = { path: '/code/a-fix', tabs: [], activeTab: null };
  const data: AppData = { ...createInitialData(), projects: [original, loose] };

  it('passes them to the original without repeating any', () => {
    const joined = joinWorktree(
      {
        ...data,
        quickCommands: [
          command('same', original.path, 'start'),
          command('twin', loose.path, 'start'),
          command('everywhere', null, 'build'),
          command('other-twin', loose.path, 'build'),
          command('own', loose.path),
          command('else', '/code/b'),
        ],
        lastQuickCommand: 'twin',
      },
      original.path,
      loose.path,
    )!;

    expect(joined.quickCommands).toEqual([
      command('same', original.path, 'start'),
      command('everywhere', null, 'build'),
      command('own', original.path),
      command('else', '/code/b'),
    ]);
    expect(joined.lastQuickCommand).toBe('same');
  });
});
