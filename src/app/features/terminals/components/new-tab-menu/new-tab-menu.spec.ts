import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AgentId, AgentSettings } from '../../../../data/models';
import { AgentAvailability } from '../../logic/agent-availability';
import { TerminalSessions } from '../../logic/terminal-sessions';
import { NewTabMenu } from './new-tab-menu';

describe('NewTabMenu', () => {
  const settings = signal<Partial<Record<AgentId, AgentSettings>>>({});
  const installed = signal<ReadonlySet<string> | null>(null);
  let opened: string[];
  let works: boolean;
  let fixture: ComponentFixture<NewTabMenu>;
  let closed: number;

  beforeEach(() => {
    settings.set({});
    installed.set(new Set(['claude', 'opencode']));
    opened = [];
    works = true;
    closed = 0;
    HTMLElement.prototype.showPopover = () => undefined;
    HTMLElement.prototype.scrollIntoView = () => undefined;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: { agentSettings: settings, activeProject: signal({ path: '/p' }) },
        },
        { provide: AgentAvailability, useValue: { installed, refresh: () => Promise.resolve() } },
        {
          provide: TerminalSessions,
          useValue: {
            openShell: () => Promise.resolve(opened.push('shell') > 0 && works),
            openAgent: (_project: string, agent: string) =>
              Promise.resolve(opened.push(agent) > 0 && works ? 'tab' : null),
          },
        },
      ],
    });
  });

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(NewTabMenu);
    fixture.componentRef.setInput('x', 0);
    fixture.componentRef.setInput('y', 0);
    fixture.componentInstance.closed.subscribe(() => (closed += 1));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const labels = (element: HTMLElement) =>
    [...element.querySelectorAll('[role="option"]')].map((option) => option.textContent!.trim());

  async function press(element: HTMLElement, ...keys: string[]): Promise<void> {
    for (const key of keys) {
      element.querySelector('[role="listbox"]')!.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    }
  }

  it('offers only the agents that are enabled and installed', async () => {
    settings.set({ claude: { hidden: true } });
    const element = await render();

    expect(labels(element)).toContain('OpenCode');
    expect(labels(element)).not.toContain('Claude');
    expect(labels(element)).not.toContain('ChatGPT');

    settings.set({});
    installed.set(new Set(['claude']));
    await fixture.whenStable();

    expect(labels(element)).toContain('Claude');
    expect(labels(element)).not.toContain('OpenCode');
  });

  it('moves with the arrows, going round, and opens with Enter', async () => {
    const element = await render();

    await press(element, 'ArrowUp');

    expect(element.querySelector('[aria-selected="true"]')!.textContent).toContain('Ajustes de agentes');

    await press(element, 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'Enter');

    expect(opened).toEqual(['claude']);
    expect(closed).toBe(1);
  });

  it('stays open and says so when nothing could be opened', async () => {
    works = false;
    const element = await render();

    await press(element, 'Enter');

    expect(opened).toEqual(['shell']);
    expect(closed).toBe(0);
    expect(element.querySelector('[role="alert"]')!.textContent).toContain('No se ha podido abrir');
  });

  it('closes with Escape without opening anything', async () => {
    const element = await render();

    await press(element, 'Escape');

    expect(closed).toBe(1);
    expect(opened).toEqual([]);
  });
});
