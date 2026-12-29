import { locale } from '../../../texts/texts';
import { Locale } from '../../models';

const OPTIONS: Intl.CollatorOptions = { numeric: true, sensitivity: 'base' };

const NAME_ORDERS: Record<Locale, Intl.Collator> = {
  en: new Intl.Collator('en', OPTIONS),
  es: new Intl.Collator('es', OPTIONS),
};

export function compareNames(first: string, second: string): number {
  return NAME_ORDERS[locale()].compare(first, second);
}
