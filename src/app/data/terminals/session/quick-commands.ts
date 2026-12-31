import { texts } from '../../../texts/texts';
import { AppData, QuickCommand } from '../../models';
import { originalProject } from '../../projects/worktrees/original-project';
import { isSamePath } from '../../values/paths/file-paths';

export function visibleQuickCommands(
  commands: readonly QuickCommand[],
  project: string,
): QuickCommand[] {
  return commands.filter(
    (command) => command.project === null || isSamePath(command.project, project),
  );
}

export function cleanQuickCommand(command: QuickCommand): QuickCommand | null {
  const label = command.label.trim();
  const text = command.command.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  return command.id && label && text.trim() ? { ...command, label, command: text } : null;
}

export function saveQuickCommand(data: AppData, command: QuickCommand): AppData | null {
  const clean = cleanQuickCommand(command);
  if (!clean) {
    return null;
  }
  const owner = clean.project === null ? null : originalProject(data.projects, clean.project);
  const saved = owner ? { ...clean, project: owner.path } : clean;
  const commands = data.quickCommands ?? [];
  const known = commands.some((other) => other.id === clean.id);
  return {
    ...data,
    quickCommands: known
      ? commands.map((other) => (other.id === clean.id ? saved : other))
      : [...commands, saved],
  };
}

export function duplicateQuickCommand(data: AppData, id: string, newId: string): AppData | null {
  const commands = data.quickCommands ?? [];
  const index = commands.findIndex((command) => command.id === id);
  if (index < 0 || !newId || commands.some((command) => command.id === newId)) {
    return null;
  }
  const copy = { ...commands[index], id: newId, label: texts().terminals.quickCommands.copy(commands[index].label) };
  return {
    ...data,
    quickCommands: [...commands.slice(0, index + 1), copy, ...commands.slice(index + 1)],
  };
}

export function deleteQuickCommand(data: AppData, id: string): AppData | null {
  const commands = data.quickCommands ?? [];
  const kept = commands.filter((command) => command.id !== id);
  return kept.length === commands.length ? null : { ...data, quickCommands: kept };
}
