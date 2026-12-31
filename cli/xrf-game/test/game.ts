import { SMALL_GAME_ROOT } from "./constants";
import { GameBridge } from "./game-bridge";
import { type GameTrace } from "./game-trace";

import { type Optional } from "#/types";

/** Attribute of a creature, as the inspector reads it. */
export interface IGameAttribute {
  attribute: string;
  base: number;
  value: number;
}

/** Object of the game, as far as the tests read it. */
export interface IGameObject {
  id: number;
  entity: string;
  level: string;
  health: number;
  positionM: [number, number, number];
  attributes: Array<IGameAttribute>;
  effects: Array<{ effect: string }>;
  worn: Array<{ slot: string }>;
  inventory: { weightKg: number; maxWeightKg: number };
}

/** Item of an inventory, as the console lists it. */
export interface IGameItem {
  id: number;
  entity: string;
  /** Name of its slot, or `pack`; empty for an item loose in another. */
  place: string;
}

/** Change of an effect on a creature. */
export interface IGameEffectEvent {
  tick: number;
  kind: string;
  effect: string;
}

/** Longest wait for a load or a level change, which take well under a second here. */
const WAIT_MS: number = 10_000;

/** Ticks in which the picture fades in after a level change, half a second. */
const FADE_TICKS: number = 50;

/** Ticks in which the game has taken a command and shows what it did. */
const COMMAND_TICKS: number = 5;

/** Placement of the player in the small game. */
export const PLAYER: string = "north.player";

/**
 * Small game under test, drawn offscreen and driven through its MCP bridge.
 */
export class Game {
  private readonly bridge: GameBridge;
  private readonly trace: GameTrace;
  private isLaunched: boolean = false;

  /**
   * @param trace - Trace of the test file that plays the game.
   */
  public constructor(trace: GameTrace) {
    this.bridge = new GameBridge(trace);
    this.trace = trace;
  }

  /** Launches the game at its menu. */
  public async launch(): Promise<void> {
    await this.bridge.connect();
    await this.bridge.call("game_start", {
      root: SMALL_GAME_ROOT,
      offscreen: true,
      window_input: "off",
      no_cache: true,
      set: ["render.frame_rate.limit=30", "upscaling.scale=performance"],
    });
    this.isLaunched = true;
  }

  /** Starts a new game with a fixed seed, over the one played if any. */
  public async startNew(): Promise<void> {
    await this.settle("start 7");
  }

  /**
   * Runs a console line that opens or loads a game, and waits until it is played.
   *
   * @param line - Console line.
   */
  public async settle(line: string): Promise<void> {
    await this.waitFor({ flow: "playing", console: line });
  }

  /**
   * Moves the player to a level by the link that leads there, and waits until it plays there in full picture.
   *
   * @remarks
   * The game crosses to a level it still holds in memory without a load, so the level is what tells that it arrived.
   *
   * @param level - Name of the level.
   */
  public async travel(level: string): Promise<void> {
    await this.waitFor({ level_active: level, console: `travel ${level}` });
    await this.waitFor({ flow: "playing" });
    await this.wait(FADE_TICKS);
  }

  /**
   * Runs a console line, and fails when the game refuses it.
   *
   * @param line - Console line.
   * @returns The lines of its answer.
   */
  public async console(line: string): Promise<Array<string>> {
    return JSON.parse(await this.bridge.call("game_console", { line })).lines;
  }

  /**
   * Waits for the game to run on.
   *
   * @param ticks - Number of ticks, a hundredth of a second each.
   */
  public async wait(ticks: number): Promise<void> {
    await this.waitFor({ ticks });
  }

  /**
   * Runs a paused game on by an exact number of ticks, however slow the computer is, and leaves it paused.
   *
   * @param ticks - Number of ticks, a hundredth of a second each.
   */
  public async step(ticks: number): Promise<void> {
    await this.waitFor({ ticks, console: `step ${ticks}` });
  }

  /**
   * Holds a key down, as a player does, and waits until the player stands still again.
   *
   * @param key - Key, such as `W`.
   * @param milliseconds - Time it is held.
   */
  public async hold(key: string, milliseconds: number): Promise<void> {
    await this.bridge.call("game_input", {
      inputs: [
        { type: "down", key },
        { type: "wait", ms: milliseconds },
        { type: "up", key },
      ],
    });

    let before: Optional<string>;
    let position: string = String((await this.readObject()).positionM);

    while (position !== before) {
      await this.wait(COMMAND_TICKS);

      before = position;
      position = String((await this.readObject()).positionM);
    }
  }

  /**
   * Reads an object of the game.
   *
   * @param object - Its id or placement key, the player by default.
   * @returns What the inspector tells of it.
   */
  public async readObject(object: string = PLAYER): Promise<IGameObject> {
    return JSON.parse(await this.bridge.call("game_read", { what: "object", object }));
  }

