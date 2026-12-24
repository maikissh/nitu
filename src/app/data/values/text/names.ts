const NAME_ORDER = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function compareNames(first: string, second: string): number {
  return NAME_ORDER.compare(first, second);
}
