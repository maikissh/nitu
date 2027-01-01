import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Text } from '@codemirror/state';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { ServerEvent } from '../../../../data/files/language/language-server';
import { ErrorSource, LanguageId, Project } from '../../../../data/models';
import { ClosedDocument, OpenText } from '../../../editor/logic/documents/contents/editor-document';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { EditorProblem } from '../../../editor/logic/view/panels/editor-problems';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { toProblems } from './protocol/language-text';
import {
  ANGULAR_SERVER,
  SERVER_KINDS,
  ServerKind,
  TYPESCRIPT_SERVER,
  WEB_SERVER,
} from './server-kinds';
import { ServerErrors, TYPING_PAUSE_MS } from './server-errors';

interface Message {
  id?: number;
  method?: string;
  params?: { textDocument?: { uri: string } };
}

const doc = (text: string) => Text.of(text.split('\n'));

const EXTRA_SERVER: ServerKind = {
  ...TYPESCRIPT_SERVER,
  source: 'angular',
  name: 'Angular',
  languageIdFor: (path) => (path.endsWith('.ts') ? 'typescript' : null),
  problems: (text, diagnostics) => toProblems(text, diagnostics, 'NG'),
};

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
  let stopping: Promise<void>;
  let failing: string | null;
  let withoutAngular: boolean;
  let kinds: ServerKind[];
  const installed = signal<ReadonlySet<LanguageId>>(new Set());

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
    stopping = Promise.resolve();
    failing = null;
    withoutAngular = false;
    kinds = [TYPESCRIPT_SERVER];
    installed.set(new Set<LanguageId>(['typescript', 'javascript']));
    mockIPC((command, args) => {
      const given = args as Record<string, unknown>;
      if (command === 'find_language_server') {
        return given['server'] === 'angular' && withoutAngular ? null : given['project'];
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
        return stopping.then(() => null);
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
        { provide: LanguageInstalls, useValue: { installed, usable: installed } },
        { provide: SERVER_KINDS, useValue: kinds },
        { provide: ProjectsStore, useValue: { activeProject: () => projects().find((each) => each.path === activePath()) ?? null, activeOriginal: () => originalProject(projects(), activePath()) } },
{ provide: SettingsStore, useValue: { askErrorCheck: () => true } },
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

  const of = (errors: ServerErrors, path: string, source: ErrorSource = 'typescript') =>
    errors.errors().find((each) => each.path === path && each.source === source)?.errors;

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
    expect(errors.errors()).toEqual([]);

    await publish('/code/a.ts', 'Mal');
    await publish('/code/b.ts');
    expect(of(errors, '/code/a.ts')).toEqual([
      {
        path: '/code/a.ts',
        line: 1,
        column: 1,
        code: 'TS2322',
        message: 'Mal',
        severity: 'error',
        source: 'typescript',
      },
    ]);
    expect(of(errors, '/code/b.ts')).toEqual([]);
    expect(marks.get('/code/a.ts')).toHaveLength(1);

    await close('/code/a.ts', true);
    expect(stopped).toEqual([]);
    await close('/code/b.ts', true);
    expect(stopped).toEqual([1]);
    expect(errors.errors()).toEqual([]);
  });

  it('sends what is typed after a short pause and moves the errors with the text meanwhile', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'x = 1']);
    await answer();

    await show(['/code/a.ts', '\nx = 1']);
    await publish('/code/a.ts', 'Mal');
    expect(count('textDocument/didChange')).toBe(0);
    expect(of(errors, '/code/a.ts')?.[0].line).toBe(2);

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
    expect(errors.errors()).toEqual([]);
  });

  it('stops while a folder is held, ending when its servers are gone', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    let gone!: () => void;
    stopping = new Promise((resolve) => (gone = resolve));
    const done = vi.fn();

    const release = TestBed.inject(HeldFolders).hold('/code');
    void errors.stop().then(done);
    await settle();

    expect(stopped).toEqual([1]);
    expect(done).not.toHaveBeenCalled();
    gone();
    await settle();
    expect(done).toHaveBeenCalled();
    expect(listeners).toHaveLength(1);
    release();
    await settle();
    errors.checked(0);
    await settle();
    expect(listeners).toHaveLength(2);
  });

  it('keeps the errors of a saved file until the project has been checked again', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a'], ['/code/b.ts', 'b']);
    await answer();
    await show(['/code/a.ts', 'a', 3], ['/code/b.ts', 'b']);
    await publish('/code/a.ts');
    await publish('/code/b.ts', 'Mal');

    await close('/code/a.ts', true);
    expect(of(errors, '/code/a.ts')).toEqual([]);
    await close('/code/b.ts', true);
    expect(of(errors, '/code/b.ts')).toBeUndefined();

    errors.checked(2);
    expect(of(errors, '/code/a.ts')).toBeDefined();
    errors.checked(3);
    expect(of(errors, '/code/a.ts')).toBeUndefined();
  });

  it('forgets the errors of a file closed without saving', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a', 1]);
    await answer();
    await publish('/code/a.ts', 'Mal');

    await close('/code/a.ts', false);

    expect(errors.errors()).toEqual([]);
  });

  it('tries once more when the server dies and says so the second time', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answer();
    await publish('/code/a.ts', 'Mal');

    listeners[0]({ kind: 'closed' });
    await settle();
    expect(listeners).toHaveLength(2);
    expect(errors.failures()).toEqual([]);
    expect(errors.errors()).toEqual([]);
    await answer();
    expect(count('textDocument/didOpen')).toBe(2);

    listeners[1]({ kind: 'closed' });
    await settle();
    expect(listeners).toHaveLength(2);
    expect(stopped).toEqual([1, 2]);
    expect(errors.failures()[0]).toContain('se ha cerrado dos veces');

    activePath.set('/other');
    await settle();
    expect(errors.failures()).toEqual([]);
  });

  it('says why a server could not be started', async () => {
    failing = 'No se ha podido arrancar: boom';
    const errors = await create();

    await show(['/code/a.ts', 'a']);

    expect(errors.failures()).toEqual([
      'El servidor de TypeScript no funciona. No se ha podido arrancar: boom',
    ]);
  });

  async function diagnose(server: number, path: string, code: number, message: string) {
    const diagnostics = [
      { message, code, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } } },
    ];
    listeners[server - 1]({
      kind: 'message',
      message: JSON.stringify({
        method: 'textDocument/publishDiagnostics',
        params: { uri: `file://${path}`, diagnostics },
      }),
    });
    await settle();
  }

  async function answerAll(): Promise<void> {
    const initializes = sent.filter((message) => message.method === 'initialize');
    for (const [index, listen] of listeners.entries()) {
      listen({
        kind: 'message',
        message: JSON.stringify({ id: initializes[index].id, result: { capabilities: {} } }),
      });
    }
    await settle();
  }

  it('gives one file a server of each kind and joins their marks', async () => {
    kinds.push(EXTRA_SERVER);
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answerAll();
    expect(listeners).toHaveLength(2);

    await diagnose(1, '/code/a.ts', 1, 'Tipo');
    await diagnose(2, '/code/a.ts', 2, 'Plantilla');

    expect(of(errors, '/code/a.ts')?.map((error) => error.code)).toEqual(['TS1']);
    expect(of(errors, '/code/a.ts', 'angular')?.map((error) => error.code)).toEqual(['NG2']);
    expect(marks.get('/code/a.ts')?.map((mark) => mark.message)).toEqual(['Tipo', 'Plantilla']);
  });

  it('keeps the errors of the other server when one dies', async () => {
    kinds.push(EXTRA_SERVER);
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answerAll();
    await diagnose(1, '/code/a.ts', 1, 'Tipo');
    await diagnose(2, '/code/a.ts', 2, 'Plantilla');

    listeners[1]({ kind: 'closed' });
    await settle();

    expect(marks.get('/code/a.ts')?.map((mark) => mark.message)).toEqual(['Tipo']);
    expect(errors.errors().map((each) => each.source)).toEqual(['typescript']);
    listeners[2]({ kind: 'closed' });
    await settle();
    expect(errors.failures()).toEqual([expect.stringContaining('Angular')]);
    expect(of(errors, '/code/a.ts')).toHaveLength(1);
  });

  it('drops the errors of a language that is uninstalled and finds them again when installed', async () => {
    const errors = await create();
    await show(['/code/a.ts', 'a']);
    await answer();
    await publish('/code/a.ts', 'Mal');

    installed.set(new Set<LanguageId>(['javascript']));
    await settle();

    expect(errors.errors()).toEqual([]);
    expect(marks.get('/code/a.ts')).toEqual([]);
    expect(stopped).toEqual([1]);

    installed.set(new Set<LanguageId>(['typescript']));
    await settle();
    expect(listeners).toHaveLength(2);
  });

  it('gives templates and components of an Angular project to its server, and nothing else', async () => {
    kinds.push(ANGULAR_SERVER);
    installed.set(new Set<LanguageId>(['typescript', 'angular']));
    const errors = await create();

    await show(['/code/a.html', '<p>']);
    await answerAll();
    expect(listeners).toHaveLength(1);
    await diagnose(1, '/code/a.html', -998002, 'Plantilla');
    expect(of(errors, '/code/a.html', 'angular')?.map((error) => error.code)).toEqual(['NG8002']);

    await show(['/code/a.html', '<p>'], ['/code/a.ts', 'a']);
    expect(listeners).toHaveLength(2);
    expect(count('textDocument/didOpen')).toBe(2);

    installed.set(new Set<LanguageId>(['typescript']));
    await settle();
    expect(of(errors, '/code/a.html', 'angular')).toBeUndefined();
    expect(stopped).toEqual([1]);
  });

  it('starts no Angular server without the language or in a project without Angular', async () => {
    kinds.splice(0, 1, ANGULAR_SERVER);
    await create();
    await show(['/code/a.html', '<p>']);
    expect(listeners).toHaveLength(0);

    withoutAngular = true;
    installed.set(new Set<LanguageId>(['typescript', 'angular']));
    await settle();
    expect(listeners).toHaveLength(0);
  });

  it('marks warnings of the web server and hides the template mistake it already says', async () => {
    kinds.splice(0, 1, ANGULAR_SERVER, WEB_SERVER);
    installed.set(new Set<LanguageId>(['typescript', 'angular', 'html', 'css']));
    const errors = await create();
    await show(['/code/a.html', '<p>'], ['/code/b.css', 'a{}'], ['/code/c.scss', 'a{}']);
    expect(listeners).toHaveLength(2);
    await answerAll();
    expect(count('textDocument/didOpen')).toBe(3);

    const at = { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } };
    const send = async (server: number, path: string, ...diagnostics: object[]) => {
      listeners[server - 1]({
        kind: 'message',
        message: JSON.stringify({
          method: 'textDocument/publishDiagnostics',
          params: { uri: `file://${path}`, diagnostics },
        }),
      });
      await settle();
    };
    const [angular, web] = [1, 2];
    await send(web, '/code/a.html', { range: at, message: 'Sobra', severity: 1 });
    await send(angular, '/code/a.html', {
      range: at,
      message: 'Unexpected closing tag "p".',
      severity: 1,
      code: -995002,
    });
    await send(web, '/code/b.css', { range: at, message: 'No existe', severity: 2 });

    expect(marks.get('/code/a.html')?.map(({ message }) => message)).toEqual(['Sobra']);
    expect(of(errors, '/code/b.css', 'web')?.map(({ severity }) => severity)).toEqual(['warning']);
  });
});