  /**
   * Runs an action of the game on the player, and fails when the game refuses it.
   *
   * @param action - Name of the action.
   * @param parameters - Its parameters, in the order of its console line.
   */
  public async act(action: string, ...parameters: Array<string | number>): Promise<void> {
    const { id } = await this.readObject();

    await this.console(["action", action, id, ...parameters].join(" "));
  }

  /**
   * Gives the player items, which go to their slots as taken ones do.
   *
   * @param entities - Entity of each item.
   */
  public async give(...entities: Array<string>): Promise<void> {
    for (const entity of entities) {
      await this.act("give_item", entity);
    }

    await this.wait(COMMAND_TICKS);
  }

  /**
   * Puts an item that the player carries into another.
   *
   * @param holder - Entity of the item that holds others.
   * @param entity - Entity of the item to put there.
   */
  public async put(holder: string, entity: string): Promise<void> {
    const { id } = await this.findItem(holder);

    await this.console(`inventory put ${id} ${(await this.findItem(entity)).id}`);
    await this.wait(COMMAND_TICKS);
  }

  /**
   * Lists the items of an inventory.
   *
   * @param holder - Id of the creature or item that holds them, the player by default.
   * @returns The items, without those that are in others.
   */
  public async listItems(holder?: number): Promise<Array<IGameItem>> {
    const lines: Array<string> = await this.console(holder === undefined ? "inventory" : `inventory ${holder}`);

    return lines.flatMap((line) => {
      const [, id, entity, place] = /^\s*(\d+)\s+(\S+)\s+(\S*)\s+[\d.]+ kg/.exec(line) ?? [];

      return id && entity ? [{ id: Number(id), entity, place: place ?? "" }] : [];
    });
  }

  /**
   * Finds an item that the player holds, and fails without one.
   *
   * @param entity - Entity of the item.
   * @param place - Place it is in, any by default.
   * @returns The first such item.
   */
  public async findItem(entity: string, place?: string): Promise<IGameItem> {
    const items: Array<IGameItem> = await this.listItems();
    const item: Optional<IGameItem> = items.find(
      (it) => it.entity === entity && (place === undefined || it.place === place)
    );

    if (!item) {
      throw new Error(`The player holds no ${entity}${place ? ` in ${place}` : ""}: ${JSON.stringify(items)}`);
    }

    return item;
  }

  /**
   * Weighs a hit of power 1 of each damage type on the player, without hitting.
   *
   * @returns The power each has left past all that protects the player, by damage type.
   */
  public async readPowerLeft(): Promise<Record<string, number>> {
    const table: { rows: Array<{ damageType: string; powerLeft: number }> } = JSON.parse(
      await this.bridge.call("game_read", { what: "damage_table" })
    );

    return Object.fromEntries(table.rows.map((row) => [row.damageType, row.powerLeft]));
  }

  /**
   * Reads the changes of effects since the game began or was loaded.
   *
   * @returns The changes, oldest first.
   */
  public async readEffectEvents(): Promise<Array<IGameEffectEvent>> {
    return JSON.parse(await this.bridge.call("game_read", { what: "effect_events" })).events.reverse();
  }

  /**
   * Keeps a picture of the game in the trace.
   *
   * @param title - What the picture shows.
   */
  public async takePicture(title: string): Promise<void> {
    this.trace.keepPicture(JSON.parse(await this.bridge.call("game_capture")).path, title);
  }

  /**
   * Quits the game and closes its bridge. It fails when the game did not exit cleanly, or logged an error in its run or
   * on its way out.
   */
  public async quit(): Promise<void> {
    try {
      // A game that never ran has failed its launch already.
      if (this.isLaunched) {
        const exit: string = await this.bridge.call("game_quit");
        // The log of the last game, once none is driven.
        const report: string = await this.bridge.call("game_errors");

        if (!exit.endsWith("exit code 0") || !/^(?:No error or warning|0 errors and )/m.test(report)) {
          throw new Error(`The game failed in its run. ${exit}:\n${report}`);
        }
      }
    } finally {
      await this.bridge.close();
    }
  }

  /**
   * Waits for a goal, and tells what the game logged when it is not reached in time.
   *
   * @param goal - Goal and console line of the bridge's `game_wait`.
   */
  private async waitFor(goal: object): Promise<void> {
    try {
      await this.bridge.call("game_wait", { ...goal, timeout_ms: WAIT_MS });
    } catch (error) {
      const report: string = await this.bridge.call("game_errors").catch((failure: Error) => failure.message);
      // The report lists its errors before its warnings, which a passing run logs too.
      const [errors] = report.split("\nWARN ");

      throw new Error(`${(error as Error).message}\n${errors}`);
    }
  }
}
