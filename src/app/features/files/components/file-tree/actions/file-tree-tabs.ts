import { DataStore } from '../../../../../data/data-store';
import { fileTabs } from '../../../../../data/projects/workspace/tabs';
import { isPathInside, isSamePath } from '../../../../../data/values/paths/file-paths';

export function hasUnsavedUnder(store: DataStore, path: string): boolean {
  const project = store.activeProject()?.path;
  return !!project && tabsUnder(store, path).some((tab) => store.hasDraft(project, tab));
}

export async function closeTabsUnder(store: DataStore, path: string): Promise<void> {
  const project = store.activeProject()?.path;
  for (const tab of project ? tabsUnder(store, path) : []) {
    await store.closeTab(project!, tab);
  }
}

function tabsUnder(store: DataStore, path: string): string[] {
  const project = store.activeProject();
  const tabs = project ? fileTabs(project) : [];
  return tabs.filter((tab) => isSamePath(tab, path) || isPathInside(tab, path));
}
