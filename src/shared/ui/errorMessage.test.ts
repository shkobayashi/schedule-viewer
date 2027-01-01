import { describe, expect, it } from "vitest";
import { errorMessage } from "./errorMessage";

describe("errorMessage", () => {
  // feature: EXPORT-01
  it("errorMessage_returnsStringInvokeRejection", () => {
    const serdeDetail = "invalid value: integer `-132`, expected u32";
    expect(errorMessage(serdeDetail, "書き出せませんでした。")).toBe(serdeDetail);
  });

  // feature: EXPORT-01
  it("errorMessage_unknownObjectUsesFallback", () => {
    expect(errorMessage({ code: 1 }, "書き出せませんでした。")).toBe(
      "書き出せませんでした。",
    );
  });
});