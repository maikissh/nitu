import { LoadProblem } from './data/models';
import { texts } from './texts/texts';
import { failureText } from './texts/failures';

export function formatLoadProblem(problem: LoadProblem): string {
  const { notices } = texts();
  switch (problem.kind) {
    case 'damaged':
      return notices.damaged(problem.backupPath);
    case 'unreadable':
      return notices.unreadable(failureText(problem.reason));
    case 'damagedDrafts':
      return notices.damagedDrafts(problem.backupPaths);
    case 'unreadableDrafts':
      return notices.unreadableDrafts(failureText(problem.reason));
  }
}
