import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { duplicateEntry, trashEntry } from '../../../../../data/files/actions/file-actions';
import { isAtOrInside } from '../../../../../data/projects/folders/moved-paths';
import { isSamePath, parentFolder } from '../../../../../data/values/paths/file-paths';
import { texts } from '../../../../../texts/texts';
import { FileMoving } from '../../../logic/file-moving';
import { TreeCuts } from '../actions/file-tree-cuts';
import { runEntryAction } from '../actions/file-tree-entry-actions';
import { Entry } from '../drag/file-tree-drag';
import { closeTabsUnder, hasUnsavedUnder } from '../actions/file-tree-tabs';
import { TreeHost } from './file-tree-host';

export interface TreeStores {
  projects: ProjectsStore;
  drafts: DraftsStore;
  tabs: TabsStore;
}

export class TreeOperations {
  constructor(
    private readonly stores: TreeStores,
    private readonly moving: FileMoving,
    private readonly cuts: TreeCuts,
    private readonly host: TreeHost,
  ) {}

  canChange(entry: Entry): boolean {
    const unsaved = hasUnsavedUnder(this.stores.projects, this.stores.drafts, entry.path);
    if (unsaved) {
      this.host.fail({ kind: 'unsaved' });
    }
    return !unsaved;
  }

  async paste(folder: string): Promise<void> {
    const cut = this.cuts.current();
    if (!cut) {
      return;
    }
    if (isSamePath(folder, parentFolder(cut.path))) {
      this.cuts.set(null);
    } else if (await this.moveTo(cut, folder)) {
      this.cuts.set(null);
    }
  }

  async moveTo(source: Entry, folder: string): Promise<boolean> {
    const project = this.host.root();
    if (project === null) {
      return false;
    }
    this.host.fail(null);
    const moved = await this.moving.move(project, source.path, folder);
    if (moved === null) {
      return false;
    }
    this.host.follow();
    await this.host.show(moved);
    return true;
  }

  async delete(entry: Entry): Promise<void> {
    try {
      await trashEntry(entry.path);
      const cut = this.cuts.current();
      if (cut && isAtOrInside(cut.path, entry.path)) {
        this.cuts.set(null);
      }
      await closeTabsUnder(this.stores.projects, this.stores.tabs, entry.path);
    } catch (error) {
      this.host.fail({ kind: 'error', error });
    }
    await this.host.refresh();
  }

  async run(action: string, entry: Entry): Promise<void> {
    const root = this.stores.projects.activeProject()?.path ?? '';
    try {
      if (action === 'open') {
        await this.host.open(entry.path);
      } else if (action === 'duplicate') {
        await this.duplicate(entry.path);
      } else {
        await runEntryAction(action, entry.path, root);
      }
    } catch (error) {
      this.host.fail({ kind: 'error', error });
    }
  }

  private async duplicate(source: string): Promise<void> {
    const { path, missingLinks } = await duplicateEntry(source, texts().files.copyWord);
    await this.host.show(path);
    if (missingLinks.length > 0) {
      this.host.fail({ kind: 'links', names: missingLinks });
    }
  }
}
