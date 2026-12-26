import { createInitialData } from '../storage/initial-data';
import { setAlertSetting } from './alert-settings';

describe('setAlertSetting', () => {
  it('only keeps what is turned off', () => {
    const silent = setAlertSetting(createInitialData(), 'sound', false);
    const quiet = setAlertSetting(silent, 'notification', false);

    expect(quiet.alerts).toEqual({ sound: false, notification: false });
    expect(setAlertSetting(quiet, 'sound', true).alerts).toEqual({ notification: false });
    expect(setAlertSetting(silent, 'sound', true)).toEqual(createInitialData());
    expect(silent.alerts).toEqual({ sound: false });
  });
});
