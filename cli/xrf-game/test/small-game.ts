import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

import { CLI_EXECUTABLE, resource } from "../../xrf-cli/test/constants";
import { ENGINE_MATERIALS, writeGameMaterials } from "../../xrf-cli/test/game-materials";

import { GAME_EXECUTABLE, GAME_RESOURCES_ROOT } from "./constants";

/** Synthetic level of the CLI suite that the small game is made of. */
const SOURCE_LEVEL: string = "chain";

/** Names the one built level is played under. The definitions tell what each of them holds. */
const LEVELS: Array<string> = ["north", "south"];

/**
 * Builds the small game: two levels, a player and the items the tests use, with nothing of a real game in it.
 *
 * @remarks
 * The level is compiled once from the CLI suite's `chain` scene and copied under each name, since the tests tell levels
 * apart by what is placed on them. Its X-Ray spawn gives the graph of the level alone: levels, links and placements are
 * the committed definitions.
 *
 * @param destination - Root of the tree to write.
 */
export function buildSmallGame(destination: string): void {
  const at = (relative: string): string => path.join(destination, relative);
  const levels: string = at("levels");
  const definitions: string = at("definitions/levels");
  const rawdata: string = `${destination}-rawdata`;

  fs.cpSync(resource("levels/chain/gamedata"), destination, { recursive: true });
  fs.cpSync(resource("levels/chain/rawdata"), rawdata, { recursive: true });
  writeGameMaterials(at("gamemtl.xr"), ENGINE_MATERIALS);
  writeEmptyParticles(at("particles.xr"));

  run(CLI_EXECUTABLE, [
    "xray-level",
    "build",
    path.join(rawdata, "levels", `${SOURCE_LEVEL}.level`),
    "--dest",
    path.join(levels, SOURCE_LEVEL),
    "--game-materials",
    at("gamemtl.xr"),
    "--textures",
    at("textures"),
  ]);
  run(CLI_EXECUTABLE, [
    "xray-level",
    "compile",
    path.join(levels, SOURCE_LEVEL),
    "--steps",
    "geometry,light,details,ai",
    "--quality",
    "draft",
    "--backend",
    "cpu",
    "--gamedata",
    destination,
  ]);
  run(CLI_EXECUTABLE, ["xray-spawn", "build", destination, "--dest", at("spawns/all.spawn"), "--start", SOURCE_LEVEL]);

  // The import reads the small game's own configs, and writes the damage types and the level's graph.
  fs.cpSync(path.join(GAME_RESOURCES_ROOT, "gamedata/configs"), at("configs"), { recursive: true });
  run(GAME_EXECUTABLE, ["import-xray-definitions", at("definitions"), "--root", destination]);

  for (const level of LEVELS) {
    fs.cpSync(path.join(levels, SOURCE_LEVEL), path.join(levels, level), { recursive: true });
    fs.copyFileSync(path.join(definitions, `${SOURCE_LEVEL}.graph`), path.join(definitions, `${level}.graph`));
  }

  // The level is played under its two names alone.
  fs.rmSync(path.join(levels, SOURCE_LEVEL), { recursive: true });
  fs.rmSync(path.join(definitions, `${SOURCE_LEVEL}.ltx`));
  fs.rmSync(path.join(definitions, `${SOURCE_LEVEL}.graph`));
  fs.cpSync(path.join(GAME_RESOURCES_ROOT, "gamedata"), destination, { recursive: true });
}

/**
 * Writes a particle library without effects: its version chunk alone, `particles.xr` of version 1.
 *
 * @param destination - Destination library path.
 */
function writeEmptyParticles(destination: string): void {
  const chunk: Buffer = Buffer.alloc(10);

  chunk.writeUInt32LE(1, 0);
  chunk.writeUInt32LE(2, 4);
  chunk.writeUInt16LE(1, 8);
  fs.writeFileSync(destination, chunk);
}

function run(executable: string, parameters: Array<string>): void {
  const { error, status, stdout, stderr } = cp.spawnSync(executable, parameters, {
    encoding: "utf8",
    windowsHide: true,
  });

  if (error ?? status !== 0) {
    throw new Error(
      `The small game was not built: '${path.basename(executable)} ${parameters.join(" ")}' failed with ` +
        `${error?.message ?? `exit code ${status}`}.\n${stdout}\n${stderr}`
    );
  }
}
