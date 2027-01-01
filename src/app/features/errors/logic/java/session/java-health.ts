import { javaLoadProblem } from '../../../../../data/files/language/language-server';
import { JavaTrouble } from '../java-failure';
import { JavaSession } from './java-session';

export async function findLoadTrouble(session: JavaSession): Promise<JavaTrouble | null> {
  const projects = await session.client!.ask('workspace/executeCommand', {
    command: 'java.project.getAll',
    arguments: [],
  });
  const isEmpty = Array.isArray(projects) && !projects.length;
  if (!isEmpty && !session.hasWarnings) {
    return null;
  }
  const problem = await javaLoadProblem(session.root).catch(() => null);
  return isEmpty || problem
    ? { what: 'unloaded', problem, hasFound: session.found.size > 0 }
    : null;
}
