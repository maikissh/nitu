import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  input,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { LanguageId } from '../../../../data/models';
import {
  LANGUAGE_GROUPS,
  activationFor,
  formatDependency,
  removalFor,
} from '../../../../data/settings/languages/languages';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { LANGUAGE_CATALOG, LanguageInstalls } from '../../logic/language-installs';
import { LanguageQuestion } from '../language-question/language-question';

const FEATURED: readonly LanguageId[] = ['java', 'javascript', 'typescript'];

interface Question {
  text: string;
  action: string;
  chosen: ReadonlySet<LanguageId>;
}

@Component({
  selector: 'nt-languages-choice',
  imports: [Button, Dialog, Icon, LanguageQuestion],
  templateUrl: './languages-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguagesChoice {
  private readonly store = inject(DataStore);
  private readonly catalog = inject(LANGUAGE_CATALOG);
  private readonly installs = inject(LanguageInstalls);

  readonly canGoBack = input(false);
  readonly back = output<void>();
  readonly selection = input<readonly LanguageId[]>([]);
  readonly deferred = input(false);
  readonly picked = output<readonly LanguageId[]>();
  readonly finished = output<void>();

  protected readonly saveFailed = signal(false);
  protected readonly question = signal<Question | null>(null);
  private readonly chosen = linkedSignal<ReadonlySet<LanguageId>>(() => new Set(this.selection()));
  protected readonly expanded = signal(false);
  protected readonly hasMore = computed(() =>
    this.installs.offered.some(({ id }) => !FEATURED.includes(id)),
  );
  protected readonly sections = computed(() => {
    const offered = this.installs.offered.map((language) => ({
      ...language,
      checked: this.chosen().has(language.id),
    }));
    const featured = FEATURED.flatMap((id) => offered.filter((language) => language.id === id));
    const others = LANGUAGE_GROUPS.map((group) => ({
      ...group,
      languages: offered.filter(
        (language) => language.group === group.id && !FEATURED.includes(language.id),
      ),
    })).filter((group) => group.languages.length);
    const first = LANGUAGE_GROUPS[0];
    return [
      { id: 'featured', name: first.name, titled: this.expanded(), extra: false, joined: false, languages: featured },
      ...(this.expanded()
        ? others.map((group) => {
            const joined = group.id === first.id;
            return { ...group, id: `more-${group.id}`, titled: !joined, extra: true, joined };
          })
        : []),
    ];
  });

  protected toggle(id: LanguageId, check: HTMLInputElement): void {
    const chosen = this.chosen();
    const isAdded = check.checked;
    const ids = isAdded
      ? activationFor(id, chosen, this.catalog)
      : removalFor(id, chosen, this.catalog);
    const next = new Set(chosen);
    ids.forEach((each) => (isAdded ? next.add(each) : next.delete(each)));
    if (ids.length === 1) {
      this.question.set(null);
      this.chosen.set(next);
      return;
    }
    check.checked = !isAdded;
    const ask = isAdded ? '¿Activarlo también?' : '¿Quitar los dos?';
    const text = `${formatDependency(ids, this.catalog)} ${ask}`;
    this.question.set({ text, action: isAdded ? 'Activar' : 'Quitar', chosen: next });
  }

  protected answer(): void {
    const question = this.question();
    this.question.set(null);
    if (question) {
      this.chosen.set(question.chosen);
    }
  }

  protected accept(): Promise<void> {
    return this.save([...this.chosen()]);
  }

  protected async dismiss(): Promise<void> {
    if (this.saveFailed()) {
      this.finished.emit();
    } else {
      await this.save([]);
    }
  }

  private async save(languages: readonly LanguageId[]): Promise<void> {
    const saved = await this.store.setLanguagesChosen();
    this.saveFailed.set(!saved);
    if (saved) {
      if (this.deferred()) {
        this.picked.emit(languages);
      } else if (languages.length) {
        void this.installs.installInBackground(languages);
      }
      this.finished.emit();
    }
  }
}
