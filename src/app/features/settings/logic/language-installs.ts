import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { LanguageId, PackageState } from '../../../data/models';
import {
  InstallResult,
  cancelLanguageInstall,
  installLanguage,
  readLanguagePackages,
  removeLanguage,
} from '../../../data/settings/languages/language-packages';
import { LANGUAGES, Language } from '../../../data/settings/languages/languages';

export const LANGUAGE_CATALOG = new InjectionToken<readonly Language[]>('LANGUAGE_CATALOG', {
  providedIn: 'root',
  factory: () => LANGUAGES,
});

export interface LanguageRow extends Language {
  status: 'unknown' | 'missing' | 'installing' | 'installed';
  updatable: boolean;
  failure: string | null;
}

const SAVE_FAILURE = 'No se ha podido guardar el ajuste.';

@Injectable({ providedIn: 'root' })
export class LanguageInstalls {
  private readonly store = inject(DataStore);
  private readonly catalog = inject(LANGUAGE_CATALOG);
  private readonly states = signal<readonly PackageState[] | null>(null);
  private readonly running = signal<ReadonlyMap<string, ReadonlySet<LanguageId>>>(new Map());
  private readonly failures = signal<ReadonlyMap<LanguageId, string>>(new Map());
  private readonly unnoticed = signal<string | null>(null);
  private readonly downloads = new Map<string, Promise<void>>();

  readonly offered = this.catalog.filter((language) => language.available);
  readonly backgroundFailure = this.unnoticed.asReadonly();
  readonly installed = computed<ReadonlySet<LanguageId>>(
    () => new Set(this.store.languages().filter((id) => this.isUsable(id))),
    { equal: (first, second) => first.size === second.size && [...first].every((id) => second.has(id)) },
  );
  readonly rows = computed<LanguageRow[]>(() => {
    const installing = new Set([...this.running().values()].flatMap((ids) => [...ids]));
    return this.offered.map((language) => {
      const state = this.stateOf(language.id);
      const installed = this.installed().has(language.id);
      return {
        ...language,
        status: installing.has(language.id)
          ? 'installing'
          : this.states() === null
            ? 'unknown'
            : installed
              ? 'installed'
              : 'missing',
        updatable: installed && state?.installed !== state?.version,
        failure: this.failures().get(language.id) ?? null,
      };
    });
  });
  readonly loaded = this.refresh();

  async install(ids: readonly LanguageId[]): Promise<void> {
    await this.loaded;
    this.forgetFailures(ids);
    const present = ids.filter((id) => this.stateOf(id)?.installed != null);
    await this.choose(present);
    await this.download(ids.filter((id) => !present.includes(id)));
  }

  async installInBackground(ids: readonly LanguageId[]): Promise<void> {
    this.unnoticed.set(null);
    await this.install(ids);
    const failed = this.offered.flatMap(({ id, name }) => {
      const failure = ids.includes(id) ? this.failures().get(id) : undefined;
      return failure ? [`No se ha podido instalar ${name}. ${failure}`] : [];
    });
    this.unnoticed.set(failed.length ? failed.join(' ') : null);
  }

  update(id: LanguageId): Promise<void> {
    this.forgetFailures([id]);
    return this.download([id]);
  }

  dismissBackgroundFailure(): void {
    this.unnoticed.set(null);
  }

  async cancel(id: LanguageId): Promise<void> {
    const used = this.packageOf(id);
    const waiting = new Set(this.running().get(used));
    waiting.delete(id);
    this.running.update((running) => new Map(running).set(used, waiting));
    if (!waiting.size) {
      await cancelLanguageInstall(id).catch(() => undefined);
    }
  }

  async uninstall(ids: readonly LanguageId[]): Promise<void> {
    this.forgetFailures(ids);
    if (!(await this.store.removeLanguages(ids))) {
      this.fail(ids, SAVE_FAILURE);
      return;
    }
    for (const id of ids) {
      await removeLanguage(id).catch((reason) => this.fail([id], String(reason)));
    }
    await this.refresh();
  }

  private async download(ids: readonly LanguageId[]): Promise<void> {
    const packages = new Map<string, LanguageId[]>();
    for (const id of ids) {
      const used = this.packageOf(id);
      packages.set(used, [...(packages.get(used) ?? []), id]);
    }
    await Promise.all(
      [...packages].map(([used, wanted]) => {
        const waiting = new Set([...(this.running().get(used) ?? []), ...wanted]);
        this.running.update((running) => new Map(running).set(used, waiting));
        const found = this.downloads.get(used);
        if (found) {
          return found;
        }
        const started = this.fetch(used, wanted[0]);
        this.downloads.set(used, started);
        return started;
      }),
    );
  }

  private async fetch(used: string, id: LanguageId): Promise<void> {
    let result: InstallResult | null = null;
    let failure = '';
    try {
      result = await installLanguage(id);
    } catch (reason) {
      failure = String(reason);
    }
    await this.refresh();
    const waiting = [...(this.running().get(used) ?? [])];
    if (result === 'installed') {
      await this.choose(waiting);
    } else if (result === null) {
      this.fail(waiting, failure);
    }
    this.downloads.delete(used);
    this.running.update((running) => new Map([...running].filter(([key]) => key !== used)));
    if (result === 'cancelled' && waiting.length) {
      await this.download(waiting);
    }
  }

  private async choose(ids: readonly LanguageId[]): Promise<void> {
    const added = ids.filter((id) => !this.store.languages().includes(id));
    if (added.length && !(await this.store.addLanguages(added))) {
      this.fail(added, SAVE_FAILURE);
    }
  }

  private async refresh(): Promise<void> {
    this.states.set(await readLanguagePackages().catch(() => []));
  }

  private isUsable(id: LanguageId): boolean {
    const required = this.catalog.find((language) => language.id === id)?.requires;
    return (
      this.stateOf(id)?.installed != null &&
      (!required || (this.store.languages().includes(required) && this.isUsable(required)))
    );
  }

  private stateOf(id: LanguageId): PackageState | undefined {
    return this.states()?.find((state) => state.language === id);
  }

  private packageOf(id: LanguageId): string {
    return this.catalog.find((language) => language.id === id)!.package;
  }

  private fail(ids: readonly LanguageId[], reason: string): void {
    this.failures.update((failures) => {
      const next = new Map(failures);
      ids.forEach((id) => next.set(id, reason));
      return next;
    });
  }

  private forgetFailures(ids: readonly LanguageId[]): void {
    this.failures.update((failures) => new Map([...failures].filter(([id]) => !ids.includes(id))));
  }
}
