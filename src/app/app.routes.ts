import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Nitu',
    loadComponent: () => import('./features/home/pages/home/home').then((m) => m.Home),
  },
  {
    path: 'linux',
    title: 'Nitu · Linux',
    loadComponent: () => import('./features/guides/pages/linux/linux').then((m) => m.Linux),
  },
  {
    path: 'windows',
    title: 'Nitu · Error 500',
    loadComponent: () => import('./features/guides/pages/unavailable/unavailable').then((m) => m.Unavailable),
  },
  {
    path: 'macos',
    title: 'Nitu · Error 500',
    loadComponent: () => import('./features/guides/pages/unavailable/unavailable').then((m) => m.Unavailable),
  },
  { path: '**', redirectTo: '' },
];
