import { createInitialData } from '../../storage/initial-data';
import { editorSettings, setEditorSettings } from './editor-settings';

describe('editorSettings', () => {
  it('starts as the editor has always looked', () => {
    expect(editorSettings(createInitialData())).toEqual({
      fontSize: 14,
      lineWrapping: true,
      tabSize: null,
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

  it.each([{ fontSize: 15 }, { tabSize: 3 }])('rejects %j', (changes) => {
    expect(setEditorSettings(createInitialData(), changes)).toBeNull();
  });
});
