import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { fileTabs, findTerminal } from '../../../../data/projects/workspace/tabs';
import { DocumentSaving } from '../documents/disk/document-saving';
import { TabClosing } from './tab-closing';

describe('TabClosing', () => {
  let answer: 'saved' | 'conflict' | 'failed';
  let written: number;
  let contents: string;
  let trashed: string[];
  let store: DataStore;
  let projectsStore: ProjectsStore;
  let tabsStore: TabsStore;
  let draftsStore: DraftsStore;
  let terminalsStore: TerminalsStore;
  let closing: TabClosing;
  let saving: DocumentSaving;

  beforeEach(async () => {
    answer = 'saved';
    written = 0;
    contents = 'uno';
    trashed = [];
    mockWindows('main');
    mockIPC(
      async (command, args) => {
        if (command === 'trash_entry') {
          trashed.push((args as { path: string }).path);
        }
        if (command === 'read_drafts') {
          const draft = { project: '/p', path: '/p/a.ts', fingerprint: 'h1', text: 'mío' };
          return { drafts: [draft], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'read_text_file') {
          return { kind: 'text', text: contents, fingerprint: 'h1' };
        }
        if (command === 'save_text_file') {
          if (answer === 'failed') {
            throw 'No queda espacio en el disco';
          }
          written += 1;
          return answer === 'conflict' ? { kind: 'conflict' } : { kind: 'saved', fingerprint: 'h2' };
        }
        return null;
      },
      { shouldMockEvents: true },
    );
    store = TestBed.inject(DataStore);
    projectsStore = TestBed.inject(ProjectsStore);
    tabsStore = TestBed.inject(TabsStore);
    draftsStore = TestBed.inject(DraftsStore);
    terminalsStore = TestBed.inject(TerminalsStore);
    closing = TestBed.inject(TabClosing);
    saving = TestBed.inject(DocumentSaving);
    await store.load();
    await projectsStore.addProject('/p');
    await tabsStore.openTab('/p', '/p/a.ts');
  });

  afterEach(() => clearMocks());

  function tabs(): string[] {
    return fileTabs(projectsStore.projects()[0]!);
  }

  it('closes a tab without changes without asking', async () => {
    await draftsStore.discardDraft('/p', '/p/a.ts');

    expect(await closing.request('/p', '/p/a.ts')).toBe(true);

    expect(closing.question()).toBeNull();
    expect(tabs()).toEqual([]);
  });

  it('closes an agent tab without asking', async () => {
    await terminalsStore.openAgent('/p', 'c', '/p', { agent: 'claude', conversation: 'x' });

    expect(await closing.request('/p', 'c')).toBe(true);

    expect(closing.question()).toBeNull();
    expect(findTerminal(projectsStore.projects(), '/p', 'c')).toBeNull();
    expect(tabs()).toEqual(['/p/a.ts']);
  });

  it.each([
    ['', ['/p/nuevo.md']],
    ['hola', []],
  ])('trashes a new file only when it is left empty: "%s"', async (text, expected) => {
    contents = text;
    await tabsStore.markNewFile('/p/nuevo.md');
    await tabsStore.openTab('/p', '/p/nuevo.md');

    await closing.request('/p', '/p/nuevo.md');

    expect(trashed).toEqual(expected);
    expect(tabsStore.isNewFile('/p/nuevo.md')).toBe(false);
  });

  it('keeps the tab and the text when cancelled', async () => {
    const closed = closing.request('/p', '/p/a.ts');

    closing.cancel();

    expect(await closed).toBe(true);
    expect(tabs()).toEqual(['/p/a.ts']);
    expect(draftsStore.draftFor('/p', '/p/a.ts')?.text).toBe('mío');
  });

  it('closes and drops the text when discarded', async () => {
    const closed = closing.request('/p', '/p/a.ts');

    await closing.discard();

    expect(await closed).toBe(true);
    expect(tabs()).toEqual([]);
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    expect(written).toBe(0);
  });

  it('saves and closes', async () => {
    const closed = closing.request('/p', '/p/a.ts');

    await closing.save();

    expect(await closed).toBe(true);
    expect(written).toBe(1);
    expect(tabs()).toEqual([]);
  });

  it('does not close when saving fails and says why', async () => {
    answer = 'failed';
    void closing.request('/p', '/p/a.ts');

    await closing.save();

    expect(tabs()).toEqual(['/p/a.ts']);
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    expect(saving.failure()).toBe('No se ha podido guardar a.ts. No queda espacio en el disco');
  });

  it('does not close on a conflict and asks about it', async () => {
    answer = 'conflict';
    void closing.request('/p', '/p/a.ts');

    await closing.save();

    expect(tabs()).toEqual(['/p/a.ts']);
    expect(saving.conflict()).toEqual({ project: '/p', path: '/p/a.ts' });

    saving.cancel();

    expect(saving.conflict()).toBeNull();
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
  });

  it('asks before closing a pinned tab until told not to', async () => {
    await terminalsStore.openTerminal('/p', 't', '/p');
    await tabsStore.setTabPinned('/p', 't', true);

    const cancelled = closing.request('/p', 't', 'fish');
    expect(closing.pinnedQuestion()?.name).toBe('fish');
    closing.cancel();
    expect(await cancelled).toBe(true);
    expect(findTerminal(projectsStore.projects(), '/p', 't')).not.toBeNull();

    const closed = closing.request('/p', 't', 'fish');
    await closing.closePinned(true);
    expect(await closed).toBe(true);
    expect(findTerminal(projectsStore.projects(), '/p', 't')).toBeNull();
    expect(tabsStore.closePinnedUnasked()).toBe(true);
  });
});
