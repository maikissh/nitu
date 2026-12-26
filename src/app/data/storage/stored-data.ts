import { AppData, PanelWidths, Project } from '../models';
import { DEFAULT_PANEL_WIDTH, isPanelWidth } from '../projects/panel-widths';
import {
  addProject,
  findProject,
  setExpandedFolders,
  setProjectCollapsed,
} from '../projects/projects';
import { activateTab, openTab } from '../projects/tabs';
import { isTheme } from '../settings/theme';
import { isZoom } from '../settings/zoom';
import { DATA_VERSION, createInitialData } from './initial-data';

export function parseStoredData(stored: unknown): AppData | null {
  if (!isRecord(stored) || stored['version'] !== DATA_VERSION) {
    return null;
  }
  const theme = stored['theme'];
  const initial = createInitialData();
  const data = parseProjects(stored['projects'], {
    ...initial,
    theme: isTheme(theme) ? theme : initial.theme,
    panelWidths: parsePanelWidths(stored['panelWidths']),
  });
  const storedHidden = stored['hiddenPanels'];
  const hidden = (['projects', 'files'] as const).filter(
    (side) => Array.isArray(storedHidden) && storedHidden.includes(side),
  );
  const panels = hidden.length ? { hiddenPanels: hidden } : {};
  const zoom = isZoom(stored['zoom']) ? { zoom: stored['zoom'] } : {};
  const wheel = stored['wheelZoom'] === true ? { wheelZoom: true } : {};
  return { ...data, ...panels, ...zoom, ...wheel, activeProject: parseActiveProject(stored['activeProject'], data.projects) };
}

export function isEveryTabRead(stored: unknown, data: AppData): boolean {
  const projects = isRecord(stored) ? stored['projects'] : null;
  return (
    Array.isArray(projects) &&
    projects.length === data.projects.length &&
    projects.every((project, index) => {
      const tabs = isRecord(project) ? project['tabs'] : null;
      return Array.isArray(tabs) && tabs.length === data.projects[index].tabs.length;
    })
  );
}

function parsePanelWidths(stored: unknown): PanelWidths {
  const widths = isRecord(stored) ? stored : {};
  const parse = (width: unknown) => (isPanelWidth(width) ? width : DEFAULT_PANEL_WIDTH);
  return { projects: parse(widths['projects']), files: parse(widths['files']) };
}

function parseProjects(stored: unknown, initial: AppData): AppData {
  return (Array.isArray(stored) ? stored : []).reduce<AppData>(parseProject, initial);
}

function parseProject(data: AppData, stored: unknown): AppData {
  if (!isRecord(stored)) {
    return data;
  }
  const { path, collapsed, expanded, tabs, activeTab } = stored;
  if (typeof path !== 'string' || findProject(data.projects, path)) {
    return data;
  }
  const added = addProject(data, path);
  if (!added) {
    return data;
  }
  const shown = collapsed === true ? (setProjectCollapsed(added, path, true) ?? added) : added;
  const folders = Array.isArray(expanded) ? expanded.filter((folder) => typeof folder === 'string') : [];
  const opened = folders.length ? (setExpandedFolders(shown, path, folders) ?? shown) : shown;
  return parseTabs(opened, path, tabs, activeTab);
}

function parseTabs(data: AppData, project: string, tabs: unknown, activeTab: unknown): AppData {
  const paths = (Array.isArray(tabs) ? tabs : []).filter((tab) => typeof tab === 'string');
  const opened = paths.reduce((result, tab) => openTab(result, project, tab) ?? result, data);
  const active = typeof activeTab === 'string' ? activateTab(opened, project, activeTab) : null;
  const first = findProject(opened.projects, project)?.tabs[0];
  return active ?? (first ? activateTab(opened, project, first) : null) ?? opened;
}

function parseActiveProject(stored: unknown, projects: Project[]): string | null {
  const active = typeof stored === 'string' ? findProject(projects, stored) : null;
  return (active ?? projects[0])?.path ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
