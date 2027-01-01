import { FileStamp } from '../../../../data/models';
import { DiskChange } from '../servers/protocol/language-client';

export type Signature = readonly (readonly [string, FileStamp | undefined])[];

export function diskChanges(
  previous: Signature,
  current: Signature,
): { changes: DiskChange[]; gone: string[] } {
  const before = new Map(previous);
  const after = new Set(current.map(([path]) => path));
  const changes = current.flatMap(([path, stamp]): DiskChange[] => {
    const known = before.has(path);
    if (known && JSON.stringify(before.get(path)) === JSON.stringify(stamp)) {
      return [];
    }
    const kind = stamp?.kind === 'missing' ? 'deleted' : known ? 'changed' : 'created';
    return [{ path, kind }];
  });
  return { changes, gone: previous.map(([path]) => path).filter((path) => !after.has(path)) };
}
