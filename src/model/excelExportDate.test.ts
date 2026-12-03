import { describe, expect, it } from "vitest";
import {
  EXCEL_EXPORT_MIN_ISO_DATE,
  excelSerialFromIsoDate,
  isExcelExportDateCell,
} from "./excelExportDate";

describe("excelExportDate", () => {
  it("marks dates on or after 1900-03-01 as excel date cells", () => {
    expect(isExcelExportDateCell("1900-02-28")).toBe(false);
    expect(isExcelExportDateCell("1900-03-01")).toBe(true);
    expect(isExcelExportDateCell("2026-01-07")).toBe(true);
  });

  it("rejects pre-1900 and invalid strings", () => {
    expect(isExcelExportDateCell("1899-12-31")).toBe(false);
    expect(isExcelExportDateCell("not-a-date")).toBe(false);
    expect(isExcelExportDateCell("")).toBe(false);
    expect(isExcelExportDateCell("2026-02-30")).toBe(false);
  });

  it("computes excel serial without timezone shift", () => {
    expect(excelSerialFromIsoDate("2026-01-07")).toBe(46029);
    expect(excelSerialFromIsoDate("2026-04-01")).toBe(46113);
    expect(excelSerialFromIsoDate(EXCEL_EXPORT_MIN_ISO_DATE)).toBe(61);
  });
});