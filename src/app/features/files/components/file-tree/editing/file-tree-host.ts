import { TreeFailure } from './file-tree-failure';

export interface TreeHost {
  root: () => string | null;
  fail: (failure: TreeFailure | null) => void;
  show: (path: string) => Promise<void>;
  unfold: (path: string) => Promise<void>;
  open: (path: string) => Promise<void>;
  refresh: () => Promise<void>;
  follow: () => void;
  focus: () => void;
}
