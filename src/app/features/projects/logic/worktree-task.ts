export interface WorktreeStep {
  messages: readonly string[];
  retry: (() => Promise<WorktreeStep>) | null;
}

export interface WorktreeTask {
  name: string;
  start: (path: string) => Promise<WorktreeStep>;
}
