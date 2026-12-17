// Bundles the GitHub Action entry and the CLI into self-contained files in dist/.
// GitHub Actions runs dist/index.js directly, so it must include all dependencies.
import { build } from "esbuild";
import { readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

rmSync("dist", { recursive: true, force: true });

// src/cli.ts imports our package.json for --version. Bundle only that field, so
// dependency bumps (devDependencies above all) don't change dist/ and fail the
// "dist is up to date" check. Dependencies' own package.json files are untouched.
const ownPackageJson = resolve("package.json");
const packageVersionOnly = {
  name: "package-version-only",
  setup(b) {
    b.onLoad({ filter: /[\\/]package\.json$/ }, (args) => {
      if (resolve(args.path) !== ownPackageJson) return undefined;
      const { version } = JSON.parse(readFileSync(args.path, "utf8"));
      return { contents: JSON.stringify({ version }), loader: "json" };
    });
  },
};

const shared = {
  bundle: true,
  plugins: [packageVersionOnly],
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: false,
  legalComments: "none",
  // Some CJS dependencies call require(); give ESM bundles a working one.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
};

await build({ ...shared, entryPoints: ["src/action.ts"], outfile: "dist/index.js" });
await build({
  ...shared,
  entryPoints: ["src/cli.ts"],
  outfile: "dist/cli.js",
  banner: { js: "#!/usr/bin/env node\n" + shared.banner.js },
});

console.log("built dist/index.js and dist/cli.js");
