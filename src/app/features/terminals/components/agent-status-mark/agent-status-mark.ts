import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { AgentStatus } from '../../../../data/terminals/agents/agent-status';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

const ICONS: Record<AgentStatus, IconName> = {
  working: 'loader',
  asking: 'message-question',
  done: 'circle-check',
  failed: 'circle-alert',
};

@Component({
  selector: 'nt-agent-status-mark',
  imports: [Icon],
  templateUrl: './agent-status-mark.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'agent-status-mark',
    '[class.agent-status-mark--working]': "status() === 'working'",
    '[class.agent-status-mark--asking]': "status() === 'asking'",
    '[class.agent-status-mark--done]': "status() === 'done'",
    '[class.agent-status-mark--failed]': "status() === 'failed'",
    '[title]': 'mark().label',
  },
})
export class AgentStatusMark {
  readonly status = input.required<AgentStatus>();

  protected readonly mark = computed(() => {
    const status = this.status();
    const { cases } = texts().settings.alerts;
    const labels = { ...texts().terminals.status, asking: cases.asking, done: cases.done };
    return { icon: ICONS[status], label: labels[status] };
  });
}
