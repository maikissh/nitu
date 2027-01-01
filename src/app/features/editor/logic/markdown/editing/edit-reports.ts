import { Plugin, Transaction } from '@milkdown/kit/prose/state';

export interface EditReports {
  plugin: Plugin;
  flush(): void;
  cancel(): void;
}

export function editReports(report: () => void, delay: number, edited: () => void): EditReports {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const flush = () => {
    if (timer !== null) {
      cancel();
      report();
    }
  };
  const schedule = () => {
    edited();
    cancel();
    if (delay) {
      timer = setTimeout(flush, delay);
    } else {
      report();
    }
  };
  const plugin = new Plugin<number>({
    state: {
      init: () => 0,
      apply: (transaction, edits) => (isEdit(transaction) ? edits + 1 : edits),
    },
    view: () => ({
      update: (view, previous) => {
        if (plugin.getState(view.state) !== plugin.getState(previous)) {
          schedule();
        }
      },
    }),
  });
  return { plugin, flush, cancel };
}

function isEdit(transaction: Transaction): boolean {
  const cause: Transaction = transaction.getMeta('appendedTransaction') ?? transaction;
  return transaction.docChanged && cause.getMeta('addToHistory') !== false;
}
