import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AlertSetting, Theme } from '../../../../data/models';
import { readAppName } from '../../../../data/settings/app-name';
import { readAppVersion } from '../../../../data/settings/app-version';
import { playAlertSound } from '../../../../data/terminals/agent-alerts';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { AgentSettingsList } from '../agent-settings-list/agent-settings-list';
import { ShortcutList } from '../../../../shared/shortcut-list/shortcut-list';

export type SettingsSection = 'appearance' | 'agents' | 'alerts' | 'shortcuts' | 'about';

const SECTIONS: readonly { id: SettingsSection; label: string }[] = [
  { id: 'appearance', label: 'Apariencia' },
  { id: 'agents', label: 'Agentes' },
  { id: 'alerts', label: 'Avisos' },
  { id: 'shortcuts', label: 'Atajos' },
  { id: 'about', label: 'Acerca de' },
];

const ALERT_OPTIONS: readonly { id: AlertSetting; label: string }[] = [
  { id: 'sound', label: 'Sonido' },
  { id: 'notification', label: 'Notificación del sistema' },
];

const THEME_OPTIONS: readonly { id: Theme; label: string }[] = [
  { id: 'dark', label: 'Oscuro' },
  { id: 'light', label: 'Claro' },
  { id: 'system', label: 'Sistema' },
];

@Component({
  selector: 'nt-settings-dialog',
  imports: [AgentSettingsList, Button, Dialog, Icon, ShortcutList],
  templateUrl: './settings-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsDialog {
  readonly initialSection = input<SettingsSection>('appearance');
  readonly closed = output<void>();

  private readonly store = inject(DataStore);

  protected readonly sections = SECTIONS;
  protected readonly themeOptions = THEME_OPTIONS;
  protected readonly alertOptions = ALERT_OPTIONS;
  protected readonly alerts = linkedSignal(() => this.store.alerts());
  protected readonly section = linkedSignal(() => this.initialSection());
  protected readonly theme = linkedSignal(() => this.store.theme());
  protected readonly zoom = computed(() => Math.round(this.store.zoom() * 100));
  protected readonly wheelZoom = linkedSignal(() => this.store.wheelZoom());
  protected readonly saveFailed = signal(false);
  protected readonly name = signal('');
  protected readonly version = signal('');

  constructor() {
    readAppName().then(
      (name) => this.name.set(name),
      () => this.name.set('No disponible'),
    );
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

  protected async chooseAlert(setting: AlertSetting, enabled: boolean): Promise<void> {
    this.alerts.set({ ...this.alerts(), [setting]: enabled });
    if (setting === 'sound' && enabled) {
      void playAlertSound();
    }
    const saved = await this.store.setAlert(setting, enabled);
    this.saveFailed.set(!saved);
    if (!saved) {
      this.alerts.set(this.store.alerts());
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
