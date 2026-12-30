import { Project } from '../../../../data/models';
import { needsRepositoryQuestion } from './open-folder-button-question';

describe('needsRepositoryQuestion', () => {
  const project: Project = { path: '/home/ana/web', tabs: [], activeTab: null };
  const windowsProject: Project = { path: 'C:\\code\\web', tabs: [], activeTab: null };
  const repository = async () => true;
  const plainFolder = async () => false;

  it('asks before adding a folder without git', async () => {
    expect(await needsRepositoryQuestion([project], '/home/ana/notas', false, plainFolder)).toBe(true);
  });

  it('does not ask for a repository', async () => {
    expect(await needsRepositoryQuestion([], '/home/ana/notas', false, repository)).toBe(false);
  });

  it('does not ask for a folder that is already open', async () => {
    expect(await needsRepositoryQuestion([project], '/home/ana/web/', false, plainFolder)).toBe(false);
    expect(await needsRepositoryQuestion([windowsProject], 'c:/Code/Web', false, plainFolder)).toBe(false);
  });

  it('does not ask once the question has been turned off', async () => {
    expect(await needsRepositoryQuestion([], '/home/ana/notas', true, plainFolder)).toBe(false);
  });
});
