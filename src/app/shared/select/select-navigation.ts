export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function stepSelectOption(options: readonly SelectOption[], from: number, step: number): number {
  const direction = Math.sign(step);
  let found = from;
  let left = Math.abs(step);
  for (let index = from + direction; left && index >= 0 && index < options.length; index += direction) {
    if (!options[index].disabled) {
      found = index;
      left--;
    }
  }
  return found;
}

export function findSelectOption(
  options: readonly SelectOption[],
  typed: string,
  from: number,
): number | null {
  const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  const repeated = [...typed].every((letter) => letter === typed[0]);
  const prefix = fold(repeated ? typed[0] : typed);
  const start = Math.max(0, from + (repeated ? 1 : 0));
  for (let offset = 0; offset < options.length; offset++) {
    const index = (start + offset) % options.length;
    if (!options[index].disabled && fold(options[index].label).startsWith(prefix)) {
      return index;
    }
  }
  return null;
}
