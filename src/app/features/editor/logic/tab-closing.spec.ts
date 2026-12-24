import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { DocumentSaving } from './document-saving';
import { TabClosing } from './tab-closing';

describe('TabClosing', () => {
  let answer: 'saved' | 'conflict' | 'failed';
  let written: number;
  let store: DataStore;
  let closing: TabClosing;
  let saving: DocumentSaving;

  beforeEach(async () => {
    answer = 'saved';
    written = 0;
    mockWindows('main');
    mockIPC(
      async (command) => {
        if (command === 'read_drafts') {
          const draft = { project: '/p', path: '/p/a.ts', fingerprint: 'h1', text: 'mío' };
          return { drafts: [draft], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'read_text_file') {
          return { kind: 'text', text: 'uno', fingerprint: 'h1' };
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
    closing = TestBed.inject(TabClosing);
    saving = TestBed.inject(DocumentSaving);
    await store.load();
    await store.addProject('/p');
    await store.openTab('/p', '/p/a.ts');
  });

  afterEach(() => clearMocks());

  function tabs(): string[] {
    return store.projects()[0]!.tabs;
  }

  it('closes a tab without changes without asking', async () => {
    await store.discardDraft('/p', '/p/a.ts');

    expect(await closing.request('/p', '/p/a.ts')).toBe(true);

    expect(closing.question()).toBeNull();
    expect(tabs()).toEqual([]);
  });

  it('keeps the tab and the text when cancelled', async () => {
    const closed = closing.request('/p', '/p/a.ts');

    closing.cancel();

    expect(await closed).toBe(true);
    expect(tabs()).toEqual(['/p/a.ts']);
    expect(store.draftFor('/p', '/p/a.ts')?.text).toBe('mío');
  });

  it('closes and drops the text when discarded', async () => {
    const closed = closing.request('/p', '/p/a.ts');

    await closing.discard();

    expect(await closed).toBe(true);
    expect(tabs()).toEqual([]);
    expect(store.hasDraft('/p', '/p/a.ts')).toBe(false);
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
    expect(store.hasDraft('/p', '/p/a.ts')).toBe(true);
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
    expect(store.hasDraft('/p', '/p/a.ts')).toBe(true);
  });
});
