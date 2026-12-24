import { LoadProblem } from './data/models';

export const DRAFT_FAILURE =
  'No se han podido conservar los textos sin guardar. Guarda los archivos antes de cerrar Nitu.';

export function formatLoadProblem(problem: LoadProblem): string {
  switch (problem.kind) {
    case 'damaged':
      return `Los datos guardados estaban dañados. Se han apartado en ${problem.backupPath} y se ha empezado de cero.`;
    case 'unreadable':
      return `No se han podido leer los datos guardados (${problem.reason}). En esta sesión no se guardará nada.`;
    case 'damagedDrafts':
      return `Algunos textos sin guardar estaban dañados. Se han apartado en ${problem.backupPaths.join(', ')}.`;
    case 'unreadableDrafts':
      return `No se han podido leer los textos sin guardar (${problem.reason}). En esta sesión no se conservarán.`;
  }
}
