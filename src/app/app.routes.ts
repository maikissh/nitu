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
    title: 'Nitu · Windows',
    loadComponent: () => import('./features/guides/pages/windows/windows').then((m) => m.Windows),
  },
  {
    path: 'macos',
    title: 'Nitu · macOS',
    loadComponent: () => import('./features/guides/pages/macos/macos').then((m) => m.Macos),
  },
  { path: '**', redirectTo: '' },
];
