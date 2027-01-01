import { computed, inject, Injectable } from '@angular/core';

import { setIssueBoard } from '../issues/issue-board';
import { IssueBoard, PanelSide } from '../models';
import { setPanelWidth, togglePanel } from '../projects/workspace/panel-widths';
import {
  activateProject,
  setExpandedFolders,
  setProjectCollapsed,
  addProject,
  findProject,
  setRemoveProjectUnasked,
  setOpenWithoutGitUnasked,
} from '../projects/list/projects';
import { originalProject } from '../projects/worktrees/original-project';
import { joinWorktree, moveProject, openWorktree, removeProject } from '../projects/worktrees/worktrees';
import { ProjectAppearance, setProjectAppearance } from '../projects/list/project-appearance';
import { setProjectName } from '../projects/list/project-name';
import { setErrorCheck, stopAskingErrorCheck } from '../projects/list/error-check';
import { StoreState } from './store-state';

@Injectable({ providedIn: 'root' })
export class ProjectsStore {
  private readonly state = inject(StoreState);
  readonly hiddenPanels = computed(() => this.state.data().hiddenPanels ?? []);
  readonly removeProjectUnasked = computed(() => this.state.data().removeProjectUnasked === true);
  readonly openWithoutGitUnasked = computed(() => this.state.data().openWithoutGitUnasked === true);
  readonly panelWidths = computed(() => this.state.data().panelWidths);
  readonly projects = computed(() => this.state.data().projects);
  readonly activeProject = computed(() => {
    const path = this.state.data().activeProject;
    return path === null ? null : findProject(this.projects(), path);
  });
  readonly activeOriginal = computed(() => {
    const active = this.activeProject();
    return active && originalProject(this.projects(), active.path);
  });

  setExpandedFolders(project: string, folders: readonly string[]): Promise<boolean> {
    return this.state.commit((data) => setExpandedFolders(data, project, folders));
  }

  addProject(path: string): Promise<boolean> {
    return this.state.commit((data) => addProject(data, path));
  }

  openWorktree(original: string, path: string): Promise<boolean> {
    return this.state.commit((data) => openWorktree(data, original, path));
  }

  joinWorktree(original: string, path: string): Promise<boolean> {
    return this.state.commit((data) => joinWorktree(data, original, path));
  }

  setRemoveProjectUnasked(unasked: boolean): Promise<boolean> {
    return this.state.commit((data) => setRemoveProjectUnasked(data, unasked));
  }

  setOpenWithoutGitUnasked(unasked: boolean): Promise<boolean> {
    return this.state.commit((data) => setOpenWithoutGitUnasked(data, unasked));
  }

  removeProject(path: string): Promise<boolean> {
    return this.state.commit((data) => removeProject(data, path));
  }

  togglePanel(side: PanelSide): Promise<boolean> {
    return this.state.commit((data) => togglePanel(data, side));
  }

  moveProject(path: string, index: number): Promise<boolean> {
    return this.state.commit((data) => moveProject(data, path, index));
  }

  setProjectCollapsed(path: string, collapsed: boolean): Promise<boolean> {
    return this.state.commit((data) => setProjectCollapsed(data, path, collapsed));
  }

  setProjectName(path: string, name: string): Promise<boolean> {
    return this.state.commit((data) => setProjectName(data, path, name));
  }

  setProjectAppearance(path: string, changes: Partial<ProjectAppearance>): Promise<boolean> {
    return this.state.commit((data) => setProjectAppearance(data, path, changes));
  }

  setErrorCheck(path: string, checkErrors: boolean): Promise<boolean> {
    return this.state.commit((data) => setErrorCheck(data, path, checkErrors));
  }

  stopAskingErrorCheck(path: string): Promise<boolean> {
    return this.state.commit((data) => stopAskingErrorCheck(data, path));
  }

  setIssueBoard(path: string, board: IssueBoard | null): Promise<boolean> {
    return this.state.commit((data) => setIssueBoard(data, path, board));
  }

  activateProject(path: string): Promise<boolean> {
    return this.state.commit((data) => activateProject(data, path));
  }

  setPanelWidth(side: PanelSide, width: number): Promise<boolean> {
    return this.state.commit((data) => setPanelWidth(data, side, width));
  }
}
