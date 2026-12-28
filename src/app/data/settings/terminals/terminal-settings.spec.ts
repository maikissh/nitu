import { createInitialData } from '../../storage/initial-data';
import { setTerminalSettings, terminalSettings } from './terminal-settings';

describe('terminalSettings', () => {
  it('starts as the terminals have always looked', () => {
    expect(terminalSettings(createInitialData())).toEqual({ font: 'JetBrains Mono', fontSize: 14 });
  });
});

describe('setTerminalSettings', () => {
  it('only keeps what differs from the default', () => {
    const data = createInitialData();

    const changed = setTerminalSettings(data, { font: 'Hack', fontSize: 20 })!;

    expect(changed.terminal).toEqual({ font: 'Hack', fontSize: 20 });
    expect(setTerminalSettings(changed, { fontSize: 14 })!.terminal).toEqual({ font: 'Hack' });
    expect(setTerminalSettings(changed, { font: 'JetBrains Mono', fontSize: 14 })).toEqual(data);
    expect(data).toEqual(createInitialData());
  });

  it.each([{ fontSize: 15 }, { font: '' }, { font: '  ' }])('rejects %j', (changes) => {
    expect(setTerminalSettings(createInitialData(), changes)).toBeNull();
  });
});
