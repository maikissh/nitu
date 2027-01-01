import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { AgentId, AgentSettings } from '../../../../data/models';
import { useLocale } from '../../../../texts/texts';
import { AgentAvailability } from '../../logic/agents/agent-availability';
import { TerminalSessions } from '../../logic/sessions/terminal-sessions';
import { NewTabMenu } from './new-tab-menu';

describe('NewTabMenu', () => {
  const settings = signal<Partial<Record<AgentId, AgentSettings>>>({});
  const installed = signal<ReadonlySet<AgentId> | null>(null);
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
        { provide: SettingsStore, useValue: { agentSettings: settings } },
{ provide: ProjectsStore, useValue: { activeProject: signal({ path: '/p' }) } },
{ provide: TabsStore, useValue: { markNewFile: () => Promise.resolve(), openTab: () => Promise.resolve(true) } },
        { provide: AgentAvailability, useValue: { installed, refresh: () => Promise.resolve() } },
        {
          provide: TerminalSessions,
          useValue: {
            openShell: (_project: string, shell?: string) =>
              Promise.resolve(opened.push(shell ?? 'shell') > 0 && works),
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
    expect(labels(element)).not.toContain('Codex');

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

  describe('the new Markdown file', () => {
    let asked: string[];

    function answer(code: string): void {
      mockIPC((_command, args) => {
        const { name } = args as { name: string };
        asked.push(name);
        return name === 'untitled.md' ? Promise.reject({ code }) : Promise.resolve(`/p/${name}`);
      });
    }

    beforeEach(() => {
      asked = [];
      useLocale('en');
    });

    afterEach(() => {
      useLocale('es');
      clearMocks();
    });

    it('takes the next name when one already exists', async () => {
      answer('nameTaken');
      const element = await render();

      await press(element, 'ArrowDown', 'Enter');

      expect(asked).toEqual(['untitled.md', 'untitled-2.md']);
      expect(closed).toBe(1);
    });

    it('says any other failure instead of trying again', async () => {
      answer('createDenied');
      const element = await render();

      await press(element, 'ArrowDown', 'Enter');

      expect(asked).toEqual(['untitled.md']);
      expect(closed).toBe(0);
      expect(element.querySelector('[role="alert"]')!.textContent).toContain(
        'You don’t have permission to create here',
      );
    });
  });

  describe('the terminals of Windows', () => {
    const system = (userAgent: string) =>
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);

    afterEach(() => vi.restoreAllMocks());

    it('offers PowerShell and then CMD first, as two different icons', async () => {
      system('Mozilla/5.0 (Windows NT 10.0)');
      const element = await render();

      expect(labels(element).slice(0, 2)).toEqual(['PowerShell', 'CMD']);
      expect(labels(element)).not.toContain('Nueva terminal');
      const drawings = [...element.querySelectorAll<HTMLElement>('[role="option"] .icon__drawing')]
        .slice(0, 2)
        .map((drawing) => drawing.style.getPropertyValue('--icon-source'));
      expect(drawings).toEqual([
        'url(/icons/projects/terminal.svg)',
        'url(/icons/actions/square-terminal.svg)',
      ]);
    });

    it.each([
      [[] as string[], 'shell'],
      [['ArrowDown'], 'cmd'],
    ])('opens after %j the terminal %s', async (moves, expected) => {
      system('Mozilla/5.0 (Windows NT 10.0)');
      const element = await render();

      await press(element, ...moves, 'Enter');

      expect(opened).toEqual([expected]);
      expect(closed).toBe(1);
    });

    it('are not offered on Linux', async () => {
      system('Mozilla/5.0 (X11; Linux x86_64)');
      const element = await render();

      expect(labels(element)).not.toContain('PowerShell');
      expect(labels(element)).not.toContain('CMD');
      expect(labels(element)).toContain('Nueva terminal');
    });
  });

  it('closes with Escape without opening anything', async () => {
    const element = await render();

    await press(element, 'Escape');

    expect(closed).toBe(1);
    expect(opened).toEqual([]);
  });
});
