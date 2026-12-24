import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { DataStore } from './data/data-store';
import { ThemeApplier } from './shared/theme/theme-applier';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      const store = inject(DataStore);
      const themeApplier = inject(ThemeApplier);
      return store.load().then(() => themeApplier.apply());
    }),
    provideRouter(routes)
  ]
};
