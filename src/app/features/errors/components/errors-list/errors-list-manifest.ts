export function declaresAngular(manifest: string): boolean {
  try {
    const { dependencies, devDependencies, peerDependencies } = JSON.parse(manifest);
    const declared = { ...dependencies, ...devDependencies, ...peerDependencies };
    return '@angular/core' in declared;
  } catch {
    return false;
  }
}
