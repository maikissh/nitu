import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { AlertSettings, AlertSoundChoice } from '../../../../data/models';
import { ALERT_VOLUME_STEP } from '../../../../data/settings/alerts/alert-settings';
import { playAlertSound } from '../../../../data/terminals/alerts/agent-alerts';
import { ALERT_SOUND_CHOICES } from '../../../../data/terminals/alerts/alert-sounds';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { Select } from '../../../../shared/select/select';
import { texts } from '../../../../texts/texts';
import { SettingsDraft } from '../../logic/settings-draft';

const CASES = [
  { id: 'done', sound: 'doneSound', notification: 'doneNotification' },
  { id: 'asking', sound: 'askingSound', notification: 'askingNotification' },
] as const;

@Component({
  selector: 'nt-alert-settings-list',
  imports: [Button, Icon, Select],
  templateUrl: './alert-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class AlertSettingsList {
  private readonly settingsStore = inject(SettingsStore);
  private readonly draft = inject(SettingsDraft);

  protected readonly texts = texts;
  protected readonly cases = computed(() =>
    CASES.map((row) => ({ ...row, label: texts().settings.alerts.cases[row.id] })),
  );
  protected readonly sounds = computed(() =>
    ALERT_SOUND_CHOICES.map((id) => ({ value: id, label: texts().settings.alerts.soundNames[id] })),
  );
  protected readonly volumeStep = ALERT_VOLUME_STEP;
  protected readonly alerts = computed(() => {
    const stored = this.settingsStore.alerts();
    const keys = Object.keys(stored) as (keyof AlertSettings)[];
    return Object.fromEntries(
      keys.map((key) => [key, this.draft.read(`alerts.${key}`, stored[key])]),
    ) as unknown as AlertSettings;
  });
  protected readonly volume = linkedSignal(() => this.alerts().volume);
  protected readonly soundRows = computed(() =>
    this.alerts().sameSound ? [{ ...CASES[0], label: texts().settings.alerts.sound }] : this.cases(),
  );

  protected play(sound: AlertSoundChoice): void {
    void playAlertSound(sound, this.alerts().volume);
  }

  protected chooseSound(enabled: boolean): void {
    this.stage('sound', enabled);
    if (enabled) {
      this.playSample();
    }
  }

  protected chooseVolume(value: string): void {
    this.stage('volume', Number(value));
    this.playSample();
  }

  protected chooseCaseSound(key: 'doneSound' | 'askingSound', value: string): void {
    const sound = value as AlertSoundChoice;
    this.stage(key, sound);
    this.play(sound);
  }

  protected stage<K extends keyof AlertSettings>(key: K, value: AlertSettings[K]): void {
    this.draft.stage(`alerts.${key}`, value, this.settingsStore.alerts()[key], () =>
      this.settingsStore.setAlerts({ [key]: value }),
    );
  }

  private playSample(): void {
    const { doneSound, askingSound, sameSound } = this.alerts();
    this.play(doneSound === 'none' && !sameSound ? askingSound : doneSound);
  }
}
