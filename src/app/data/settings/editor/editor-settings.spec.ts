import { EditorSettings } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { editorSettings, setEditorSettings } from './editor-settings';

describe('editorSettings', () => {
  it('starts as the editor has always looked', () => {
    expect(editorSettings(createInitialData())).toEqual({
      fontSize: 14,
      lineWrapping: true,
      tabSize: null,
      spellCheck: true,
      spellingLanguage: null,
      ownWords: [],
    });
  });
});

describe('setEditorSettings', () => {
  it('only keeps what differs from the default', () => {
    const data = createInitialData();

    const changed = setEditorSettings(data, { fontSize: 20, lineWrapping: false, tabSize: 4 })!;

    expect(changed.editor).toEqual({ fontSize: 20, lineWrapping: false, tabSize: 4 });
    expect(setEditorSettings(changed, { fontSize: 14 })!.editor).toEqual({
      lineWrapping: false,
      tabSize: 4,
    });
    expect(setEditorSettings(changed, { fontSize: 14, lineWrapping: true, tabSize: null })).toEqual(data);
    expect(data).toEqual(createInitialData());
  });

  it('only keeps the spelling choices that differ from the default', () => {
    const data = createInitialData();

    const changed = setEditorSettings(data, { spellCheck: false, spellingLanguage: 'both' })!;

    expect(changed.editor).toEqual({ spellCheck: false, spellingLanguage: 'both' });
    expect(setEditorSettings(changed, { spellCheck: true, spellingLanguage: null })).toEqual(data);
  });

  it.each([{ fontSize: 15 }, { tabSize: 3 }, { spellingLanguage: 'fr' }])('rejects %j', (changes) => {
    expect(setEditorSettings(createInitialData(), changes as Partial<EditorSettings>)).toBeNull();
  });
});
