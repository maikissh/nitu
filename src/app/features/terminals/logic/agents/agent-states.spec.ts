import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { AlertSettings, Project } from '../../../../data/models';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alerts/alert-settings';
import { AgentStatus } from '../../../../data/terminals/agents/agent-status';
import { useLocale } from '../../../../texts/texts';
import { AgentStates } from './agent-states';

describe('AgentStates', () => {
  let focused: boolean;
  let notified: string[];
  let systemSounds: boolean[];
  let played: number[];
  let audioState: AudioContextState;
  let alerts: AlertSettings;
  let states: AgentStates;

  const project = (path: string, id: string): Project => ({
    path,
    tabs: [
      { kind: 'terminal', id, cwd: path },
      { kind: 'terminal', id: `${id}-hidden`, cwd: path },
    ],
    activeTab: id,
  });
  const projects = [project('/a', 'a'), project('/b', 'b')];
  const projectList = signal<Project[]>(projects);

  beforeEach(() => {
    projectList.set(projects);
    focused = true;
    notified = [];
    systemSounds = [];
    played = [];
    audioState = 'running';
    alerts = { ...DEFAULT_ALERT_SETTINGS, sound: false };
    vi.stubGlobal(
      'AudioContext',
      class {
        readonly currentTime = 0;
        readonly destination = {};
        get state() {
          return audioState;
        }
        resume() {
          return Promise.resolve();
        }
        createGain() {
          const gain = { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined };
          return { gain, connect: (node: unknown) => node, disconnect: () => undefined };
        }
        createOscillator() {
          const frequency = { value: 0 };
          return {
            frequency,
            connect: (node: unknown) => node,
            start: () => played.push(frequency.value),
            stop: () => undefined,
          };
        }
      },
    );
    vi.spyOn(document, 'hasFocus').mockImplementation(() => focused);
    vi.stubGlobal(
      'Notification',
      class {
        constructor(title: string, options: { body: string; sound?: string }) {
          notified.push(`${title}: ${options.body}`);
          systemSounds.push(!!options.sound);
        }
      },
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsStore, useValue: { projects: projectList, activeProject: signal(projects[0]) } },
{ provide: SettingsStore, useValue: { alerts: () => alerts } },
      ],
    });
    states = TestBed.inject(AgentStates);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    clearMocks();
    useLocale('es');
  });

  function set(id: string, status: AgentStatus, path = `/${id[0]}`): void {
    states.update(path, id, 'claude', (activity) => ({ ...activity, status }));
  }

  it('does not mark as done nor notify what is being looked at', async () => {
    set('a', 'done');
    await Promise.resolve();

    expect(states.statusOf('a')).toBeNull();
    expect(notified).toEqual([]);
  });

  it('notifies what is not seen, once', async () => {
    set('a-hidden', 'done');
    set('b', 'asking');
    set('b', 'working');
    set('b', 'asking');
    await Promise.resolve();

    expect(notified).toEqual(['Claude · a: Ha terminado', 'Claude · b: Tiene una pregunta']);
    expect(states.isWaitingForAnswer('b')).toBe(true);
    expect(states.statusIn('/b')).toBe('asking');
    expect(states.statusIn('/a')).toBe('done');
  });

  const settled = () => new Promise((resolve) => setTimeout(resolve));

  it.each([
    ['es', 'Claude · web, rama dev/fix: Ha terminado'],
    ['en', 'Claude · web, branch dev/fix: It has finished'],
  ] as const)('says the project and the branch of a worktree in %s', async (locale, expected) => {
    useLocale(locale);
    mockIPC((command) => (command === 'git_branch' ? 'dev/fix' : null));
    const original = { ...project('/web', 'w'), name: 'web' };
    const worktree = { ...project('/web.worktrees/fix', 'f'), worktreeOf: '/web' };
    projectList.set([original, worktree]);

    set('f', 'done', worktree.path);
    await settled();

    expect(notified).toEqual([expected]);
  });

  it.each<[string, Partial<AlertSettings>, number[], number[]]>([
    ['the sound of each case', { doneSound: 'drop', askingSound: 'classic' }, [1200, 700], [660, 880]],
    ['the same sound for both', { sameSound: true, doneSound: 'drop', askingSound: 'bell' }, [1200, 700], [1200, 700]],
    ['no sound when finishing', { doneSound: 'none' }, [], [660, 880]],
    ['no sound when asking', { askingSound: 'none' }, [660, 880], []],
    ['no sound at all', { sound: false }, [], []],
    ['no sound at volume 0', { volume: 0 }, [], []],
  ])('plays %s', async (_, changes, done, asking) => {
    alerts = { ...DEFAULT_ALERT_SETTINGS, ...changes };

    set('a-hidden', 'done');
    await settled();
    expect(played).toEqual(done);

    played = [];
    set('b', 'asking');
    await settled();
    expect(played).toEqual(asking);
    expect(systemSounds).toEqual([false, false]);
  });

  it.each<[Partial<AlertSettings>, string[]]>([
    [{ doneNotification: false }, ['Claude · b: Tiene una pregunta']],
    [{ askingNotification: false }, ['Claude · a: Ha terminado']],
    [{ doneNotification: false, askingNotification: false }, []],
  ])('turns off each notification on its own with %j', async (changes, expected) => {
    alerts = { ...DEFAULT_ALERT_SETTINGS, ...changes };

    set('a-hidden', 'done');
    set('b', 'asking');
    await settled();

    expect(notified).toEqual(expected);
    expect(played).toHaveLength(4);
  });

  it.each<[Partial<AlertSettings>, boolean]>([
    [{}, true],
    [{ doneSound: 'none' }, false],
    [{ sound: false }, false],
    [{ volume: 0 }, false],
  ])('asks for the system sound only when it had to sound, with %j', async (changes, expected) => {
    alerts = { ...DEFAULT_ALERT_SETTINGS, ...changes };
    audioState = 'suspended';

    set('a-hidden', 'done');
    await settled();

    expect(systemSounds).toEqual([expected]);
    expect(played).toEqual([]);
  });

  it('removes the finished mark when the window is looked at again', () => {
    focused = false;
    window.dispatchEvent(new Event('blur'));
    set('a', 'done');
    TestBed.tick();

    expect(states.statusOf('a')).toBe('done');

    focused = true;
    window.dispatchEvent(new Event('focus'));
    TestBed.tick();

    expect(states.statusOf('a')).toBeNull();
  });
  it('ignores what arrives late from a tab that is already closed', () => {
    set('closed', 'done', '/a');

    expect(states.statusOf('closed')).toBeNull();
    expect(states.statusIn('/a')).toBeNull();
  });
});
