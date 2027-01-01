import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { Project } from '../../../../data/models';
import { AgentSending } from './agent-sending';
import { AgentStates } from './agent-states';
import { TerminalSessions } from '../sessions/terminal-sessions';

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
        { provide: ProjectsStore, useValue: { projects } },
{ provide: TabsStore, useValue: { activateTab: () => Promise.resolve(shown) } },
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

  it('pastes into the given tab, not into the one that would be chosen', async () => {
    projects.set([{ path: '/p', tabs: [agent, { ...agent, id: 'd' }], activeTab: 'c', recentAgents: ['c'] }]);
    const found: string[] = [];
    const sessions = TestBed.inject(TerminalSessions);
    const find = sessions.find.bind(sessions);
    sessions.find = (id: string) => {
      found.push(id);
      return find(id);
    };

    await sending.sendToTab('/p', 'd', 'hola');

    expect(found).toEqual(['d']);
    expect(pasted).toEqual(['hola']);
    expect(sending.notice()).toBeNull();
  });

  it('pastes nowhere else when the tab is closed before it is ready, and keeps the text to copy', async () => {
    projects.set([{ path: '/p', tabs: [agent, { ...agent, id: 'd' }], activeTab: 'd' }]);
    ready = false;
    const sent = sending.sendToTab('/p', 'd', 'hola');
    await vi.advanceTimersByTimeAsync(300);
    projects.set([{ path: '/p', tabs: [agent], activeTab: 'c' }]);
    ready = true;
    await vi.advanceTimersByTimeAsync(100);
    await sent;
    await vi.advanceTimersByTimeAsync(10_000);

    expect(pasted).toEqual([]);
    expect(sending.notice()).toContain('ya no está abierto');
    expect(sending.unsent()).toBe('hola');

    sending.dismiss();

    expect(sending.notice()).toBeNull();
  });

  it('keeps the text when the given tab is not ready in time', async () => {
    ready = false;
    const sent = sending.sendToTab('/p', 'c', 'hola');

    await vi.advanceTimersByTimeAsync(30_100);
    await sent;

    expect(sending.notice()).toContain('no está listo');
    expect(sending.unsent()).toBe('hola');
  });

  it('pastes nothing into a question of the given tab, and pastes once it is answered', async () => {
    asking = true;
    const sent = sending.sendToTab('/p', 'c', 'hola');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(pasted).toEqual([]);

    asking = false;
    await vi.advanceTimersByTimeAsync(900);
    expect(pasted).toEqual([]);
    await vi.advanceTimersByTimeAsync(300);
    await sent;

    expect(pasted).toEqual(['hola']);
    expect(sending.notice()).toBeNull();
  });

  it('keeps the text when the question of the given tab is not answered in time', async () => {
    asking = true;
    const sent = sending.sendToTab('/p', 'c', 'hola');

    await vi.advanceTimersByTimeAsync(30_100);
    await sent;

    expect(pasted).toEqual([]);
    expect(sending.notice()).toContain('pregunta');
    expect(sending.unsent()).toBe('hola');
  });

  it('counts the time from when the tab is first shown', async () => {
    const sessions = TestBed.inject(TerminalSessions);
    const find = sessions.find.bind(sessions);
    let shownTab = false;
    sessions.find = (id: string) => (shownTab ? find(id) : null);
    const sent = sending.sendToTab('/p', 'c', 'hola');

    await vi.advanceTimersByTimeAsync(120_000);
    shownTab = true;
    await vi.advanceTimersByTimeAsync(100);
    await sent;

    expect(pasted).toEqual(['hola']);
    expect(sending.notice()).toBeNull();
  });

  it('does not let two tabs or a later message cancel each other', async () => {
    projects.set([{ path: '/p', tabs: [agent, { ...agent, id: 'd' }], activeTab: 'c' }]);
    ready = false;
    const first = sending.sendToTab('/p', 'c', 'uno');
    const second = sending.sendToTab('/p', 'd', 'dos');
    const third = sending.send('/p', 'tres');
    await vi.advanceTimersByTimeAsync(200);
    ready = true;
    await vi.advanceTimersByTimeAsync(100);
    await Promise.all([first, second, third]);

    expect([...pasted].sort()).toEqual(['dos', 'tres', 'uno']);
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
