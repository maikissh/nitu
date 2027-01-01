import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { AgentAvailability } from '../../../terminals/logic/agents/agent-availability';
import { AgentsChoice } from './agents-choice';

describe('AgentsChoice', () => {
  let saved: AgentId[][];
  let works: boolean;
  let finished: number;
  let requested: number;
  let installed: WritableSignal<Set<AgentId>>;
  let fixture: ComponentFixture<AgentsChoice>;
  let element: HTMLElement;

  beforeEach(async () => {
    saved = [];
    works = true;
    finished = 0;
    requested = 0;
    installed = signal(new Set<AgentId>(['claude', 'opencode']));
    HTMLDialogElement.prototype.showModal = () => undefined;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            agentSettings: signal({}),
            chooseAgents: (agents: AgentId[]) => Promise.resolve(saved.push([...agents]) > 0 && works),
          },
        },
        {
          provide: AgentAvailability,
          useValue: { installed, refresh: () => Promise.resolve() },
        },
      ],
    });
    fixture = TestBed.createComponent(AgentsChoice);
    fixture.componentInstance.finished.subscribe(() => (finished += 1));
    fixture.componentInstance.settingsRequested.subscribe(() => (requested += 1));
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const boxes = () => [...element.querySelectorAll('input')];

  async function cancel(): Promise<void> {
    element.querySelector('dialog')!.dispatchEvent(new Event('cancel'));
    await fixture.whenStable();
  }

  it('starts with the installed agents checked and saves the chosen ones', async () => {
    expect(boxes().map((box) => box.checked)).toEqual([true, true]);

    boxes()[1].click();
    [...element.querySelectorAll('button')].find((button) => button.textContent!.includes('Continuar'))!.click();
    await fixture.whenStable();

    expect(saved).toEqual([['claude']]);
    expect(finished).toBe(1);
  });

  it('keeps the installed ones when dismissed, and lets go if it cannot save', async () => {
    works = false;
    boxes()[1].click();

    await cancel();

    expect(saved).toEqual([['claude', 'opencode']]);
    expect(finished).toBe(0);
    expect(element.querySelector('[role="alert"]')).not.toBeNull();

    await cancel();

    expect(finished).toBe(1);
  });

  it('offers only the way to Settings when no agent is installed', async () => {
    installed.set(new Set());
    await fixture.whenStable();

    expect(boxes()).toEqual([]);
    expect(element.textContent).toContain('No tienes ningún agente instalado.');
    expect(element.textContent).not.toContain('Continuar');

    [...element.querySelectorAll('button')].find((button) => button.textContent!.includes('Abrir Ajustes'))!.click();

    expect(requested).toBe(1);
  });

  it('saves nothing when dismissed with no agent installed, so it asks again', async () => {
    installed.set(new Set());

    await cancel();

    expect(saved).toEqual([]);
    expect(finished).toBe(1);
  });
});
