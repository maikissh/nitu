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

import { SettingsStore } from '../../../../data/store/settings-store';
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
import { texts } from '../../../../texts/texts';

const FEATURED: readonly LanguageId[] = ['java', 'javascript', 'typescript'];

interface Question {
  ids: readonly LanguageId[];
  adding: boolean;
  chosen: ReadonlySet<LanguageId>;
}

@Component({
  selector: 'nt-languages-choice',
  imports: [Button, Dialog, Icon, LanguageQuestion],
  templateUrl: './languages-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguagesChoice {
  protected readonly texts = texts;
  private readonly settingsStore = inject(SettingsStore);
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
  protected readonly asked = computed(() => {
    const question = this.question();
    if (!question) {
      return null;
    }
    const { activate, activateToo, removeBoth } = texts().languages;
    const dependency = formatDependency(question.ids, this.catalog);
    return question.adding
      ? { text: activateToo(dependency), action: activate }
      : { text: removeBoth(dependency), action: texts().common.remove };
  });
  protected readonly sections = computed(() => {
    const offered = this.installs.offered.map((language) => ({
      ...language,
      checked: this.chosen().has(language.id),
    }));
    const featured = FEATURED.flatMap((id) => offered.filter((language) => language.id === id));
    const others = LANGUAGE_GROUPS.map((group) => ({
      id: group,
      name: texts().languages.groups[group],
      languages: offered.filter(
        (language) => language.group === group && !FEATURED.includes(language.id),
      ),
    })).filter((group) => group.languages.length);
    const first = LANGUAGE_GROUPS[0];
    return [
      { id: 'featured', name: texts().languages.groups[first], titled: this.expanded(), extra: false, joined: false, languages: featured },
      ...(this.expanded()
        ? others.map((group) => {
            const joined = group.id === first;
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
    this.question.set({ ids, adding: isAdded, chosen: next });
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
    const saved = await this.settingsStore.setLanguagesChosen();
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
