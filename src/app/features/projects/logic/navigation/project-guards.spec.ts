import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { Project } from '../../../../data/models';
import { requireNoProject, requireProject } from './project-guards';

@Component({ template: '' })
class Blank {}

const project: Project = { path: '/home/ana/web', tabs: [], activeTab: null };

async function visit(url: string, projects: Project[]): Promise<string> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Blank, canActivate: [requireNoProject] },
        { path: 'workspace', component: Blank, canActivate: [requireProject] },
      ]),
      { provide: ProjectsStore, useValue: { projects: signal(projects) } },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  return router.url;
}

describe('requireProject', () => {
  it('goes home without projects', async () => {
    expect(await visit('/workspace', [])).toBe('/');
  });

  it('enters the workspace with a project', async () => {
    expect(await visit('/workspace', [project])).toBe('/workspace');
  });
});

describe('requireNoProject', () => {
  it('stays home without projects', async () => {
    expect(await visit('/', [])).toBe('/');
  });

  it('goes to the workspace with a project', async () => {
    expect(await visit('/', [project])).toBe('/workspace');
  });
});
