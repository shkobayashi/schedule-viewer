import type { ErrorObject } from "ajv/dist/2020.js";
import type { ValidationIssue } from "./scheduleSemantics";
import {
  formatAjvErrors as formatCoreAjvErrors,
  formatValidationErrors as formatCoreValidationErrors,
  humanizeInstancePath as humanizeCoreInstancePath,
} from "../core/validation/validationMessages";

export function humanizeInstancePath(data: unknown, instancePath: string): string {
  return humanizeCoreInstancePath(data, instancePath);
}

export function formatAjvErrors(
  data: unknown,
  errors: ErrorObject[] | null | undefined,
): ValidationIssue[] {
  return formatCoreAjvErrors(data, errors);
}

export function formatValidationErrors(errors: ValidationIssue[]): string {
  return formatCoreValidationErrors(errors);
}
