import { createInitialData } from '../../storage/initial-data';
import { parseStoredData } from '../../storage/stored-data';
import { errorCheckFor, setErrorCheck, stopAskingErrorCheck } from './error-check';
import { moveProject, removeProject } from '../worktrees/worktrees';
import { addProject } from './projects';

describe('setErrorCheck', () => {
  const data = addProject(addProject(createInitialData(), '/code/web')!, '/code/api')!;

  it('keeps the choice of a project without changing the input', () => {
    const next = setErrorCheck(data, '/code/web', false)!;

    expect(next.projects.map((project) => project.checkErrors)).toEqual([false, undefined]);
    expect(data.projects[0].checkErrors).toBeUndefined();
  });

  it('rejects an unknown project or value', () => {
    expect(setErrorCheck(data, '/code/other', true)).toBeNull();
    expect(setErrorCheck(data, '/code/web', 'yes' as unknown as boolean)).toBeNull();
  });

  it('goes with the project when it is moved and leaves with it', () => {
    const next = setErrorCheck(data, '/code/api', true)!;

    expect(moveProject(next, '/code/api', 0)!.projects[0].checkErrors).toBe(true);
    expect(removeProject(next, '/code/api')!.projects[0].checkErrors).toBeUndefined();
  });

  it('is read back, and an unknown value counts as not chosen', () => {
    const next = setErrorCheck(data, '/code/web', true)!;

    expect(parseStoredData(next)!.projects[0].checkErrors).toBe(true);
    const unknown = { ...next, projects: [{ ...next.projects[0], checkErrors: 'yes' }] };
    expect(parseStoredData(unknown)!.projects[0].checkErrors).toBeUndefined();
  });
});

describe('stopAskingErrorCheck', () => {
  const data = setErrorCheck(
    addProject(addProject(createInitialData(), '/code/web')!, '/code/api')!,
    '/code/api',
    false,
  )!;

  it('allows this project and the unchosen ones, but not one turned off', () => {
    const next = stopAskingErrorCheck(data, '/code/web')!;
    const added = addProject(next, '/code/new')!;

    expect(added.projects.map((project) => errorCheckFor(project, false))).toEqual([true, false, true]);
    expect(errorCheckFor(data.projects[0], true)).toBeUndefined();
    expect(errorCheckFor(null, false)).toBeUndefined();
    expect(data.askErrorCheck).toBeUndefined();
    expect(stopAskingErrorCheck(data, '/code/other')).toBeNull();
  });
});
