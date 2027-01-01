export class PendingTasks {
  private readonly tasks = new Set<Promise<unknown>>();

  add(task: Promise<unknown>): void {
    const settled: Promise<unknown> = task
      .catch(() => undefined)
      .finally(() => this.tasks.delete(settled));
    this.tasks.add(settled);
  }

  async settled(): Promise<void> {
    while (this.tasks.size) {
      await Promise.all(this.tasks);
    }
  }
}
