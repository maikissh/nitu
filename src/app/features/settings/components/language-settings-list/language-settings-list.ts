import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { LanguageId } from '../../../../data/models';
import {
  LANGUAGE_GROUPS,
  activationFor,
  formatDependency,
  removalFor,
} from '../../../../data/settings/languages/languages';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { LANGUAGE_CATALOG, LanguageInstalls, LanguageRow } from '../../logic/language-installs';
import { LanguageQuestion } from '../language-question/language-question';

interface Question {
  text: string;
  action: string;
  confirm: () => void;
}

const STATUS_NAMES: Record<LanguageRow['status'], string> = {
  unknown: 'Comprobando…',
  missing: 'Sin instalar',
  installing: 'Instalando…',
  installed: 'Instalado',
};

@Component({
  selector: 'nt-language-settings-list',
  imports: [Button, Icon, LanguageQuestion],
  templateUrl: './language-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class LanguageSettingsList {
  private readonly store = inject(DataStore);
  private readonly catalog = inject(LANGUAGE_CATALOG);
  protected readonly installs = inject(LanguageInstalls);

  protected readonly statusNames = STATUS_NAMES;
  protected readonly askErrorCheck = this.store.askErrorCheck;
  protected readonly saveFailed = signal(false);
  protected readonly question = signal<Question | null>(null);
  protected readonly groups = computed(() =>
    LANGUAGE_GROUPS.map((group) => ({
      ...group,
      rows: this.installs.rows().filter((row) => row.group === group.id),
    })).filter((group) => group.rows.length),
  );

  protected async chooseAsking(check: HTMLInputElement): Promise<void> {
    const saved = await this.store.setAskErrorCheck(check.checked);
    this.saveFailed.set(!saved);
    check.checked = this.askErrorCheck();
  }

  protected install(id: LanguageId): void {
    const ids = activationFor(id, this.installs.installed(), this.catalog);
    this.confirmed(ids, '¿Activarlo también?', 'Activar', () => void this.installs.install(ids));
  }

  protected uninstall(id: LanguageId): void {
    const ids = removalFor(id, this.installs.installed(), this.catalog);
    this.confirmed(ids, '¿Desinstalar los dos?', 'Desinstalar', () => void this.installs.uninstall(ids));
  }

  protected answer(): void {
    const question = this.question();
    this.question.set(null);
    question?.confirm();
  }

  private confirmed(ids: LanguageId[], ask: string, action: string, confirm: () => void): void {
    if (ids.length === 1) {
      this.question.set(null);
      confirm();
    } else {
      this.question.set({ text: `${formatDependency(ids, this.catalog)} ${ask}`, action, confirm });
    }
  }
}
