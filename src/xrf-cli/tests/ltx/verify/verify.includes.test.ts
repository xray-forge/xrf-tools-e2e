import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("ltx verify includes", () => {
  const box = new Sandbox(__filename);

  let verify: CliResult;

  beforeAll(() => {
    box.write("configs/system.ltx", '#include "items.ltx"\n#include "generated.ltx"\n#include "mods\\*.ltx"\n');
    box.write("configs/items.ltx", '#include "absent.ltx"\n\n[item]\ncost = 100\n');
    box.write("configs/generated.ts", "// Builds generated.ltx.\n");

    verify = box.run("ltx verify", [box.at("configs")], { expectExit: 3 });
  });

  // A mask may match nothing, and a build writes the config beside its .ts source.
  it("should report only the include that names no file", () => {
    expect(verify).toMatchSnapshot();
  });
});
