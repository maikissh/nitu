import { Routes } from '@angular/router';

import { requireNoProject, requireProject } from './features/projects/logic/navigation/project-guards';

export const routes: Routes = [
  {
    path: '',
    title: 'Nitu',
    canActivate: [requireNoProject],
    loadComponent: () => import('./features/projects/pages/home/home').then((m) => m.Home),
  },
  {
    path: 'workspace',
    title: 'Nitu',
    canActivate: [requireProject],
    loadComponent: () =>
      import('./features/projects/pages/workspace/workspace').then((m) => m.Workspace),
  },
  { path: '**', redirectTo: '' },
];
