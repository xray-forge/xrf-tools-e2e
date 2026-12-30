import { SMALL_GAME_ROOT } from "./constants";
import { GameBridge } from "./game-bridge";
import { type GameTrace } from "./game-trace";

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
  inventory: { weightKg: number; maxWeightKg: number };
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
   * Holds a key down, as a player does.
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
