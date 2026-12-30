import { describe, expect, it } from "@jest/globals";

import { type Game } from "#/xrf-game/test/game";
import { useGame } from "#/xrf-game/test/use-game";

describe("items", () => {
  const game: Game = useGame();

  it("should spend a used item, whose effect runs out after its time", async () => {
    await game.console("inventory give tonic");
    await game.wait(5);

    expect((await game.console("inventory")).join("\n")).toContain("tonic");

    await game.console("inventory quick_slot 1 tonic");
    await game.console("pause on");
    await game.console("inventory quick_use 1");
    await game.step(20);

    const drunk = await game.readObject();

    expect(drunk.effects.map((it) => it.effect)).toEqual(["strength"]);
    expect(drunk.inventory).toMatchObject({ weightKg: 0, maxWeightKg: 70 });

    await game.step(120);

    const sober = await game.readObject();
    const [applied, expired, ...others] = await game.readEffectEvents();

    expect(sober.effects).toEqual([]);
    expect(sober.inventory.maxWeightKg).toBe(50);
    expect(applied).toMatchObject({ kind: "applied", effect: "strength" });
    expect(expired).toMatchObject({ kind: "expired", effect: "strength" });
    // One second, in ticks of a hundredth.
    expect((expired?.tick ?? 0) - (applied?.tick ?? 0)).toBe(100);
    expect(others).toEqual([]);
  });

  it("should leave a dropped item on the ground of its level", async () => {
    await game.console("inventory give tonic");
    await game.wait(5);

    const [, tonic] = await game.console("inventory");
    const id: string = tonic?.trim().split(/\s+/)[0] ?? "";

    await game.console(`inventory drop ${id}`);
    await game.wait(5);

    expect((await game.readObject()).inventory.weightKg).toBe(0);
    expect(await game.readObject(id)).toMatchObject({ entity: "tonic", level: "north" });
  });
});
