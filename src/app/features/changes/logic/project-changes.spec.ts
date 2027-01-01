import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { ProjectsStore } from '../../../data/store/projects-store';
import { EditorDocuments } from '../../editor/logic/documents/registry/editor-documents';
import { PanelView } from '../../projects/logic/navigation/panel-view';
import { ProjectChanges } from './project-changes';

const calls: { command: string; path: string; answer: (value: unknown) => void }[] = [];

describe('ProjectChanges', () => {
  const active = signal({ path: '/code' });
  const writes = signal(0);

  function create(): ProjectChanges {
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsStore, useValue: { activeProject: active } },
        { provide: EditorDocuments, useValue: { writes } },
      ],
    });
    const changes = TestBed.inject(ProjectChanges);
    TestBed.tick();
    return changes;
  }

  async function answer(index: number, value: unknown): Promise<void> {
    calls[index].answer(value);
    await new Promise((resolve) => setTimeout(resolve));
  }

  beforeEach(() => {
    calls.length = 0;
    active.set({ path: '/code' });
    mockIPC((command, args) => {
      const { path } = args as { path: string };
      return new Promise((answer) => calls.push({ command, path, answer }));
    });
  });

  afterEach(() => clearMocks());

  it('asks for the whole list only while it is open', async () => {
    const changes = create();
    expect(calls.map((call) => call.command)).toEqual(['git_changes']);
    await answer(0, [{ path: '/code/docs', kind: 'new' }]);
    expect(changes.count()).toBe(1);

    TestBed.inject(PanelView).show('changes');
    TestBed.tick();
    expect(calls.map((call) => call.command).slice(1)).toEqual(['git_changes', 'git_change_list']);
    await answer(1, [{ path: '/code/docs', kind: 'new' }]);
    await answer(2, { status: 'ok', changes: [{}, {}] });

    expect(changes.count()).toBe(2);
  });

  it('reads once more after the running one instead of at the same time', async () => {
    const changes = create();
    void changes.refresh();
    void changes.refresh();
    expect(calls).toHaveLength(1);

    await answer(0, []);
    expect(calls).toHaveLength(2);
    await answer(1, []);
    expect(calls).toHaveLength(2);
  });

  it('drops the answer of a project that is no longer active', async () => {
    const changes = create();
    active.set({ path: '/other' });
    TestBed.tick();
    expect(calls.map((call) => call.path)).toEqual(['/code', '/other']);

    await answer(1, [{ path: '/other/b.ts', kind: 'new' }]);
    await answer(0, [{ path: '/code/a.ts', kind: 'new' }]);

    expect(changes.changes()).toEqual([{ path: '/other/b.ts', kind: 'new' }]);
  });
});
