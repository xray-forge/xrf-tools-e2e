import * as crypto from "node:crypto";
import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, sha, type CliResult, type ManifestFile } from "#/xrf-cli/test/sandbox";

const MAXIMUM_VOLUME_MEGABYTES = 1;
const MAXIMUM_VOLUME_BYTES = MAXIMUM_VOLUME_MEGABYTES * 1024 * 1024;

/** Textures no two of which fit one volume, so each lands in its own. */
const TEXTURES = ["textures/a.dds", "textures/b.dds", "textures/c.dds"];
const TEXTURE_BYTES = 600_000;

/**
 * Bytes LZ4 cannot shrink, the same on every run: a chain of digests seeded by `seed`.
 *
 * @param seed - Text the chain starts from.
 * @param bytes - How many bytes to answer.
 * @returns The bytes.
 */
function createNoise(seed: string, bytes: number): Buffer {
  const chunks: Array<Buffer> = [];
  let digest: Buffer = crypto.createHash("sha256").update(seed).digest();

  for (let size = 0; size < bytes; size += digest.length) {
    chunks.push(digest);
    digest = crypto.createHash("sha256").update(digest).digest();
  }

  return Buffer.concat(chunks).subarray(0, bytes);
}

describe("archive xrfdb volume set", () => {
  const box = new Sandbox(__filename);

  let split: CliResult;
  let file: CliResult;
  let directory: CliResult;
  let unpack: CliResult;

  beforeAll(() => {
    box.write("source/configs/system.ltx", "[section]\nkey = value\n".repeat(64));

    for (const name of TEXTURES) {
      fs.mkdirSync(box.at("source/textures"), { recursive: true });
      fs.writeFileSync(box.at(`source/${name}`), createNoise(name, TEXTURE_BYTES));
    }

    split = box.run("archive pack", [
      box.at("source"),
      "--dest",
      box.at("packed"),
      "--name",
      "mod",
      "--xrfdb",
      "--max-size",
      String(MAXIMUM_VOLUME_MEGABYTES),
    ]);
    file = box.run("archive extract", [
      box.at("packed"),
      "--file",
      "textures\\c.dds",
      "--dest",
      box.at("extracted/c.dds"),
    ]);
    directory = box.run("archive extract", [
      box.at("packed"),
      "--directory",
      "textures",
      "--dest",
      box.at("extracted/textures"),
    ]);
    unpack = box.run("archive unpack", [box.at("packed"), "--dest", box.at("unpacked"), "--silent"]);
  });

  it("should split the pack into numbered volumes under the cap", () => {
    const volumes: Array<ManifestFile> = box.manifest().filter((entry) => entry.path.startsWith("packed/"));

    expect(split).toMatchSnapshot();
    expect(volumes.map((volume) => volume.path)).toEqual([
      "packed/mod.xrfdb0",
      "packed/mod.xrfdb1",
      "packed/mod.xrfdb2",
    ]);

    for (const volume of volumes) {
      expect(volume.size).toBeLessThanOrEqual(MAXIMUM_VOLUME_BYTES);
    }
  });

  it("should extract one file and one directory from across the set", () => {
    expect(file.exitCode).toBe(0);
    expect(directory.exitCode).toBe(0);
    expect(box.sha("extracted/c.dds")).toBe(sha(box.at("source/textures/c.dds")));

    for (const name of TEXTURES) {
      expect(box.sha(`extracted/${name}`)).toBe(sha(box.at(`source/${name}`)));
    }
  });

  it("should unpack the whole set byte for byte", () => {
    expect(unpack.exitCode).toBe(0);

    for (const name of ["configs/system.ltx", ...TEXTURES]) {
      expect(box.sha(`unpacked/gamedata/${name}`)).toBe(sha(box.at(`source/${name}`)));
    }
  });

  it("should write the expected files", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
