import { CodeError, WebProblem } from '../data/models';
import { es } from './es/es_index';
import { texts } from './texts';

export function isWebProblem(value: unknown): value is WebProblem {
  const code = (value as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' && Object.hasOwn(es.webProblems, code);
}

export function problemMessage({ message, problem }: Pick<CodeError, 'message' | 'problem'>): string {
  if (!isWebProblem(problem)) {
    return message;
  }
  const { webProblems, errors } = texts();
  const found = webProblems[problem.code as keyof typeof webProblems];
  const text = typeof found === 'string' ? found : (found as (data: object) => string)(problem);
  return problem.file ? `${text} ${errors.inFile(problem.file)}` : text;
}
