import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const WRONG_ARGUMENTS: Array<string> = [
  "--size 0",
  "--size 20000",
  "--size 1024 --pixels-per-metre 1",
  "--rect 0,0,10",
  "--rect 100,100,-100,-100",
  "--time 24:00",
  "--backdrop blue",
  "--console r__gamma",
  "--format jpg",
  "--annotate houses",
  "--label",
  "--annotations over",
];

const place = (rect: string, texture: string): string => `[level_map]\nbound_rect = ${rect}\ntexture = ${texture}\n`;

/**
 * What `level render-map` refuses by the names, the configs and the files of the levels alone. The levels are empty
 * files, since none is opened, and no run asks for a GPU, so a machine without one records the same.
 */
describe("level render-map refusals", () => {
  const box = new Sandbox(__filename);
  const wrongArguments: Map<string, CliResult> = new Map();

  let noLevel: CliResult;
  let namedAndAll: CliResult;
  let missing: CliResult;
  let unbuilt: CliResult;
  let sameFile: CliResult;
  let notPlaced: CliResult;
  let noGround: CliResult;
  let noHeight: CliResult;
  let tooLarge: CliResult;
  let tooManySamples: CliResult;
  let existingMap: CliResult;
  let existingAnnotations: CliResult;
  let existingInDryRun: CliResult;
  let fileAsDestination: CliResult;

  const run = (args: Array<string>, expectExit: number = 1, destination: string = "maps"): CliResult =>
    box.run("level render-map", [box.at("gamedata"), "--source", "directory", "-d", box.at(destination), ...args], {
      expectExit,
    });

  beforeAll(() => {
    for (const level of ["bare", "copied", "flat", "original"]) {
      box.write(`gamedata/levels/${level}/level`, "");
      box.write(`gamedata/levels/${level}/level.geom`, "");
    }

    box.write("gamedata/levels/original/level.ltx", place("-100, -50, 100, 50", "map\\map_original"));
    box.write("gamedata/levels/copied/level.ltx", place("-100, -50, 100, 50", "map\\map_original"));
    box.write("gamedata/levels/flat/level.ltx", place("10, 10, -10, -10", "map\\map_flat"));
    box.write("gamedata/levels/unbuilt/level", "");
    box.write("maps/map_bare.png", "a map drawn by hand");
    box.write("maps/map_original.svg", "annotations drawn by hand");

    noLevel = run([], 2);
    namedAndAll = run(["--level", "bare", "--all-levels"], 2);
    missing = run(["--level", "bare", "--level", "missing"]);
    unbuilt = run(["--level", "unbuilt"]);
    sameFile = run(["--level", "original", "--level", "copied"]);
    notPlaced = run(["--level", "bare", "--area", "level-map"]);
    noGround = run(["--level", "flat"]);
    noHeight = run(["--level", "original", "--top", "0", "--bottom", "10"]);
    tooLarge = run(["--level", "original", "--pixels-per-metre", "1000"]);
    tooManySamples = run(["--level", "original", "--supersampling", "4"]);
    existingMap = run(["--level", "bare"]);
    existingAnnotations = run(["--level", "original", "--annotate", "patrols"]);
    existingInDryRun = run(["--level", "original", "--annotate", "patrols", "--dry-run"]);
    fileAsDestination = run(["--level", "original"], 1, "maps/map_bare.png");

    for (const args of WRONG_ARGUMENTS) {
      wrongArguments.set(args, run(["--level", "original", ...args.split(" ")], 2));
    }
  });

  it("should ask for the levels to draw", () => {
    expect(noLevel).toMatchSnapshot();
    expect(namedAndAll).toMatchSnapshot();
  });

  it("should name the levels there are for one there is not", () => {
    expect(missing).toMatchSnapshot();
  });

  it("should refuse a level without geometry", () => {
    expect(unbuilt).toMatchSnapshot();
  });

  it("should refuse two levels whose maps have one file", () => {
    expect(sameFile).toMatchSnapshot();
  });

  it("should refuse an area the level does not place, and one that covers nothing", () => {
    expect(notPlaced).toMatchSnapshot();
    expect(noGround).toMatchSnapshot();
  });

  it("should refuse heights with nothing between them", () => {
    expect(noHeight).toMatchSnapshot();
  });

  it("should refuse a scale or a supersampling too large for the map", () => {
    expect(tooLarge).toMatchSnapshot();
    expect(tooManySamples).toMatchSnapshot();
  });

  it("should refuse to replace a map, or its annotations alone, in a dry run too", () => {
    expect(existingMap).toMatchSnapshot();
    expect(existingAnnotations).toMatchSnapshot();
    expect(existingInDryRun).toEqual(existingAnnotations);
  });

  it("should refuse a destination that is a file", () => {
    expect(fileAsDestination).toMatchSnapshot();
  });

  it.each(WRONG_ARGUMENTS)("should refuse the arguments %s", (args) => {
    expect(wrongArguments.get(args)?.stderr).toMatchSnapshot();
  });

  it("should write nothing", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
