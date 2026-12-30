import { AppData, ProjectColor, ProjectIcon } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { projectColorVar, setProjectAppearance } from './project-appearance';

describe('setProjectAppearance', () => {
  const data: AppData = {
    ...createInitialData(),
    projects: [
      { path: '/code/web', tabs: [], activeTab: null },
      { path: 'C:\\code\\Api', tabs: [], activeTab: null },
    ],
  };

  it('sets the color and the icon of one project and keeps the other', () => {
    const next = setProjectAppearance(data, 'c:\\code\\api', { color: 'blue', icon: 'rocket' })!;

    expect(next.projects[1]).toEqual({ ...data.projects[1], color: 'blue', icon: 'rocket' });
    expect(next.projects[0]).toBe(data.projects[0]);
    expect(data.projects[1]).not.toHaveProperty('color');
  });

  it('changes one thing without losing the other', () => {
    const colored = setProjectAppearance(data, '/code/web', { color: 'amber' })!;

    const next = setProjectAppearance(colored, '/code/web', { icon: 'star' })!;

    expect(next.projects[0]).toMatchObject({ color: 'amber', icon: 'star' });
  });

  it('removes the keys when going back to the initial values', () => {
    const chosen = setProjectAppearance(data, '/code/web', { color: 'green', icon: 'globe' })!;

    const next = setProjectAppearance(chosen, '/code/web', { color: null, icon: 'folder' })!;

    expect(next.projects[0]).toEqual(data.projects[0]);
  });

  it('refuses an unknown project, color or icon', () => {
    expect(setProjectAppearance(data, '/code/none', { color: 'blue' })).toBeNull();
    expect(setProjectAppearance(data, '/code/web', { color: 'brown' as ProjectColor })).toBeNull();
    expect(setProjectAppearance(data, '/code/web', { icon: 'house' as ProjectIcon })).toBeNull();
  });
});

describe('projectColorVar', () => {
  it('names the token of the color, or nothing without one', () => {
    expect(projectColorVar('cyan')).toBe('var(--nt-sys-color-project-cyan)');
    expect(projectColorVar(null)).toBeNull();
  });
});
