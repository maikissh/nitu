export function editorPanelId(zone: string): string {
  return `editor-panel-${zone}`;
}

export function editorTabId(zone: string, index: number): string {
  return `editor-tab-${zone}-${index}`;
}
