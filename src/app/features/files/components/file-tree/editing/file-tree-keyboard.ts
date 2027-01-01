import { System } from '../../../../../data/models';
import { TreeCuts } from '../actions/file-tree-cuts';
import { treeClipboardAction, treeKeyAction } from '../actions/file-tree-keys';
import { folderFor } from '../drag/file-tree-drop';
import { Entry } from '../drag/file-tree-drag';
import { TreeRow } from '../rows/file-tree-rows';
import { TreeFailure } from './file-tree-failure';

export interface KeyboardTree {
  rows: () => TreeRow[];
  cursorIndex: () => number;
  root: () => string | null;
  fail: (failure: TreeFailure | null) => void;
  rename: (entry: Entry) => void;
  moveCursor: (id: string) => void;
  paste: (folder: string) => Promise<void>;
  choose: (path: string) => void;
  setExpanded: (path: string, expanded: boolean) => void;
  reveal: (index: number) => void;
}

export class TreeKeyboard {
  constructor(
    private readonly cuts: TreeCuts,
    private readonly system: System,
    private readonly tree: KeyboardTree,
  ) {}

  private onClipboardKey(event: KeyboardEvent): boolean {
    const action = treeClipboardAction(this.tree.rows(), this.tree.cursorIndex(), event, this.system);
    const row = this.tree.rows()[this.tree.cursorIndex()];
    const root = this.tree.root();
    if (!action || !row || root === null || (action === 'cancel' && !this.cuts.current())) {
      return false;
    }
    event.preventDefault();
    if (action === 'cancel') {
      this.cuts.set(null);
    } else if (action === 'cut') {
      this.tree.fail(null);
      this.cuts.set({ path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    } else {
      const folder = folderFor(root, row);
      if (folder !== null && !event.repeat) {
        void this.tree.paste(folder);
      }
    }
    return true;
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.target === event.currentTarget && this.onClipboardKey(event)) {
      return;
    }
    if (event.target !== event.currentTarget || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const action = treeKeyAction(this.tree.rows(), this.tree.cursorIndex(), event.key);
    if (!action) {
      return;
    }
    event.preventDefault();
    const row = this.tree.rows()[action.index];
    this.tree.moveCursor(row.id);
    if (action.kind === 'rename') {
      this.tree.fail(null);
      this.tree.rename({ path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    } else if (action.kind === 'open') {
      this.tree.choose(row.id);
    } else if (action.kind !== 'move') {
      this.tree.setExpanded(row.id, action.kind === 'expand');
    }
    this.tree.reveal(action.index);
  }
}
