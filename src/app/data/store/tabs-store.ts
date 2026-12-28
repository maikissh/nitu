import { computed } from '@angular/core';

import { setFileInCode } from '../files/contents/code-files';
import { SplitDirection } from '../models';
import {
  activateTab,
  activateTabNumber,
  activateZone,
  closeTab,
  moveTabToZone,
  openDiffTab,
  openTab,
  openTabBehind,
  renameTerminalTab,
  resizeZoneBorder,
  setClosePinnedUnasked,
  setTabPinned,
  setTerminalFolder,
  splitWithTab,
  splitWithTerminal,
} from '../projects/workspace/tabs';
import { ProjectsStore } from './projects-store';

export abstract class TabsStore extends ProjectsStore {
  readonly codeFiles = computed(() => this.dataState().codeFiles ?? []);

  readonly closePinnedUnasked = computed(() => this.dataState().closePinnedUnasked === true);

  renameTab(project: string, id: string, name: string): Promise<boolean> {
    return this.commit((data) => renameTerminalTab(data, project, id, name));
  }

  setTabPinned(project: string, id: string, pinned: boolean): Promise<boolean> {
    return this.commit((data) => setTabPinned(data, project, id, pinned));
  }

  setClosePinnedUnasked(unasked: boolean): Promise<boolean> {
    return this.commit((data) => setClosePinnedUnasked(data, unasked));
  }

  openTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => openTab(data, project, path));
  }

  openDiffTab(project: string, path: string, previousPath: string | null): Promise<boolean> {
    return this.commit((data) => openDiffTab(data, project, path, previousPath));
  }

  openTabBehind(project: string, path: string): Promise<boolean> {
    return this.commit((data) => openTabBehind(data, project, path));
  }

  isNewFile(path: string): boolean {
    return this.dataState().newFiles?.includes(path) ?? false;
  }

  markNewFile(path: string): Promise<boolean> {
    return this.commit((data) => ({ ...data, newFiles: [...(data.newFiles ?? []), path] }));
  }

  forgetNewFile(path: string): Promise<boolean> {
    return this.commit((data) => ({
      ...data,
      newFiles: data.newFiles?.filter((other) => other !== path),
    }));
  }

  setFileInCode(path: string, inCode: boolean): Promise<boolean> {
    return this.commit((data) => setFileInCode(data, path, inCode));
  }

  setTerminalFolder(project: string, id: string, cwd: string): Promise<boolean> {
    return this.commit((data) => setTerminalFolder(data, project, id, cwd));
  }

  closeTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => closeTab(data, project, path));
  }

  activateTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => activateTab(data, project, path));
  }

  activateTabNumber(project: string, number: number): Promise<boolean> {
    return this.commit((data) => activateTabNumber(data, project, number));
  }

  activateZone(project: string, zone: string): Promise<boolean> {
    return this.commit((data) => activateZone(data, project, zone));
  }

  splitWithTerminal(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    id: string,
  ): Promise<boolean> {
    return this.commit((data) => splitWithTerminal(data, project, zone, direction, newZone, id));
  }

  splitWithTab(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    key: string,
  ): Promise<boolean> {
    return this.commit((data) => splitWithTab(data, project, zone, direction, newZone, key));
  }

  moveTab(project: string, key: string, zone: string, index: number): Promise<boolean> {
    return this.commit((data) => moveTabToZone(data, project, key, zone, index));
  }

  resizeZoneBorder(project: string, path: string, size: number): Promise<boolean> {
    return this.commit((data) => resizeZoneBorder(data, project, path, size));
  }
}
