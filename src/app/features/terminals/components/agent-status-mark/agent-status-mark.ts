import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { AgentStatus } from '../../../../data/terminals/agents/agent-status';
import { Icon, IconName } from '../../../../shared/icon/icon';

const MARKS: Record<AgentStatus, { icon: IconName; label: string }> = {
  working: { icon: 'loader', label: 'Trabajando' },
  asking: { icon: 'message-question', label: 'Tiene una pregunta' },
  done: { icon: 'circle-check', label: 'Ha terminado' },
  failed: { icon: 'circle-alert', label: 'Ha fallado' },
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

  protected readonly mark = computed(() => MARKS[this.status()]);
}
