import { describe, expect, it } from "@jest/globals";

import { type Game, type IGameObject } from "#/xrf-game/test/game";
import { useGame } from "#/xrf-game/test/use-game";

describe("new game", () => {
  const game: Game = useGame();

  it("should stand the player where the definitions place it, facing as placed", async () => {
    const player: IGameObject = await game.readObject();

    expect(player).toMatchObject({ entity: "actor", level: "north", health: 1, effects: [] });
    expect(player.positionM[0]).toBeCloseTo(0, 1);
    expect(player.positionM[2]).toBeCloseTo(-3.5, 1);
    // The placement is turned 90 degrees to the left, and the console tells turns to the right.
    expect((await game.console("status")).join("\n")).toContain("heading -90.0°");
  });

  it("should walk the player forward, the way it faces", async () => {
    await game.hold("W", 500);

    const { positionM } = await game.readObject();

    expect(positionM[0]).toBeLessThan(-0.3);
    expect(positionM[2]).toBeCloseTo(-3.5, 1);
  });

  it("should start over with nothing of the game before", async () => {
    await game.console("inventory give tonic");
    await game.wait(5);

    expect((await game.readObject()).inventory.weightKg).toBe(0.5);

    await game.startNew();

    expect((await game.readObject()).inventory.weightKg).toBe(0);
  });
});
