import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Text } from '@codemirror/state';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { ServerEvent } from '../../../data/files/language-server';
import { Project } from '../../../data/models';
import { ClosedDocument, EditorDocuments, OpenText } from '../../editor/logic/editor-documents';
import { EditorProblem } from '../../editor/logic/editor-problems';
import { ServerErrors, TYPING_PAUSE_MS } from './server-errors';

interface Message {
  id?: number;
  method?: string;
  params?: { textDocument?: { uri: string } };
}

const doc = (text: string) => Text.of(text.split('\n'));

describe('ServerErrors', () => {
  const projects = signal<Project[]>([]);
  const activePath = signal('/code');
  const texts = signal(0);
  let open: OpenText[];
  let closing: (document: ClosedDocument) => void;
  let marks: Map<string, readonly EditorProblem[]>;
  let listeners: ((event: ServerEvent) => void)[];
  let sent: Message[];
  let stopped: number[];
  let failing: string | null;

  const project = (path: string, checkErrors: boolean): Project => ({
    path,
    checkErrors,
    tabs: [],
    activeTab: null,
  });

  beforeEach(() => {
    vi.useFakeTimers();
    projects.set([project('/code', true), project('/other', true)]);
    activePath.set('/code');
    texts.set(0);
    open = [];
    marks = new Map();
    listeners = [];
    sent = [];
    stopped = [];
    failing = null;
    mockIPC((command, args) => {
      const given = args as Record<string, unknown>;
      if (command === 'find_language_server') {
        return given['project'];
      }
      if (command === 'start_language_server') {
        if (failing) {
          throw failing;
        }
        const events = given['events'] as { onmessage: (event: ServerEvent) => void };
        listeners.push((event) => events.onmessage(event));
        return { id: listeners.length, options: {} };
      }
      if (command === 'send_language_server') {
        sent.push(JSON.parse(given['message'] as string) as Message);
      }
      if (command === 'stop_language_server') {
        stopped.push(given['id'] as number);
      }
      return null;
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

  async function create(checked = true): Promise<ServerErrors> {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            activeProject: () => projects().find((each) => each.path === activePath()) ?? null,
          },
        },
        {
          provide: EditorDocuments,
          useValue: {
            texts,
            openTexts: () => open,
            onClose: (listener: (document: ClosedDocument) => void) => {
              closing = listener;
              return () => undefined;
            },
            showProblems: (
              _project: string,
              path: string,
              _text: Text,
              problems: EditorProblem[],
            ) => marks.set(path, problems),
          },
        },
      ],
    });
    const errors = TestBed.inject(ServerErrors);
    await settle();
    if (checked) {
      errors.checked(0);
    }
    return errors;
  }

  async function show(...documents: [string, string, number?][]): Promise<void> {
    open = documents.map(([path, text, change = 0]) => {
      const before = open.find((each) => each.path === path);
      const same = before?.text.toString() === text;
      return { project: '/code', path, text: same ? before.text : doc(text), change };
    });
    texts.update((count) => count + 1);
    await settle();
  }

  async function close(path: string, clean: boolean): Promise<void> {
    const found = open.find((each) => each.path === path)!;
    open = open.filter((each) => each !== found);
    closing({ ...found, clean });
    texts.update((count) => count + 1);
    await settle();
  }

  async function answer(server = listeners.length): Promise<void> {
    const initialize = sent.filter((message) => message.method === 'initialize').at(-1)!;
    listeners[server - 1]({
      kind: 'message',
      message: JSON.stringify({ id: initialize.id, result: { capabilities: {} } }),
    });
    await settle();
  }

  async function publish(path: string, ...messages: string[]): Promise<void> {
    const diagnostics = messages.map((message) => ({
      message,
      code: 2322,
      range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
    }));
    listeners.at(-1)!({
      kind: 'message',
      message: JSON.stringify({
        method: 'textDocument/publishDiagnostics',
        params: { uri: `file://${path}`, diagnostics },
      }),
    });
    await settle();
  }

  const count = (method: string) => sent.filter((message) => message.method === method).length;

  it('starts no server until the project has been checked once', async () => {
    const errors = await create(false);
    await show(['/code/a.ts', 'a']);
    expect(listeners).toHaveLength(0);

    errors.checked(0);
    await settle();
    expect(listeners).toHaveLength(1);
  });

  it('starts one server for the scripts of the active project and closes it with the last one', async () => {
    const errors = await create();
    await show(['/code/notes.md', '# a']);
    expect(listeners).toHaveLength(0);

    await show(['/code/notes.md', '# a'], ['/code/a.ts', 'a'], ['/code/b.ts', 'b']);
    await answer();
    expect(listeners).toHaveLength(1);
    expect(count('textDocument/didOpen')).toBe(2);
    expect(errors.errors().size).toBe(0);

    await publish('/code/a.ts', 'Mal');
    await publish('/code/b.ts');
    expect(errors.errors().get('/code/a.ts')).toEqual([
      { path: '/code/a.ts', line: 1, column: 1, code: 'TS2322', message: 'Mal' },
    ]);
    expect(errors.errors().get('/code/b.ts')).toEqual([]);
    expect(marks.get('/code/a.ts')).toHaveLength(1);

    await close('/code/a.ts', true);
    expect(stopped).toEqual([]);
    await close('/code/b.ts', true);
    expect(stopped).toEqual([1]);
    expect(errors.errors().size).toBe(0);
  });

  it('sends what is typed after a short pause and moves the errors with the text meanwhile', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'x = 1']);
    await answer();

    await show(['/code/a.ts', '\nx = 1']);
    await publish('/code/a.ts', 'Mal');
    expect(count('textDocument/didChange')).toBe(0);
    expect(errors.errors().get('/code/a.ts')?.[0].line).toBe(2);

    await settle(TYPING_PAUSE_MS);
    expect(count('textDocument/didChange')).toBe(1);
  });

  it('closes the server and removes the marks on changing project or turning the check off', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answer();
    await publish('/code/a.ts', 'Mal');

    projects.set([project('/code', false), project('/other', true)]);
    await settle();

    expect(stopped).toEqual([1]);
    expect(marks.get('/code/a.ts')).toEqual([]);
    expect(errors.errors().size).toBe(0);
  });

  it('keeps the errors of a saved file until the project has been checked again', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a'], ['/code/b.ts', 'b']);
    await answer();
    await show(['/code/a.ts', 'a', 3], ['/code/b.ts', 'b']);
    await publish('/code/a.ts');
    await publish('/code/b.ts', 'Mal');

    await close('/code/a.ts', true);
    expect(errors.errors().get('/code/a.ts')).toEqual([]);
    await close('/code/b.ts', true);
    expect(errors.errors().has('/code/b.ts')).toBe(false);

    errors.checked(2);
    expect(errors.errors().has('/code/a.ts')).toBe(true);
    errors.checked(3);
    expect(errors.errors().has('/code/a.ts')).toBe(false);
  });

  it('forgets the errors of a file closed without saving', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a', 1]);
    await answer();
    await publish('/code/a.ts', 'Mal');

    await close('/code/a.ts', false);

    expect(errors.errors().size).toBe(0);
  });

  it('tries once more when the server dies and says so the second time', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answer();
    await publish('/code/a.ts', 'Mal');

    listeners[0]({ kind: 'closed' });
    await settle();
    expect(listeners).toHaveLength(2);
    expect(errors.failure()).toBeNull();
    expect(errors.errors().size).toBe(0);
    await answer();
    expect(count('textDocument/didOpen')).toBe(2);

    listeners[1]({ kind: 'closed' });
    await settle();
    expect(listeners).toHaveLength(2);
    expect(stopped).toEqual([1, 2]);
    expect(errors.failure()).toContain('se ha cerrado dos veces');

    activePath.set('/other');
    await settle();
    expect(errors.failure()).toBeNull();
  });

  it('says why a server could not be started', async () => {
    failing = 'No se ha podido arrancar: boom';
    const errors = await create();

    await show(['/code/a.ts', 'a']);

    expect(errors.failure()).toBe(
      'El servidor de TypeScript no funciona. No se ha podido arrancar: boom',
    );
  });
});
