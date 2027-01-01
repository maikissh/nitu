import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { LanguageId, PackageState } from '../../../data/models';
import { LANGUAGES } from '../../../data/settings/languages/languages';
import { LANGUAGE_CATALOG, LanguageInstalls } from './language-installs';

describe('LanguageInstalls', () => {
  const chosen = signal<readonly LanguageId[]>([]);
  let version: string | null;
  let offered: LanguageId[];
  let calls: string[];
  let finish: (result: string) => void;
  let fail: (reason: string) => void;

  beforeEach(() => {
    chosen.set([]);
    version = null;
    offered = ['typescript', 'javascript'];
    calls = [];
    mockIPC((command, args) => {
      const language = (args as { language?: string }).language;
      if (command === 'language_packages') {
        return (['typescript', 'javascript', 'angular'] as const).map(
          (id): PackageState => ({ language: id, package: 'typescript', installed: version, version: '2' }),
        );
      }
      calls.push(`${command} ${language}`);
      if (command === 'install_language') {
        return new Promise((resolve, reject) => {
          finish = (result) => {
            version = result === 'installed' ? '2' : version;
            resolve(result);
          };
          fail = reject;
        });
      }
      return null;
    });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LANGUAGE_CATALOG,
          useFactory: () => LANGUAGES.filter(({ id }) => offered.includes(id)),
        },
        {
          provide: DataStore,
          useValue: {
            languages: chosen,
            addLanguages: async (added: LanguageId[]) => {
              chosen.update((all) => [...all, ...added]);
              return true;
            },
            removeLanguages: async (removed: LanguageId[]) => {
              chosen.update((all) => all.filter((id) => !removed.includes(id)));
              return true;
            },
          },
        },
      ],
    });
  });

  afterEach(() => clearMocks());

  async function create(): Promise<LanguageInstalls> {
    const installs = TestBed.inject(LanguageInstalls);
    await installs.loaded;
    return installs;
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const statuses = (installs: LanguageInstalls) => installs.rows().map((row) => row.status);

  it('downloads a shared package once and installs both languages', async () => {
    const installs = await create();

    const done = installs.install(['typescript']);
    await settle();
    const second = installs.install(['javascript']);
    await settle();
    expect(statuses(installs)).toEqual(['installing', 'installing']);
    finish('installed');
    await Promise.all([done, second]);

    expect(calls).toEqual(['install_language typescript']);
    expect([...installs.installed()]).toEqual(['typescript', 'javascript']);
  });

  it('adds a language without downloading when its package is already there', async () => {
    version = '1';
    chosen.set(['typescript']);
    const installs = await create();

    await installs.install(['javascript']);

    expect(calls).toEqual([]);
    expect(installs.rows().map((row) => [row.status, row.updatable])).toEqual([
      ['installed', true],
      ['installed', true],
    ]);
  });

  it('says why it failed and lets it be tried again', async () => {
    const installs = await create();

    const done = installs.installInBackground(['typescript']);
    await settle();
    fail('No se encuentra npm.');
    await done;

    expect(installs.rows()[0]).toMatchObject({ status: 'missing', failure: 'No se encuentra npm.' });
    expect(installs.backgroundFailure()).toBe(
      'No se ha podido instalar TypeScript. No se encuentra npm.',
    );
    void installs.install(['typescript']);
    await settle();
    expect(installs.rows()[0].failure).toBeNull();
  });

  it('cancels only when nobody else waits for the package', async () => {
    const installs = await create();
    const done = installs.install(['typescript', 'javascript']);
    await settle();

    await installs.cancel('javascript');
    expect(calls).toEqual(['install_language typescript']);
    await installs.cancel('typescript');
    expect(calls.at(-1)).toBe('cancel_language_install typescript');
    finish('cancelled');
    await done;

    expect(statuses(installs)).toEqual(['missing', 'missing']);
    expect(chosen()).toEqual([]);
  });

  it('forgets the language before removing its files', async () => {
    version = '2';
    chosen.set(['typescript', 'javascript']);
    const installs = await create();

    await installs.uninstall(['typescript']);

    expect(chosen()).toEqual(['javascript']);
    expect(calls).toEqual(['remove_language typescript']);
    expect([...installs.installed()]).toEqual(['javascript']);
  });

  it('stops using a package while it is replaced or removed', async () => {
    version = '1';
    chosen.set(['typescript', 'javascript']);
    const installs = await create();

    const done = installs.update('typescript');
    await settle();
    expect([...installs.usable()]).toEqual([]);
    expect([...installs.installed()]).toEqual(['typescript', 'javascript']);
    finish('installed');
    await done;
    expect([...installs.usable()]).toEqual(['typescript', 'javascript']);

    const removed = installs.uninstall(['typescript']);
    expect([...installs.usable()]).toEqual([]);
    await removed;
    expect([...installs.usable()]).toEqual(['javascript']);
  });

  it('does not count a framework as installed without what it needs', async () => {
    offered = ['typescript', 'angular'];
    version = '2';
    chosen.set(['angular']);
    const installs = await create();
    expect([...installs.installed()]).toEqual([]);

    chosen.set(['typescript', 'angular']);
    expect([...installs.installed()]).toEqual(['typescript', 'angular']);
  });
});
