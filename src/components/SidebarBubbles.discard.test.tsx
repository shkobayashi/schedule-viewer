// @vitest-environment jsdom
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { visibleRowRetargetCandidates } from "../model/bubbleLayout";
import { SidebarBubbles } from "./SidebarBubbles";
import type { ScheduleId, SpeechBubble, VisibleRow } from "../model/types";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const BUBBLE_A = "a1000001-0000-4000-8000-000000000001";

const rows: VisibleRow[] = [
  {
    type: "task",
    y: 0,
    task: {
      id: TASK_A,
      name: "作業",
      start: "2026-04-01",
      end: "2026-04-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  },
];

const bubbles: SpeechBubble[] = [
  {
    id: BUBBLE_A,
    target: { kind: "row", id: TASK_A },
    attach: { side: "right" as const, ratio: 0.5 },
    dx: 12,
    dy: -40,
    width: 160,
    text: "元の文",
  },
];

function SidebarBubblesWithEditState(
  props: Omit<
    React.ComponentProps<typeof SidebarBubbles>,
    | "speechBubbleEditingId"
    | "speechBubbleEditDraftText"
    | "onSpeechBubbleEditDraftChange"
    | "speechBubbleEditEscapeRestoreRef"
    | "onBeginSpeechBubbleTextEdit"
    | "onCancelSpeechBubbleTextEdit"
    | "onCommitSpeechBubbleTextEdit"
  >,
) {
  const [speechBubbleEditingId, setSpeechBubbleEditingId] =
    useState<ScheduleId | null>(null);
  const [speechBubbleEditDraftText, setSpeechBubbleEditDraftText] =
    useState("");
  const speechBubbleEditEscapeRestoreRef = useRef("");
  return (
    <SidebarBubbles
      {...props}
      speechBubbleEditingId={speechBubbleEditingId}
      speechBubbleEditDraftText={speechBubbleEditDraftText}
      onSpeechBubbleEditDraftChange={setSpeechBubbleEditDraftText}
      speechBubbleEditEscapeRestoreRef={speechBubbleEditEscapeRestoreRef}
      onBeginSpeechBubbleTextEdit={(bubble) => {
        setSpeechBubbleEditingId(bubble.id);
        setSpeechBubbleEditDraftText(bubble.text);
        speechBubbleEditEscapeRestoreRef.current = bubble.text;
      }}
      onCancelSpeechBubbleTextEdit={() => {
        setSpeechBubbleEditDraftText(speechBubbleEditEscapeRestoreRef.current);
        setSpeechBubbleEditingId(null);
      }}
      onCommitSpeechBubbleTextEdit={() => {
        const trimmed = speechBubbleEditDraftText;
        if (trimmed.trim().length === 0) {
          setSpeechBubbleEditDraftText(speechBubbleEditEscapeRestoreRef.current);
          setSpeechBubbleEditingId(null);
          return;
        }
        setSpeechBubbleEditingId(null);
      }}
    />
  );
}

describe("SidebarBubbles discardInProgress", () => {
  it("drops a text draft like Escape", async () => {
    const discardRef = { current: null as (() => void) | null };
    const sticky = { hiddenIndexes: [], draws: [], clipTop: 0 };
    render(
      <SidebarBubblesWithEditState
        bubbles={bubbles}
        rows={rows}
        scrollY={0}
        viewportHeight={200}
        rowHeight={24}
        sticky={sticky}
        sidebarWidth={200}
        uiScale={1}
        rowRetargetCandidates={visibleRowRetargetCandidates({
          rows,
          scrollY: 0,
          viewportHeight: 200,
          rowHeight: 24,
          hiddenIndexes: sticky.hiddenIndexes,
          stickyDraws: sticky.draws,
          sidebarWidth: 200,
          scale: 1,
        })}
        canEditDocument
        onCommitBubbleMove={() => undefined}
        onCommitBubbleRetarget={() => undefined}
        onCommitBubbleWidth={() => undefined}
        onDeleteBubble={() => undefined}
        onBubbleContextMenu={() => undefined}
        selectedBubbleId={BUBBLE_A}
        onSelectedBubbleIdChange={() => undefined}
        onWheel={vi.fn()}
        discardInProgressRef={discardRef}
      />,
    );
    const bubble = screen.getByText("元の文");
    fireEvent.doubleClick(bubble);
    await waitFor(() => {
      expect(
        document.querySelector(".sidebar-bubble textarea"),
      ).toBeTruthy();
    });
    const textarea = document.querySelector(
      ".sidebar-bubble textarea",
    ) as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "下書き" } });
    await waitFor(() => {
      expect(discardRef.current).toBeTypeOf("function");
    });
    discardRef.current?.();
    await waitFor(() => {
      expect(document.querySelector(".sidebar-bubble textarea")).toBeNull();
    });
    expect(screen.getByText("元の文")).toBeTruthy();
  });
});