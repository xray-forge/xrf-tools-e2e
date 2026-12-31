import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata, resource } from "#/xrf-cli/test/constants";
import { Sandbox } from "#/xrf-cli/test/sandbox";

const DESCRIPTION = gamedata("configs/ui/textures_descr/ui_test_sheet.xml");
const SHEET = gamedata("textures/ui/ui_test_sheet.dds");

const box = new Sandbox(__filename);

beforeAll(() => {
  box.run("sprite unpack-description", [DESCRIPTION, "--base", gamedata("textures"), "--dest", box.at("pictures")]);
});

// Commands that write a set of files named after their input, run again over their own output.
describe.each([
  ["sprite unpack-equipment", [SHEET, "--system-ltx", gamedata("configs/system.ltx")], "test_icon_a.dds"],
  ["sprite pack-description", [DESCRIPTION, "--base", box.at("pictures")], "ui/ui_test_sheet.dds"],
  ["translation build", [resource("translations"), "--language", "eng"], "eng/st_ui.xml"],
])("%s run again", (command, input, output) => {
  const directory = command.replaceAll(" ", "-");
  const file = `${directory}/${output}`;

  it("should keep an existing file unless forced", () => {
    const run = (extra: Array<string>, expectExit: number) =>
      box.run(command, [...input, "--dest", box.at(directory), ...extra], { expectExit });

    run([], 0);

    const written = box.sha(file);

    box.write(file, "edited");

    const edited = box.sha(file);
    const refused = run([], 1);

    expect(refused.stderr.join("\n")).toContain("already holds what this run writes");
    expect(box.sha(file)).toBe(edited);

    run(["--force"], 0);
    expect(box.sha(file)).toBe(written);
  });
});
