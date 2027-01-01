import { TestBed } from '@angular/core/testing';
import { undo } from '@codemirror/commands';
import { language } from '@codemirror/language';
import { closeSearchPanel, openSearchPanel } from '@codemirror/search';
import { EditorView } from '@codemirror/view';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../../data/data-store';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { SettingsStore } from '../../../../../data/store/settings-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { fileTabs } from '../../../../../data/projects/workspace/tabs';
import { Draft, FileContents, FileStamp } from '../../../../../data/models';
import { ClosedDocument, EditorDocument } from '../contents/editor-document';
import { EditorDocuments } from './editor-documents';
import { shownProblems } from '../../view/panels/editor-problems';
import { useLocale } from '../../../../../texts/texts';

describe('EditorDocuments', () => {
  let files: Map<string, FileContents>;
  let drafts: Draft[];
  let projectsStore: ProjectsStore;
  let store: DataStore;
  let tabsStore: TabsStore;
  let draftsStore: DraftsStore;
  let settingsStore: SettingsStore;
  let documents: EditorDocuments;
  let failing: string | null;
  let missingFolders: string[];
  let written: string[];
  let beforeWriting: (() => void) | null;
  let views: EditorView[];
  let read: string[];
  let stamps: Map<string, FileStamp>;

  beforeEach(async () => {
    files = new Map([['/p/a.ts', { kind: 'text', text: '\uFEFFuno\r\ndos', fingerprint: 'h1' }]]);
    drafts = [];
    failing = null;
    missingFolders = [];
    written = [];
    beforeWriting = null;
    views = [];
    read = [];
    stamps = new Map();
    Range.prototype.getClientRects = () => [new DOMRect()] as unknown as DOMRectList;
    mockWindows('main');
    mockIPC(
      async (command, args) => {
        if (command === 'read_drafts') {
          return { drafts, damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'read_text_file') {
          read.push((args as { path: string }).path);
          return files.get((args as { path: string }).path) ?? missing();
        }
        if (command === 'stat_files') {
          return (args as { paths: string[] }).paths.map((path) => stampOf(path));
        }
        if (command === 'save_text_file' || command === 'overwrite_text_file') {
          const { path, text, expected } = args as {
            path: string;
            text: string;
            expected?: string;
          };
          beforeWriting?.();
          if (command === failing) {
            throw 'No hay permiso para guardar el archivo';
          }
          const current = files.get(path);
          if (expected !== undefined && current?.kind === 'text' && current.fingerprint !== expected) {
            return { kind: 'conflict' };
          }
          written.push(text);
          files.set(path, disk(text, `saved ${written.length}`));
          return { kind: 'saved', fingerprint: `saved ${written.length}` };
        }
        if (command === 'folder_exists') {
          return !missingFolders.includes((args as { path: string }).path);
        }
        return null;
      },
      { shouldMockEvents: true },
    );
    projectsStore = TestBed.inject(ProjectsStore);
    store = TestBed.inject(DataStore);
    tabsStore = TestBed.inject(TabsStore);
    draftsStore = TestBed.inject(DraftsStore);
    settingsStore = TestBed.inject(SettingsStore);
    documents = TestBed.inject(EditorDocuments);
  });

  afterEach(() => {
    views.forEach((editor) => editor.destroy());
    useLocale('es');
    clearMocks();
  });

  function disk(text: string, fingerprint: string): FileContents {
    return { kind: 'text', text, fingerprint };
  }

  function missing(): FileContents {
    return { kind: 'unreadable', reason: 'missing' };
  }

  function stampOf(path: string): FileStamp {
    const file = files.get(path);
    const modified = file?.kind === 'text' ? file.fingerprint : 'other';
    return stamps.get(path) ?? (file ? { kind: 'found', modified, size: 1 } : { kind: 'missing' });
  }

  function type(editor: EditorView, insert: string): void {
    editor.dispatch({ changes: { from: editor.state.doc.length, insert } });
  }

  async function edit(insert = ' mío'): Promise<{ document: EditorDocument; editor: EditorView }> {
    await start();
    const document = await open();
    const editor = view(document);
    document.view = editor;
    type(editor, insert);
    return { document, editor };
  }

  function tabs(project = '/p'): string[] {
    return fileTabs(projectsStore.projects().find((item) => item.path === project)!);
  }

  async function start(): Promise<void> {
    await store.load();
    await projectsStore.addProject('/p');
    await tabsStore.openTab('/p', '/p/a.ts');
  }

  async function open(path = '/p/a.ts'): Promise<EditorDocument> {
    const document = documents.open('/p', path);
    await vi.waitFor(() => expect(document.status()).not.toBe('loading'));
    return document;
  }

  function view(document: EditorDocument): EditorView {
    const editor = new EditorView({ state: document.state! });
    views.push(editor);
    return editor;
  }

  it('marks problems in a file not on screen without making it unsaved', async () => {
    await start();
    const document = await open();
    const [{ text }] = documents.openTexts();

    documents.showProblems('/p', '/p/a.ts', text, [
      { from: 0, to: 3, code: 'TS1', message: 'Mal', severity: 'error' },
    ]);

    expect(shownProblems(document.state!)).toHaveLength(1);
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
  });

  it('counts saves and tells how a file was closed', async () => {
    const closed: ClosedDocument[] = [];
    documents.onClose((document) => closed.push(document));
    await edit();
    const before = documents.changes;

    await documents.save('/p', '/p/a.ts');
    expect(documents.changes).toBeGreaterThan(before);
    await tabsStore.closeTab('/p', '/p/a.ts');
    TestBed.tick();

    expect(closed).toMatchObject([{ path: '/p/a.ts', clean: true, change: documents.changes }]);
  });

  it('keeps what is typed with the original line breaks and BOM', async () => {
    await start();
    const editor = view(await open());

    editor.dispatch({ changes: { from: editor.state.doc.length, insert: '\ntres' } });

    expect(draftsStore.draftFor('/p', '/p/a.ts')).toEqual({
      project: '/p',
      path: '/p/a.ts',
      fingerprint: 'h1',
      text: '\uFEFFuno\r\ndos\r\ntres',
    });
  });

  it('uses the language of the file extension', async () => {
    await start();

    const document = await open();

    expect(document.state!.facet(language)?.name).toBe('typescript');
  });

  it('discards the draft when the text is the saved one again', async () => {
    await start();
    const editor = view(await open());

    editor.dispatch({ changes: { from: 0, insert: 'x' } });
    editor.dispatch({ changes: { from: 0, to: 1 } });

    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
  });

  it('changes language without losing the text, the selection or the undo history', async () => {
    const { document, editor } = await edit();
    editor.dispatch({ selection: { anchor: 2, head: 5 } });
    openSearchPanel(editor);
    const panel = () => editor.dom.querySelector('.cm-search')!;
    TestBed.tick();

    useLocale('en');
    TestBed.tick();

    expect(editor.contentDOM.getAttribute('aria-label')).toBe('Contents of a.ts');
    expect(panel().querySelector('input')!.placeholder).toBe('Search');
    expect(document.state).toBe(editor.state);
    expect(editor.state.doc.toString()).toBe('uno\ndos mío');
    expect(editor.state.selection.main).toMatchObject({ anchor: 2, head: 5 });
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    type(editor, '!');
    expect(document.state).toBe(editor.state);
    expect(draftsStore.draftFor('/p', '/p/a.ts')?.text).toBe('\uFEFFuno\r\ndos mío!');
    undo(editor);
    undo(editor);
    expect(editor.state.doc.toString()).toBe('uno\ndos');
  });

  it('keeps the replace row open when the language changes, and folds it on the next search', async () => {
    const { editor } = await edit();
    const row = () => editor.dom.querySelector<HTMLElement>('.cm-search__row--replace')!;
    openSearchPanel(editor);
    editor.dom.querySelector<HTMLButtonElement>('.cm-search__expand')!.click();
    TestBed.tick();

    useLocale('en');
    TestBed.tick();

    expect(row().hidden).toBe(false);
    closeSearchPanel(editor);
    openSearchPanel(editor);
    expect(row().hidden).toBe(true);
  });

  it('returns the same document with its changes while the tab is open', async () => {
    await start();
    const document = await open();
    const editor = view(document);
    editor.dispatch({ changes: { from: 0, insert: 'x' }, selection: { anchor: 1 } });
    TestBed.tick();

    expect(documents.open('/p', '/p/a.ts')).toBe(document);
    expect(document.state!.selection.main.head).toBe(1);
  });

  it('forgets the document when its tab is closed', async () => {
    await start();
    const document = await open();

    await tabsStore.closeTab('/p', '/p/a.ts');
    TestBed.tick();

    expect(documents.open('/p', '/p/a.ts')).not.toBe(document);
  });

  it('loads the unsaved text with the fingerprint it started from', async () => {
    drafts = [{ project: '/p', path: '/p/a.ts', fingerprint: 'old', text: 'mío\r\n' }];
    await start();

    const document = await open();

    expect(document.state!.doc.toString()).toBe('mío\n');
    expect(document.fingerprint).toBe('old');
    expect(document.format).toEqual({ bom: false, lineBreak: '\r\n' });
    expect(document.saved).toBeNull();
  });

  it('keeps the reason when the file cannot be shown and reads it again later', async () => {
    files.set('/p/b', { kind: 'unreadable', reason: 'notUtf8' });
    await start();
    expect((await open('/p/b')).status()).toBe('notUtf8');

    files.set('/p/b', { kind: 'text', text: 'ya', fingerprint: 'h2' });

    expect((await open('/p/b')).status()).toBe('ready');
  });

  it('shows the search panel in Spanish', async () => {
    await start();
    const editor = view(await open());

    openSearchPanel(editor);

    const panel = editor.dom.querySelector('.cm-search')!;
    const labels = [...panel.querySelectorAll('button')].map((item) => item.getAttribute('aria-label'));
    expect(labels).toEqual([
      'Mostrar sustituir',
      'Distinguir mayúsculas',
      'Palabra completa',
      'Expresión regular',
      'Anterior',
      'Siguiente',
      'Cerrar',
      'Sustituir',
      'Sustituir todo',
    ]);
    expect(panel.querySelector('input')!.getAttribute('aria-label')).toBe('Buscar');
    expect(panel.querySelector<HTMLElement>('.cm-search__row--replace')!.hidden).toBe(true);
  });

  it('closes the search panel with Ctrl + F when it is open', async () => {
    await start();
    const editor = view(await open());
    const press = () =>
      editor.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true }));

    press();
    expect(editor.dom.querySelector('.cm-search')).not.toBeNull();

    press();
    expect(editor.dom.querySelector('.cm-search')).toBeNull();
  });

  describe('opening a file that is not there', () => {
    it('closes its tab when it has no changes', async () => {
      await start();
      files.delete('/p/a.ts');

      documents.open('/p', '/p/a.ts');

      await vi.waitFor(() => expect(tabs()).toEqual([]));
    });

    it('keeps the tab and creates the file again when it has changes', async () => {
      drafts = [{ project: '/p', path: '/p/a.ts', fingerprint: 'h1', text: 'mío' }];
      files.delete('/p/a.ts');
      await start();

      expect((await open()).status()).toBe('ready');
      expect(await documents.save('/p', '/p/a.ts')).toEqual({ kind: 'done' });

      expect(tabs()).toEqual(['/p/a.ts']);
      expect(written).toEqual(['mío']);
    });

    it('keeps the tab when the folder of the project is not there', async () => {
      await start();
      files.delete('/p/a.ts');
      missingFolders = ['/p'];

      expect((await open()).status()).toBe('missing');

      expect(tabs()).toEqual(['/p/a.ts']);
    });
  });

  it('reports a conflict for a recovered text whose file changed meanwhile', async () => {
    drafts = [{ project: '/p', path: '/p/a.ts', fingerprint: 'old', text: 'mío' }];
    await start();
    await open();

    expect(await documents.save('/p', '/p/a.ts')).toEqual({ kind: 'conflict' });
    expect(written).toEqual([]);
  });

  describe('text written later', () => {
    async function writing(text: string) {
      await start();
      const document = await open();
      const flush = vi.fn(() => documents.edit(document, text));
      documents.editing(document, () => text, flush);
      return { document, flush };
    }

    it('is unsaved at once and can be read before it is written', async () => {
      const { flush } = await writing('tres');

      expect(draftsStore.draftFor('/p', '/p/a.ts')?.text).toBe('\uFEFFtres');
      expect(flush).not.toHaveBeenCalled();
    });

    it('is written before saving', async () => {
      const { flush } = await writing('tres');

      await documents.save('/p', '/p/a.ts');

      expect(flush).toHaveBeenCalledOnce();
      expect(written).toEqual(['\uFEFFtres']);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('stops being unsaved when it ends up as it was', async () => {
      const { document } = await writing('uno\ndos');

      documents.settle(document);

      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('is not brought back once the tab is closed', async () => {
      const { document, flush } = await writing('tres');
      await tabsStore.closeTab('/p', '/p/a.ts');
      await draftsStore.discardDraft('/p', '/p/a.ts');

      documents.settle(document);

      expect(flush).not.toHaveBeenCalled();
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });
  });

  describe('save', () => {
    it('writes the text with its format and drops the draft', async () => {
      await edit();

      expect(await documents.save('/p', '/p/a.ts')).toEqual({ kind: 'done' });

      expect(written).toEqual(['\uFEFFuno\r\ndos mío']);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('does not report a conflict when saved twice in a row', async () => {
      await edit();

      const results = await Promise.all([
        documents.save('/p', '/p/a.ts'),
        documents.save('/p', '/p/a.ts'),
      ]);

      expect(results).toEqual([{ kind: 'done' }, { kind: 'done' }]);
      expect(written).toHaveLength(1);
    });

    it('keeps counting as a change what is typed while saving', async () => {
      const { editor } = await edit();
      beforeWriting = () => type(editor, '!');

      await documents.save('/p', '/p/a.ts');

      expect(draftsStore.draftFor('/p', '/p/a.ts')).toMatchObject({
        fingerprint: 'saved 1',
        text: '\uFEFFuno\r\ndos mío!',
      });
    });

    it('keeps as a change the undoing of everything while saving', async () => {
      const { editor } = await edit();
      beforeWriting = () =>
        editor.dispatch({ changes: { from: editor.state.doc.length - 4, to: editor.state.doc.length } });

      await documents.save('/p', '/p/a.ts');

      expect(draftsStore.draftFor('/p', '/p/a.ts')?.text).toBe('\uFEFFuno\r\ndos');
    });

    it('does not write over a file changed on disk', async () => {
      await edit();
      files.set('/p/a.ts', disk('otro', 'h2'));

      expect(await documents.save('/p', '/p/a.ts')).toEqual({ kind: 'conflict' });

      expect(written).toEqual([]);
      expect(draftsStore.draftFor('/p', '/p/a.ts')?.fingerprint).toBe('h1');
    });

    it('keeps the changes and says why when writing fails', async () => {
      await edit();
      failing = 'save_text_file';

      expect(await documents.save('/p', '/p/a.ts')).toEqual({
        kind: 'failed',
        reason: 'No hay permiso para guardar el archivo',
      });
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    });

    it('creates again a deleted file that has no changes', async () => {
      await start();
      await open();
      files.delete('/p/a.ts');

      await documents.save('/p', '/p/a.ts');

      expect(written).toEqual(['\uFEFFuno\r\ndos']);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('does not write a file that has no changes', async () => {
      await start();
      await open();

      await documents.save('/p', '/p/a.ts');

      expect(written).toEqual([]);
    });

    it('saves a draft whose document was not loaded', async () => {
      drafts = [{ project: '/p', path: '/p/a.ts', fingerprint: 'h1', text: 'mío' }];
      await start();

      await documents.save('/p', '/p/a.ts');

      expect(written).toEqual(['\uFEFFmío']);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('brings the same file of another project up to date unless it has changes', async () => {
      files.set('/p/web/b.ts', disk('uno', 'b1'));
      await start();
      await projectsStore.addProject('/p/web');
      await tabsStore.openTab('/p/web', '/p/web/b.ts');
      await tabsStore.openTab('/p', '/p/web/b.ts');
      const other = documents.open('/p/web', '/p/web/b.ts');
      const editor = view(await open('/p/web/b.ts'));
      await other.loading;
      type(editor, ' dos');

      await documents.save('/p', '/p/web/b.ts');

      expect(other.state!.doc.toString()).toBe('uno dos');
      expect(other.fingerprint).toBe('saved 1');
    });
  });

  it('overwrites a changed file when asked', async () => {
    await edit();
    files.set('/p/a.ts', disk('otro', 'h2'));

    expect(await documents.overwrite('/p', '/p/a.ts')).toEqual({ kind: 'done' });

    expect(written).toEqual(['\uFEFFuno\r\ndos mío']);
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
  });

  describe('loadFromDisk', () => {
    it('replaces the own text and lets undo bring it back', async () => {
      const { document, editor } = await edit();
      files.set('/p/a.ts', disk('otro', 'h2'));

      expect(await documents.loadFromDisk('/p', '/p/a.ts')).toEqual({ kind: 'done' });

      expect(editor.state.doc.toString()).toBe('otro');
      expect(document.fingerprint).toBe('h2');
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
      undo(editor);
      expect(editor.state.doc.toString()).toBe('uno\ndos mío');
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    });

    it('undoes the whole load in one step', async () => {
      const { editor } = await edit();
      files.set('/p/a.ts', disk('uno\ndos tuyo', 'h2'));

      await documents.loadFromDisk('/p', '/p/a.ts');
      undo(editor);

      expect(editor.state.doc.toString()).toBe('uno\ndos mío');
    });

    it('keeps the own text when the disk cannot be shown', async () => {
      const { editor } = await edit();
      files.set('/p/a.ts', { kind: 'unreadable', reason: 'notText' });

      expect(await documents.loadFromDisk('/p', '/p/a.ts')).toEqual({
        kind: 'unreadable',
        reason: 'notText',
      });
      expect(editor.state.doc.toString()).toBe('uno\ndos mío');
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    });
  });

  describe('refresh', () => {
    it('reads again a file without changes and keeps the cursor on its text', async () => {
      await start();
      const document = await open();
      const editor = view(document);
      document.view = editor;
      editor.dispatch({ selection: { anchor: 5 } });
      files.set('/p/a.ts', disk('cero\nuno\ndos', 'h2'));

      await documents.refresh();

      expect(editor.state.doc.toString()).toBe('cero\nuno\ndos');
      expect(editor.state.selection.main.head).toBe(10);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('leaves alone a file with changes, changed or deleted', async () => {
      const { editor } = await edit();

      for (const contents of [disk('otro', 'h2'), missing()]) {
        files.set('/p/a.ts', contents);
        await documents.refresh();

        expect(editor.state.doc.toString()).toBe('uno\ndos mío');
        expect(tabs()).toEqual(['/p/a.ts']);
      }
    });

    it('closes the tab of a deleted file', async () => {
      await start();
      await open();
      files.delete('/p/a.ts');

      await documents.refresh();

      expect(tabs()).toEqual([]);
    });

    it('does not read a tab that was never shown', async () => {
      await start();
      await tabsStore.openTab('/p', '/p/never-shown.ts');

      await documents.refresh();

      expect(read).toEqual([]);
      expect(tabs()).toEqual(['/p/a.ts', '/p/never-shown.ts']);
    });

    it('keeps the tabs of a project whose folder is not there', async () => {
      await start();
      files.delete('/p/a.ts');
      missingFolders = ['/p'];

      await documents.refresh();

      expect(tabs()).toEqual(['/p/a.ts']);
    });
  });

  it('applies the editor settings to shown and cached documents without losing their history', async () => {
    files.set('/p/b.ts', disk('dos', 'h2'));
    await start();
    await tabsStore.openTab('/p', '/p/b.ts');
    const shownDocument = documents.open('/p', '/p/a.ts');
    const cached = documents.open('/p', '/p/b.ts');
    await Promise.all([shownDocument.loading, cached.loading]);
    const editor = new EditorView({ state: shownDocument.state! });
    views.push(editor);
    shownDocument.view = editor;
    type(editor, ' tres');
    documents.edit(cached, 'dos cuatro');

    await settingsStore.setEditorSettings({ lineWrapping: false, tabSize: 8 });
    TestBed.tick();

    expect(editor.state.tabSize).toBe(8);
    expect(shownDocument.state).toBe(editor.state);
    expect(cached.state!.tabSize).toBe(8);
    expect(cached.state!.doc.toString()).toBe('dos cuatro');
    expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(true);
    expect(draftsStore.hasDraft('/p', '/p/b.ts')).toBe(true);
    expect(undo(editor)).toBe(true);
  });

  describe('check', () => {
    async function shown(): Promise<{ document: EditorDocument; editor: EditorView }> {
      await start();
      const document = await open();
      const editor = view(document);
      document.view = editor;
      read.length = 0;
      return { document, editor };
    }

    it('does not read a file that is the same', async () => {
      const { document } = await shown();

      await documents.check();

      expect(read).toEqual([]);
      expect(document.revision()).toBe(0);
    });

    it('brings in a change and undoes only the own edit', async () => {
      files.set('/p/a.ts', disk('uno\ndos\ntres', 'h1'));
      const { document, editor } = await shown();
      editor.dispatch({ changes: { from: 0, insert: 'mío ' } });
      await documents.save('/p', '/p/a.ts');
      editor.dispatch({ selection: { anchor: 9 } });
      files.set('/p/a.ts', disk('mío uno\ndos\nTRES', 'h2'));

      await documents.check();

      expect(editor.state.doc.toString()).toBe('mío uno\ndos\nTRES');
      expect(editor.state.selection.main.head).toBe(9);
      expect(document.state).toBe(editor.state);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
      undo(editor);
      expect(editor.state.doc.toString()).toBe('uno\ndos\nTRES');
    });

    it('keeps the cursor between two changes', async () => {
      files.set('/p/a.ts', disk('uno\ndos\ntres', 'h1'));
      const { editor } = await shown();
      editor.dispatch({ selection: { anchor: 5 } });
      files.set('/p/a.ts', disk('cero\nuno\ndos\nTRES', 'h2'));

      await documents.check();

      expect(editor.state.selection.main.head).toBe(10);
    });

    it('takes a very different file and keeps a file that is not shown up to date', async () => {
      await start();
      const document = await open();
      const long = Array.from({ length: 1500 }, (_, line) => `línea ${line}`).join('\n');
      files.set('/p/a.ts', disk(long, 'h2'));

      await documents.check();

      expect(document.state!.doc.toString()).toBe(long);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);
    });

    it('closes the tab only when the file is missing twice in a row', async () => {
      await shown();
      files.delete('/p/a.ts');

      await documents.check();
      expect(tabs()).toEqual(['/p/a.ts']);
      await documents.check();
      expect(tabs()).toEqual([]);
    });

    it('reads again a file deleted and created again', async () => {
      const { editor } = await shown();
      files.delete('/p/a.ts');
      await documents.check();
      files.set('/p/a.ts', disk('nuevo', 'h2'));

      await documents.check();
      files.delete('/p/a.ts');
      await documents.check();

      expect(editor.state.doc.toString()).toBe('nuevo');
      expect(tabs()).toEqual(['/p/a.ts']);
    });

    it('never takes a file it cannot look at for a deleted one', async () => {
      await shown();
      stamps.set('/p/a.ts', { kind: 'unknown' });

      await documents.check();
      await documents.check();

      expect(tabs()).toEqual(['/p/a.ts']);
    });

    it('warns without touching a file with changes, until kept or back as it was', async () => {
      const { document, editor } = await shown();
      type(editor, ' mío');
      files.set('/p/a.ts', disk('otro', 'h2'));

      await documents.check();
      expect(editor.state.doc.toString()).toBe('uno\ndos mío');
      expect(document.changedOnDisk()).toBe(true);

      documents.keepMine(document);
      await documents.check();
      expect(document.changedOnDisk()).toBe(false);
      expect(await documents.save('/p', '/p/a.ts')).toEqual({ kind: 'conflict' });

      files.set('/p/a.ts', disk('más', 'h3'));
      await documents.check();
      expect(document.changedOnDisk()).toBe(true);

      files.set('/p/a.ts', disk('uno\r\ndos', 'h1'));
      await documents.check();
      expect(document.changedOnDisk()).toBe(false);
    });

    it('does not warn when only the date changes', async () => {
      const { document, editor } = await shown();
      type(editor, ' mío');
      stamps.set('/p/a.ts', { kind: 'found', modified: 'later', size: 1 });

      await documents.check();

      expect(document.changedOnDisk()).toBe(false);
    });

    it('brings in the disk when the own changes are undone', async () => {
      const { editor } = await shown();
      type(editor, ' mío');
      files.set('/p/a.ts', disk('otro', 'h2'));
      await documents.check();

      undo(editor);
      await documents.check();

      expect(editor.state.doc.toString()).toBe('otro');
    });

    it('warns on reopening a text whose file changed meanwhile', async () => {
      drafts = [{ project: '/p', path: '/p/a.ts', fingerprint: 'old', text: 'mío' }];
      await start();

      expect((await open()).changedOnDisk()).toBe(true);
    });

    it('does not take a save of its own as a change', async () => {
      const { document, editor } = await shown();
      type(editor, ' mío');
      await documents.save('/p', '/p/a.ts');

      await documents.check();

      expect(document.revision()).toBe(0);
      expect(document.changedOnDisk()).toBe(false);
      expect(undo(editor)).toBe(true);
    });
  });

  describe('relocate', () => {
    const keep = async () => undefined;

    async function openInProject(): Promise<EditorDocument> {
      await store.load();
      await projectsStore.addProject('/p');
      await tabsStore.openTab('/p', '/p/a.ts');
      const document = documents.open('/p', '/p/a.ts');
      await document.loading;
      return document;
    }

    function transfer(from: string, to: string) {
      return async () => {
        files.set(to, files.get(from)!);
        files.delete(from);
        return to;
      };
    }

    it('keeps the unsaved text, the undo history, the cursor and the view', async () => {
      const document = await openInProject();
      const view = new EditorView({ state: document.state! });
      views.push(view);
      document.view = view;
      type(view, ' tres');
      view.dispatch({ selection: { anchor: 2 } });

      await documents.relocate('/p', '/p/a.ts', transfer('/p/a.ts', '/p/b.json'), keep);

      const moved = documents.open('/p', '/p/b.json');
      expect(moved.status()).toBe('ready');
      expect(moved.view).toBe(view);
      expect(view.state).toBe(moved.state);
      expect(view.state.doc.toString()).toBe('uno\ndos tres');
      expect(view.state.selection.main.anchor).toBe(2);
      expect(view.state.facet(language)?.name).toBe('json');
      expect(view.contentDOM.getAttribute('aria-label')).toBe('Contenido de b.json');
      expect(fileTabs(projectsStore.projects()[0])).toEqual(['/p/b.json']);
      expect(draftsStore.hasDraft('/p', '/p/b.json')).toBe(true);
      expect(draftsStore.hasDraft('/p', '/p/a.ts')).toBe(false);

      undo(view);
      expect(view.state.doc.toString()).toBe('uno\ndos');
      expect(draftsStore.hasDraft('/p', '/p/b.json')).toBe(false);
    });

    it('sends a save asked for during the move to the new path', async () => {
      const document = await openInProject();
      const view = new EditorView({ state: document.state! });
      views.push(view);
      document.view = view;
      type(view, ' tres');

      const moving = documents.relocate('/p', '/p/a.ts', transfer('/p/a.ts', '/p/b.ts'), keep);
      const saving = documents.save('/p', '/p/a.ts');
      await moving;

      expect(await saving).toEqual({ kind: 'done' });
      expect(written).toEqual(['\uFEFFuno\r\ndos tres']);
      expect(files.has('/p/a.ts')).toBe(false);
    });

    it('does not close a tab loaded while its file is being moved', async () => {
      await openInProject();
      files.set('/p/src/c.ts', disk('tres', 'h3'));
      await tabsStore.openTab('/p', '/p/src/c.ts');

      await documents.relocate(
        '/p',
        '/p/src',
        async () => {
          files.delete('/p/src/c.ts');
          files.set('/p/lib/c.ts', disk('tres', 'h3'));
          await documents.open('/p', '/p/src/c.ts').loading;
          return '/p/lib';
        },
        keep,
      );

      expect(fileTabs(projectsStore.projects()[0])).toEqual(['/p/a.ts', '/p/lib/c.ts']);
    });

    it('changes nothing when the disk refuses the move', async () => {
      const document = await openInProject();

      const moving = documents.relocate(
        '/p',
        '/p/a.ts',
        async () => {
          throw 'Ya hay un «b.ts» en p';
        },
        keep,
      );

      await expect(moving).rejects.toBe('Ya hay un «b.ts» en p');
      expect(fileTabs(projectsStore.projects()[0])).toEqual(['/p/a.ts']);
      expect(documents.open('/p', '/p/a.ts')).toBe(document);
    });

    it('puts the file back when the tabs cannot be saved', async () => {
      await openInProject();
      vi.spyOn(draftsStore, 'movePaths').mockResolvedValue(false);
      const reverted: string[] = [];

      const moving = documents.relocate(
        '/p',
        '/p/a.ts',
        transfer('/p/a.ts', '/p/b.ts'),
        async (moved) => reverted.push(moved),
      );

      await expect(moving.catch(String)).resolves.toContain('sigue en su sitio');
      expect(reverted).toEqual(['/p/b.ts']);
    });

    it('puts the file back when unsaved text already points at the new path', async () => {
      await openInProject();
      await tabsStore.openTab('/p', '/p/b.ts');
      draftsStore.setDraft({ project: '/p', path: '/p/b.ts', fingerprint: 'h2', readText: () => 'mío' });
      const reverted: string[] = [];

      const moving = documents.relocate(
        '/p',
        '/p/a.ts',
        transfer('/p/a.ts', '/p/b.ts'),
        async (moved) => reverted.push(moved),
      );

      await expect(moving.catch(String)).resolves.toContain('cambios sin guardar');
      expect(reverted).toEqual(['/p/b.ts']);
      expect(draftsStore.draftFor('/p', '/p/b.ts')?.text).toBe('mío');
    });
  });
});
