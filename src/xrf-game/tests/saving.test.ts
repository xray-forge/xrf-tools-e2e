import { describe, expect, it } from "@jest/globals";

import { type Game, type IGameObject } from "#/xrf-game/test/game";
import { useGame } from "#/xrf-game/test/use-game";

const SAVE: string = "e2e saving";

describe("saving", () => {
  const game: Game = useGame();

  const satiety = (player: IGameObject): number =>
    player.attributes.find((it) => it.attribute === "satiety")?.base ?? Number.NaN;

  it("should bring back the player as saved, whatever came after", async () => {
    await game.console("inventory give tonic");
    await game.console("attributes set satiety 0.5");
    await game.console("effects apply burden");
    await game.wait(5);
    await game.console(`save ${SAVE}`);

    const saved: IGameObject = await game.readObject();

    expect(saved.inventory).toMatchObject({ weightKg: 0.5, maxWeightKg: 40 });

    await game.console("inventory give tonic");
    await game.console("attributes set satiety 0.9");
    await game.console("effects clear");
    await game.hold("W", 500);

    const changed: IGameObject = await game.readObject();

    expect(changed.inventory).toMatchObject({ weightKg: 1, maxWeightKg: 50 });
    expect(changed.effects).toEqual([]);
    expect(satiety(changed)).toBeCloseTo(0.9, 2);
    expect(changed.positionM[0]).toBeLessThan(-0.3);

    await game.settle(`load ${SAVE}`);

    const loaded: IGameObject = await game.readObject();

    expect(loaded.inventory).toEqual(saved.inventory);
    expect(loaded.effects.map((it) => it.effect)).toEqual(["burden"]);
    expect(satiety(loaded)).toBeCloseTo(0.5, 2);
    expect(loaded.positionM[0]).toBeCloseTo(saved.positionM[0], 1);
    expect(loaded.positionM[2]).toBeCloseTo(saved.positionM[2], 1);

    await game.console(`saves delete ${SAVE}`);
  });

  it("should forget the events of the game that a load replaced", async () => {
    await game.console(`save ${SAVE}`);
    await game.console("effects apply burden");
    await game.wait(5);

    expect(await game.readEffectEvents()).toHaveLength(1);

    await game.settle(`load ${SAVE}`);

    expect(await game.readEffectEvents()).toEqual([]);

    await game.console(`saves delete ${SAVE}`);
  });

  it("should open the level a save was made on, from a game on another", async () => {
    await game.console("inventory give tonic");
    await game.console("effects apply burden");
    await game.wait(5);
    await game.travel("south");
    await game.hold("W", 500);
    await game.console(`save ${SAVE}`);

    const saved: IGameObject = await game.readObject();

    expect(saved).toMatchObject({ level: "south" });
    // Away from the link's arrival, where a player who was only moved to the level would stand.
    expect(Math.hypot(saved.positionM[0] + 3.5, saved.positionM[2] + 3.5)).toBeGreaterThan(0.3);

    await game.startNew();

    expect(await game.readObject()).toMatchObject({ level: "north", inventory: { weightKg: 0 } });

    await game.settle(`load ${SAVE}`);

    const loaded: IGameObject = await game.readObject();

    expect(loaded).toMatchObject({ level: "south", inventory: saved.inventory });
    expect(loaded.effects.map((it) => it.effect)).toEqual(["burden"]);
    expect(loaded.positionM[0]).toBeCloseTo(saved.positionM[0], 1);
    expect(loaded.positionM[2]).toBeCloseTo(saved.positionM[2], 1);

    await game.travel("north");

    expect(await game.readObject()).toMatchObject({ level: "north", inventory: saved.inventory });

    await game.console(`saves delete ${SAVE}`);
  });

  it("should refuse a save that does not exist, and play on", async () => {
    await expect(game.console("load e2e nothing")).rejects.toThrow("e2e nothing");
    await game.wait(5);

    expect(await game.readObject()).toMatchObject({ level: "north" });
  });
});
