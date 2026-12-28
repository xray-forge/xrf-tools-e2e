import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * How the internal `docs generate` treats a directory. `xrf-tools` commits the pages themselves and tests them there.
 */
describe("docs generate", () => {
  const box = new Sandbox(__filename);

  let generated: CliResult;
  let check: CliResult;
  let drifted: CliResult;
  let cleaned: CliResult;
  let foreign: CliResult;
  let forced: CliResult;

  beforeAll(() => {
    generated = box.run("docs generate", ["--dest", box.at("docs")]);
    check = box.run("docs generate", ["--dest", box.at("docs"), "--check"]);

    // A missing page, and a page of a command group that no longer exists.
    box.run("docs generate", ["--dest", box.at("drifted")]);
    box.write("drifted/former/list.md", box.text("drifted/level/info.md").join("\n"));
    fs.rmSync(box.at("drifted/level/info.md"));
    drifted = box.run("docs generate", ["--dest", box.at("drifted"), "--check"], { expectExit: 3 });
    cleaned = box.run("docs generate", ["--dest", box.at("drifted")]);

    // A page without the generated header is someone else's: refused unforced, left alone forced.
    box.write("foreign/notes.md", "# Notes\n");
    foreign = box.run("docs generate", ["--dest", box.at("foreign")], { expectExit: 1 });
    forced = box.run("docs generate", ["--dest", box.at("foreign"), "--force"]);
  });

  it("should generate the pages", () => {
    expect(generated).toMatchSnapshot();
  });

  it("should leave its own internal group out of the pages", () => {
    expect(fs.existsSync(box.at("docs/level/compile.md"))).toBe(true);
    expect(fs.existsSync(box.at("docs/docs"))).toBe(false);
  });

  it("should accept pages it just wrote", () => {
    expect(check).toMatchSnapshot();
  });

  it("should reject pages that drifted", () => {
    expect(drifted).toMatchSnapshot();
  });

  it("should remove the directory of a command group that no longer exists", () => {
    expect(cleaned).toMatchSnapshot();
    expect(fs.existsSync(box.at("drifted/former"))).toBe(false);
    expect(fs.existsSync(box.at("drifted/level/info.md"))).toBe(true);
  });

  it("should refuse a directory holding a page it did not generate unless forced", () => {
    expect(foreign.stderr.join("\n")).toContain("did not generate (notes.md)");
    expect(forced.exitCode).toBe(0);
    expect(box.text("foreign/notes.md")).toEqual(["# Notes"]);
  });
});
