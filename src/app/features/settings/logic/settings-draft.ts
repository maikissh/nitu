import { Injectable, computed, signal } from '@angular/core';

interface Change {
  value: unknown;
  save: () => Promise<boolean>;
}

@Injectable()
export class SettingsDraft {
  private readonly changes = signal<ReadonlyMap<string, Change>>(new Map());
  private readonly invalid = signal<ReadonlySet<string>>(new Set());

  readonly pending = computed(() => this.changes().size > 0);
  readonly blocked = computed(() => this.invalid().size > 0);

  has(key: string): boolean {
    return this.changes().has(key);
  }

  read<T>(key: string, stored: T): T {
    const change = this.changes().get(key);
    return change ? (change.value as T) : stored;
  }

  stage<T>(key: string, value: T, stored: T, save: () => Promise<boolean>): void {
    this.changes.update((changes) => {
      const next = new Map(changes);
      if (Object.is(value, stored)) {
        next.delete(key);
      } else {
        next.set(key, { value, save });
      }
      return next;
    });
  }

  block(key: string, blocked: boolean): void {
    this.invalid.update((invalid) => {
      const next = new Set(invalid);
      if (blocked) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  }

  async apply(): Promise<boolean> {
    let saved = true;
    for (const [key, change] of this.changes()) {
      if (!(await change.save())) {
        saved = false;
      } else if (this.changes().get(key) === change) {
        this.changes.update((changes) => new Map([...changes].filter(([other]) => other !== key)));
      }
    }
    return saved;
  }
}
