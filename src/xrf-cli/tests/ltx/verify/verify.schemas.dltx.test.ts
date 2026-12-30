import { beforeAll, describe, expect, it } from "@jest/globals";

import { ltxSchemasDltx } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * Schemas judge the document the dialect resolved, not the one on disk.
 *
 * @remarks
 * `[wpn_ak74]` satisfies its schema in the file that declares it. The patch beside it turns
 * `cost` into a word and deletes `rpm`, so the section the game would load fails - and only a run
 * that applied the patch can see it. Standard rules cannot reach the question at all: they refuse the
 * patch file and report the untouched section as valid, which is the more dangerous of the two
 * answers and the reason this tree is separate from `gamedata-dltx`, where the patch keeps a run
 * clean.
 */
describe("ltx verify schemas --dltx", () => {
  const box = new Sandbox(__filename);

  let standard: CliResult;
  let dltx: CliResult;
  let said: string;

  beforeAll(() => {
    standard = box.run("ltx verify", [ltxSchemasDltx("configs")], { expectExit: 3 });
    dltx = box.run("ltx verify", [ltxSchemasDltx("configs"), "--dltx"], { expectExit: 3 });

    said = [...dltx.stdout, ...dltx.stderr].join("\n");
  });

  it("should refuse the patch file and judge the section unpatched without the flag", () => {
    expect(standard).toMatchSnapshot();
  });

  it("should find no schema error in the file the patch has not reached", () => {
    // The one finding standard rules raise is the refusal to read the patch at all. The weapon itself
    // is reported as verified, which is exactly the false clean the dialect exists to remove.
    expect(standard.stdout).toContain("Verified 50.00%, 2 files, 1 sections, 2 fields");
    expect([...standard.stdout, ...standard.stderr].join("\n")).not.toContain("Ltx schema error");
  });

  it("should fail the resolved section with the flag", () => {
    expect(dltx).toMatchSnapshot();
  });

  it("should refuse the value the patch wrote", () => {
    expect(said).toContain("[wpn_ak74] cost : 'expensive' is no whole number from 0 to 4294967295");
  });

  it("should report a required field the patch removed", () => {
    expect(said).toContain("[wpn_ak74] rpm : is missing");
  });

  it("should name the file that declared the patched section, and the entry point that resolved it", () => {
    // The declaring file is what a modder opens to see the section; the entry point is what they re-run.
    expect(said).toContain(
      "in '<resources>/ltx-schemas-dltx/configs/items/w_ak74.ltx' resolved from '<resources>/ltx-schemas-dltx/configs/system.ltx' [wpn_ak74]"
    );
  });

  /**
   * The patch file that broke the value is still not named.
   *
   * @remarks
   * Section origin is per section, so a finding names where the section is declared, not which of the
   * files touching it supplied the offending value. `xrf-dltx` already records the winning file per
   * field in `LtxResolution::provenance`. Recorded so the gap is visible rather than assumed closed.
   */
  it("should not yet name the patch file that supplied the offending value", () => {
    expect(said).not.toContain("mod_system_xxx.ltx");
  });

  it("should write nothing in either mode", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
