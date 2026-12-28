import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { AgentsChoice } from './agents-choice';

describe('AgentsChoice', () => {
  let saved: AgentId[][];
  let works: boolean;
  let finished: number;
  let fixture: ComponentFixture<AgentsChoice>;
  let element: HTMLElement;

  beforeEach(async () => {
    saved = [];
    works = true;
    finished = 0;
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
          useValue: { installed: signal(new Set(['claude', 'opencode'])), refresh: () => Promise.resolve() },
        },
      ],
    });
    fixture = TestBed.createComponent(AgentsChoice);
    fixture.componentInstance.finished.subscribe(() => (finished += 1));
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
});
