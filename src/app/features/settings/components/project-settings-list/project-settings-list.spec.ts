import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { Project } from '../../../../data/models';
import { ProjectAppearance, setProjectAppearance } from '../../../../data/projects/list/project-appearance';
import { createInitialData } from '../../../../data/storage/initial-data';
import { SettingsDraft } from '../../logic/settings-draft';
import { ProjectSettingsList } from './project-settings-list';

describe('ProjectSettingsList', () => {
  async function render({ saves = true } = {}) {
    const projects = signal<Project[]>([
      { path: '/code/web', tabs: [], activeTab: null },
      { path: 'C:\\code\\Api', tabs: [], activeTab: null, color: 'amber', icon: 'star' },
    ]);
    const changes: [string, Partial<ProjectAppearance>][] = [];
    const checks: [string, boolean][] = [];
    const boards: [string, unknown][] = [];
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        { provide: ProjectsStore, useValue: { projects, setIssueBoard: async (path: string, board: unknown) => {
              boards.push([path, board]);
              return true;
            }, setErrorCheck: async (path: string, checkErrors: boolean) => {
              checks.push([path, checkErrors]);
              return true;
            }, setProjectAppearance: async (path: string, change: Partial<ProjectAppearance>) => {
              changes.push([path, change]);
              await new Promise((resolve) => setTimeout(resolve, 20));
              if (saves) {
                const data = { ...createInitialData(), projects: projects() };
                projects.set(setProjectAppearance(data, path, change)!.projects);
              }
              return saves;
            } } },
{ provide: SettingsStore, useValue: { askErrorCheck: signal(true) } },
      ],
    });
    const fixture = TestBed.createComponent(ProjectSettingsList);
    const draft = TestBed.inject(SettingsDraft);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const group = (label: string) => element.querySelector(`[role="radiogroup"][aria-label="${label}"]`)!;
    const radio = (label: string, name: string) =>
      [...group(label).querySelectorAll('label')]
        .find((option) => option.textContent!.trim() === name)!
        .querySelector('input')!;
    const chosen = (label: string) =>
      group(label).querySelector('input:checked')!.parentElement!.textContent!.trim();
    const avatar = () => element.querySelector<HTMLElement>('.project-settings-list__avatar')!;
    async function choose(control: HTMLInputElement): Promise<void> {
      control.click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 40));
      await fixture.whenStable();
    }

    return { element, radio, chosen, avatar, choose, changes, checks, boards, projects, draft, fixture };
  }

  it('shows each project with its path and what it has chosen', async () => {
    const { element, chosen } = await render();

    const texts = (selector: string) => [...element.querySelectorAll(selector)].map((node) => node.textContent);
    expect(texts('.project-settings-list__name')).toEqual(['web', 'Api']);
    expect(texts('.project-settings-list__header .project-settings-list__path')).toEqual(['/code/web', 'C:\\code\\Api']);
    expect([chosen('Color de web'), chosen('Icono de web')]).toEqual(['Sin color', 'Carpeta']);
    expect([chosen('Color de Api'), chosen('Icono de Api')]).toEqual(['Ámbar', 'Estrella']);
  });

  it('puts the error check before the issue board', async () => {
    const { element } = await render();

    const rows = [...element.querySelector('.c-settings-group__card')!.querySelectorAll('.c-setting-row__name')];
    expect(rows.map((row) => row.textContent)).toEqual(['Buscar errores', 'Tablero de issues']);
  });

  it('saves the color and the icon when applied', async () => {
    const { radio, chosen, avatar, choose, changes, draft } = await render();

    await choose(radio('Color de web', 'Azul'));
    await choose(radio('Icono de web', 'Cohete'));
    expect(changes).toEqual([]);
    await draft.apply();

    expect(changes).toEqual([
      ['/code/web', { color: 'blue' }],
      ['/code/web', { icon: 'rocket' }],
    ]);
    expect(draft.pending()).toBe(false);
    expect([chosen('Color de web'), chosen('Icono de web')]).toEqual(['Azul', 'Cohete']);
    expect(avatar().style.getPropertyValue('--project-settings-list-avatar-color')).toBe(
      'var(--nt-sys-color-project-blue)',
    );
  });

  it('removes the board of a project only when applied', async () => {
    const { element, choose, draft, projects, boards } = await render();
    projects.update(([first, second]) => [
      { ...first, issueBoard: { id: 'B', title: 'My board', todo: '1', doing: '2', done: '3' } },
      second,
    ]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(element.textContent).toContain('My board');

    await choose(element.querySelector<HTMLInputElement>('button[aria-label="Quitar el tablero de web"]')!);
    expect(element.textContent).not.toContain('My board');
    expect(boards).toEqual([]);
    await draft.apply();

    expect(boards).toEqual([['/code/web', null]]);
  });

  it('turns the error check of a project on only when applied', async () => {
    const { element, choose, draft, checks } = await render();
    const toggle = element.querySelector<HTMLInputElement>('input[aria-label="Buscar errores en web"]')!;
    expect(toggle.checked).toBe(false);

    await choose(toggle);
    expect(checks).toEqual([]);
    await draft.apply();

    expect(checks).toEqual([['/code/web', true]]);
  });

  it('marks the focus while the keyboard is in use', async () => {
    const { element, radio } = await render();
    const marked = () => element.classList.contains('project-settings-list--keyboard');
    const fire = async (type: string) => {
      radio('Color de web', 'Azul').dispatchEvent(new Event(type, { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    };

    await fire('keydown');
    expect(marked()).toBe(true);

    await fire('pointerdown');
    expect(marked()).toBe(false);
  });

  it('stages the name as it is typed, keeping the folder as its hint', async () => {
    const { element, draft } = await render();
    const field = element.querySelector<HTMLInputElement>('input[aria-label="Nombre de web"]')!;

    field.value = 'Mi web ';
    field.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(draft.pending()).toBe(true);
    expect([field.value, field.placeholder]).toEqual(['Mi web ', 'web']);
    expect(element.querySelector('.project-settings-list__name')!.textContent).toBe('Mi web');
  });
  it('lists projects only, not their worktrees', async () => {
    const { element, projects, fixture } = await render();
    projects.update((list) => [
      ...list,
      { path: '/code/web-fix', worktreeOf: '/code/web', tabs: [], activeTab: null },
    ]);
    await fixture.whenStable();

    expect(element.querySelectorAll('[role="group"].c-settings-group')).toHaveLength(2);
  });
});
