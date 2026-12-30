import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const EXTENSION = process.platform === "win32" ? ".exe" : "";
// The bridge starts the game that lies beside it.
const EXECUTABLES = ["xrf-game", "xrf-game-mcp"].map((name) => `${name}${EXTENSION}`);
// The native libraries a Windows build copies beside the executable. Other builds link theirs.
const BINARIES_DIRECTORY = "bin";
// Laid out as the published archive unpacks.
const DESTINATION = path.resolve(PROJECT_ROOT, "target/xrf-game/install");
const built = path.resolve(process.argv[2] ?? path.resolve(PROJECT_ROOT, "../xrf-tools/target/dev-optimized"));
const binaries = path.join(built, BINARIES_DIRECTORY);
const missing = EXECUTABLES.filter((name) => !fs.existsSync(path.join(built, name)));

if (missing.length > 0) {
  console.error(
    [
      `No build found in '${built}': it lacks ${missing.join(" and ")}.`,
      "Build the game in the tools repository first, for example with 'cargo make build-game',",
      "or pass the directory holding a build: npm run game:refresh -- <path-to-directory>",
    ].join("\n")
  );
  process.exit(1);
}

fs.rmSync(DESTINATION, { recursive: true, force: true });
fs.mkdirSync(DESTINATION, { recursive: true });

for (const name of EXECUTABLES) {
  fs.copyFileSync(path.join(built, name), path.join(DESTINATION, name));
}

if (fs.existsSync(binaries)) {
  fs.cpSync(binaries, path.join(DESTINATION, BINARIES_DIRECTORY), { recursive: true });
}

console.log(`Copied ${built}\n    to ${DESTINATION}`);
