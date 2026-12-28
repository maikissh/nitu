import { createInitialData } from '../../storage/initial-data';
import { projectName, setProjectName } from './project-name';
import { addProject } from './projects';

describe('project name', () => {
  const data = addProject(createInitialData(), '/code/web')!;

  it('shows the folder until another one is chosen', () => {
    const named = setProjectName(data, '/code/web', '  Mi web  ')!;

    expect(projectName('/code/web', data.projects[0])).toBe('web');
    expect(named.projects[0]).toMatchObject({ path: '/code/web', name: 'Mi web' });
  });

  it('forgets a name that is empty or the one of the folder', () => {
    const named = setProjectName(data, '/code/web', 'Mi web')!;

    expect(setProjectName(named, '/code/web', '   ')!.projects[0].name).toBeUndefined();
    expect(setProjectName(named, '/code/web', 'web')!.projects[0].name).toBeUndefined();
  });
});
