import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { Text } from '@codemirror/state';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { ServerEvent } from '../../../../data/files/language/language-server';
import { LanguageId, Project } from '../../../../data/models';
import { OpenText } from '../../../editor/logic/documents/contents/editor-document';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { EditorProblem } from '../../../editor/logic/view/panels/editor-problems';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { JAVA_SETTINGS, JAVA_SETTLE_MS, JavaErrors } from './java-errors';
import { TYPING_PAUSE_MS } from '../servers/server-errors';

interface Message {
  id?: number;
  method?: string;
  params?: unknown;
  result?: unknown;
}

const ROOT = '/code';
const COPY = '/cache/mirror';
const range = { start: { line: 0, character: 0 }, end: { line: 0, character: 3 } };

function project(path: string, checkErrors?: boolean): Project {
  return { path, tabs: [], activeTab: null, checkErrors };
}

describe('JavaErrors', () => {
  const projects = signal<Project[]>([]);
  const activePath = signal(ROOT);
  const installed = signal<ReadonlySet<LanguageId>>(new Set());
  const texts = signal(0);
  let open: OpenText[];
  let marks: Map<string, EditorProblem[]>;
  let sent: Message[];
  let commands: string[];
  let servers: ((event: ServerEvent) => void)[];
  let isJava: boolean;
  let failing: string | null;
  let problem: string | null;

  let copying: Promise<void>;

  beforeEach(() => {
    vi.useFakeTimers();
    projects.set([project(ROOT, true), project('/other', true)]);
    activePath.set(ROOT);
    installed.set(new Set<LanguageId>(['java']));
    texts.set(0);
    open = [];
    marks = new Map();
    sent = [];
    commands = [];
    servers = [];
    isJava = true;
    failing = null;
    problem = null;
    copying = Promise.resolve();
    mockIPC((command, args) => {
      const given = args as Record<string, unknown>;
      commands.push(command);
      if (command === 'find_language_server') {
        return isJava && given['project'] === ROOT ? ROOT : null;
      }
      if (command === 'start_language_server') {
        if (failing) {
          throw failing;
        }
        const events = given['events'] as { onmessage: (event: ServerEvent) => void };
        servers.push((event) => events.onmessage(event));
        return {
          id: servers.length,
          options: { mirror: COPY, modules: [{ folder: ROOT, buildFile: `${ROOT}/pom.xml` }] },
        };
      }
      if (command === 'send_language_server') {
        sent.push(JSON.parse(given['message'] as string) as Message);
      }
      if (command === 'sync_java_mirror') {
        return copying.then(() => [{ folder: ROOT, buildFile: `${ROOT}/pom.xml` }]);
      }
      return command === 'java_load_problem' ? problem : null;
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

  async function create(): Promise<JavaErrors> {
    TestBed.configureTestingModule({
      providers: [
        { provide: LanguageInstalls, useValue: { installed, usable: installed } },
        { provide: ProjectsStore, useValue: { projects, activeProject: () => projects().find((each) => each.path === activePath()) ?? null, activeOriginal: () => originalProject(projects(), activePath()) } },
{ provide: SettingsStore, useValue: { askErrorCheck: () => true } },
        {
          provide: EditorDocuments,
          useValue: {
            texts,
            openTexts: () => open,
            showProblems: (_: string, path: string, __: Text, problems: EditorProblem[]) =>
              marks.set(path, problems),
          },
        },
      ],
    });
    const java = TestBed.inject(JavaErrors);
    await settle();
    return java;
  }

  const receive = (message: object, server = servers.length - 1) =>
    servers[server]({ kind: 'message', message: JSON.stringify(message) });
  const methods = () => sent.map(({ method }) => method);
  const publish = (file: string, message: string, server?: number) =>
    receive(
      {
        method: 'textDocument/publishDiagnostics',
        params: {
          uri: `file://${COPY}/${file}`,
          diagnostics: message ? [{ range, message, severity: 1 }] : [],
        },
      },
      server,
    );
  const messages = (java: JavaErrors) => java.errors().map(({ message }) => message);

  async function ready(projects: string[] = [`file:${COPY}/`]): Promise<void> {
    receive({ id: sent.find(({ method }) => method === 'initialize')!.id, result: {} });
    receive({ method: 'language/status', params: { type: 'ServiceReady', message: '' } });
    await settle();
    const asked = sent.filter(({ method }) => method === 'workspace/executeCommand').at(-1)!;
    receive({ id: asked.id, result: projects });
    await settle();
  }

  it('starts only after the first check, in an allowed Java project with Java installed', async () => {
    const java = await create();
    expect(commands).not.toContain('find_language_server');

    isJava = false;
    java.checked(ROOT);
    await settle();
    expect(servers).toHaveLength(0);
    expect(java.active()).toBe(false);

    isJava = true;
    java.checked(ROOT);
    await settle();
    expect(servers).toHaveLength(1);
    expect(java.preparing()).toBe(true);

    installed.set(new Set());
    await settle();
    expect(commands).toContain('stop_language_server');
    expect(java.preparing()).toBe(false);
  });

  it('lists the errors of files that are not open, marks the open ones and answers', async () => {
    open = [{ project: ROOT, path: `${ROOT}/A.java`, text: Text.of(['int x;']), change: 1 }];
    const java = await create();
    java.checked(ROOT);
    await settle();
    await ready();
    expect(methods()).toContain('textDocument/didOpen');
    expect(java.preparing()).toBe(false);

    receive({ id: 90, method: 'workspace/configuration', params: { items: [{ section: 'java' }] } });
    expect(sent.at(-1)).toMatchObject({ id: 90, result: [JAVA_SETTINGS.java] });

    publish('A.java', 'uno');
    publish('b/B.java', 'dos');
    expect(java.errors().map(({ path }) => path)).toEqual([`${ROOT}/A.java`, `${ROOT}/b/B.java`]);
    expect(marks.get(`${ROOT}/A.java`)!.map(({ message }) => message)).toEqual(['uno']);

    publish('A.java', '');
    expect(messages(java)).toEqual(['dos']);
    expect(marks.get(`${ROOT}/A.java`)).toEqual([]);
  });

  it('sends what is typed, saved and changed outside, with the paths of the copy', async () => {
    open = [{ project: ROOT, path: `${ROOT}/A.java`, text: Text.of(['a']), change: 1 }];
    const java = await create();
    java.checked(ROOT);
    await settle();
    await ready();

    open = [{ ...open[0], text: Text.of(['ab']) }];
    texts.set(1);
    await settle(TYPING_PAUSE_MS);
    expect(methods()).toContain('textDocument/didChange');

    java.filesChanged(ROOT, [{ path: `${ROOT}/pom.xml`, kind: 'changed' }]);
    await settle();
    expect(commands).toContain('sync_java_mirror');
    expect(sent.at(-1)!.params).toEqual({
      changes: [{ uri: `file://${COPY}/pom.xml`, type: 2 }],
    });

    java.rebuild();
    expect(methods().slice(-2)).toEqual(['java/buildWorkspace', 'java/projectConfigurationUpdate']);

    open = [];
    texts.set(2);
    await settle();
    expect(methods()).toContain('textDocument/didClose');
  });

  it('shows the last errors of a project while it loads again', async () => {
    const java = await create();
    java.checked(ROOT);
    await settle();
    await ready();
    publish('A.java', 'antes');

    activePath.set('/other');
    await settle();
    expect(java.errors()).toEqual([]);

    activePath.set(ROOT);
    await settle();
    java.checked(ROOT);
    await settle();
    expect(messages(java)).toEqual(['antes']);
    await ready();
    await settle(JAVA_SETTLE_MS);
    expect(java.errors()).toEqual([]);
  });

  it('says why it cannot start and tries again only when asked', async () => {
    failing = 'Falta Java 25';
    const java = await create();
    java.checked(ROOT);
    await settle();
    java.checked(ROOT);
    await settle();
    expect(java.failure()).toBe('Falta Java 25');
    expect(commands.filter((command) => command === 'start_language_server')).toHaveLength(1);

    failing = null;
    java.rebuild();
    await settle();
    expect(java.failure()).toBeNull();
    expect(servers).toHaveLength(1);
  });

  it('starts again once after it closes and then gives up', async () => {
    const java = await create();
    java.checked(ROOT);
    await settle();

    servers[0]({ kind: 'closed' });
    await settle();
    expect(servers).toHaveLength(2);
    servers[1]({ kind: 'closed' });
    await settle();

    expect(servers).toHaveLength(2);
    expect(java.failure()).toContain('dos veces');
  });

  it('says why the project could not be loaded', async () => {
    problem = 'no hay conexión a internet para descargar sus dependencias.';
    const java = await create();
    java.checked(ROOT);
    await settle();
    await ready([]);

    expect(java.failure()).toBe(`No se ha podido cargar el proyecto de Java: ${problem}`);
  });

  it('lets a folder go only once it has stopped copying it', async () => {
    const java = await create();
    java.checked(ROOT);
    await settle();
    await ready();
    let copied = () => {};
    copying = new Promise((resolve) => (copied = resolve));
    java.filesChanged(ROOT, [{ path: `${ROOT}/pom.xml`, kind: 'changed' }]);

    TestBed.inject(HeldFolders).hold(ROOT);
    let stopped = false;
    void java.stop().then(() => (stopped = true));
    await settle();

    expect(commands).toContain('stop_language_server');
    expect(stopped).toBe(false);
    copied();
    await settle();
    expect(stopped).toBe(true);
  });

  it('removes the data of a project that is taken off the app', async () => {
    await create();
    projects.set([project(ROOT, true)]);
    await settle();

    expect(commands).toContain('remove_java_data');
  });
});
