import { describe, expect, it } from "@jest/globals";

import { type Game, type IGameObject } from "#/xrf-game/test/game";
import { useGame } from "#/xrf-game/test/use-game";

describe("travel", () => {
  const game: Game = useGame();

  it("should take the player to the link's arrival with its items and effects", async () => {
    await game.console("inventory give tonic");
    await game.console("effects apply burden");
    await game.wait(5);
    await game.travel("south");

    const player: IGameObject = await game.readObject();

    expect(player).toMatchObject({ level: "south", inventory: { weightKg: 0.5, maxWeightKg: 40 } });
    expect(player.effects.map((it) => it.effect)).toEqual(["burden"]);
    expect(player.positionM[0]).toBeCloseTo(-3.5, 1);
    expect(player.positionM[2]).toBeCloseTo(-3.5, 1);
  });

  it("should keep what was left on a level until the player returns", async () => {
    await game.console("inventory give tonic");
    await game.wait(5);

    const id: string = (await game.console("inventory"))[1]?.trim().split(/\s+/)[0] ?? "";

    await game.console(`inventory drop ${id}`);
    await game.wait(50);
    await game.travel("south");
    await game.wait(20);

    expect(await game.readObject(id)).toMatchObject({ entity: "tonic", level: "north" });

    await game.travel("north");

    expect(await game.readObject()).toMatchObject({ level: "north" });
    expect(await game.readObject(id)).toMatchObject({ entity: "tonic", level: "north" });
  });
});
