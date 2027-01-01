// 責務: 拡張項目カタログの JSON 本文を検証して文書にする。
import type { FieldExtensionDocument } from "../../../core/catalog/fieldExtensionTypes";
import {
  formatFieldExtensionsValidationErrors,
  validateFieldExtensions,
} from "../../../core/catalog/validateFieldExtensions";
import { stripUtf8Bom } from "./stripUtf8Bom";

export function parseFieldExtensionCatalogText(
  text: string,
): FieldExtensionDocument {
  let data: unknown;
  try {
    data = JSON.parse(stripUtf8Bom(text));
  } catch {
    throw new Error("拡張項目 JSON の形式が正しくありません。");
  }
  const result = validateFieldExtensions(data);
  if (!result.ok) {
    throw new Error(formatFieldExtensionsValidationErrors(result.errors));
  }
  return result.document;
}
