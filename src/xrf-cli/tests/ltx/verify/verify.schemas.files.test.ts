import { beforeAll, describe, expect, it } from "@jest/globals";

import { ltxSchemaFiles } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * How sections find their schemas when several files declare them.
 *
 * @remarks
 * `[$item]` inherits from a schema of another file, and no file includes either. `[wounded@guard]` has no `$schema`
 * line, and takes `[$wounded]` by the part of its name before the `@`.
 */
describe("ltx verify schemas of several files", () => {
  const box = new Sandbox(__filename);

  let verify: CliResult;

  beforeAll(() => {
    verify = box.run("ltx verify", [ltxSchemaFiles("configs"), "--verbose"]);
  });

  it("should judge a section by the fields its schema inherits from another file", () => {
    expect(verify.stdout.join("\n")).toContain("[wpn_ak74] class");
  });

  it("should give a section the schema of its name before the @", () => {
    expect(verify.stdout.join("\n")).toContain("[wounded@guard] hp");
  });

  it("should find nothing wrong in the tree", () => {
    expect(verify).toMatchSnapshot();
  });
});
