import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { LanguageId } from '../../../../data/models';
import {
  LANGUAGE_GROUPS,
  activationFor,
  formatDependency,
  removalFor,
} from '../../../../data/settings/languages/languages';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { LANGUAGE_CATALOG, LanguageInstalls, LanguageRow } from '../../logic/language-installs';
import { LanguageQuestion } from '../language-question/language-question';

interface Question {
  ids: readonly LanguageId[];
  adding: boolean;
  confirm: () => void;
}

@Component({
  selector: 'nt-language-settings-list',
  imports: [Button, Icon, LanguageQuestion],
  templateUrl: './language-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class LanguageSettingsList {
  private readonly settingsStore = inject(SettingsStore);
  private readonly catalog = inject(LANGUAGE_CATALOG);
  protected readonly installs = inject(LanguageInstalls);

  protected readonly texts = texts;
  protected readonly askErrorCheck = this.settingsStore.askErrorCheck;
  protected readonly saveFailed = signal(false);
  protected readonly question = signal<Question | null>(null);
  protected readonly statusNames = computed<Record<LanguageRow['status'], string>>(() => ({
    unknown: texts().common.checking,
    ...texts().languages.statuses,
  }));
  protected readonly asked = computed(() => {
    const question = this.question();
    if (!question) {
      return null;
    }
    const { activate, activateToo, uninstall, uninstallBoth } = texts().languages;
    const dependency = formatDependency(question.ids, this.catalog);
    return question.adding
      ? { text: activateToo(dependency), action: activate }
      : { text: uninstallBoth(dependency), action: uninstall };
  });
  protected readonly groups = computed(() =>
    LANGUAGE_GROUPS.map((group) => ({
      id: group,
      name: texts().languages.groups[group],
      rows: this.installs.rows().filter((row) => row.group === group),
    })).filter((group) => group.rows.length),
  );

  protected async chooseAsking(check: HTMLInputElement): Promise<void> {
    const saved = await this.settingsStore.setAskErrorCheck(check.checked);
    this.saveFailed.set(!saved);
    check.checked = this.askErrorCheck();
  }

  protected install(id: LanguageId): void {
    const ids = activationFor(id, this.installs.installed(), this.catalog);
    this.confirmed(ids, true, () => void this.installs.install(ids));
  }

  protected uninstall(id: LanguageId): void {
    const ids = removalFor(id, this.installs.installed(), this.catalog);
    this.confirmed(ids, false, () => void this.installs.uninstall(ids));
  }

  protected answer(): void {
    const question = this.question();
    this.question.set(null);
    question?.confirm();
  }

  private confirmed(ids: LanguageId[], adding: boolean, confirm: () => void): void {
    if (ids.length === 1) {
      this.question.set(null);
      confirm();
    } else {
      this.question.set({ ids, adding, confirm });
    }
  }
}
