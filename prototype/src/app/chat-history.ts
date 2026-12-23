/** Un mensaje del chat. Los avisos son de la app, no de la conversación. */
export interface ChatMessage {
  readonly role: 'user' | 'assistant' | 'aviso';
  readonly text: string;
}

export interface ContentBlock {
  readonly type: string;
  readonly text?: string;
}

/** Una línea del historial de Claude. Su formato no está documentado: se lee lo imprescindible. */
interface Entry {
  type?: string;
  uuid?: string;
  parentUuid?: string | null;
  logicalParentUuid?: string | null;
  isMeta?: boolean;
  isSidechain?: boolean;
  isCompactSummary?: boolean;
  message?: { model?: string; content?: string | ContentBlock[] };
}

/** Lo que Claude apunta como si lo dijera la persona: órdenes `/…` e interrupciones. */
const NOT_SAID = /^(<command-|<local-command-|<bash-|\[Request interrupted)/;

export function textOf(content: string | ContentBlock[] | undefined): string {
  if (typeof content === 'string') {
    return content;
  }
  return (content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n')
    .trim();
}

function parse(line: string): Entry | null {
  try {
    return JSON.parse(line) as Entry;
  } catch {
    return null;
  }
}

/**
 * Los mensajes de texto de la conversación, en orden. Se sigue hacia atrás desde la última línea
 * de la conversación, para dejar fuera las ramas abandonadas al rebobinar.
 */
export function readHistory(jsonl: string): ChatMessage[] {
  const entries = new Map<string, Entry>();
  let last: Entry | undefined;
  for (const line of jsonl.split('\n')) {
    const entry = line ? parse(line) : null;
    if (entry?.uuid && !entry.isSidechain) {
      entries.set(entry.uuid, entry);
      last = entry;
    }
  }

  const messages: ChatMessage[] = [];
  const seen = new Set<Entry>();
  while (last && !seen.has(last)) {
    seen.add(last);
    const { type, message, isMeta, isCompactSummary } = last;
    if ((type === 'user' || type === 'assistant') && !isMeta && !isCompactSummary) {
      const text = textOf(message?.content);
      if (text && message?.model !== '<synthetic>' && !(type === 'user' && NOT_SAID.test(text))) {
        messages.push({ role: type, text });
      }
    }
    // Al compactar se corta la cadena y queda apuntado de dónde seguía.
    const parent: string | null | undefined = last.parentUuid ?? last.logicalParentUuid;
    last = parent ? entries.get(parent) : undefined;
  }
  return messages.reverse();
}
