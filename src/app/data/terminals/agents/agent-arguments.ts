import { texts } from '../../../texts/texts';
import { AgentId } from '../../models';
import { findAgent } from './agents';

export type ParsedArguments = { args: string[] } | { error: string };

export function parseAgentArguments(agent: AgentId, text: string): ParsedArguments {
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
    return { error: texts().settings.agents.unclosedQuote };
  }
  if (current !== null) {
    args.push(current);
  }
  const forbidden = reservedArguments(agent);
  const reserved = args.find((argument) => forbidden.some((name) => isSame(argument, name)));
  return reserved ? { error: texts().settings.agents.reservedArgument(reserved) } : { args };
}

function reservedArguments(id: AgentId): string[] {
  const agent = findAgent(id);
  const fixed = agent?.args?.filter((argument) => argument.startsWith('-')) ?? [];
  return [...(agent?.launch?.reserved ?? []), ...fixed];
}

function isSame(argument: string, reserved: string): boolean {
  if (reserved.startsWith('--')) {
    return argument.split('=')[0] === reserved;
  }
  return reserved.startsWith('-') ? argument.startsWith(reserved) : argument === reserved;
}
