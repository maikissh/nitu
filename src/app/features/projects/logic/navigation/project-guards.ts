import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { DataStore } from '../../../../data/data-store';

export const requireProject: CanActivateFn = () =>
  inject(DataStore).projects().length > 0 || inject(Router).parseUrl('/');

export const requireNoProject: CanActivateFn = () =>
  inject(DataStore).projects().length === 0 || inject(Router).parseUrl('/workspace');
