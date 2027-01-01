import { computed, inject, Injectable } from '@angular/core';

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
import { StoreState } from './store-state';

@Injectable({ providedIn: 'root' })
export class TabsStore {
  private readonly state = inject(StoreState);
  readonly codeFiles = computed(() => this.state.data().codeFiles ?? []);

  readonly closePinnedUnasked = computed(() => this.state.data().closePinnedUnasked === true);

  renameTab(project: string, id: string, name: string): Promise<boolean> {
    return this.state.commit((data) => renameTerminalTab(data, project, id, name));
  }

  setTabPinned(project: string, id: string, pinned: boolean): Promise<boolean> {
    return this.state.commit((data) => setTabPinned(data, project, id, pinned));
  }

  setClosePinnedUnasked(unasked: boolean): Promise<boolean> {
    return this.state.commit((data) => setClosePinnedUnasked(data, unasked));
  }

  openTab(project: string, path: string): Promise<boolean> {
    return this.state.commit((data) => openTab(data, project, path));
  }

  openDiffTab(project: string, path: string, previousPath: string | null): Promise<boolean> {
    return this.state.commit((data) => openDiffTab(data, project, path, previousPath));
  }

  openTabBehind(project: string, path: string): Promise<boolean> {
    return this.state.commit((data) => openTabBehind(data, project, path));
  }

  isNewFile(path: string): boolean {
    return this.state.data().newFiles?.includes(path) ?? false;
  }

  markNewFile(path: string): Promise<boolean> {
    return this.state.commit((data) => ({ ...data, newFiles: [...(data.newFiles ?? []), path] }));
  }

  forgetNewFile(path: string): Promise<boolean> {
    return this.state.commit((data) => ({
      ...data,
      newFiles: data.newFiles?.filter((other) => other !== path),
    }));
  }

  setFileInCode(path: string, inCode: boolean): Promise<boolean> {
    return this.state.commit((data) => setFileInCode(data, path, inCode));
  }

  setTerminalFolder(project: string, id: string, cwd: string): Promise<boolean> {
    return this.state.commit((data) => setTerminalFolder(data, project, id, cwd));
  }

  closeTab(project: string, path: string): Promise<boolean> {
    return this.state.commit((data) => closeTab(data, project, path));
  }

  activateTab(project: string, path: string): Promise<boolean> {
    return this.state.commit((data) => activateTab(data, project, path));
  }

  activateTabNumber(project: string, number: number): Promise<boolean> {
    return this.state.commit((data) => activateTabNumber(data, project, number));
  }

  activateZone(project: string, zone: string): Promise<boolean> {
    return this.state.commit((data) => activateZone(data, project, zone));
  }

  splitWithTerminal(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    id: string,
  ): Promise<boolean> {
    return this.state.commit((data) => splitWithTerminal(data, project, zone, direction, newZone, id));
  }

  splitWithTab(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    key: string,
  ): Promise<boolean> {
    return this.state.commit((data) => splitWithTab(data, project, zone, direction, newZone, key));
  }

  moveTab(project: string, key: string, zone: string, index: number): Promise<boolean> {
    return this.state.commit((data) => moveTabToZone(data, project, key, zone, index));
  }

  resizeZoneBorder(project: string, path: string, size: number): Promise<boolean> {
    return this.state.commit((data) => resizeZoneBorder(data, project, path, size));
  }
}
