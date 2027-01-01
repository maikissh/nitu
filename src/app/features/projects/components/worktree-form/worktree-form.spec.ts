import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { WorktreeStep, WorktreeTask } from '../../logic/worktrees/worktree-task';
import { WorktreeForm } from './worktree-form';

const repository = {
  status: 'ok',
  folder: '/code/a.worktrees',
  current: 'develop',
  branches: [
    { name: 'develop', remote: false, local: 'develop', worktree: '/code/a' },
    { name: 'old', remote: false, local: 'old', worktree: null },
  ],
};
const added = (notCopied: unknown[] = []) => ({
  worktree: { path: '/code/a.worktrees/my-task' },
  notCopied,
});

describe('WorktreeForm', () => {
  let calls: { command: string; args: Record<string, unknown> }[];
  let branches: unknown;
  let creation: () => unknown;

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
    branches = repository;
    creation = () => added();
    mockIPC((command, args) => {
      calls.push({ command, args: args as Record<string, unknown> });
      switch (command) {
        case 'git_branches':
          return branches;
        case 'git_add_worktree':
          return creation();
        case 'read_data_file':
          return { kind: 'missing' };
        case 'folder_exists':
          return true;
        case 'git_worktrees':
          return [];
        default:
          return undefined;
      }
    });
  });

  afterEach(() => clearMocks());

  async function render(task: WorktreeTask | null = null) {
    const store = TestBed.inject(DataStore);
    const projectsStore = TestBed.inject(ProjectsStore);
    await store.load();
    await projectsStore.addProject('/code/a');
    const fixture = TestBed.createComponent(WorktreeForm);
    fixture.componentRef.setInput('project', '/code/a');
    fixture.componentRef.setInput('task', task);
    let created = 0;
    let closed = 0;
    fixture.componentInstance.created.subscribe(() => created++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      for (let times = 0; times < 3; times++) {
        await new Promise((resolve) => setTimeout(resolve));
        await fixture.whenStable();
      }
    };
    await settle();
    const button = (text: string) =>
      [...element.querySelectorAll('button')].find((each) => each.textContent!.trim() === text)!;
    const press = async (text: string) => {
      button(text).click();
      await settle();
    };
    const write = async (value: string) => {
      const field = element.querySelector<HTMLInputElement>('input[type="text"]')!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await settle();
    };
    const request = () => calls.filter(({ command }) => command === 'git_add_worktree').map(({ args }) => args);
    return { store, element, button, press, write, settle, request, created: () => created, closed: () => closed };
  }

  it('shows the branch and folder and creates the worktree from the current branch', async () => {
    const { element, write, press, request, created } = await render();
    await write(' my task ');

    expect(element.textContent).toContain('Rama: my-task');
    expect(element.textContent).toContain('Carpeta: /code/a.worktrees/my-task');
    await press('Crear');

    expect(request()).toEqual([
      { path: '/code/a', branch: { kind: 'new', name: 'my-task', base: { name: 'develop', remote: false } } },
    ]);
    expect(TestBed.inject(ProjectsStore).activeProject()?.path).toBe('/code/a.worktrees/my-task');
    expect(TestBed.inject(ProjectsStore).activeProject()?.worktreeOf).toBe('/code/a');
    expect(created()).toBe(1);
  });

  it('cannot be repeated or closed while it creates, and keeps what is written when it fails', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    creation = () => new Promise((_, reject) => (fail = reject));
    const { element, write, press, request, closed } = await render();
    await write('old');

    await press('Crear');
    await press('Creando…');
    await press('Cancelar');
    fail({ code: 'branchExists', branch: 'old' });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();

    expect(request()).toHaveLength(1);
    expect(closed()).toBe(0);
    expect(element.textContent).toContain('La rama «old» ya existe');
    expect(element.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('old');
  });

  it('stays open to warn about what was not copied', async () => {
    creation = () => added([{ path: '.env', cause: { code: 'notAFile' } }]);
    const { element, write, press, created } = await render();
    await write('my task');

    await press('Crear');

    expect(element.textContent).toContain('.env: esto no es un archivo');
    expect(created()).toBe(0);
    await press('Cerrar');
    expect(created()).toBe(1);
  });

  describe('with a task', () => {
    let started: string[];
    let steps: WorktreeStep[];
    const task: WorktreeTask = {
      name: '42-exportar-csv',
      start: async (path) => {
        started.push(path);
        return steps.shift()!;
      },
    };
    const done: WorktreeStep = { messages: [], retry: null };

    beforeEach(() => {
      started = [];
      steps = [done];
    });

    it('comes with the name and a fixed project, and starts the task in the new worktree', async () => {
      const { element, press, request, created, settle } = await render(task);
      await settle();

      expect(element.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('42-exportar-csv');
      expect(element.querySelector('nt-select button')!.matches(':disabled, [aria-disabled="true"]')).toBe(true);
      expect(element.textContent).not.toContain('Agente');
      await press('Crear');

      expect(request()).toHaveLength(1);
      expect(started).toEqual(['/code/a.worktrees/my-task']);
      expect(created()).toBe(1);
    });

    it('does not start the task when the worktree fails', async () => {
      creation = () => {
        throw { code: 'branchExists', branch: '42-exportar-csv' };
      };
      const { press, created } = await render(task);

      await press('Crear');

      expect(started).toEqual([]);
      expect(created()).toBe(0);
    });

    it('retries only the task, keeping the warnings of the copy and without another worktree', async () => {
      creation = () => added([{ path: '.env', cause: { code: 'notAFile' } }]);
      steps = [{ messages: ['GitHub ha fallado.'], retry: async () => done }];
      const { element, press, request, created, closed } = await render(task);

      await press('Crear');

      expect(element.textContent).toContain('.env: esto no es un archivo');
      expect(element.textContent).toContain('GitHub ha fallado.');
      expect(document.activeElement?.textContent?.trim()).toBe('Reintentar');
      await press('Reintentar');

      expect(element.textContent).not.toContain('GitHub ha fallado.');
      expect(document.activeElement?.textContent?.trim()).toBe('Cerrar');
      expect(element.textContent).toContain('.env: esto no es un archivo');
      expect(request()).toHaveLength(1);
      expect(created()).toBe(0);
      await press('Cerrar');
      expect(created()).toBe(1);
      expect(closed()).toBe(0);
    });
  });

  it('says why it cannot create without a repository', async () => {
    branches = { status: 'noRepository' };
    const { element, button } = await render();

    expect(element.textContent).toContain('Esta carpeta no es un repositorio de git');
    expect(button('Crear').getAttribute('aria-disabled')).toBe('true');
  });
});
