import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * One page per command group, as the generator names them.
 */
const PAGES: ReadonlyArray<string> = [
  "archive.md",
  "crash.md",
  "dds.md",
  "dialog.md",
  "docs.md",
  "externs.md",
  "gamedata.md",
  "gamemtl.md",
  "icon.md",
  "level.md",
  "ltx.md",
  "object.md",
  "ogf.md",
  "omf.md",
  "particle.md",
  "spawn.md",
  "sprite.md",
  "thm.md",
  "translation.md",
];

describe("docs generate", () => {
  const box = new Sandbox(__filename);

  let generated: CliResult;
  let check: CliResult;
  let drifted: CliResult;
  let foreign: CliResult;
  let forced: CliResult;

  beforeAll(() => {
    // The only command that needs no input: the pages are rendered from the clap definitions, so
    // this covers the whole registered surface at once. Any command gaining, losing, or renaming an
    // argument moves a page hash in the manifest below.
    generated = box.run("docs generate", ["--dest", box.at("docs")]);
    check = box.run("docs generate", ["--dest", box.at("docs"), "--check"]);

    box.write("drifted/README.md", "# Not the generated docs\n");
    drifted = box.run("docs generate", ["--dest", box.at("drifted"), "--check"], { expectExit: 3 });

    // A page without the generated header is someone else's: refused unforced, left alone forced.
    box.write("foreign/notes.md", "# Notes\n");
    foreign = box.run("docs generate", ["--dest", box.at("foreign")], { expectExit: 1 });
    forced = box.run("docs generate", ["--dest", box.at("foreign"), "--force"]);
  });

  it("should refuse a directory holding a page it did not generate unless forced", () => {
    expect(foreign.stderr.join("\n")).toContain("did not generate (notes.md)");
    expect(forced.exitCode).toBe(0);
    expect(box.text("foreign/notes.md")).toEqual(["# Notes"]);
  });

  it("should generate a page per command group", () => {
    expect(generated).toMatchSnapshot();
  });

  it("should accept pages it just wrote", () => {
    expect(check).toMatchSnapshot();
  });

  it("should reject pages that drifted", () => {
    expect(drifted).toMatchSnapshot();
  });

  // The pages themselves, not hashes of them. They are a published artifact - `xrf-book` includes
  // this directory verbatim - so a change to a table, an anchor, or the wording of an option belongs
  // in the diff where it can be read. The manifest below still hashes everything, which is what
  // catches a page appearing or disappearing.
  it.each(PAGES)("should render %s", (page: string) => {
    expect(box.text(`docs/${page}`)).toMatchSnapshot();
  });

  // The list above pins only the pages it names, so a new command group's page would otherwise publish unread.
  it("should render every group page the list above pins", () => {
    const written: Array<string> = fs
      .readdirSync(box.at("docs"))
      .filter((name: string) => name !== "README.md")
      .sort();

    expect(written).toEqual([...PAGES].sort());
  });

  // The index is generated too, and it is the one page whose content is a claim about the others:
  // every group and every command, linked. A command added to the registry and not reaching here
  // would leave the reference quietly incomplete.
  it("should list every group and command in the index", () => {
    expect(box.text("docs/README.md")).toMatchSnapshot();
  });

  it("should write the expected pages", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
