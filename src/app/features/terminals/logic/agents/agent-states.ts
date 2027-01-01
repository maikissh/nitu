import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { AgentId } from '../../../../data/models';
import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { visibleTabs } from '../../../../data/projects/workspace/zones';
import { alertNotifies, alertSoundFor } from '../../../../data/settings/alerts/alert-settings';
import {
  AlertKind,
  SentAlert,
  alertFor,
  formatAlert,
  isRepeatedAlert,
  playAlertSound,
  showSystemNotification,
} from '../../../../data/terminals/alerts/agent-alerts';
import {
  AgentActivity,
  AgentStatus,
  NO_ACTIVITY,
  isEndedStatus,
  mostUrgentStatus,
} from '../../../../data/terminals/agents/agent-status';
import { findAgent } from '../../../../data/terminals/agents/agents';
import { gitBranch } from '../../../../data/projects/folders/project-folders';
import { findProject } from '../../../../data/projects/list/projects';
import { projectName } from '../../../../data/projects/list/project-name';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { originalProject } from '../../../../data/projects/worktrees/original-project';

interface TabActivity {
  project: string;
  activity: AgentActivity;
  alerted: SentAlert | null;
}

@Injectable({ providedIn: 'root' })
export class AgentStates {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly tabs = signal<ReadonlyMap<string, TabActivity>>(new Map());
  private readonly focused = signal(document.hasFocus());

  private readonly byProject = computed(() => {
    const statuses = new Map<string, (AgentStatus | null)[]>();
    for (const { project, activity } of this.tabs().values()) {
      statuses.set(project, [...(statuses.get(project) ?? []), activity.status]);
    }
    return new Map([...statuses].map(([project, all]) => [project, mostUrgentStatus(all)]));
  });

  constructor() {
    const update = () => this.focused.set(document.hasFocus());
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('focus', update);
      window.removeEventListener('blur', update);
    });
    effect(() => {
      const focused = this.focused();
      const project = this.projectsStore.activeProject();
      if (focused && project) {
        const ids = visibleTabs(project);
        untracked(() => ids.forEach((id) => this.acknowledge(id)));
      }
    });
  }

  statusOf(id: string): AgentStatus | null {
    return this.tabs().get(id)?.activity.status ?? null;
  }

  isWaitingForAnswer(id: string): boolean {
    const activity = this.tabs().get(id)?.activity;
    return !!activity && (activity.blocked || activity.status === 'asking');
  }

  statusIn(project: string): AgentStatus | null {
    return this.byProject().get(project) ?? null;
  }

  update(
    project: string,
    id: string,
    agent: AgentId,
    change: (activity: AgentActivity) => AgentActivity,
  ): void {
    if (!findTerminal(this.projectsStore.projects(), project, id)) {
      return;
    }
    const tab = this.tabs().get(id) ?? { project, activity: NO_ACTIVITY, alerted: null };
    const activity = change(tab.activity);
    if (activity === tab.activity) {
      return;
    }
    const seen = this.isSeen(project, id);
    const kind = alertFor(tab.activity.status, activity.status, seen);
    const alerted = kind ? this.alert(project, id, agent, tab.alerted, kind) : tab.alerted;
    const shown = seen && isEndedStatus(activity.status) ? { ...activity, status: null } : activity;
    this.set(id, { project, activity: shown, alerted });
  }

  forget(id: string): void {
    if (this.tabs().has(id)) {
      this.tabs.update((tabs) => new Map([...tabs].filter(([other]) => other !== id)));
    }
  }

  private acknowledge(id: string): void {
    const tab = this.tabs().get(id);
    if (tab && isEndedStatus(tab.activity.status) && document.hasFocus()) {
      this.set(id, { ...tab, activity: { ...tab.activity, status: null } });
    }
  }

  private set(id: string, tab: TabActivity): void {
    this.tabs.update((tabs) => new Map(tabs).set(id, tab));
  }

  private isSeen(project: string, id: string): boolean {
    const active = this.projectsStore.activeProject();
    return document.hasFocus() && !!active && isSamePath(active.path, project) && visibleTabs(active).includes(id);
  }

  private alert(
    project: string,
    id: string,
    agent: AgentId,
    last: SentAlert | null,
    kind: AlertKind,
  ): SentAlert | null {
    const next = { kind, at: Date.now() };
    if (isRepeatedAlert(last, next)) {
      return last;
    }
    const alerts = this.settingsStore.alerts();
    const original = originalProject(this.projectsStore.projects(), project);
    const inWorktree = findProject(this.projectsStore.projects(), project)?.worktreeOf !== undefined;
    void playAlertSound(alertSoundFor(alerts, kind), alerts.volume).then(async (played) => {
      if (alertNotifies(alerts, kind)) {
        const branch = inWorktree ? await gitBranch(project).catch(() => null) : null;
        const name = projectName(original?.path ?? project, original);
        showSystemNotification(formatAlert(findAgent(agent)!.name, name, kind, branch), !played);
      }
    });
    return next;
  }
}
