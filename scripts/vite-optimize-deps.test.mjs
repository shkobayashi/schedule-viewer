import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer, loadConfigFromFile } from "vite";
import {
  devOptimizeDeps,
  scanRuntimeBareSpecifiersFromSrc,
} from "./viteOptimizeDeps.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const viteConfigPath = path.join(repoRoot, "vite.config.ts");

/** @param {import('vite').ResolvedConfig} config */
function assertDevOptimizeDepsWired(config) {
  assert.equal(config.optimizeDeps?.noDiscovery, true, "optimizeDeps.noDiscovery");
  assert.equal(
    config.optimizeDeps?.holdUntilCrawlEnd,
    true,
    "optimizeDeps.holdUntilCrawlEnd",
  );
  const include = config.optimizeDeps?.include;
  assert.ok(Array.isArray(include), "optimizeDeps.include must be an array");

  const scanned = scanRuntimeBareSpecifiersFromSrc();
  assert.equal(scanned.has("vitest"), false, "test harness dirs must not contribute vitest");
  assert.equal(
    scanned.has("@testing-library/react"),
    false,
    "test harness dirs must not contribute @testing-library/react",
  );
  const missing = [...scanned].filter((specifier) => !include.includes(specifier));
  assert.deepEqual(
    missing,
    [],
    `include must cover every runtime bare import under src/: ${missing.join(", ")}`,
  );

  assert.ok(include.includes("react/jsx-runtime"), "react/jsx-runtime");
  assert.ok(include.includes("react/jsx-dev-runtime"), "react/jsx-dev-runtime");
}

test("vite dev optimizeDeps: src scan and noDiscovery wiring", async () => {
  assert.equal(devOptimizeDeps.noDiscovery, true);

  const loaded = await loadConfigFromFile(
    { command: "serve", mode: "development" },
    viteConfigPath,
  );
  assert.ok(loaded, "vite.config.ts must load");
  assertDevOptimizeDepsWired(loaded.config);
});

const bareSpecifierInModule =
  /(?:^|\n)\s*import\s+(?!type\b)[^;\n]*['"]((?:react(?:-dom)?(?:\/[^'"]+)?|@tauri-apps\/[^'"]+))['"]/;

test("vite dev optimizeDeps: main entry prebundle smoke", async () => {
  const loaded = await loadConfigFromFile(
    { command: "serve", mode: "development" },
    viteConfigPath,
  );
  assert.ok(loaded);

  const server = await createServer({
    ...loaded.config,
    configFile: false,
    server: {
      ...loaded.config.server,
      host: "127.0.0.1",
      port: 0,
      strictPort: false,
    },
    optimizeDeps: {
      ...loaded.config.optimizeDeps,
      force: true,
    },
  });

  try {
    await server.listen();
    const bound = server.httpServer?.address();
    const port =
      typeof bound === "object" && bound && "port" in bound
        ? bound.port
        : server.config.server.port;
    assert.ok(port && port > 0);

    const mainUrl = `http://127.0.0.1:${port}/src/app/main.tsx`;
    const mainRes = await fetch(mainUrl);
    assert.equal(mainRes.status, 200, `GET ${mainUrl}`);
    const mainBody = await mainRes.text();

    assert.match(
      mainBody,
      /\/node_modules\/\.vite\/deps\//,
      "transformed main must reference prebundled deps",
    );
    assert.doesNotMatch(
      mainBody,
      bareSpecifierInModule,
      "transformed main must not retain bare react or @tauri-apps imports",
    );

    const depUrls = [
      ...mainBody.matchAll(
        /(?:"|')(\/?node_modules\/\.vite\/deps\/[^"'?]+\.js\?v=[^"']+)(?:"|')/g,
      ),
    ].map((match) => new URL(match[1], mainUrl).href);

    const uniqueDepUrls = [...new Set(depUrls)];
    assert.ok(uniqueDepUrls.length > 0, "expected at least one .vite/deps URL");

    for (const depUrl of uniqueDepUrls) {
      const depRes = await fetch(depUrl);
      assert.equal(depRes.status, 200, `GET ${depUrl}`);
    }
  } finally {
    await server.close();
  }
});
