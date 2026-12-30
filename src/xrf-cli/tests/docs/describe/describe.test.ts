import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

interface ICliDescription {
  sharedOptions: Array<{ id: string }>;
  groups: Array<{ slug: string; commands: Array<{ name: string; usage: string }> }>;
}

/**
 * What the internal `docs describe` writes. `xrf-tools` commits the description itself and tests it there.
 */
describe("docs describe", () => {
  const box = new Sandbox(__filename);

  let described: CliResult;
  let refused: CliResult;
  let description: ICliDescription;

  beforeAll(() => {
    described = box.run("docs describe", ["--dest", box.at("cli.json"), "--report", box.at("report.json")]);
    description = box.json("cli.json") as ICliDescription;
    refused = box.run("docs describe", [], { expectExit: 2 });
  });

  it("should describe every command of a public group", () => {
    expect(described.exitCode).toBe(0);
    expect(described.stdout.join("\n")).toMatch(/Described \d+ commands in .*cli\.json/);
    expect(description.groups.find(({ slug }) => slug === "xray-level")?.commands).toContainEqual(
      expect.objectContaining({ name: "compile", usage: expect.stringContaining("xrf-cli xray-level compile") })
    );
    expect(description.sharedOptions.map(({ id }) => id)).toContain("report");
  });

  it("should leave its own internal group out", () => {
    expect(description.groups.map(({ slug }) => slug)).not.toContain("docs");
  });

  it("should report how many commands it described", () => {
    expect(box.json("report.json")).toMatchObject({
      result: { commands: description.groups.flatMap(({ commands }) => commands).length },
    });
  });

  it("should need a file to write", () => {
    expect(refused.stderr.join("\n")).toContain("--dest <dest>");
  });
});
