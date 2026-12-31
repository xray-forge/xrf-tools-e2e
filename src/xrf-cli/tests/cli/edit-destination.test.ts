import * as path from "node:path";

import { describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox } from "#/xrf-cli/test/sandbox";

const OMF = gamedata("meshes/omf/wpn_svd_hud_animation.omf");
const OGF = gamedata("meshes/ogf/dev_bolt_hud.ogf");
const THM = gamedata("textures/act_cat_bump.thm");

const box = new Sandbox(__filename);

// Every command that edits one file, in place or into --dest.
describe.each([
  ["xray-omf duplicate-motion", OMF, ["--from", "idle", "--to", "idle_copy"]],
  ["xray-omf filter-motions", OMF, ["--keep", "idle"]],
  ["xray-omf rename-motions", OMF, ["--map", "rename-map.json"]],
  ["xray-omf repack", OMF, []],
  ["xray-ogf fix", OGF, []],
  ["xray-ogf patch-motion-refs", OGF, ["--refs", "dynamics\\devices\\dev_bolt\\replacement"]],
  ["xray-ogf patch-texture-refs", OGF, ["--from", "wpn\\wpn_bolt", "--to", "wpn\\renamed"]],
  ["xray-thm patch-bump", THM, ["--to", "wpn\\wpn_pm\\wpn_pm_bump"]],
])("%s over an existing file", (command, source, options) => {
  const directory = command.replaceAll(" ", "-");

  const run = (from: string, to: string, extra: Array<string>, expectExit: number) =>
    box.run(
      command,
      [
        from,
        "--dest",
        to,
        ...options.map((it) => (it.endsWith(".json") ? box.at(`${directory}/${it}`) : it)),
        ...extra,
      ],
      { expectExit }
    );

  it("should need --force for another file, also in a dry run, and none for its own source", () => {
    const name = `other${path.extname(source)}`;
    const other = box.write(`${directory}/${name}`, "kept");
    const own = box.copyIn(source, `${directory}/own${path.extname(source)}`);

    box.write(`${directory}/rename-map.json`, JSON.stringify({ idle: "stand" }));

    const before = box.sha(`${directory}/${name}`);
    const refused = run(source, other, [], 1);

    expect(refused.stderr.join("\n")).toContain(`already holds what this run writes (${name})`);

    if (command !== "xray-omf repack") {
      run(source, other, ["--dry-run"], 1);
    }

    expect(box.sha(`${directory}/${name}`)).toBe(before);

    run(source, other, ["--force"], 0);
    expect(box.sha(`${directory}/${name}`)).not.toBe(before);

    run(own, own, [], 0);
    expect(box.sha(`${directory}/${path.basename(own)}`)).toBe(box.sha(`${directory}/${name}`));
  });
});
