import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { DataStore } from './data/data-store';
import { LocaleApplier } from './shared/locale/locale-applier';
import { ReduceMotionApplier } from './shared/reduce-motion/reduce-motion-applier';
import { ThemeApplier } from './shared/theme/theme-applier';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      const store = inject(DataStore);
      const localeApplier = inject(LocaleApplier);
      const themeApplier = inject(ThemeApplier);
      const reduceMotionApplier = inject(ReduceMotionApplier);
      return store.load().then(() => {
        localeApplier.apply();
        themeApplier.apply();
        reduceMotionApplier.apply();
      });
    }),
    provideRouter(routes)
  ]
};
