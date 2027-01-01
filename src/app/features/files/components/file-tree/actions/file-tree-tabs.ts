import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { fileTabs } from '../../../../../data/projects/workspace/tabs';
import { isPathInside, isSamePath } from '../../../../../data/values/paths/file-paths';

export function hasUnsavedUnder(projects: ProjectsStore, drafts: DraftsStore, path: string): boolean {
  const project = projects.activeProject()?.path;
  return !!project && tabsUnder(projects, path).some((tab) => drafts.hasDraft(project, tab));
}

export async function closeTabsUnder(projects: ProjectsStore, tabs: TabsStore, path: string): Promise<void> {
  const project = projects.activeProject()?.path;
  for (const tab of project ? tabsUnder(projects, path) : []) {
    await tabs.closeTab(project!, tab);
  }
}

function tabsUnder(projects: ProjectsStore, path: string): string[] {
  const project = projects.activeProject();
  const tabs = project ? fileTabs(project) : [];
  return tabs.filter((tab) => isSamePath(tab, path) || isPathInside(tab, path));
}
