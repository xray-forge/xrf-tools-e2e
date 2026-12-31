import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * Creates a mono WAV of 16-bit samples at 8 kHz.
 *
 * @param samples - How many samples it holds.
 * @returns Bytes of the file.
 */
function createWave(samples: number): Buffer {
  const wave: Buffer = Buffer.alloc(44 + samples * 2, 1);

  wave.write("RIFF", 0, "latin1");
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write("WAVEfmt ", 8, "latin1");
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8_000, 24);
  wave.writeUInt32LE(16_000, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write("data", 36, "latin1");
  wave.writeUInt32LE(samples * 2, 40);

  return wave;
}

describe("sound import-xray", () => {
  const box = new Sandbox(__filename);
  const sound: string = resource("sounds/no_sound.ogg");

  let imported: CliResult;
  let refused: CliResult;
  let verified: CliResult;

  beforeAll(() => {
    box.copyIn(sound, "game/sounds/weapons/Pistol/Shot.ogg");
    box.copyIn(sound, "game/sounds/weapons/reload.ogg");
    fs.mkdirSync(box.at("game/sounds/ambient"));
    fs.writeFileSync(box.at("game/sounds/ambient/wind.wav"), createWave(100));

    imported = box.run("sound import-xray", [
      ...[box.at("game"), "--dest", box.at("tree")],
      ...["--report", box.at("imported.json")],
    ]);
    refused = box.run("sound import-xray", [box.at("game"), "--dest", box.at("tree")], { expectExit: 1 });
    box.run("sound import-xray", [box.at("game/sounds"), "--dest", box.at("rules"), "--definitions-only"]);
    verified = box.run("sound verify", [box.at("tree")]);
  });

  it("should name a sound that has no settings", () => {
    expect(imported).toMatchSnapshot();
    expect(box.json("imported.json")).toMatchSnapshot();
  });

  it("should copy every sound as it is, under its path in lower case", () => {
    // Read from the listing, since a file system may find a name in any case.
    expect(fs.readdirSync(box.at("tree/sounds/weapons/pistol"))).toEqual(["shot.ogg"]);
    expect(sha(box.at("tree/sounds/weapons/pistol/shot.ogg"))).toBe(sha(sound));
    expect(sha(box.at("tree/sounds/ambient/wind.wav"))).toBe(sha(box.at("game/sounds/ambient/wind.wav")));
  });

  it("should write the settings as rules, a file for each directory", () => {
    expect(box.text("tree/definitions/sounds/weapons.ltx")).toMatchSnapshot();
  });

  it("should write the same rules alone when asked for definitions only", () => {
    expect(fs.readdirSync(box.at("rules"))).toEqual(["definitions"]);
    expect(box.raw("rules/definitions/sounds/weapons.ltx")).toEqual(box.raw("tree/definitions/sounds/weapons.ltx"));
  });

  it("should refuse to replace sounds without force", () => {
    // The files are named below the destination with the host's separator.
    expect({ ...refused, stderr: refused.stderr.map((line) => line.split("\\").join("/")) }).toMatchSnapshot();
  });

  it("should write a tree that passes its check", () => {
    expect(verified).toMatchSnapshot();
  });

  it("should write nothing else", () => {
    expect(box.manifest({ normalized: ["imported.json"] })).toMatchSnapshot();
  });
});
