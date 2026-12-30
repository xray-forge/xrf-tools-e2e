import * as path from "node:path";

export const PROJECT_ROOT: string = path.resolve(__dirname, "../../..");
/** Ignored root, with a directory for each program: its `install/`, and the `output/` of its last run. */
export const TARGET_ROOT: string = path.resolve(PROJECT_ROOT, "./target");

/**
 * Root of the committed gamedata tree every test reads from.
 *
 * @remarks
 * The suite is self-contained: nothing reaches outside the repository, so a clone runs the whole
 * suite identically on any machine and no test can pass or fail because of what happens to sit
 * beside the checkout.
 */
export const CLI_RESOURCES_ROOT: string = path.resolve(PROJECT_ROOT, "./src/xrf-cli/resources");

export const CLI_GAMEDATA_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./gamedata");

/**
 * Root of the committed config tree that exercises the DLTX patch dialect.
 *
 * @remarks
 * Its `mod_system_*.ltx` files are Monolith/Anomaly
 * patch files, which standard LTX refuses outright, so mixing them into the tree every other test
 * reads would make those tests fail for a reason that has nothing to do with what they check.
 */
export const CLI_GAMEDATA_DLTX_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./gamedata-dltx");

/**
 * Root of the committed LTX samples the formatter is judged against.
 */
export const CLI_LTX_UNFORMATTED_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./ltx-unformatted");

/**
 * Root of the committed config tree that declares LTX schemes and fails them.
 */
export const CLI_LTX_SCHEMES_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./ltx-schemes");

/**
 * Root of the committed config tree where a DLTX patch breaks a section the scheme accepts on disk.
 */
export const CLI_LTX_SCHEMES_DLTX_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./ltx-schemes-dltx");

/**
 * Root of the committed config tree whose scheme declarations are assembled by a scheme root.
 */
export const CLI_LTX_SCHEME_ASSEMBLY_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./ltx-scheme-assembly");

/**
 * Root of the committed gamedata tree whose characters, profiles and info portions offer its dialogs.
 *
 * @remarks
 * Kept apart from the gamedata tree because every file added there moves the archive, listing and verify snapshots
 * that read it whole.
 */
export const CLI_DIALOG_PARTNERS_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./dialog-partners");

/**
 * Root of the committed dialog tree whose info portions and script calls `dialog find` searches.
 *
 * @remarks
 * Kept apart from the dialog-partners tree because every dialog added there moves the list and info snapshots that read
 * it whole.
 */
export const CLI_DIALOG_REFERENCES_ROOT: string = path.resolve(CLI_RESOURCES_ROOT, "./dialog-references");

export const CLI_TESTS_ROOT: string = path.resolve(PROJECT_ROOT, "./src/xrf-cli/tests");

/** Generated state from one E2E run, deleted before any test suite starts. */
export const CLI_E2E_OUTPUT_ROOT: string = path.resolve(TARGET_ROOT, "./xrf-cli/output");

/** Isolated working directories for test suites. */
export const CLI_SANDBOXES_ROOT: string = path.resolve(CLI_E2E_OUTPUT_ROOT, "./sandboxes");

/**
 * Where each test worker drops the timings it measured.
 *
 * @remarks
 * Deliberately outside every sandbox so `manifest()` cannot snapshot durations that differ on every
 * run.
 */
export const CLI_TIMINGS_ROOT: string = path.resolve(CLI_E2E_OUTPUT_ROOT, "./timings");

/**
 * Aggregated report written once every run has finished.
 */
export const CLI_TIMINGS_REPORT: string = path.resolve(CLI_E2E_OUTPUT_ROOT, "./timings.json");

/**
 * The name the CLI is recorded under, whatever the host calls the file.
 *
 * @remarks
 * Clap prints the executable it was invoked as in every usage line, so help output carries the
 * platform's file name. That is a property of the host, not of the tool, and snapshots are recorded
 * under this stem on every platform — see `normalizeText`.
 */
