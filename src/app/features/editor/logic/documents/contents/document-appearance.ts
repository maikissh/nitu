import { Injectable, computed, effect, inject, untracked } from '@angular/core';

import { SettingsStore } from '../../../../../data/store/settings-store';
import { locale } from '../../../../../texts/texts';
import { EditorBehaviour, editorBehaviourEffects } from '../../view/setup/editor-extensions';
import { editorTextEffects } from '../../view/setup/editor-phrases';
import { OpenDocuments } from '../registry/open-documents';

@Injectable({ providedIn: 'root' })
export class DocumentAppearance {
  private readonly settingsStore = inject(SettingsStore);
  private readonly documents = inject(OpenDocuments);

  readonly behaviour = computed<EditorBehaviour>(() => ({
    lineWrapping: this.settingsStore.lineWrapping(),
    tabSize: this.settingsStore.tabSize(),
  }));

  constructor() {
    effect(() => {
      const behaviour = this.behaviour();
      untracked(() => this.reconfigure(behaviour));
    });
    effect(() => {
      locale();
      untracked(() => this.retranslate());
    });
  }

  private reconfigure(behaviour: EditorBehaviour): void {
    const effects = editorBehaviourEffects(behaviour);
    for (const document of this.documents.all()) {
      if (document.view) {
        document.view.dispatch({ effects });
      } else if (document.state) {
        document.state = document.state.update({ effects }).state;
      }
    }
  }

  private retranslate(): void {
    for (const document of this.documents.all()) {
      const { view, state } = document;
      if (!state) {
        continue;
      }
      const transaction = state.update({ effects: editorTextEffects(document.path) });
      document.state = transaction.state;
      if (view) {
        const scroll = view.scrollSnapshot();
        view.dispatch(transaction);
        view.dispatch({ effects: scroll });
      }
    }
  }
}
