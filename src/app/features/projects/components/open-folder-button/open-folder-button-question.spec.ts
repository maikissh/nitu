import { Project } from '../../../../data/models';
import { needsRepositoryQuestion } from './open-folder-button-question';

describe('needsRepositoryQuestion', () => {
  const project: Project = { path: '/home/ana/web', expanded: false, folder: null, tabs: [], activeTab: null };
  const windowsProject: Project = { path: 'C:\\code\\web', expanded: false, folder: null, tabs: [], activeTab: null };
  const repository = async () => true;
  const plainFolder = async () => false;

  it('asks before adding a folder without git', async () => {
    expect(await needsRepositoryQuestion([project], '/home/ana/notas', plainFolder)).toBe(true);
  });

  it('does not ask for a repository', async () => {
    expect(await needsRepositoryQuestion([], '/home/ana/notas', repository)).toBe(false);
  });

  it('does not ask for a folder that is already open', async () => {
    expect(await needsRepositoryQuestion([project], '/home/ana/web/', plainFolder)).toBe(false);
    expect(await needsRepositoryQuestion([windowsProject], 'c:/Code/Web', plainFolder)).toBe(false);
  });
});
