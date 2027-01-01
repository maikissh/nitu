import { listItemSchema } from "@milkdown/kit/preset/commonmark";
import { NodeType } from "@milkdown/kit/prose/model";
import {
  chainCommands,
  joinTextblockBackward,
} from "@milkdown/kit/prose/commands";
import { liftListItem, splitListItem } from "@milkdown/kit/prose/schema-list";
import { Command, TextSelection, Transaction } from "@milkdown/kit/prose/state";
import { canJoin } from "@milkdown/kit/prose/transform";
import { $shortcut } from "@milkdown/kit/utils";

const BEFORE_MILKDOWN = 100;

function enterInList(item: NodeType): Command {
  return (state, dispatch) => {
    const { $from, empty } = state.selection;
    if (
      $from.depth < 2 ||
      $from.node(-1).type !== item ||
      $from.parent.type.name !== "paragraph"
    ) {
      return false;
    }
    if (empty && $from.index(-1) === 0 && !$from.parent.content.size) {
      return liftListItem(item)(state, dispatch);
    }
    const startsItem =
      empty && $from.index(-1) === 0 && $from.parentOffset === 0;
    return splitListItem(item)(
      state,
      dispatch && ((split) => dispatch(uncheckNewTask(split, startsItem))),
    );
  };
}

function uncheckNewTask(split: Transaction, above: boolean): Transaction {
  const { $from } = split.selection;
  const below = $from.before(-1);
  const position = above
    ? below - split.doc.resolve(below).nodeBefore!.nodeSize
    : below;
  const task = split.doc.nodeAt(position)!;
  if (task.attrs["checked"] == null) {
    return split;
  }
  return split.setNodeMarkup(position, undefined, {
    ...task.attrs,
    checked: false,
    mark: null,
  });
}

function backspaceInList(item: NodeType): Command {
  return (state, dispatch) => {
    const { selection } = state;
    if (!(selection instanceof TextSelection) || !selection.empty) {
      return false;
    }
    const { $from } = selection;
    if (
      $from.parentOffset ||
      $from.depth < 2 ||
      $from.node(-1).type !== item ||
      $from.index(-1)
    ) {
      return false;
    }
    return liftListItem(item)(state, dispatch);
  };
}

const backspaceBetweenLists: Command = (state, dispatch, view) => {
  const { $from, empty } = state.selection;
  if (
    !empty ||
    !$from.depth ||
    $from.parentOffset ||
    $from.parent.type.name !== "paragraph"
  ) {
    return false;
  }
  const index = $from.index(-1);
  const siblings = $from.node(-1);
  const above = index ? siblings.child(index - 1) : null;
  const below = siblings.maybeChild(index + 1);
  if (
    above?.firstChild?.type.name !== "list_item" ||
    above.type !== below?.type
  ) {
    return false;
  }
  return joinTextblockBackward(
    state,
    dispatch &&
      ((joined) => {
        const boundary = joined.mapping.map($from.after());
        dispatch(
          canJoin(joined.doc, boundary) ? joined.join(boundary) : joined,
        );
      }),
    view,
  );
};

export const listKeys = $shortcut((ctx) => ({
  Enter: {
    key: "Enter",
    priority: BEFORE_MILKDOWN,
    onRun: () => enterInList(listItemSchema.type(ctx)),
  },
  Backspace: {
    key: "Backspace",
    priority: BEFORE_MILKDOWN,
    onRun: () =>
      chainCommands(
        backspaceInList(listItemSchema.type(ctx)),
        backspaceBetweenLists,
      ),
  },
}));
