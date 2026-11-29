module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: ".",
  testMatch: ["<rootDir>/src/**/*.spec.ts"],
  // The maintained sanitizer uses ESM parser dependencies. Keep application
  // TypeScript checks unchanged and convert only this dependency graph for Jest.
  transformIgnorePatterns: [
    "/node_modules/(?!(?:htmlparser2|domhandler|domutils|domelementtype|dom-serializer|entities)/)",
  ],
  transform: {
    "^.+\\.js$": "<rootDir>/scripts/testing/esm-dependency-transformer.cjs",
    "^.+\\.ts$": [
      "ts-jest",
      {
        tsconfig: "tsconfig.json",
      },
    ],
  },
  testEnvironment: "node",
  // Real PostgreSQL/bcrypt integration checks need scheduling headroom on CI.
  testTimeout: 15000,
  collectCoverageFrom: ["src/**/*.ts", "!src/**/*.spec.ts", "!src/main.ts"],
};
