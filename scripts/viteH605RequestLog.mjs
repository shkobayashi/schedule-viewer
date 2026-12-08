import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** @type {number} */
export const H605_VITE_REQUEST_LOG_CAP = 2000;

/**
 * @param {string} text
 * @param {number} maxLen
 */
export function truncateField(text, maxLen) {
  const s = String(text);
  if (s.length <= maxLen) {
    return s;
  }
  return s.slice(0, maxLen);
}

/**
 * @param {import('http').IncomingMessage} req
 */
export function shortUaOrReferer(req) {
  const referer = req.headers.referer ?? req.headers.Referer;
  if (typeof referer === "string" && referer.length > 0) {
    return `ref:${truncateField(referer, 120)}`;
  }
  const ua = req.headers["user-agent"];
  if (typeof ua !== "string" || ua.length === 0) {
    return "ua:-";
  }
  const hash = crypto.createHash("sha256").update(ua).digest("hex").slice(0, 8);
  return `ua:${hash}`;
}

/**
 * @param {object} fields
 * @param {Date} fields.startedAt
 * @param {string} fields.method
 * @param {string} fields.url
 * @param {number} fields.status
 * @param {string} fields.contentType
 * @param {number | null} fields.contentLength
 * @param {number} fields.durationMs
 * @param {string} fields.remote
 * @param {boolean} fields.hasInm
 * @param {boolean} fields.hasIms
 * @param {string} fields.clientTag
 */
export function formatH605ViteRequestLogLine(fields) {
  const ts = fields.startedAt.toISOString();
  const clen =
    fields.contentLength === null || fields.contentLength === undefined
      ? "-"
      : String(fields.contentLength);
  const cond = [
    fields.hasInm ? "inm" : null,
    fields.hasIms ? "ims" : null,
  ]
    .filter(Boolean)
    .join("+");
  const condLabel = cond.length > 0 ? cond : "-";
  return [
    ts,
    fields.method,
    fields.url,
    String(fields.status),
    truncateField(fields.contentType || "-", 80),
    clen,
    String(fields.durationMs),
    fields.remote,
    condLabel,
    fields.clientTag,
  ].join("\t");
}

/**
 * @param {string[]} lines
 * @param {number} [maxLines]
 */
export function capH605ViteRequestLogLines(lines, maxLines = H605_VITE_REQUEST_LOG_CAP) {
  if (lines.length <= maxLines) {
    return [...lines];
  }
  return lines.slice(lines.length - maxLines);
}

/**
 * @param {string} logPath
 * @param {string} line
 * @param {string[]} lines
 */
export function appendH605ViteRequestLogLine(logPath, line, lines) {
  lines.push(line);
  const capped = capH605ViteRequestLogLines(lines);
  lines.length = 0;
  lines.push(...capped);
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, `${lines.join("\n")}\n`, "utf8");
}

/**
 * @param {import('vite').ResolvedConfig} _config
 * @param {string} logPath absolute or relative path
 */
export function createH605ViteRequestLogPlugin(logPath) {
  /** @type {string[]} */
  const lines = [];
  let listenLineWritten = false;

  return {
    name: "h605-vite-request-log",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const startedAt = new Date();
        const startMs = Date.now();
        let logged = false;

        const logOnce = () => {
          if (logged) {
            return;
          }
          logged = true;
          const socket = req.socket;
          const remoteAddress = socket?.remoteAddress ?? "?";
          const remotePort = socket?.remotePort ?? 0;
          const rawUrl = req.url ?? "/";
          const method = req.method ?? "GET";
          const headers = res.getHeaders?.() ?? {};
          const contentType = String(headers["content-type"] ?? "-");
          const contentLengthHeader = headers["content-length"];
          const contentLength =
            contentLengthHeader === undefined
              ? null
              : Number.parseInt(String(contentLengthHeader), 10);
          const line = formatH605ViteRequestLogLine({
            startedAt,
            method,
            url: rawUrl,
            status: res.statusCode || 0,
            contentType,
            contentLength: Number.isFinite(contentLength) ? contentLength : null,
            durationMs: Date.now() - startMs,
            remote: `${remoteAddress}:${remotePort}`,
            hasInm: Boolean(req.headers["if-none-match"]),
            hasIms: Boolean(req.headers["if-modified-since"]),
            clientTag: shortUaOrReferer(req),
          });
          appendH605ViteRequestLogLine(logPath, line, lines);
        };

        res.on("finish", logOnce);
        res.on("close", logOnce);
        next();
      });

      const writeListenLine = () => {
        if (listenLineWritten) {
          return;
        }
        listenLineWritten = true;
        const addr = server.httpServer?.address();
        const label =
          addr === null || addr === undefined
            ? "listen=unknown"
            : typeof addr === "string"
              ? `listen=${addr}`
              : `listen=${addr.address}:${addr.port}`;
        appendH605ViteRequestLogLine(
          logPath,
          `${new Date().toISOString()}\tLISTEN\t${label}\t-\t-\t-\t0\t-\t-\t-`,
          lines,
        );
      };

      server.httpServer?.once("listening", writeListenLine);
      if (server.httpServer?.listening) {
        writeListenLine();
      }
    },
  };
}