import { errorCountAt, hasOnlyWarnings } from '../../../../data/files/language/type-errors';
import { Project, Zone } from '../../../../data/models';
import { editorTabId } from '../../logic/tabs/editor-panel-ids';
import { AgentStatus } from '../../../../data/terminals/agents/agent-status';
import { tabItems } from './editor-tabs-labels';

export interface ListedFacts {
  project: Project;
  zone: Zone;
  shell: string;
  typedAgents: Parameters<typeof tabItems>[2];
  statusOf: (key: string) => AgentStatus | null;
  hasDraft: (key: string) => boolean;
  marks: Parameters<typeof errorCountAt>[0];
}

export function listTabs({ project, zone, shell, typedAgents, statusOf, hasDraft, marks }: ListedFacts) {
  const items = new Map(tabItems(project.tabs, shell, typedAgents).map((item) => [item.key, item]));
  return zone.tabs.map((key, index) => {
    const item = items.get(key)!;
    const isFile = !item.terminal && !item.diff;
    return {
      ...item,
      id: editorTabId(zone.id, index),
      status: statusOf(key),
      active: key === zone.active,
      unsaved: isFile && hasDraft(key),
      failing: isFile && errorCountAt(marks, key) > 0,
      warned: isFile && hasOnlyWarnings(marks, key),
    };
  });
}
