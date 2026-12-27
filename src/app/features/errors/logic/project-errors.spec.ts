import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { CodeError, GitChange, Project } from '../../../data/models';
import { ProjectChanges } from '../../changes/logic/project-changes';
import { EditorDocuments } from '../../editor/logic/editor-documents';
import { CHANGES_PAUSE_MS, ProjectErrors } from './project-errors';
import { ServerErrors } from './server-errors';

interface Call {
  command: string;
  args: Record<string, unknown>;
  answer: (value: unknown) => void;
  fail: (reason: string) => void;
}

function error(path: string): CodeError {
  return { path, line: 1, column: 1, code: 'TS2322', message: 'Wrong' };
}

function project(path: string, checkErrors?: boolean): Project {
  return { path, tabs: [], activeTab: null, checkErrors };
}

describe('ProjectErrors', () => {
  const projects = signal<Project[]>([]);
  const activePath = signal('/code');
  const writes = signal(0);
  const reads = signal(0);
  let changed: GitChange[];
  let modified: string;
  let git: boolean;
  let calls: Call[];

  const activeProject = () => projects().find((each) => each.path === activePath()) ?? null;

  beforeEach(() => {
    vi.useFakeTimers();
    projects.set([project('/code', true), project('/other', true)]);
    activePath.set('/code');
    writes.set(0);
    reads.set(0);
    changed = [{ path: '/code/a.ts', kind: 'modified' }];
    modified = '1';
    git = true;
    calls = [];
    mockIPC((command, args) => {
      if (command === 'stat_files') {
        return (args as { paths: string[] }).paths.map(() => ({ kind: 'found', modified, size: 1 }));
      }
      if (command === 'is_git_repository') {
        return git;
      }
      if (command === 'cancel_type_check') {
        calls.push({ command, args: args as Call['args'], answer: () => undefined, fail: () => undefined });
        return null;
      }
      return new Promise((answer, fail) =>
        calls.push({ command, args: args as Call['args'], answer, fail }),
      );
    });
  });

  afterEach(() => {
    clearMocks();
    vi.useRealTimers();
  });

  async function settle(ms = 0): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
  }

  async function create(): Promise<ProjectErrors> {
    TestBed.configureTestingModule({
      providers: [
        { provide: DataStore, useValue: { activeProject, projects } },
        { provide: EditorDocuments, useValue: { writes, changes: 0 } },
        {
          provide: ServerErrors,
          useValue: {
            errors: () => new Map(),
            failure: () => null,
            checked: () => undefined,
            filesChanged: () => undefined,
          },
        },
        {
          provide: ProjectChanges,
          useValue: { reads, changes: () => changed, refresh: () => Promise.resolve() },
        },
      ],
    });
    const errors = TestBed.inject(ProjectErrors);
    await settle();
    return errors;
  }

  const commands = () => calls.map((call) => call.command);
  const last = () => calls.at(-1)!;

  async function answer(value: unknown): Promise<void> {
    last().answer(value);
    await settle();
  }

  async function finish(errors: CodeError[], configs = ['/code/tsconfig.json']): Promise<void> {
    await answer({ status: 'ready', configs, missing: [] });
    for (let index = 0; index < configs.length; index += 1) {
      await answer({ status: 'ok', errors });
    }
  }

  async function change(value: string): Promise<void> {
    modified = value;
    reads.update((count) => count + 1);
    await settle();
  }

  it('checks every configuration one after another and counts repeated errors once', async () => {
    const errors = await create();
    expect(commands()).toEqual(['find_type_configs']);
    expect(errors.checking()).toBe(true);

    await answer({ status: 'ready', configs: ['/code/a.json', '/code/b.json'], missing: [] });
    expect(commands().slice(1)).toEqual(['check_type_config']);
    await answer({ status: 'ok', errors: [error('/code/a.ts')] });
    await answer({ status: 'ok', errors: [error('/code/a.ts'), error('/outside.ts')] });

    expect(errors.count()).toBe(1);
    expect(errors.checking()).toBe(false);
  });

  it('runs nothing until the project allows it and drops everything when it is turned off', async () => {
    projects.set([project('/code')]);
    const errors = await create();
    reads.set(1);
    writes.set(1);
    window.dispatchEvent(new Event('focus'));
    await settle(CHANGES_PAUSE_MS);
    expect(commands()).toEqual([]);

    projects.set([project('/code', true)]);
    await settle();
    await finish([error('/code/a.ts')]);
    expect(errors.count()).toBe(1);

    writes.set(2);
    await settle();
    await answer({ status: 'ready', configs: ['/code/tsconfig.json'], missing: [] });
    projects.set([project('/code', false)]);
    await settle();

    expect(commands().at(-1)).toBe('cancel_type_check');
    expect(errors.count()).toBe(0);
    expect(errors.current()).toBeNull();
  });

  it('cancels the check of a project that is no longer active and keeps its last errors', async () => {
    const errors = await create();
    await finish([error('/code/a.ts')]);
    writes.set(1);
    await settle();
    await answer({ status: 'ready', configs: ['/code/tsconfig.json'], missing: [] });
    const stale = last();

    activePath.set('/other');
    await settle();
    expect(commands()).toContain('cancel_type_check');
    expect(errors.count()).toBe(0);
    stale.answer({ status: 'ok', errors: [] });
    await settle();
    expect(last().args).toEqual({ project: '/other' });
    await finish([], ['/other/tsconfig.json']);

    activePath.set('/code');
    await settle();

    expect(errors.count()).toBe(1);
    expect(errors.checking()).toBe(true);
  });

  it('waits for the changes to stop before checking again', async () => {
    await create();
    await finish([]);
    await change('1');
    calls.length = 0;

    await change('2');
    await settle(CHANGES_PAUSE_MS - 500);
    await change('3');
    await settle(CHANGES_PAUSE_MS - 500);
    expect(commands()).toEqual([]);
    await settle(500);

    expect(commands()).toEqual(['find_type_configs']);
  });

  it('lets a running check end and repeats it once when something changes meanwhile', async () => {
    await create();
    await answer({ status: 'ready', configs: ['/code/tsconfig.json'], missing: [] });
    writes.set(1);
    await settle();
    writes.set(2);
    await settle();

    await answer({ status: 'ok', errors: [] });
    await finish([]);

    expect(commands()).toEqual([
      'find_type_configs',
      'check_type_config',
      'find_type_configs',
      'check_type_config',
    ]);
  });

  it('keeps the previous errors and says why when a check fails', async () => {
    const errors = await create();
    await finish([error('/code/a.ts')]);
    writes.set(1);
    await settle();
    await answer({ status: 'ready', configs: ['/code/tsconfig.json'], missing: [] });

    last().fail('TypeScript ha fallado: boom');
    await settle();

    expect(errors.count()).toBe(1);
    expect(errors.current()?.failure).toBe('TypeScript ha fallado: boom');
  });

  it('checks on coming back to a folder without git', async () => {
    await create();
    await finish([]);
    calls.length = 0;

    window.dispatchEvent(new Event('focus'));
    await settle();
    expect(commands()).toEqual([]);

    git = false;
    window.dispatchEvent(new Event('focus'));
    await settle();
    expect(commands()).toEqual(['find_type_configs']);
  });
});
