import { SettingsDraft } from './settings-draft';

describe('SettingsDraft', () => {
  it('keeps a change until it is applied and forgets it when it goes back', async () => {
    const draft = new SettingsDraft();
    const saved: number[] = [];
    const stage = (value: number) => draft.stage('size', value, 14, async () => saved.push(value) > 0);

    stage(18);
    expect([draft.pending(), draft.read('size', 14), saved]).toEqual([true, 18, []]);

    stage(14);
    expect(draft.pending()).toBe(false);

    stage(20);
    expect(await draft.apply()).toBe(true);
    expect([draft.pending(), saved]).toEqual([false, [20]]);
  });

  it('keeps what cannot be saved', async () => {
    const draft = new SettingsDraft();
    draft.stage('wheel', true, false, async () => false);

    expect(await draft.apply()).toBe(false);
    expect(draft.read('wheel', false)).toBe(true);
  });
});
