import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import {
  UsageWindow,
  formatDuration,
  isNewReading,
  readClaudeUsage,
  usagePercent,
} from '../../../../data/terminals/agents/claude-usage';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

const READ_EVERY_MS = 10_000;

@Component({
  selector: 'nt-agent-usage',
  imports: [Button, Icon],
  templateUrl: './agent-usage.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'agent-usage' },
})
export class AgentUsage {
  private readonly settingsStore = inject(SettingsStore);
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly now = signal(Date.now());

  protected readonly texts = texts;
  protected readonly shown = computed(() => !this.settingsStore.agentSettings().claude?.hidden);
  protected readonly remaining = this.terminalsStore.usageRemaining;
  protected readonly windows = computed(() => {
    const usage = this.terminalsStore.claudeUsage();
    const { fiveHours, week } = texts().terminals.usage;
    return usage
      ? [
          this.describe(fiveHours, usage.fiveHour),
          this.describe(week, usage.sevenDay),
        ].filter((window) => window !== null)
      : [];
  });
  protected readonly age = computed(() => {
    const usage = this.terminalsStore.claudeUsage();
    if (!usage) {
      return null;
    }
    const passed = this.now() - usage.at;
    const { justNow, ago } = texts().terminals.usage;
    return passed < 60_000 ? justNow : ago(formatDuration(passed));
  });

  constructor() {
    void this.read();
    const timer = setInterval(() => void this.read(), READ_EVERY_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected show(remaining: boolean): void {
    void this.terminalsStore.setUsageRemaining(remaining);
  }

  private async read(): Promise<void> {
    this.now.set(Date.now());
    const usage = await readClaudeUsage().catch(() => null);
    if (usage && isNewReading(this.terminalsStore.claudeUsage(), usage)) {
      await this.terminalsStore.setClaudeUsage(usage);
    }
  }

  private describe(label: string, window: UsageWindow | null) {
    if (!window) {
      return null;
    }
    const left = window.resetsAt * 1000 - this.now();
    return {
      label,
      percent: usagePercent(window, this.remaining(), this.now()),
      reset: left > 0 ? formatDuration(left) : texts().terminals.usage.restarted,
    };
  }
}
