import { ListedChange } from '../../../../data/models';

export interface RemovalReading {
  kind: 'delete' | 'forget' | 'locked';
  root: string;
  branch: string | null;
  lock: string | null;
  changes: readonly string[];
  submodules: boolean;
  drafts: boolean;
  terminals: boolean;
}

export function changeKeys(changes: readonly ListedChange[]): string[] {
  return changes.map(({ kind, path }) => `${kind}:${path}`);
}

export function needsAskingAgain(seen: RemovalReading, fresh: RemovalReading): boolean {
  return (
    fresh.kind !== seen.kind ||
    fresh.root !== seen.root ||
    (fresh.branch === null && seen.branch !== null) ||
    (fresh.drafts && !seen.drafts) ||
    (fresh.submodules && !seen.submodules) ||
    fresh.changes.some((change) => !seen.changes.includes(change))
  );
}

export function needsForce({ changes, submodules }: RemovalReading): boolean {
  return changes.length > 0 || submodules;
}

export function discardsSomething(reading: RemovalReading): boolean {
  return needsForce(reading) || reading.drafts;
}
