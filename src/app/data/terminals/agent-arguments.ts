const RESERVED_LONG = ['--settings', '--session-id', '--resume', '--session'];
const RESERVED_SHORT = ['-r', '-s'];

export type ParsedArguments = { args: string[] } | { error: string };

export function parseAgentArguments(text: string): ParsedArguments {
  const args: string[] = [];
  let current: string | null = null;
  let quote: string | null = null;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quote) {
      if (character === quote) {
        quote = null;
      } else if (quote === '"' && character === '\\' && text[index + 1] === '"') {
        current += text[++index];
      } else {
        current += character;
      }
    } else if (character === '"' || character === "'") {
      quote = character;
      current ??= '';
    } else if (/\s/.test(character)) {
      if (current !== null) {
        args.push(current);
        current = null;
      }
    } else {
      current = (current ?? '') + character;
    }
  }
  if (quote) {
    return { error: 'Faltan unas comillas por cerrar.' };
  }
  if (current !== null) {
    args.push(current);
  }
  const reserved = args.find(isReserved);
  return reserved
    ? { error: `«${reserved}» lo pone Nitu para abrir y retomar las conversaciones.` }
    : { args };
}

function isReserved(argument: string): boolean {
  return (
    RESERVED_LONG.includes(argument.split('=')[0]) ||
    RESERVED_SHORT.some((short) => argument.startsWith(short))
  );
}
