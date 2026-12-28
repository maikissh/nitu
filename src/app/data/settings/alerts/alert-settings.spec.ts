import { createInitialData } from '../../storage/initial-data';
import {
  DEFAULT_ALERT_SETTINGS,
  alertNotifies,
  alertSettings,
  alertSoundFor,
  setAlertSettings,
} from './alert-settings';

describe('alertSettings', () => {
  it('starts as Nitu has always alerted', () => {
    expect(alertSettings(createInitialData())).toEqual(DEFAULT_ALERT_SETTINGS);
  });

  it('keeps silent what was turned off before there were choices', () => {
    const data = { ...createInitialData(), alerts: { sound: false, notification: false } };

    const settings = alertSettings(data);

    expect(settings).toEqual({
      ...DEFAULT_ALERT_SETTINGS,
      sound: false,
      doneNotification: false,
      askingNotification: false,
    });
    expect(alertSoundFor(settings, 'done')).toBe('none');
    expect(alertSoundFor(settings, 'asking')).toBe('none');
    expect(alertNotifies(settings, 'done')).toBe(false);
    expect(alertNotifies(settings, 'asking')).toBe(false);
  });
});

describe('setAlertSettings', () => {
  it('only keeps what differs from the default', () => {
    const data = createInitialData();

    const changed = setAlertSettings(data, {
      sound: false,
      volume: 0,
      sameSound: true,
      doneSound: 'bell',
      askingSound: 'none',
      doneNotification: false,
    })!;

    expect(changed.alerts).toEqual({
      sound: false,
      volume: 0,
      sameSound: true,
      doneSound: 'bell',
      askingSound: 'none',
      doneNotification: false,
    });
    expect(setAlertSettings(changed, DEFAULT_ALERT_SETTINGS)).toEqual(data);
    expect(data).toEqual(createInitialData());
  });

  it('turns on one notification of the two that were off before', () => {
    const data = { ...createInitialData(), alerts: { notification: false } };

    expect(setAlertSettings(data, { doneNotification: true })!.alerts).toEqual({
      askingNotification: false,
    });
    expect(setAlertSettings(data, { volume: 60 })!.alerts).toEqual({
      volume: 60,
      doneNotification: false,
      askingNotification: false,
    });
  });

  it.each([{ volume: 101 }, { volume: -5 }, { volume: 52 }, { doneSound: 'horn' as 'bell' }])(
    'rejects %j',
    (changes) => {
      expect(setAlertSettings(createInitialData(), changes)).toBeNull();
    },
  );
});

describe('alertSoundFor', () => {
  it('uses the sound of the finished turn for both when asked to, without losing the other', () => {
    const settings = { ...DEFAULT_ALERT_SETTINGS, doneSound: 'drop' as const, askingSound: 'soft' as const };

    expect(alertSoundFor(settings, 'done')).toBe('drop');
    expect(alertSoundFor(settings, 'asking')).toBe('soft');
    expect(alertSoundFor({ ...settings, sameSound: true }, 'asking')).toBe('drop');
  });
});
