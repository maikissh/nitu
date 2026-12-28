import { QuickCommand } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import {
  deleteQuickCommand,
  duplicateQuickCommand,
  saveQuickCommand,
  visibleQuickCommands,
} from './quick-commands';

const command: QuickCommand = {
  id: '1',
  label: ' Dev ',
  command: 'npm run dev\n',
  enter: true,
  project: null,
};

describe('saveQuickCommand', () => {
  it('adds a clean command and then replaces it', () => {
    const data = createInitialData();
    const added = saveQuickCommand(data, command)!;
    const changed = saveQuickCommand(added, { ...command, label: 'Web' })!;

    expect(added.quickCommands).toEqual([{ ...command, label: 'Dev', command: 'npm run dev' }]);
    expect(changed.quickCommands!.map((each) => each.label)).toEqual(['Web']);
    expect(data.quickCommands).toBeUndefined();
  });

  it('rejects an empty label or command', () => {
    expect(saveQuickCommand(createInitialData(), { ...command, label: ' ' })).toBeNull();
    expect(saveQuickCommand(createInitialData(), { ...command, command: '\n' })).toBeNull();
  });
});

describe('duplicateQuickCommand', () => {
  it('puts the copy after the original', () => {
    const data = saveQuickCommand(createInitialData(), command)!;

    expect(duplicateQuickCommand(data, '1', '2')!.quickCommands!.map((each) => each.label)).toEqual([
      'Dev',
      'Dev (copia)',
    ]);
    expect(duplicateQuickCommand(data, '9', '2')).toBeNull();
    expect(duplicateQuickCommand(data, '1', '1')).toBeNull();
  });
});

describe('deleteQuickCommand', () => {
  it('removes it, or returns null if it is not there', () => {
    const data = saveQuickCommand(createInitialData(), command)!;

    expect(deleteQuickCommand(data, '1')!.quickCommands).toEqual([]);
    expect(deleteQuickCommand(data, '9')).toBeNull();
  });
});

describe('visibleQuickCommands', () => {
  it('shows the shared ones and those of the project', () => {
    const commands = [
      command,
      { ...command, id: '2', project: '/web' },
      { ...command, id: '3', project: '/other' },
    ];

    expect(visibleQuickCommands(commands, '/web').map((each) => each.id)).toEqual(['1', '2']);
  });
});
