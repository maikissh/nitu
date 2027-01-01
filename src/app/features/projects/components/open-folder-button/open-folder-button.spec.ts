import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { DataStore } from '../../../../data/data-store';
import { Project } from '../../../../data/models';
import { useLocale } from '../../../../texts/texts';
import { OpenFolderButton } from './open-folder-button';

const PATH = '/home/ana/mis notas';

describe('OpenFolderButton', () => {
  let commands: string[];
  let createRepository: () => Promise<void>;

  beforeEach(() => {
    commands = [];
    createRepository = async () => undefined;
    HTMLDialogElement.prototype.showModal = () => undefined;
    mockIPC((command) => {
      commands.push(command);
      if (command === 'plugin:dialog|open') {
        return PATH;
      }
      if (command === 'git_init') {
        return createRepository();
      }
      return command === 'is_git_repository' ? false : null;
    });
  });

  afterEach(() => {
    clearMocks();
    useLocale('es');
  });

  async function render({ unasked = false, added = true, projects = [] as Project[] } = {}) {
    const store = {
      theme: signal('system'),
      projects: signal(projects),
      loadProblem: signal(null),
      hasProjectDrafts: () => false,
      joinWorktree: vi.fn(async () => true),
      removeProject: vi.fn(async () => true),
      openWithoutGitUnasked: signal(unasked),
      addProject: vi.fn(async () => added),
      openWorktree: vi.fn(async () => true),
      setOpenWithoutGitUnasked: vi.fn(async () => true),
    };
    TestBed.configureTestingModule({
      providers: [SettingsStore, ProjectsStore, DraftsStore, DataStore].map((provide) => ({ provide, useValue: store })),
    });
    const fixture = TestBed.createComponent(OpenFolderButton);
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    await settle();
    const button = (name: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('dialog button')].find(
        (candidate) => candidate.textContent!.trim() === name,
      )!;
    const press = async (name: string) => {
      button(name).click();
      await settle();
    };
    const stopAsking = async () => {
      element.querySelector<HTMLInputElement>('.c-switch')!.click();
      await settle();
    };
    element.querySelector('button')!.click();
    await settle();
    const dialog = () => element.querySelector('dialog');
    return { element, store, settle, button, press, stopAsking, dialog };
  }

  it('asks with its three buttons', async () => {
    const { dialog } = await render();

    expect(dialog()!.querySelector('p')!.textContent).toBe('Esta carpeta no es un repositorio de Git.');
    expect([...dialog()!.querySelectorAll('button')].map((button) => button.textContent!.trim())).toEqual([
      'Cancelar',
      'Abrir sin Git',
      'Crear repositorio',
    ]);
    expect(dialog()!.querySelector('.button--primary')!.textContent!.trim()).toBe('Crear repositorio');
  });

  it('adds nothing and keeps asking later when cancelled', async () => {
    const { store, press, stopAsking, dialog } = await render();

    await stopAsking();
    await press('Cancelar');

    expect(dialog()).toBeNull();
    expect(commands).not.toContain('git_init');
    expect(store.addProject).not.toHaveBeenCalled();
    expect(store.setOpenWithoutGitUnasked).not.toHaveBeenCalled();
  });

  it('opens the folder without creating anything', async () => {
    const { store, press, dialog } = await render();

    await press('Abrir sin Git');

    expect(dialog()).toBeNull();
    expect(commands).not.toContain('git_init');
    expect(store.addProject).toHaveBeenCalledExactlyOnceWith(PATH);
    expect(store.setOpenWithoutGitUnasked).not.toHaveBeenCalled();
  });

  it('creates the repository and then adds the folder', async () => {
    const { store, press, dialog } = await render();

    await press('Crear repositorio');

    expect(dialog()).toBeNull();
    expect(commands).toContain('git_init');
    expect(store.addProject).toHaveBeenCalledExactlyOnceWith(PATH);
    expect(store.setOpenWithoutGitUnasked).not.toHaveBeenCalled();
  });

  it('keeps the window open with the reason when the repository is not created', async () => {
    createRepository = () => Promise.reject({ code: 'programMissing', program: 'git' });
    const { store, press, stopAsking, button, dialog } = await render();

    await stopAsking();
    await press('Crear repositorio');

    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toContain('git');
    expect(button('Crear repositorio').disabled).toBe(false);
    expect(store.addProject).not.toHaveBeenCalled();
    expect(store.setOpenWithoutGitUnasked).not.toHaveBeenCalled();
  });

  it('does not let its buttons be pressed twice while it works', async () => {
    let finish!: () => void;
    createRepository = () => new Promise((resolve) => (finish = resolve));
    const { store, settle, press, dialog } = await render();

    await press('Crear repositorio');

    expect([...dialog()!.querySelectorAll('button, input')].every((control) => control.matches(':disabled'))).toBe(true);
    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(dialog()).not.toBeNull();

    finish();
    await settle();

    expect(commands.filter((command) => command === 'git_init')).toHaveLength(1);
    expect(store.addProject).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
  });

  it.each(['Abrir sin Git', 'Crear repositorio'])('stops asking with «%s»', async (name) => {
    const { store, press, stopAsking } = await render();

    await stopAsking();
    await press(name);

    expect(store.setOpenWithoutGitUnasked).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('keeps asking when the folder is not added', async () => {
    const { element, store, press, stopAsking } = await render({ added: false });

    await stopAsking();
    await press('Abrir sin Git');

    expect(store.setOpenWithoutGitUnasked).not.toHaveBeenCalled();
    expect(element.querySelector('[role="alert"]')!.textContent).toContain('No se ha podido guardar el proyecto.');
  });

  it.each([
    ['its card when the original is in the list', ['/home/ana/notas']],
    ['a project of its own when the original is not in the list', []],
  ])('adds a worktree as %s', async (_, paths) => {
    const entry = (path: string, original: boolean) => ({ path, root: path, original });
    mockIPC((command) => {
      if (command === 'plugin:dialog|open') {
        return PATH;
      }
      if (command === 'git_worktrees') {
        return [entry('/home/ana/notas', true), entry(PATH, false)];
      }
      return command === 'git_branch' ? 'main' : true;
    });
    const projects = paths.map((path) => ({ path, tabs: [], activeTab: null }));
    const { store } = await render({ unasked: true, projects });

    if (paths.length) {
      expect(store.openWorktree).toHaveBeenCalledExactlyOnceWith('/home/ana/notas', PATH);
      expect(store.addProject).not.toHaveBeenCalled();
    } else {
      expect(store.addProject).toHaveBeenCalledExactlyOnceWith(PATH);
      expect(store.openWorktree).not.toHaveBeenCalled();
    }
  });

  it('opens the folder directly once the question is turned off', async () => {
    const { store, dialog } = await render({ unasked: true });

    expect(dialog()).toBeNull();
    expect(commands).not.toContain('git_init');
    expect(store.addProject).toHaveBeenCalledExactlyOnceWith(PATH);
  });
});
