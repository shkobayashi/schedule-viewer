import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  H605_VITE_REQUEST_LOG_CAP,
  appendH605ViteRequestLogLine,
  capH605ViteRequestLogLines,
  formatH605ViteRequestLogLine,
  shortUaOrReferer,
  truncateField,
} from "./viteH605RequestLog.mjs";

test("formatH605ViteRequestLogLine: tab-separated fields", () => {
  const line = formatH605ViteRequestLogLine({
    startedAt: new Date("2026-01-02T03:04:05.678Z"),
    method: "GET",
    url: "/src/main.tsx",
    status: 200,
    contentType: "text/javascript",
    contentLength: 1234,
    durationMs: 42,
    remote: "::ffff:127.0.0.1:50123",
    hasInm: true,
    hasIms: false,
    clientTag: "ua:deadbeef",
  });
  const parts = line.split("\t");
  assert.equal(parts.length, 10);
  assert.equal(parts[0], "2026-01-02T03:04:05.678Z");
  assert.equal(parts[1], "GET");
  assert.equal(parts[2], "/src/main.tsx");
  assert.equal(parts[3], "200");
  assert.equal(parts[7], "::ffff:127.0.0.1:50123");
  assert.equal(parts[8], "inm");
  assert.equal(parts[9], "ua:deadbeef");
});

test("capH605ViteRequestLogLines keeps the newest tail", () => {
  const input = Array.from({ length: 5 }, (_, i) => `line-${i}`);
  const capped = capH605ViteRequestLogLines(input, 3);
  assert.deepEqual(capped, ["line-2", "line-3", "line-4"]);
});

test("appendH605ViteRequestLogLine enforces cap on disk", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "h605-vite-req-"));
  const logPath = path.join(dir, "req.log");
  const lines = [];
  for (let i = 0; i < H605_VITE_REQUEST_LOG_CAP + 3; i += 1) {
    appendH605ViteRequestLogLine(logPath, `row-${i}`, lines);
  }
  assert.equal(lines.length, H605_VITE_REQUEST_LOG_CAP);
  assert.equal(lines[0], "row-3");
  assert.equal(lines[lines.length - 1], `row-${H605_VITE_REQUEST_LOG_CAP + 2}`);
  const onDisk = lines.join("\n");
  assert.ok(onDisk.endsWith(`row-${H605_VITE_REQUEST_LOG_CAP + 2}`));
});

test("shortUaOrReferer prefers referer over user-agent hash", () => {
  const req = {
    headers: {
      referer: "http://localhost:1420/",
      "user-agent": "Mozilla/5.0",
    },
  };
  assert.match(shortUaOrReferer(req), /^ref:/);
});

test("truncateField bounds long values", () => {
  assert.equal(truncateField("abcdef", 3), "abc");
});