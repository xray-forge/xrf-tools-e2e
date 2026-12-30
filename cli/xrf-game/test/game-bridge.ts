import * as cp from "node:child_process";
import * as path from "node:path";
import * as readline from "node:readline";

import { GAME_BRIDGE_EXECUTABLE } from "./constants";
import { type GameTrace } from "./game-trace";

import { type Optional } from "#/types";

/** Answer of the bridge to one JSON-RPC request. */
interface IBridgeResponse {
  id?: number;
  result?: { content?: Array<{ text?: string }>; isError?: boolean };
  error?: { message: string };
}

interface IPendingRequest {
  resolve: (response: IBridgeResponse) => void;
  reject: (error: Error) => void;
}

/** Longest wait for the bridge to quit its game and exit, past its own limit for the game. */
const EXIT_WAIT_MS: number = 30_000;

/**
 * Client of the game's MCP bridge, which starts a game and answers its tools as JSON over standard streams.
 */
export class GameBridge {
  private readonly trace: GameTrace;
  private child: Optional<cp.ChildProcessWithoutNullStreams>;
  /** Resolves once the bridge has exited, or failed to start. */
  private exited: Promise<void> = Promise.resolve();
  /** Why the bridge answers no more, once it does not. */
  private failure: Optional<Error>;
  private readonly pending: Map<number, IPendingRequest> = new Map();
  private lastId: number = 0;

  /**
   * @param trace - Trace that keeps each call.
   */
  public constructor(trace: GameTrace) {
    this.trace = trace;
  }

  /** Starts the bridge and opens its session. */
  public async connect(): Promise<void> {
    const child: cp.ChildProcessWithoutNullStreams = cp.spawn(GAME_BRIDGE_EXECUTABLE, [], {
      cwd: path.dirname(GAME_BRIDGE_EXECUTABLE),
      windowsHide: true,
    });

    this.child = child;
    this.exited = new Promise((resolve) => {
      child.on("error", (error) => {
        this.fail(error);
        resolve();
      });
      child.on("exit", (code, signal) => {
        this.fail(new Error(`The bridge exited with ${signal ? `signal ${signal}` : `code ${code}`}.`));
        resolve();
      });
    });

    // Read, so a full pipe never blocks the bridge, which logs the same to its file.
    child.stderr.resume();
    // A write to a bridge that is gone fails here, and its exit tells why.
    child.stdin.on("error", () => {});

    readline.createInterface({ input: child.stdout }).on("line", (line) => {
      const response: IBridgeResponse = JSON.parse(line);
      const request: Optional<IPendingRequest> = this.pending.get(response.id ?? 0);

      this.pending.delete(response.id ?? 0);
      request?.resolve(response);
    });

    await this.request("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "xrf-tools-e2e", version: "1.0.0" },
    });
    this.send({ method: "notifications/initialized" });
  }

  /**
   * Calls a tool of the bridge.
   *
   * @param name - Name of the tool, such as `game_wait`.
   * @param parameters - Arguments of the tool.
   * @returns The text of its answer.
   */
  public async call(name: string, parameters: object = {}): Promise<string> {
    const calledAt: number = Date.now();
    const { result, error } = await this.request("tools/call", { name, arguments: parameters }).catch(
      (failure: Error): IBridgeResponse => ({ error: failure })
    );
    const text: string = error?.message ?? (result?.content ?? []).map((it) => it.text ?? "").join("\n");

    this.trace.keepCall(name, parameters, text, Date.now() - calledAt);

    if (error || result?.isError) {
      throw new Error(`${name} ${JSON.stringify(parameters)}: ${text}`);
    }

    return text;
  }

  /** Closes the bridge, which quits the game it started, and stops it when it does not exit in time. */
  public async close(): Promise<void> {
    this.child?.stdin.end();

    const limit: NodeJS.Timeout = setTimeout(() => this.child?.kill(), EXIT_WAIT_MS);

    await this.exited;

    clearTimeout(limit);
  }

  private request(method: string, params: object): Promise<IBridgeResponse> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }

    this.lastId += 1;

    const id: number = this.lastId;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.send({ id, method, params });
    });
  }

  private send(message: object): void {
    this.child?.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  }

  private fail(error: Error): void {
    this.failure ??= error;
    this.pending.forEach((request) => request.reject(error));
    this.pending.clear();
  }
}
