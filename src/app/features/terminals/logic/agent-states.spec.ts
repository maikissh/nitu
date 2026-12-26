import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../data/data-store';
import { Project } from '../../../data/models';
import { AgentStatus } from '../../../data/terminals/agent-status';
import { AgentStates } from './agent-states';

describe('AgentStates', () => {
  let focused: boolean;
  let notified: string[];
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

  beforeEach(() => {
    focused = true;
    notified = [];
    vi.spyOn(document, 'hasFocus').mockImplementation(() => focused);
    vi.stubGlobal(
      'Notification',
      class {
        constructor(title: string, options: { body: string }) {
          notified.push(`${title}: ${options.body}`);
        }
      },
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            projects: signal(projects),
            activeProject: signal(projects[0]),
            alerts: signal({ sound: false, notification: true }),
          },
        },
      ],
    });
    states = TestBed.inject(AgentStates);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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
