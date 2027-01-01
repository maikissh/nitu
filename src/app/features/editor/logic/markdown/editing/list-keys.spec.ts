import { TextSelection } from "@milkdown/kit/prose/state";
import { EditorView } from "@milkdown/kit/prose/view";

import { createMarkdownDocument } from "../markdown-document";

describe("Enter and Backspace in lists", () => {
  async function open(source: string) {
    const root = document.body.appendChild(document.createElement("div"));
    const spy = vi.spyOn(EditorView.prototype, "someProp");
    let written = source;
    const markdown = await createMarkdownDocument(
      root,
      source,
      "a",
      (next) => (written = next),
    );
    const view = spy.mock.contexts.at(-1) as EditorView;
    spy.mockRestore();

    function place(text: string, offset: number) {
      let found = -1;
      view.state.doc.descendants((node, position) => {
        if (
          found < 0 &&
          node.type.name === "paragraph" &&
          node.textContent === text
        ) {
          found = position + 1 + offset;
        }
      });
      expect(found).toBeGreaterThan(-1);
      view.dispatch(
        view.state.tr.setSelection(TextSelection.create(view.state.doc, found)),
      );
    }

    function press(key: string) {
      const event = new KeyboardEvent("keydown", { key });
      return (
        view.someProp("handleKeyDown", (handle) => handle(view, event)) ?? false
      );
    }

    return {
      view,
      place,
      press,
      type(text: string) {
        const { from, to } = view.state.selection;
        view.dispatch(view.state.tr.insertText(text, from, to));
      },
      current() {
        const { $from } = view.state.selection;
        const item = $from.depth > 1 ? $from.node(-1) : null;
        return {
          depth: $from.depth,
          item: item?.type.name === "list_item",
          text: $from.parent.textContent,
          offset: $from.parentOffset,
        };
      },
      async written() {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return written.trimEnd();
      },
      async close() {
        await markdown.destroy();
        root.remove();
      },
    };
  }

  const lines = (...all: string[]) => all.join("\n");

  describe.each([
    ["bullet", ["- ", "- ", "- "]],
    ["number", ["1. ", "2. ", "3. "]],
    ["task", ["- [ ] ", "- [ ] ", "- [ ] "]],
  ])("in a %s list", (_, [first, second, third]) => {
    const source = lines(`${first}one`, `${second}two`, `${third}three`);

    it.each(["one", "two", "three"])(
      "Enter at the end of %s adds an item",
      async (text) => {
        const editor = await open(source);
        editor.place(text, text.length);

        editor.press("Enter");
        editor.type("new");

        expect(editor.current()).toEqual({
          depth: 3,
          item: true,
          text: "new",
          offset: 3,
        });
        expect(await editor.written()).toMatch(new RegExp(`${text}\\n.*new`));
        await editor.close();
      },
    );

    it.each(["one", "two", "three"])(
      "Enter on the empty item after %s leaves",
      async (text) => {
        const editor = await open(source);
        editor.place(text, text.length);

        editor.press("Enter");
        editor.press("Enter");

        expect(editor.current()).toEqual({
          depth: 1,
          item: false,
          text: "",
          offset: 0,
        });
        editor.type("out");
        expect(await editor.written()).toMatch(new RegExp(`${text}\\n\\nout`));
        await editor.close();
      },
    );

    it.each(["one", "two", "three"])(
      "Backspace at the start of %s takes it out",
      async (text) => {
        const editor = await open(source);
        editor.place(text, 0);

        editor.press("Backspace");

        expect(editor.current()).toEqual({
          depth: 1,
          item: false,
          text,
          offset: 0,
        });
        expect((await editor.written()).split("\n")).toContain(text);
        await editor.close();
      },
    );

    it("Backspace takes out an empty item, and then removes the line", async () => {
      const editor = await open(source);
      editor.place("two", 3);
      editor.press("Enter");

      editor.press("Backspace");
      expect(editor.current()).toEqual({
        depth: 1,
        item: false,
        text: "",
        offset: 0,
      });

      editor.press("Backspace");
      expect(editor.current()).toEqual({
        depth: 3,
        item: true,
        text: "two",
        offset: 3,
      });
      expect(await editor.written()).toBe(source);
      await editor.close();
    });

    it.each([
      ["one", "two"],
      ["two", "three"],
    ])("a second Backspace joins %s with %s", async (above, below) => {
      const editor = await open(source);
      editor.place(below, 0);

      editor.press("Backspace");
      editor.press("Backspace");

      expect(editor.current().text).toBe(above + below);
      expect(editor.current().offset).toBe(above.length);
      const written = await editor.written();
      expect(written).toContain(above + below);
      expect(written).not.toMatch(/^\*|^\d\)|<br/m);
      expect(written.split("\n")).toHaveLength(2);
      await editor.close();
    });

    it("Backspace leaves the only item, with text and without", async () => {
      for (const [only, text] of [
        [`${first}one`, "one"],
        [`${first}one`, ""],
      ]) {
        const editor = await open(only);
        editor.place("one", 0);
        if (!text) {
          editor.view.dispatch(editor.view.state.tr.delete(3, 6));
        }

        editor.press("Backspace");

        expect(editor.current()).toEqual({
          depth: 1,
          item: false,
          text,
          offset: 0,
        });
        expect(await editor.written()).toBe(text);
        await editor.close();
      }
    });

    it("Enter leaves the only item when it is empty", async () => {
      const editor = await open(`${first}one`);
      editor.place("one", 0);
      editor.view.dispatch(editor.view.state.tr.delete(3, 6));

      editor.press("Enter");

      expect(editor.current()).toEqual({
        depth: 1,
        item: false,
        text: "",
        offset: 0,
      });
      expect(await editor.written()).toBe("");
      await editor.close();
    });

    const indent = " ".repeat(first.startsWith("1") ? 3 : 2);
    const nested = lines(
      `${first}one`,
      `${indent}${first}inner`,
      `${second}two`,
    );

    it("Backspace moves a nested item up one level, and then out", async () => {
      const editor = await open(nested);
      editor.place("inner", 0);

      editor.press("Backspace");
      expect(editor.current()).toEqual({
        depth: 3,
        item: true,
        text: "inner",
        offset: 0,
      });
      expect(await editor.written()).toBe(
        lines(`${first}one`, `${second}inner`, `${third}two`),
      );

      editor.press("Backspace");
      expect(editor.current()).toEqual({
        depth: 1,
        item: false,
        text: "inner",
        offset: 0,
      });
      await editor.close();
    });

    it("Enter moves an empty nested item up one level, and then out", async () => {
      const editor = await open(nested);
      editor.place("inner", 5);
      editor.press("Enter");
      expect(editor.current()).toEqual({
        depth: 5,
        item: true,
        text: "",
        offset: 0,
      });

      editor.press("Enter");
      expect(editor.current()).toEqual({
        depth: 3,
        item: true,
        text: "",
        offset: 0,
      });

      editor.press("Enter");
      expect(editor.current()).toEqual({
        depth: 1,
        item: false,
        text: "",
        offset: 0,
      });
      await editor.close();
    });
  });

  describe.each(["[x]", "[✅]", "[❌]"])("from a task marked %s", (mark) => {
    it("Enter at the end adds an unmarked task", async () => {
      const editor = await open(`- ${mark} done`);
      editor.place("done", 4);

      editor.press("Enter");
      editor.type("next");

      expect(await editor.written()).toBe(
        lines(`- ${mark} done`, "- [ ] next"),
      );
      await editor.close();
    });

    it("Enter in the middle keeps the mark above", async () => {
      const editor = await open(`- ${mark} donenext`);
      editor.place("donenext", 4);

      editor.press("Enter");

      expect(await editor.written()).toBe(
        lines(`- ${mark} done`, "- [ ] next"),
      );
      await editor.close();
    });

    it("Enter before the text adds the unmarked task above it", async () => {
      const editor = await open(`- ${mark} done`);
      editor.place("done", 0);

      editor.press("Enter");

      expect(editor.current()).toEqual({
        depth: 3,
        item: true,
        text: "done",
        offset: 0,
      });
      editor.place("", 0);
      editor.type("new");
      expect(await editor.written()).toBe(lines("- [ ] new", `- ${mark} done`));
      await editor.close();
    });

    it("Backspace removes the box and its mark", async () => {
      const editor = await open(`- ${mark} done`);
      editor.place("done", 0);

      editor.press("Backspace");

      expect(await editor.written()).toBe("done");
      await editor.close();
    });
  });

  it("Backspace elsewhere or with a selection is left to the editor", async () => {
    const editor = await open("- one\n- two");

    editor.place("two", 2);
    expect(editor.press("Backspace")).toBe(false);

    const from = editor.view.state.selection.from - 2;
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, from, from + 2),
      ),
    );
    editor.press("Backspace");

    expect(editor.current()).toEqual({
      depth: 3,
      item: true,
      text: "o",
      offset: 0,
    });
    await editor.close();
  });
});
