import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { Theme } from '../../../../data/models';
import { readAppVersion } from '../../../../data/settings/app-version';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { ShortcutList } from '../../../../shared/shortcut-list/shortcut-list';

type SettingsSection = 'appearance' | 'shortcuts' | 'about';

const SECTIONS: readonly { id: SettingsSection; label: string }[] = [
  { id: 'appearance', label: 'Apariencia' },
  { id: 'shortcuts', label: 'Atajos' },
  { id: 'about', label: 'Acerca de' },
];

const THEME_OPTIONS: readonly { id: Theme; label: string }[] = [
  { id: 'dark', label: 'Oscuro' },
  { id: 'light', label: 'Claro' },
  { id: 'system', label: 'Sistema' },
];

@Component({
  selector: 'nt-settings-dialog',
  imports: [Button, Dialog, Icon, ShortcutList],
  templateUrl: './settings-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsDialog {
  readonly closed = output<void>();

  private readonly store = inject(DataStore);

  protected readonly sections = SECTIONS;
  protected readonly themeOptions = THEME_OPTIONS;
  protected readonly section = signal<SettingsSection>('appearance');
  protected readonly theme = linkedSignal(() => this.store.theme());
  protected readonly zoom = computed(() => Math.round(this.store.zoom() * 100));
  protected readonly wheelZoom = linkedSignal(() => this.store.wheelZoom());
  protected readonly saveFailed = signal(false);
  protected readonly version = signal('');

  constructor() {
    readAppVersion().then(
      (version) => this.version.set(version),
      () => this.version.set('No disponible'),
    );
  }

  protected async chooseWheelZoom(enabled: boolean): Promise<void> {
    this.wheelZoom.set(enabled);
    const saved = await this.store.setWheelZoom(enabled);
    this.saveFailed.set(!saved);
    if (!saved) {
      this.wheelZoom.set(this.store.wheelZoom());
    }
  }

  protected async chooseTheme(theme: Theme): Promise<void> {
    this.theme.set(theme);
    const saved = await this.store.setTheme(theme);
    this.saveFailed.set(!saved);
    if (!saved) {
      this.theme.set(this.store.theme());
    }
  }
}