export const CLI_EXECUTABLE_STEM: string = "xrf-cli";

export const CLI_EXECUTABLE_NAME: string =
  process.platform === "win32" ? `${CLI_EXECUTABLE_STEM}.exe` : CLI_EXECUTABLE_STEM;

/**
 * The ignored binary under test.
 *
 * @remarks
 * CI downloads the current nightly asset here. `npm run cli:refresh` copies a local build to the same
 * path, so every test and fixture script uses one location.
 */
export const CLI_EXECUTABLE: string = path.resolve(TARGET_ROOT, "./xrf-cli/install", CLI_EXECUTABLE_NAME);

/**
 * Refers to a file in the committed gamedata tree.
 *
 * @param relative - Path relative to the gamedata root, for example `meshes/ogf/part_none.ogf`.
 * @returns Absolute path.
 */
export function gamedata(relative: string = ""): string {
  return relative ? path.resolve(CLI_GAMEDATA_ROOT, relative) : CLI_GAMEDATA_ROOT;
}

/**
 * Refers to a file in the committed DLTX config tree.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function gamedataDltx(relative: string = ""): string {
  return relative ? path.resolve(CLI_GAMEDATA_DLTX_ROOT, relative) : CLI_GAMEDATA_DLTX_ROOT;
}

/**
 * Refers to a committed resource that is not part of the gamedata tree.
 *
 * @remarks
 * For inputs a command consumes to produce gamedata rather than reads out of it, such as the
 * translation sources that `translation build` compiles into per-language string tables.
 *
 * @param relative - Path relative to the resources root, for example `translations`.
 * @returns Absolute path.
 */
export function resource(relative: string = ""): string {
  return relative ? path.resolve(CLI_RESOURCES_ROOT, relative) : CLI_RESOURCES_ROOT;
}

/**
 * Refers to a file in the committed unformatted LTX samples.
 *
 * @param relative - Path relative to that tree's root, for example `spacing.ltx`.
 * @returns Absolute path.
 */
export function ltxUnformatted(relative: string = ""): string {
  return relative ? path.resolve(CLI_LTX_UNFORMATTED_ROOT, relative) : CLI_LTX_UNFORMATTED_ROOT;
}

/**
 * Refers to a file in the committed scheme-declaring config tree.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function ltxSchemes(relative: string = ""): string {
  return relative ? path.resolve(CLI_LTX_SCHEMES_ROOT, relative) : CLI_LTX_SCHEMES_ROOT;
}

/**
 * Refers to a file in the committed scheme tree a DLTX patch breaks.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function ltxSchemesDltx(relative: string = ""): string {
  return relative ? path.resolve(CLI_LTX_SCHEMES_DLTX_ROOT, relative) : CLI_LTX_SCHEMES_DLTX_ROOT;
}

/**
 * Refers to a file in the committed tree whose declarations are assembled by a scheme root.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function ltxSchemeAssembly(relative: string = ""): string {
  return relative ? path.resolve(CLI_LTX_SCHEME_ASSEMBLY_ROOT, relative) : CLI_LTX_SCHEME_ASSEMBLY_ROOT;
}

/**
 * Refers to a file in the committed tree whose characters, profiles and info portions offer its dialogs.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function dialogPartners(relative: string = ""): string {
  return relative ? path.resolve(CLI_DIALOG_PARTNERS_ROOT, relative) : CLI_DIALOG_PARTNERS_ROOT;
}

/**
 * Refers to a file in the committed dialog tree `dialog find` searches.
 *
 * @param relative - Path relative to that tree's root, for example `configs`.
 * @returns Absolute path.
 */
export function dialogReferences(relative: string = ""): string {
  return relative ? path.resolve(CLI_DIALOG_REFERENCES_ROOT, relative) : CLI_DIALOG_REFERENCES_ROOT;
}
