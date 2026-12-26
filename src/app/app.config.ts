import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { DataStore } from './data/data-store';
import { ReduceMotionApplier } from './shared/reduce-motion/reduce-motion-applier';
import { ThemeApplier } from './shared/theme/theme-applier';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      const store = inject(DataStore);
      const themeApplier = inject(ThemeApplier);
      const reduceMotionApplier = inject(ReduceMotionApplier);
      return store.load().then(() => {
        themeApplier.apply();
        reduceMotionApplier.apply();
      });
    }),
    provideRouter(routes)
  ]
};
