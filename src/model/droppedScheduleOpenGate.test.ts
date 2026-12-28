/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import {
  canAcceptScheduleDrop,
  domModalDialogBlocksScheduleDrop,
  scheduleDropBlockedReason,
} from "./droppedScheduleOpenGate";
import { DROP_SCHEDULE_UI_BUSY } from "./droppedScheduleMessages";

const ready = {
  startupSettled: true,
  startupRecoveryDialogOpen: false,
  fileBusy: false,
  dialogOpen: false,
  reorderDragging: false,
};

describe("scheduleDropBlockedReason", () => {
  // feature: FILE-08, WIN-04
  it("returns busy when reordering", () => {
    expect(
      scheduleDropBlockedReason({ ...ready, reorderDragging: true }),
    ).toBe(DROP_SCHEDULE_UI_BUSY);
  });

  // feature: FILE-08, WIN-04
  it("returns null when ready", () => {
    expect(scheduleDropBlockedReason(ready)).toBeNull();
    expect(canAcceptScheduleDrop(ready)).toBe(true);
  });
});

describe("domModalDialogBlocksScheduleDrop", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("ignores first-run hint dialog without aria-modal", () => {
    const card = document.createElement("aside");
    card.setAttribute("role", "dialog");
    document.body.append(card);
    expect(domModalDialogBlocksScheduleDrop()).toBe(false);
  });

  it("treats aria-modal dialog as busy", () => {
    const modal = document.createElement("div");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    document.body.append(modal);
    expect(domModalDialogBlocksScheduleDrop()).toBe(true);
  });
});
