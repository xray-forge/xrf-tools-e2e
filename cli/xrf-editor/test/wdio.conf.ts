import * as fs from "node:fs";
import * as path from "node:path";

import { $, browser } from "@wdio/globals";
import { type TauriCapabilities } from "@wdio/tauri-service";

import { Trace } from "#/xrf-editor/test/trace";
import { installTracedCommands, pauseForSlowMotion } from "#/xrf-editor/test/traced-commands";

const PROJECT_ROOT: string = path.resolve(__dirname, "../../..");

/**
 * The ignored binary under test.
 *
 * @remarks
 * CI unpacks the current nightly application archive here through `editor:download`; `npm run editor:refresh`
 * copies a local build with its resources to the same folder, so the configuration knows one location.
 */
export const EDITOR_EXECUTABLE: string = path.resolve(PROJECT_ROOT, "target/xrf-editor/install/xrf-editor.exe");

/**
 * Committed inputs the application specs open.
 */
export const EDITOR_RESOURCES_ROOT: string = path.resolve(PROJECT_ROOT, "src/xrf-editor/resources");

/** Generated state from one application E2E run: driver logs and the trace of what was on screen. */
export const EDITOR_OUTPUT_ROOT: string = path.resolve(PROJECT_ROOT, "target/xrf-editor/output");

/**
 * How long a cold run may take to put the application's own document on screen.
 */
const EDITOR_READY_TIMEOUT_MS: number = 15_000;

/** What this run leaves behind to be looked at afterwards. */
const trace: Trace = new Trace();

const capabilities: Array<TauriCapabilities> = [
  {
    browserName: "tauri",
    "tauri:options": {
      application: EDITOR_EXECUTABLE,
    },
  },
];

export const config: WebdriverIO.Config = {
  runner: "local",
  specs: ["../../../src/xrf-editor/tests/**/*.test.ts"],
  // One window drives one WebView2; a second instance would fight over the driver port.
  maxInstances: 1,
  capabilities,
  services: [
    [
      "@wdio/tauri-service",
      {
        // The published executable stays free of WebDriver code, so the driver is the external
        // `tauri-driver` process and the platform's WebView driver rather than an embedded server.
        driverProvider: "external",
        appBinaryPath: EDITOR_EXECUTABLE,
        autoInstallTauriDriver: false,
        startTimeout: 60000,
      },
    ],
  ],
  framework: "mocha",
  mochaOpts: {
    ui: "bdd",
    timeout: 120000,
  },
  reporters: ["spec"],
  logLevel: "info",
  outputDir: path.resolve(EDITOR_OUTPUT_ROOT, "logs"),
  waitforTimeout: 15000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 1,
  onPrepare(): void {
    // The launcher has already opened its log stream under `outputDir`, so only the trace is cleared here.
    trace.reset();

    if (!fs.existsSync(EDITOR_EXECUTABLE)) {
      throw new Error(
        `No executable at '${EDITOR_EXECUTABLE}'.\nRun 'npm run editor:refresh' or 'npm run editor:download'.`
      );
    }
  },
  async before(): Promise<void> {
    // The service recovers window focus before every element command by asking its optional in-app plugin,
    // which this executable deliberately does not carry: each probe retries for seconds before giving up.
    // An explicit switch to the only window is the documented way to tell the service to stop recovering.
    await browser.switchToWindow(await browser.getWindowHandle());

    // The window opens on WebView2's initial blank document and only then navigates to the application's own. That
    // blank document has an opaque origin.
    await $('[data-testid="application-shell-frame"]').waitForExist({ timeout: EDITOR_READY_TIMEOUT_MS });

    await installTracedCommands(trace);
  },
  beforeSuite(suite): void {
    trace.open(suite.title);
  },
  async beforeCommand(): Promise<void> {
    await pauseForSlowMotion();
  },
  async afterTest(test, _context, { passed }): Promise<void> {
    await trace.captureTest(test.title, Boolean(passed));
  },
  afterSuite(suite): void {
    trace.close(suite.title);
  },
};
