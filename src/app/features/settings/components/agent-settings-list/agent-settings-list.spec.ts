import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { AgentId, AgentSettings } from '../../../../data/models';
import { AGENTS, findAgent } from '../../../../data/terminals/agents/agents';
import { AgentAvailability } from '../../../terminals/logic/agents/agent-availability';
import { SettingsDraft } from '../../logic/settings-draft';
import { AgentSettingsList } from './agent-settings-list';

describe('AgentSettingsList', () => {
  it('saves the arguments only when they are valid, and says why not', async () => {
    const saved: [AgentId, AgentSettings][] = [];
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        {
          provide: DataStore,
          useValue: {
            agentSettings: signal({}),
            setAgentSettings: (agent: AgentId, settings: AgentSettings) =>
              Promise.resolve(saved.push([agent, settings]) > 0),
          },
        },
        {
          provide: AgentAvailability,
          useValue: { installed: signal(null), refresh: () => Promise.resolve() },
        },
      ],
    });
    const fixture = TestBed.createComponent(AgentSettingsList);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const field = element.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!;

    async function write(text: string): Promise<void> {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      await TestBed.inject(SettingsDraft).apply();
    }

    await write('--resume abc');

    expect(saved).toEqual([]);
    expect(element.textContent).toContain('lo pone Nitu');

    await write('  --verbose  ');

    expect(saved).toEqual([['claude', { args: '--verbose' }]]);
    expect(element.textContent).not.toContain('lo pone Nitu');
  });

  async function renderInstalled() {
    const opened: unknown[] = [];
    mockIPC((command, args) => {
      opened.push([command, args]);
      return null;
    });
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        { provide: DataStore, useValue: { agentSettings: signal({}) } },
        {
          provide: AgentAvailability,
          useValue: { installed: signal(new Set<AgentId>(['claude'])), refresh: () => Promise.resolve() },
        },
      ],
    });
    const fixture = TestBed.createComponent(AgentSettingsList);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement, opened };
  }

  it('keeps the advanced options closed until asked, and open while there is an error', async () => {
    const { fixture, element } = await renderInstalled();
    const details = element.querySelector('details')!;
    const summary = details.querySelector('summary')!;
    const field = details.querySelector<HTMLInputElement>('input[type="text"]')!;

    expect(details.open).toBe(false);
    expect(summary.textContent!.trim()).toBe('Opciones avanzadas');
    expect(element.querySelector('input[role="switch"]')!.getAttribute('aria-label')).toBe('Activar Claude');
    expect(element.querySelector('.c-tag')).toBeNull();

    field.value = '--resume abc';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(details.open).toBe(true);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    summary.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });

  it('says which agents are tried and links where to report the others', async () => {
    const { element, opened } = await renderInstalled();
    const links = [...element.querySelectorAll<HTMLAnchorElement>('p a')];

    expect(element.querySelector('p')!.textContent).toContain('Solo Claude y OpenCode están probados.');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Issues de Nitu', 'https://github.com/maikissh/nitu/issues'],
      ['@ilymaiki en X', 'https://x.com/ilymaiki'],
    ]);
    links.forEach((link) => link.click());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(JSON.stringify(opened)).toContain('https://x.com/ilymaiki');
    expect(JSON.stringify(opened)).toContain('https://github.com/maikissh/nitu/issues');
    clearMocks();
  });

  it('moves an agent up once it is installed', async () => {
    const installed = signal(new Set<AgentId>(['claude']));
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        { provide: DataStore, useValue: { agentSettings: signal({}) } },
        { provide: AgentAvailability, useValue: { installed, refresh: () => Promise.resolve() } },
      ],
    });
    const fixture = TestBed.createComponent(AgentSettingsList);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const missing = () => element.querySelector('section[aria-label="No instalados"]')!;

    expect(element.querySelectorAll('input[role="switch"]').length).toBe(1);
    expect(missing().querySelectorAll('a').length).toBe(AGENTS.length - 1);
    expect(missing().querySelector('a[aria-label="Abrir la web de Codex"]')!.getAttribute('href')).toBe(
      findAgent('codex')!.web,
    );

    expect([...element.querySelectorAll('code')].map((code) => code.textContent)).toEqual(
      expect.arrayContaining(['claude', 'cursor-agent', 'dsh-tui . --backend=dsh', 'opencode2 --standalone']),
    );
    expect(element.querySelectorAll('code').length).toBe(AGENTS.length);

    installed.set(new Set<AgentId>(['claude', 'codex']));
    await fixture.whenStable();

    expect(element.querySelector('section[aria-label="Codex"] input[role="switch"]')).not.toBeNull();
    expect(missing().querySelector('a[aria-label="Abrir la web de Codex"]')).toBeNull();
  });
});
