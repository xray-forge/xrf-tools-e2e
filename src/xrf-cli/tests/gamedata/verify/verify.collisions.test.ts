import * as fs from "node:fs";
import * as path from "node:path";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { envelopeAt, type CommandEnvelope } from "#/xrf-cli/test/envelope";
import { Sandbox, type CliResult, type ManifestFile } from "#/xrf-cli/test/sandbox";

/**
 * A file whose name folds onto `k.dds` for the engine while the host keeps the two apart.
 *
 * @remarks
 * The engine lower-cases a name before looking it up, so two files of one source can normalize onto a single identity
 * and leave one of them unreachable. The obvious pair is `a.dds` beside `A.dds`, which needs a case-sensitive
 * filesystem to exist at all. U+212A KELVIN SIGN lower-cases to `k` in Unicode but is its own letter to NTFS's upcase
 * table and to ext4's byte comparison, so on Windows and Linux the pair is two files and one engine identity.
 */
const KELVIN_TEXTURE = "textures/\u212A.dds";

/**
 * Whether the filesystem under `root` keeps `k` and U+212A KELVIN SIGN as two files.
 *
 * @remarks
 * Case-insensitive APFS, the macOS default, applies full Unicode case folding and so stores the pair as one file. No
 * substitute pair exists there: a name only the engine folds would need a backslash, which NTFS refuses, or a case
 * difference, which APFS folds too, so the suite asks the host instead of assuming one.
 *
 * @param root - A directory on the filesystem the test writes to; the probe leaves nothing behind in it.
 * @returns `true` when both names exist side by side.
 */
function keepsKelvinApart(root: string): boolean {
  const probe: string = fs.mkdtempSync(path.join(root, "kelvin-probe-"));

  try {
    fs.writeFileSync(path.join(probe, "k"), "");
    fs.writeFileSync(path.join(probe, "\u212A"), "");

    return fs.readdirSync(probe).length === 2;
  } finally {
    fs.rmSync(probe, { recursive: true, force: true });
  }
}

const box = new Sandbox(__filename);
const KEEPS_KELVIN_APART: boolean = keepsKelvinApart(box.root);

