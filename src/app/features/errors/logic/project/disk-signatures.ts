import { Injectable, inject } from '@angular/core';

import { statFiles } from '../../../../data/files/contents/text-files';
import { listProjectFiles } from '../../../../data/search/project-search';
import { joinPath } from '../../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { JavaErrors } from '../java/java-errors';
import { ServerErrors } from '../servers/server-errors';
import { Signature, diskChanges } from './disk-changes';

@Injectable({ providedIn: 'root' })
export class DiskSignatures {
  private readonly changes = inject(ProjectChanges);
  private readonly server = inject(ServerErrors);
  private readonly java = inject(JavaErrors);
  private readonly signatures = new Map<string, string>();

  forget(root: string): void {
    this.signatures.delete(root);
  }

  remember(root: string, signature: string): string | undefined {
    const previous = this.signatures.get(root);
    this.signatures.set(root, signature);
    if (previous !== undefined && previous !== signature) {
      void this.tellServers(root, JSON.parse(previous), JSON.parse(signature));
    }
    return previous;
  }

  private async tellServers(root: string, previous: Signature, current: Signature): Promise<void> {
    const { changes, gone } = diskChanges(previous, current);
    const stamps = gone.length ? await statFiles(gone).catch(() => []) : [];
    const all = [
      ...changes,
      ...gone.map((path, index) => ({
        path,
        kind: stamps[index]?.kind === 'missing' ? ('deleted' as const) : ('changed' as const),
      })),
    ];
    this.server.filesChanged(root, all);
    this.java.filesChanged(root, all);
  }

  async read(): Promise<string | null> {
    const listed = await Promise.all(
      this.changes.changes().map(({ path, kind }) =>
        kind === 'new'
          ? listProjectFiles(path).then(
              (files) => files.map((file) => joinPath(path, file)),
              () => [path],
            )
          : Promise.resolve([path]),
      ),
    );
    const paths = listed.flat();
    const stamps = paths.length ? await statFiles(paths).catch(() => null) : [];
    return stamps && JSON.stringify(paths.map((path, index) => [path, stamps[index]]));
  }
}
