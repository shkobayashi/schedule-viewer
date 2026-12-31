import { describe, expect, it } from "vitest";
import { isTextEntryElement } from "./textSelectionLock";

describe("isTextEntryElement", () => {
  // feature: EDIT-24
  it("rejects a missing target and a target that is not an element", () => {
    expect(isTextEntryElement(null)).toBe(false);
    expect(isTextEntryElement(window)).toBe(false);
  });

  // feature: EDIT-24
  it("reads the parent of a text node", () => {
    const textarea = document.createElement("textarea");
    const text = document.createTextNode("abc");
    textarea.append(text);
    document.body.append(textarea);
    expect(isTextEntryElement(text)).toBe(true);
    textarea.remove();
  });

  // feature: EDIT-24
  it("rejects a text node without a parent element", () => {
    const text = document.createTextNode("loose");
    expect(isTextEntryElement(text)).toBe(false);
  });

  // feature: EDIT-24
  it("accepts a textarea and a nested child of a textarea", () => {
    const textarea = document.createElement("textarea");
    const child = document.createElement("span");
    textarea.append(child);
    document.body.append(textarea);
    expect(isTextEntryElement(textarea)).toBe(true);
    expect(isTextEntryElement(child)).toBe(true);
    textarea.remove();
  });

  // feature: EDIT-24
  it("accepts text-like input types and rejects other input types", () => {
    const allowed = [
      "",
      "text",
      "search",
      "url",
      "tel",
      "password",
      "email",
      "number",
      "date",
      "datetime-local",
      "time",
      "month",
      "week",
    ];
    for (const type of allowed) {
      const input = document.createElement("input");
      if (type !== "") input.type = type;
      expect(isTextEntryElement(input)).toBe(true);
    }

    for (const type of ["checkbox", "radio", "button", "submit", "hidden", "file"]) {
      const input = document.createElement("input");
      input.type = type;
      expect(isTextEntryElement(input)).toBe(false);
    }
  });

  // feature: EDIT-24
  it("accepts contenteditable true or empty and rejects other values", () => {
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    expect(isTextEntryElement(editable)).toBe(true);

    const empty = document.createElement("div");
    empty.setAttribute("contenteditable", "");
    expect(isTextEntryElement(empty)).toBe(true);

    const nested = document.createElement("span");
    editable.append(nested);
    document.body.append(editable);
    expect(isTextEntryElement(nested)).toBe(true);
    editable.remove();

    const blocked = document.createElement("div");
    blocked.setAttribute("contenteditable", "false");
    expect(isTextEntryElement(blocked)).toBe(false);
  });

  // feature: EDIT-24
  it("rejects an element that is not a text entry", () => {
    const button = document.createElement("button");
    expect(isTextEntryElement(button)).toBe(false);
  });
});
