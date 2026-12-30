import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EXECUTABLE_NAME = "xrf-editor.exe";
// The native libraries the build copied beside the executable, flat, as the published archive holds them.
const BINARIES_DIRECTORY = "bin";
// Laid out as the published archive unpacks: the executable with its libraries beside it.
const DESTINATION = path.resolve(PROJECT_ROOT, "target/xrf-editor/install");
const built = path.resolve(process.argv[2] ?? path.resolve(PROJECT_ROOT, "../xrf-tools/target/release"));
const executable = path.join(built, EXECUTABLE_NAME);
const binaries = path.join(built, BINARIES_DIRECTORY);

if (!fs.existsSync(executable) || !fs.existsSync(binaries)) {
  console.error(
    [
      `No build found in '${built}': it needs '${EXECUTABLE_NAME}' and '${BINARIES_DIRECTORY}/' beside it.`,
      "Build it in the tools repository first, for example with 'cargo make build-editor-release',",
      "or pass the directory holding a build: npm run editor:refresh -- <path-to-directory>",
    ].join("\n")
  );
  process.exit(1);
}

fs.rmSync(DESTINATION, { recursive: true, force: true });
fs.mkdirSync(DESTINATION, { recursive: true });
fs.copyFileSync(executable, path.join(DESTINATION, EXECUTABLE_NAME));
fs.cpSync(binaries, path.join(DESTINATION, BINARIES_DIRECTORY), { recursive: true });

console.log(`Copied ${built}\n    to ${DESTINATION}`);
