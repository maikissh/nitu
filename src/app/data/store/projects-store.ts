import { computed } from '@angular/core';

import { setIssueBoard } from '../issues/issue-board';
import { IssueBoard, PanelSide } from '../models';
import { setPanelWidth, togglePanel } from '../projects/workspace/panel-widths';
import {
  activateProject,
  setExpandedFolders,
  setProjectCollapsed,
  moveProject,
  addProject,
  findProject,
  removeProject,
  setRemoveProjectUnasked,
  setOpenWithoutGitUnasked,
} from '../projects/list/projects';
import { ProjectAppearance, setProjectAppearance } from '../projects/list/project-appearance';
import { setProjectName } from '../projects/list/project-name';
import { setErrorCheck, stopAskingErrorCheck } from '../projects/list/error-check';
import { SettingsStore } from './settings-store';

export abstract class ProjectsStore extends SettingsStore {
  readonly hiddenPanels = computed(() => this.dataState().hiddenPanels ?? []);
  readonly removeProjectUnasked = computed(() => this.dataState().removeProjectUnasked === true);
  readonly openWithoutGitUnasked = computed(() => this.dataState().openWithoutGitUnasked === true);
  readonly panelWidths = computed(() => this.dataState().panelWidths);
  readonly projects = computed(() => this.dataState().projects);
  readonly activeProject = computed(() => {
    const path = this.dataState().activeProject;
    return path === null ? null : findProject(this.projects(), path);
  });

  setExpandedFolders(project: string, folders: readonly string[]): Promise<boolean> {
    return this.commit((data) => setExpandedFolders(data, project, folders));
  }

  addProject(path: string): Promise<boolean> {
    return this.commit((data) => addProject(data, path));
  }

  setRemoveProjectUnasked(unasked: boolean): Promise<boolean> {
    return this.commit((data) => setRemoveProjectUnasked(data, unasked));
  }

  setOpenWithoutGitUnasked(unasked: boolean): Promise<boolean> {
    return this.commit((data) => setOpenWithoutGitUnasked(data, unasked));
  }

  removeProject(path: string): Promise<boolean> {
    return this.commit((data) => removeProject(data, path));
  }

  togglePanel(side: PanelSide): Promise<boolean> {
    return this.commit((data) => togglePanel(data, side));
  }

  moveProject(path: string, index: number): Promise<boolean> {
    return this.commit((data) => moveProject(data, path, index));
  }

  setProjectCollapsed(path: string, collapsed: boolean): Promise<boolean> {
    return this.commit((data) => setProjectCollapsed(data, path, collapsed));
  }

  setProjectName(path: string, name: string): Promise<boolean> {
    return this.commit((data) => setProjectName(data, path, name));
  }

  setProjectAppearance(path: string, changes: Partial<ProjectAppearance>): Promise<boolean> {
    return this.commit((data) => setProjectAppearance(data, path, changes));
  }

  setErrorCheck(path: string, checkErrors: boolean): Promise<boolean> {
    return this.commit((data) => setErrorCheck(data, path, checkErrors));
  }

  stopAskingErrorCheck(path: string): Promise<boolean> {
    return this.commit((data) => stopAskingErrorCheck(data, path));
  }

  setIssueBoard(path: string, board: IssueBoard | null): Promise<boolean> {
    return this.commit((data) => setIssueBoard(data, path, board));
  }

  activateProject(path: string): Promise<boolean> {
    return this.commit((data) => activateProject(data, path));
  }

  setPanelWidth(side: PanelSide, width: number): Promise<boolean> {
    return this.commit((data) => setPanelWidth(data, side, width));
  }
}
