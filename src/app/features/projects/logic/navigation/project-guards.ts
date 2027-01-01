import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { ProjectsStore } from '../../../../data/store/projects-store';

export const requireProject: CanActivateFn = () =>
  inject(ProjectsStore).projects().length > 0 || inject(Router).parseUrl('/');

export const requireNoProject: CanActivateFn = () =>
  inject(ProjectsStore).projects().length === 0 || inject(Router).parseUrl('/workspace');
