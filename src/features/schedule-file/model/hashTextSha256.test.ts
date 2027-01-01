import { describe, expect, it } from "vitest";
import { hashTextSha256 } from "./hashTextSha256";

describe("hashTextSha256", () => {
  // feature: SYNC-01
  it("returns the SHA-256 hex of the text", async () => {
    expect(await hashTextSha256("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(await hashTextSha256("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
