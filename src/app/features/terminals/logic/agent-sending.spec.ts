import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../data/data-store';
import { Project } from '../../../data/models';
import { AgentSending } from './agent-sending';
import { AgentStates } from './agent-states';
import { TerminalSessions } from './terminal-sessions';

describe('AgentSending', () => {
  const agent = { kind: 'terminal', id: 'c', cwd: '/p', agent: 'claude', conversation: 'x' } as const;
  const projects = signal<Project[]>([]);
  let asking: boolean;
  let ready: boolean;
  let shown: boolean;
  let pasted: string[];
  let sending: AgentSending;

  beforeEach(() => {
    vi.useFakeTimers();
    projects.set([{ path: '/p', tabs: [agent], activeTab: 'c' }]);
    asking = false;
    ready = true;
    shown = true;
    pasted = [];
    const session = {
      paste: (text: string) => {
        if (ready) {
          pasted.push(text);
        }
        return ready;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: DataStore, useValue: { projects, activateTab: () => Promise.resolve(shown) } },
        { provide: AgentStates, useValue: { isWaitingForAnswer: () => asking } },
        { provide: TerminalSessions, useValue: { focus: () => undefined, find: () => session } },
      ],
    });
    sending = TestBed.inject(AgentSending);
  });

  afterEach(() => vi.useRealTimers());

  it('pastes into the agent and says nothing', async () => {
    await sending.send('/p', 'hola');

    expect(pasted).toEqual(['hola']);
    expect(sending.notice()).toBeNull();
  });

  it('pastes nothing without an agent, and the notice goes away', async () => {
    projects.set([{ path: '/p', tabs: [], activeTab: null }]);

    await sending.send('/p', 'hola');

    expect(sending.notice()).toContain('No hay ningún agente');

    vi.advanceTimersByTime(8000);

    expect(sending.notice()).toBeNull();
  });

  it('never pastes into an open question, also one that shows up while waiting', async () => {
    ready = false;
    const sent = sending.send('/p', 'hola');
    await vi.advanceTimersByTimeAsync(300);
    asking = true;
    ready = true;
    await vi.advanceTimersByTimeAsync(100);
    await sent;
    await sending.send('/p', 'otra');

    expect(pasted).toEqual([]);
    expect(sending.notice()).toContain('pregunta');
  });

  it('pastes nothing when the tab cannot be shown or is closed while waiting', async () => {
    shown = false;
    await sending.send('/p', 'hola');

    expect(sending.notice()).toContain('No se ha podido mostrar');

    shown = true;
    ready = false;
    const sent = sending.send('/p', 'hola');
    await vi.advanceTimersByTimeAsync(300);
    projects.set([{ path: '/p', tabs: [], activeTab: null }]);
    ready = true;
    await vi.advanceTimersByTimeAsync(100);
    await sent;

    expect(pasted).toEqual([]);
    expect(sending.notice()).toContain('se ha cerrado');
  });

  it('gives up after 30 seconds', async () => {
    ready = false;
    const sent = sending.send('/p', 'hola');

    await vi.advanceTimersByTimeAsync(30_000);
    await sent;

    expect(sending.notice()).toContain('no está listo');
  });

  it('only pastes the last message sent', async () => {
    ready = false;
    const first = sending.send('/p', 'uno');
    await vi.advanceTimersByTimeAsync(200);
    const second = sending.send('/p', 'dos');
    await vi.advanceTimersByTimeAsync(200);
    ready = true;
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([first, second]);

    expect(pasted).toEqual(['dos']);
  });
});
