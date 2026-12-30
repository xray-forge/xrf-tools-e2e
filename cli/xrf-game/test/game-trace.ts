import * as fs from "node:fs";
import * as path from "node:path";

import { GAME_APPDATA_ROOT, GAME_TRACE_ROOT } from "./constants";

/** Where the game and its bridge write a log for each of their processes. */
const LOGS_ROOT: string = path.join(GAME_APPDATA_ROOT, "logs");

/** How many digits order the pictures of one test file. */
const STEP_DIGITS: number = 2;

/**
 * What one test file leaves to be read afterwards, in a directory of its own.
 *
 * @remarks
 * It holds `calls.log` with each call to the bridge, its time and its answer under the test that made it, a picture at
 * the end of each test, and the logs of the game and the bridge.
 */
export class GameTrace {
  private readonly directory: string;
  private readonly startedAt: number = Date.now();
  private pictures: number = 0;

  /**
   * @param name - Name of the directory.
   */
  public constructor(name: string) {
    this.directory = path.join(GAME_TRACE_ROOT, name);

    fs.mkdirSync(this.directory, { recursive: true });
  }

  /**
   * Notes the test whose calls follow.
   *
   * @param title - Full name of the test.
   */
  public openTest(title: string): void {
    this.write(`\n== ${title}\n`);
  }

  /**
   * Notes one call to the bridge.
   *
   * @param name - Name of the tool.
   * @param parameters - Its arguments.
   * @param answer - Text of its answer, or of its refusal.
   * @param durationMs - Time until the answer came.
   */
  public keepCall(name: string, parameters: object, answer: string, durationMs: number): void {
    const at: string = ((Date.now() - this.startedAt) / 1000).toFixed(2);

    this.write(`[${at}s, ${durationMs} ms] ${name} ${JSON.stringify(parameters)}\n${answer.replace(/^/gm, "    ")}\n`);
  }

  /**
   * Moves in a picture that the game took.
   *
   * @param picture - Path of the picture.
   * @param title - What it shows, which follows its number in the file name.
   */
  public keepPicture(picture: string, title: string): void {
    const slug: string = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    this.pictures += 1;

    fs.renameSync(
      picture,
      path.join(this.directory, `${String(this.pictures).padStart(STEP_DIGITS, "0")}-${slug}.png`)
    );
  }

  /** Moves in every log written since the last trace, once the processes that wrote them have exited. */
  public keepLogs(): void {
    if (fs.existsSync(LOGS_ROOT)) {
      fs.cpSync(LOGS_ROOT, this.directory, { recursive: true });
      fs.rmSync(LOGS_ROOT, { recursive: true });
    }
  }

  private write(text: string): void {
    fs.appendFileSync(path.join(this.directory, "calls.log"), text);
  }
}
