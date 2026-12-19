import { describe, expect, it } from "vitest";
import {
  CheckMenuItem,
  Menu,
  MenuItem,
  PredefinedMenuItem,
  Submenu,
} from "../../scripts/manual-screenshot/tauri-menu-shim.ts";

describe("manual-screenshot tauri menu shim", () => {
  it("exports CheckMenuItem so browser regression can boot manual-screenshot mode", () => {
    expect(CheckMenuItem).toBeDefined();
    expect(typeof CheckMenuItem.new).toBe("function");
    expect(Menu).toBeDefined();
    expect(MenuItem).toBeDefined();
    expect(PredefinedMenuItem).toBeDefined();
    expect(Submenu).toBeDefined();
  });
});