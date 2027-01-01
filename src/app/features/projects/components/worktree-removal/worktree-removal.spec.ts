import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { WorktreeRemoval } from './worktree-removal';

const ORIGINAL = '/code/a';
const FIX = '/code/a.worktrees/fix';

describe('WorktreeRemoval', () => {
  let calls: { command: string; args: Record<string, unknown> }[];
  let listed: { branch: string | null; locked: string | null };
  let changes: { kind: string; path: string }[];
  let exists: boolean;
  let submodules: boolean;
  let removal: () => unknown;

  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  beforeEach(() => {
    calls = [];
    listed = { branch: 'fix', locked: null };
    changes = [];
    exists = true;
    submodules = false;
    removal = () => null;
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    mockWindows('main');
    mockIPC(
      (command, args) => {
        calls.push({ command, args: args as Record<string, unknown> });
        const worktree = (path: string, original: boolean) => ({
          path,
          root: path,
          commit: 'abc1234',
          original,
          missing: !original && !exists,
          ...(original ? { branch: 'main', locked: null } : listed),
        });
        switch (command) {
          case 'git_worktrees':
            return [worktree(ORIGINAL, true), worktree(FIX, false)];
          case 'git_change_list':
            return { status: 'ok', changes };
          case 'folder_exists':
            return (args as { path: string }).path !== FIX || exists;
          case 'git_worktree_has_submodules':
            return submodules;
          case 'git_remove_worktree':
            return removal();
          case 'read_data_file':
            return { kind: 'missing' };
          case 'read_drafts':
            return { drafts: [], damaged: [] };
          case 'terminals_in_folder':
          case 'git_changes':
          case 'stat_files':
            return [];
          default:
            return null;
        }
      },
      { shouldMockEvents: true },
    );
  });

  afterEach(() => {
    clearMocks();
    vi.restoreAllMocks();
  });

  async function render(draft = false) {
    const store = TestBed.inject(DataStore);
    const projectsStore = TestBed.inject(ProjectsStore);
    const draftsStore = TestBed.inject(DraftsStore);
    await store.load();
    await projectsStore.addProject(ORIGINAL);
    await projectsStore.openWorktree(ORIGINAL, FIX);
    if (draft) {
      draftsStore.setDraft({ project: FIX, path: `${FIX}/a.txt`, fingerprint: '', readText: () => 'x' } as never);
    }
    const fixture = TestBed.createComponent(WorktreeRemoval);
    fixture.componentRef.setInput('project', ORIGINAL);
    fixture.componentRef.setInput('path', FIX);
    let removed = 0;
    let closed = 0;
    fixture.componentInstance.removed.subscribe(() => removed++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      for (let times = 0; times < 4; times++) {
        await new Promise((resolve) => setTimeout(resolve));
        await fixture.whenStable();
      }
    };
    await settle();
    const press = async (text: string) => {
      [...element.querySelectorAll('button')].find((each) => each.textContent!.trim() === text)!.click();
      await settle();
    };
    const removals = () =>
      calls.filter(({ command }) => command === 'git_remove_worktree').map(({ args }) => args);
    const paths = () => projectsStore.projects().map((project) => project.path);
    return { store, element, press, removals, paths, removed: () => removed, closed: () => closed };
  }

  it('asks with the folder and the branch and removes a clean worktree without forcing', async () => {
    const { element, press, removals, paths, removed } = await render();

    expect(element.textContent).toContain(FIX);
    expect(element.textContent).toContain('Se queda la rama fix');
    expect(element.querySelector('button[autofocus]')!.textContent!.trim()).toBe('Cancelar');
    expect(removals()).toEqual([]);
    await press('Borrar');

    expect(removals()).toEqual([{ path: ORIGINAL, root: FIX, force: false }]);
    expect(paths()).toEqual([ORIGINAL]);
    expect(TestBed.inject(ProjectsStore).activeProject()?.path).toBe(ORIGINAL);
    expect(removed()).toBe(1);
  });

  it('warns about changes and a detached head, and forces only after that', async () => {
    listed = { branch: null, locked: null };
    changes = [{ kind: 'new', path: `${FIX}/n` }];
    const { element, press, removals } = await render();

    expect(element.textContent).toContain('archivos nuevos');
    expect(element.textContent).toContain('sus commits pueden perderse');
    await press('Borrar y descartar');

    expect(removals()).toEqual([{ path: ORIGINAL, root: FIX, force: true }]);
  });

  it('warns that submodules are deleted and forces only after that', async () => {
    submodules = true;
    const { element, press, removals } = await render();

    expect(element.textContent).toContain('Tiene submódulos');
    expect(removals()).toEqual([]);
    await press('Borrar y descartar');

    expect(removals()).toEqual([{ path: ORIGINAL, root: FIX, force: true }]);
  });

  it('asks again when changes appear before confirming', async () => {
    const { element, press, removals } = await render();
    changes = [{ kind: 'new', path: `${FIX}/n` }];

    await press('Borrar');

    expect(removals()).toEqual([]);
    expect(element.textContent).toContain('ha cambiado');
    await press('Borrar y descartar');
    expect(removals()).toEqual([{ path: ORIGINAL, root: FIX, force: true }]);
  });

  it('keeps the tabs and the unsaved text while Git has not deleted the folder', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    removal = () => new Promise((_, reject) => (fail = reject));
    const { element, press, removals, paths, closed, removed } = await render(true);

    await press('Borrar y descartar');
    await press('Borrando…');
    await press('Cancelar');
    expect(TestBed.inject(DraftsStore).hasProjectDrafts(FIX)).toBe(true);
    fail({ code: 'worktreeNotRemoved', cause: { code: 'system', detail: 'busy' } });
    await new Promise((resolve) => setTimeout(resolve, 20));
    TestBed.tick();

    expect(removals()).toEqual([{ path: ORIGINAL, root: FIX, force: false }]);
    expect(closed()).toBe(0);
    expect(removed()).toBe(0);
    expect(paths()).toEqual([ORIGINAL, FIX]);
    expect(TestBed.inject(DraftsStore).hasProjectDrafts(FIX)).toBe(true);
    expect(element.textContent).toContain('No se ha podido borrar el worktree: busy');
  });

  it('discards the unsaved text once the folder is deleted', async () => {
    const { press } = await render(true);

    await press('Borrar y descartar');

    expect(TestBed.inject(DraftsStore).hasProjectDrafts(FIX)).toBe(false);
  });

  it('shows why a locked worktree is not removed', async () => {
    listed = { branch: 'fix', locked: 'on a stick' };
    const { element, removals } = await render();

    expect(element.textContent).toContain('bloqueado en Git: on a stick');
    expect([...element.querySelectorAll('button')].map((each) => each.textContent!.trim())).toEqual(['Cerrar']);
    expect(removals()).toEqual([]);
  });

  it('only takes a missing worktree out of the list', async () => {
    exists = false;
    const { element, press, removals, paths } = await render();

    expect(element.textContent).toContain('sin borrar nada');
    await press('Quitar');

    expect(removals()).toEqual([]);
    expect(paths()).toEqual([ORIGINAL]);
  });
});
