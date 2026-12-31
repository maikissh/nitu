import { es } from './es/es_index';
import { texts } from './texts';

export type FailureCode = keyof typeof es.failures;

export function failureCode(error: unknown): FailureCode | null {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' && Object.hasOwn(es.failures, code) ? (code as FailureCode) : null;
}

export function failureText(error: unknown): string {
  const code = failureCode(error);
  if (code === null) {
    return String(error);
  }
  const text = texts().failures[code];
  if (typeof text === 'string') {
    return text;
  }
  const data = Object.fromEntries(
    Object.entries(error as object).map(([name, value]) => [
      name,
      typeof value === 'object' && !Array.isArray(value) ? failureText(value) : value,
    ]),
  );
  return (text as (data: object) => string)(data);
}
