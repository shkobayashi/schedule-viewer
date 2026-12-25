/**
 * 機能 ID を受け取り、external-spec の節・仕様単位・主 FT・関連ファイルを標準出力へ出す。
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatSpecShow } from "./spec-show-lib.ts";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(scriptsDir, "..");
const featureId = process.argv[2];
const root = process.argv[3] ?? defaultRoot;

function main(): void {
  if (!featureId) {
    console.error("機能 ID を指定してください。");
    process.exit(1);
  }
  const result = formatSpecShow(root, featureId);
  if (!result.ok) {
    console.error(result.reason);
    process.exit(1);
  }
  process.stdout.write(`${result.text}\n`);
}

main();