// The title stays fixed because it keys the snapshots; the skipped placeholder carries the reason into the report.
(KEEPS_KELVIN_APART ? describe : describe.skip)("gamedata verify meets unreachable files", () => {
  let verify: CliResult;
  let emptyCheck: CliResult;
  let unrelatedIgnore: CliResult;
  let ignoredCollision: CliResult;
  let clean: CliResult;
  let inputs: Array<ManifestFile>;

  beforeAll(() => {
    // Formatter-shaped, CRLF included, so the selected check passes and the failing verdict can only come from
    // the project's own inputs.
    box.write("gamedata/configs/system.ltx", "[section]\r\nvalue = 1\r\n");
    box.write("gamedata/textures/k.dds", "");
    box.write(`gamedata/${KELVIN_TEXTURE}`, "");
    box.write("clean/configs/system.ltx", "[section]\r\nvalue = 1\r\n");
    box.write("clean/textures/k.dds", "");
    inputs = box.manifest();

    // Deliberately a check that has nothing to do with textures: a narrow selection must not hide a file the game
    // cannot load, which is the whole point of judging reachability beside the selection rather than inside it.
    verify = box.run("gamedata verify", [box.at("gamedata"), "--checks", "ltx", "--report", box.at("report.json")], {
      expectExit: 3,
    });
    emptyCheck = box.run(
      "gamedata verify",
      [box.at("gamedata"), "--checks", "scripts", "--report", box.at("empty-check.json")],
      { expectExit: 3 }
    );
    unrelatedIgnore = box.run(
      "gamedata verify",
      [
        box.at("gamedata"),
        "--checks",
        "scripts",
        "--ignore",
        "textures/wip",
        "--report",
        box.at("unrelated-ignore.json"),
      ],
      { expectExit: 3 }
    );
    // The VFS applies ignored prefixes while indexing each mount. Excluding this whole logical subtree leaves neither
    // colliding entry in the selected namespace, so a clean aggregate report is the intended result.
    ignoredCollision = box.run("gamedata verify", [
      box.at("gamedata"),
      "--checks",
      "scripts",
      "--ignore",
      "textures",
      "--report",
      box.at("ignored-collision.json"),
    ]);
    clean = box.run("gamedata verify", [box.at("clean"), "--checks", "scripts", "--report", box.at("clean.json")]);
  });

  // Both host paths, because either one alone leaves the reader unable to tell which file to remove or rename.
  it("should answer non-zero and name both files", () => {
    expect(verify).toMatchSnapshot();
  });

  it("should carry the collision as its own check", () => {
    const envelope: CommandEnvelope = envelopeAt(box.at("report.json"));

    expect(envelope.exitCode).toBe(3);
    expect(box.json("report.json")).toMatchSnapshot();
  });

  it("should retain unreachable paths when the selected check is empty", () => {
    expect(emptyCheck.exitCode).toBe(3);
    expect(box.json("empty-check.json")).toMatchObject({
      exitCode: 3,
      result: {
        status: "failed",
        checks: [
          { id: "coverage", status: "skipped", findings: [] },
          {
            id: "collisions",
            status: "failed",
            findings: [{ ruleId: "collisions.unreachable", subject: "textures/k.dds" }],
          },
          { id: "scripts", status: "passed", findings: [] },
        ],
      },
    });
  });

  it("should retain a collision outside the ignored logical subtree", () => {
    expect(unrelatedIgnore.exitCode).toBe(3);
    expect(box.json("unrelated-ignore.json")).toMatchObject({
      exitCode: 3,
      result: {
        status: "failed",
        checks: [
          { id: "coverage", status: "skipped", summary: "Every declared source opened", findings: [] },
          {
            id: "collisions",
            status: "failed",
            summary: "1 file(s) cannot be reached, another file claims their path",
            findings: [{ ruleId: "collisions.unreachable", subject: "textures/k.dds" }],
          },
          { id: "scripts", status: "passed", summary: "0/0 scripts valid", findings: [] },
        ],
      },
    });
  });

  it("should exclude an ignored collision from the mounted namespace", () => {
    expect(ignoredCollision.exitCode).toBe(0);
    expect(box.json("ignored-collision.json")).toMatchObject({
      exitCode: 0,
      result: {
        status: "passed",
        skippedMounts: [],
        checks: [
          { id: "coverage", status: "skipped", summary: "Every declared source opened", findings: [] },
          { id: "collisions", status: "skipped", summary: "No unreachable files", findings: [] },
          { id: "scripts", status: "passed", summary: "0/0 scripts valid", findings: [] },
        ],
      },
    });
  });

  it("should pass after removing only the colliding sibling", () => {
    expect(clean.exitCode).toBe(0);
    expect(box.json("clean.json")).toMatchObject({
      exitCode: 0,
      result: {
        status: "passed",
        checks: [
          { id: "coverage", status: "skipped", findings: [] },
          { id: "collisions", status: "skipped", findings: [] },
          { id: "scripts", status: "passed", findings: [] },
        ],
      },
    });
  });

  it("should preserve its inputs and write readable reports", () => {
    expect(
      box
        .manifest()
        .filter(
          (file) =>
            ![
              "report.json",
              "empty-check.json",
              "unrelated-ignore.json",
              "ignored-collision.json",
              "clean.json",
            ].includes(file.path)
        )
    ).toEqual(inputs);
    expect(box.json("empty-check.json")).toMatchSnapshot();
    expect(box.json("unrelated-ignore.json")).toMatchSnapshot();
    expect(box.json("ignored-collision.json")).toMatchSnapshot();
    expect(box.json("clean.json")).toMatchSnapshot();
    expect(
      box.manifest({
        normalized: [
          "report.json",
          "empty-check.json",
          "unrelated-ignore.json",
          "ignored-collision.json",
          "clean.json",
        ],
      })
    ).toMatchSnapshot();
  });
});

if (!KEEPS_KELVIN_APART) {
  it.skip("should skip: this host's filesystem folds U+212A KELVIN SIGN onto k, so the colliding pair cannot exist", () => {});
}
