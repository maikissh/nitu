const MAX_LENGTH = 8192;
const STATES = ['idle', 'working', 'done', 'blocked', 'error', 'clear'] as const;
const KINDS = ['permission', 'question', 'auth'] as const;

export interface ProgramStatus {
  state: (typeof STATES)[number];
  kind?: (typeof KINDS)[number];
  id?: string;
  app?: string;
  message?: string;
  title?: string;
}

export function parseProgramStatus(data: string): ProgramStatus | null {
  if (data.length > MAX_LENGTH) {
    return null;
  }
  const pairs = new Map(
    data.split(':').flatMap((pair): [string, string][] => {
      const separator = pair.indexOf('=');
      return separator > 0 ? [[pair.slice(0, separator), pair.slice(separator + 1)]] : [];
    }),
  );
  const state = STATES.find((known) => known === pairs.get('state'));
  if (!state) {
    return null;
  }
  const kind = KINDS.find((known) => known === pairs.get('kind'));
  const id = pairs.get('id');
  const app = pairs.get('app');
  const message = decodeText(pairs.get('msg'));
  const title = decodeText(pairs.get('title'));
  return {
    state,
    ...(kind ? { kind } : {}),
    ...(id ? { id } : {}),
    ...(app ? { app } : {}),
    ...(message ? { message } : {}),
    ...(title ? { title } : {}),
  };
}

function decodeText(encoded: string | undefined): string | undefined {
  if (!encoded) {
    return undefined;
  }
  try {
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return undefined;
  }
}
