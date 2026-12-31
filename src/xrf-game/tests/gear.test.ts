import { describe, expect, it } from "@jest/globals";

import { type Game } from "#/xrf-game/test/game";
import { useGame } from "#/xrf-game/test/use-game";

const SAVE: string = "e2e gear";

describe("gear", () => {
  const game: Game = useGame();

  it("should let its wearer carry more, until it is taken off with the places it gives", async () => {
    await game.give("jacket", "amulet");

    const worn = await game.readObject();

    expect(worn.worn.map((it) => it.slot)).toEqual(["outfit", "belt"]);
    expect(worn.inventory).toMatchObject({ weightKg: 4, maxWeightKg: 65 });

    const { id } = await game.findItem("jacket");

    await game.console(`inventory move ${id} pack`);
    await game.wait(5);

    const bare = await game.readObject();

    // The belt is gone with the jacket, so the amulet is in the pack too.
    expect(bare.worn).toEqual([]);
    expect(bare.inventory).toMatchObject({ weightKg: 4, maxWeightKg: 50 });
    expect((await game.findItem("amulet")).place).toBe("pack");
  });

  it("should weaken a hit by the armour worn, and by the plate in it", async () => {
    expect(await game.readPowerLeft()).toMatchObject({ cut: 1, bullet: 1, burn: 1 });

    await game.give("jacket");

    expect(await game.readPowerLeft()).toMatchObject({ cut: 0.5, bullet: 1, burn: 1 });

    const { id } = await game.findItem("jacket");

    await game.console(`inventory move ${id} pack`);
    await game.give("plate_carrier", "steel_plate");

    expect(await game.readPowerLeft()).toMatchObject({ cut: 1, bullet: 1, burn: 1 });

    await game.put("plate_carrier", "steel_plate");

    expect((await game.readObject()).worn.map((it) => it.slot)).toEqual(["outfit", "plate"]);
    expect(await game.readPowerLeft()).toMatchObject({ cut: 1, bullet: 0.25, burn: 1 });
  });

  it("should keep what it holds after a load and on another level", async () => {
    await game.give("plate_carrier", "steel_plate", "field_bag", "bandage", "tonic");
    await game.put("plate_carrier", "steel_plate");
    await game.put("field_bag", "bandage");
    await game.put("field_bag", "tonic");

    const { worn, inventory } = await game.readObject();
    const { id: bag } = await game.findItem("field_bag");
    const packed = await game.listItems(bag);

    expect(inventory.weightKg).toBe(8);
    expect(packed).toMatchObject([
      { entity: "bandage", place: "pouch" },
      { entity: "tonic", place: "" },
    ]);

    await game.console(`save ${SAVE}`);
    await game.startNew();

    expect((await game.readObject()).inventory.weightKg).toBe(0);

    await game.settle(`load ${SAVE}`);

    expect(await game.readObject()).toMatchObject({ worn, inventory });
    expect(await game.listItems(bag)).toEqual(packed);

    await game.travel("south");

    expect(await game.readObject()).toMatchObject({ level: "south", worn, inventory });
    expect(await game.listItems(bag)).toEqual(packed);
    expect(await game.readPowerLeft()).toMatchObject({ bullet: 0.25 });

    await game.console(`saves delete ${SAVE}`);
  });

  it("should refill a slot from the pack when its item is dropped", async () => {
    await game.give("rock", "rock");

    const first = await game.findItem("rock", "throwable");
    const next = await game.findItem("rock", "pack");

    await game.console(`inventory drop ${first.id}`);
    await game.wait(5);

    expect(await game.findItem("rock")).toEqual({ ...next, place: "throwable" });
  });
});
