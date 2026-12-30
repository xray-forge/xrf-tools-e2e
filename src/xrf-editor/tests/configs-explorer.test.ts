import * as path from "node:path";

import { $, $$, browser, expect } from "@wdio/globals";
import { before, describe, it } from "mocha";

import { EDITOR_RESOURCES_ROOT } from "#/xrf-editor/test/wdio.conf";
import { closeTool } from "#/xrf-editor/test/window-menu";

/** The committed fixture: one entry point, the file it includes, a schema file, and a broken parent. */
const CONFIGS: string = path.resolve(EDITOR_RESOURCES_ROOT, "gamedata/configs");

/** Where the open form reads a remembered path from, which is the only way a spec can fill a read-only field. */
const ROOT_FIELD_KEY: string = "xrf.form.configs-explorer.root";

describe("configs explorer", () => {
  before(async () => {
    await $('[data-testid="home-catalog"]').waitForExist({ timeout: 10_000 });

    // The path field is read-only and only a native dialog writes it, so the remembered value is the way in.
    await browser.execute(
      (key: string, value: string): void => window.localStorage.setItem(key, value),
      ROOT_FIELD_KEY,
      CONFIGS
    );

    await $('[data-testid="home-catalog"] [aria-label="Configs explorer"]').click();
    await $("button=Open").click();

    await $('[data-testid="configs-menu"]').waitForExist({ timeout: 20_000 });
  });

  it("lists the project and says what each config is to it", async () => {
    const menu = $('[data-testid="configs-menu"]');

    await expect(menu).toHaveText(expect.stringContaining("system.ltx"));
    await expect(menu).toHaveText(expect.stringContaining("weapons.schema.ltx"));

    // The role is the answer this tree gives that a filesystem listing cannot: which config resolves on its own, and
    // which one declares the rules the others are judged by. It is the icon's tint, so the title is where it is
    // readable - the row's own text is the file name and nothing else.
    await expect(menu.$('[title^="Entry point"]')).toBeExisting();
    await expect(menu.$('[title^="Schema file"]')).toBeExisting();
  });

  it("reads a config and colours what only the parser knows", async () => {
    // Double click, because selecting is inert: arrow keys move the selection and reading every row they cross would
    // resolve a config per keystroke. Exact text on the label span, since a partial match on the row would also match
    // `weapons.schema.ltx`.
    await $('[data-testid="configs-menu"]').$("span=system.ltx").doubleClick();

    const view = $('[data-testid="configs-document-view"]');

    await view.waitForExist({ timeout: 10_000 });

    // The text arrives from the backend decoded and split by the parser, so the numbering the gutter shows is the
    // numbering every finding and header is anchored to.
    await expect(view).toHaveText(expect.stringContaining("[system]"));
    await expect(view).toHaveText(expect.stringContaining("#include"));

    await expect($("*=This tool stopped rendering")).not.toBeExisting();
  });

  it("renders the document as addressable lines rather than one block of text", async () => {
    // That the listing is a listing, which is what lets a finding or a jump address one line. Whether it *windows*
    // them is pinned in `VirtualizedLines.test.tsx`, where the runner's windowing opt-out can be lifted; this fixture
    // is five lines long and could not tell the difference.
    const rows = await $$('[data-testid="configs-document-view"] [role="option"]');

    await expect(rows.length).toBeGreaterThan(0);
  });

  it("resolves an included config to what its entry point makes of it", async () => {
    // `w_base.ltx` is reached only through `system.ltx`, so its sections live in that resolution. What a person
    // opening it wants is what those sections came to, which is what the view narrows to.
    // Through the filter rather than the tree: a click on a directory row selects it, and only its chevron expands
    // it, so reaching a nested config by clicking is two different gestures. Search results open on one click.
    await $('[data-testid="configs-menu"]').$("input").setValue("w_base.ltx");

    // The result row carries its full label as a `title`, which is stable whatever element the list renders it in.
    const result = $('[aria-label="Config search results"]').$('[title="w_base.ltx"]');

    await result.waitForExist({ timeout: 10_000 });
    await result.click();
    await $('[data-testid="configs-authored-lines"]').waitForExist({ timeout: 20_000 });

    await $('button[aria-label="Resolved"]').click();

    const resolved = $('[data-testid="configs-resolved-lines"]');

    await resolved.waitForExist({ timeout: 20_000 });

    // Every field says where its value is written, which is the answer no other surface in the workspace gives.
    await expect(resolved).toHaveText(expect.stringContaining("[wpn_base]"));
    await expect(resolved).toHaveText(expect.stringContaining("written here"));

    // `wpn_child` inherits `$schema` and restates the rest, so the resolved child names the section it came from.
    await $('[data-testid="configs-sections-panel"]').$("span=wpn_child").click();

    await expect(resolved).toHaveText(expect.stringContaining("inherited from [wpn_base]"));
  });

  it("says what judges the selected section, binding and all", async () => {
    // `wpn_child` has no `$schema` line of its own. Nothing in the text of its header says it is a weapon, and the
    // resolution is what knows - which is the answer this panel exists to give.
    await $('[data-testid="configs-sections-panel"]').$("span=wpn_child").click();
    await $('[aria-label="Schema"]').click();

    const schema = $('[data-testid="configs-schema-panel"]');

    await schema.waitForExist({ timeout: 10_000 });

    await expect(schema).toHaveText(expect.stringContaining("$weapon"));
    await expect(schema).toHaveText(expect.stringContaining("inherited from [wpn_base]"));
    // The declared type beside the value the section supplies, which is the whole point of a typed inspector.
    await expect(schema).toHaveText(expect.stringContaining("u32"));
    await expect(schema).toHaveText(expect.stringContaining("4000"));
    // What the schema says for a person, and the value of a field that the section leaves out.
    await expect(schema).toHaveText(expect.stringContaining("A weapon that a trader sells."));
    await expect(schema).toHaveText(expect.stringContaining("rifle: Held in both hands."));
    await expect(schema).toHaveText(expect.stringContaining("not supplied, 1 by default"));
  });

  it("lists what is wrong with the whole root and opens the config a finding names", async () => {
    await $('[aria-label="Problems"]').click();

    const problems = $('[data-testid="configs-problems-panel"]');

    await problems.waitForExist({ timeout: 20_000 });

    // `w_bad.ltx` is reached through the wildcard include, so its schema failure is found by verifying the root and
    // reported against the file that writes it.
    await expect(problems).toHaveText(expect.stringContaining("w_bad.ltx"));
    await expect(problems).toHaveText(expect.stringContaining("wpn_bad"));

    await $('[data-testid="configs-problems-panel"]').$('[data-testid="editor-problems-row"]').click();

    // The jump: another config, opened as written, with the finding marked in its gutter. Read off the document
    // header rather than the toolbar, whose last crumb is the root the session was opened on and says nothing about
    // which config is on screen.
    await expect($('[data-testid="configs-document-header"]')).toHaveText(expect.stringContaining("w_bad.ltx"));

    await $('[data-testid="configs-authored-lines"]').waitForExist({ timeout: 20_000 });

    // The gutter of the line the finding names carries its mark. Matched as an element rather than by the icon's
    // accessible name: that name is an SVG `<title>` child, and wdio's text selectors look for HTML elements.
    const gutters = await $$('[data-testid="configs-authored-lines"] [data-testid="virtualized-lines-gutter"]');

    await expect(gutters[7]?.$("svg")).toBeExisting();
  });

  it("returns to the home screen without leaving the project open", async () => {
    await closeTool();

    await expect($('[data-testid="home-catalog"]')).toBeDisplayed();
  });
});
