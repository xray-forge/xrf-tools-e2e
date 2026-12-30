/**
 * @type {import('ts-jest').JestConfigWithTsJest}
 */
module.exports = {
  ...require("../../xrf-cli/test/jest.config.ts"),
  roots: ["<rootDir>/src/xrf-game/tests"],
  cacheDirectory: "<rootDir>/target/xrf-game/output/jest-cache",
  // Every game keeps its saves in one directory beside the executable, so the files run one after another.
  maxWorkers: 1,
  // Above the bridge's own limit for one call, forty seconds, so a game that hangs is told by its error.
  testTimeout: 60_000,
  globalSetup: "<rootDir>/cli/xrf-game/test/global-setup.ts",
  globalTeardown: undefined,
};
